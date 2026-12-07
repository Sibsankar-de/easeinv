from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any
from uuid import uuid4

from src.agent_manager.schemas import (
    ActionRecord,
    ActionState,
    AgentRunRecord,
    JobRunState,
    Task,
    TaskStatus,
)
from src.tools.enums import ToolName

_TOOL_TITLE_MAP: dict[str, str] = {
    ToolName.WEB_SEARCH.value: "Web search",
    ToolName.WEB_FETCH.value: "Web fetch",
    ToolName.CREATE_ZIP.value: "Create zip",
    ToolName.CREATE_FILE_OR_FOLDER.value: "Create file or folder",
    ToolName.REMOVE_FILE.value: "Remove file",
    ToolName.READ_FILE.value: "Read file",
    ToolName.UPDATE_FILE.value: "Update file",
    ToolName.GET_DIR_TREE.value: "Get directory tree",
    ToolName.SEARCH_FILES.value: "Search files",
    ToolName.SEARCH_CONTENT.value: "Search content",
    ToolName.EXECUTE_PYTHON.value: "Execute Python",
}

_PRIMARY_ARG_KEYS: tuple[str, ...] = (
    "path",
    "file_path",
    "query",
    "url",
    "urls",
    "pattern",
    "output_zip",
    "source_dir",
    "cwd",
    "command",
    "name",
    "target",
)

_MAX_TITLE_ARG_LENGTH = 60

_CURRENT_RUN_TRACKER: ContextVar["RunTracker | None"] = ContextVar(
    "current_run_tracker", default=None
)
_CURRENT_TASK_ID: ContextVar[str | None] = ContextVar("current_task_id", default=None)
_CURRENT_STAGE: ContextVar[str] = ContextVar("current_stage", default="")


def build_action_title(tool_name: str, args: dict[str, Any] | None = None) -> str:
    base_title = _TOOL_TITLE_MAP.get(
        tool_name,
        tool_name.replace("_", " ").strip().capitalize() or "Tool call",
    )
    if not args:
        return base_title

    for key in _PRIMARY_ARG_KEYS:
        value = args.get(key)
        if value is None:
            continue
        if isinstance(value, (list, tuple)):
            target = ", ".join(str(item) for item in value if item is not None)
        else:
            target = str(value)
        target = target.strip()
        if not target:
            continue
        if len(target) > _MAX_TITLE_ARG_LENGTH:
            target = f"{target[: _MAX_TITLE_ARG_LENGTH - 3]}..."
        return f"{base_title}: {target}"

    return base_title


class RunTracker:
    def __init__(
        self,
        job_id: str,
        store_id: str,
        run_id: str | None = None,
    ) -> None:
        self._state = JobRunState(
            run_id=run_id or str(uuid4()),
            job_id=job_id,
            store_id=store_id,
        )
        self._agent_runs: dict[str, AgentRunRecord] = {}
        self._actions: dict[str, ActionRecord] = {}

    @property
    def run_id(self) -> str:
        return self._state.run_id

    @property
    def state(self) -> JobRunState:
        return self._state

    def set_tasks(self, tasks: list[Task]) -> None:
        self._state.tasks = tasks

    def get_task_id_for_node(self, node_id: str) -> str | None:
        for task in self._state.tasks:
            if task.node_id == node_id:
                return task.task_id
        return None

    def start_agent_run(
        self,
        stage: str = "",
        task_id: str | None = None,
        agent_run_id: str | None = None,
    ) -> AgentRunRecord:
        record = AgentRunRecord(
            agent_run_id=agent_run_id or str(uuid4()),
            job_run_id=self._state.run_id,
            task_id=task_id,
            stage=stage,
            status=TaskStatus.RUNNING,
        )
        self._agent_runs[record.agent_run_id] = record
        self._state.agent_runs.append(record)
        return record

    def complete_agent_run(self, agent_run_id: str) -> None:
        record = self._agent_runs.get(agent_run_id)
        if record is not None:
            record.status = TaskStatus.COMPLETED

    def fail_agent_run(self, agent_run_id: str) -> None:
        record = self._agent_runs.get(agent_run_id)
        if record is not None:
            record.status = TaskStatus.FAILED

    def start_action(
        self,
        agent_run_id: str,
        tool_name: str,
        args: dict[str, Any] | None = None,
        action_id: str | None = None,
    ) -> ActionRecord:
        record = ActionRecord(
            action_id=action_id or str(uuid4()),
            agent_run_id=agent_run_id,
            tool_name=tool_name,
            action_title=build_action_title(tool_name, args),
            action_state=ActionState.RUNNING,
        )
        self._actions[record.action_id] = record
        self._state.actions.append(record)
        agent_run = self._agent_runs.get(agent_run_id)
        if agent_run is not None:
            agent_run.actions.append(record)
        return record

    def complete_action(self, action_id: str) -> None:
        record = self._actions.get(action_id)
        if record is not None:
            record.action_state = ActionState.COMPLETED

    def fail_action(self, action_id: str, error: str | None = None) -> None:
        record = self._actions.get(action_id)
        if record is not None:
            record.action_state = ActionState.FAILED
            record.error = error

    def complete(self) -> None:
        self._state.status = TaskStatus.COMPLETED

    def fail(self) -> None:
        self._state.status = TaskStatus.FAILED


def get_current_run_tracker() -> RunTracker | None:
    return _CURRENT_RUN_TRACKER.get()


def get_current_task_id() -> str | None:
    return _CURRENT_TASK_ID.get()


def get_current_stage() -> str:
    return _CURRENT_STAGE.get()


@contextmanager
def run_tracker_context(tracker: RunTracker) -> Iterator[RunTracker]:
    token = _CURRENT_RUN_TRACKER.set(tracker)
    try:
        yield tracker
    finally:
        _CURRENT_RUN_TRACKER.reset(token)


@contextmanager
def task_execution_context(task_id: str | None) -> Iterator[None]:
    token = _CURRENT_TASK_ID.set(task_id)
    try:
        yield
    finally:
        _CURRENT_TASK_ID.reset(token)


@contextmanager
def stage_execution_context(stage: str) -> Iterator[None]:
    token = _CURRENT_STAGE.set(stage)
    try:
        yield
    finally:
        _CURRENT_STAGE.reset(token)
