from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any
from uuid import uuid4

from src.agent_manager.event_streamer import EventStreamer
from src.agent_manager.schemas import (
    ActionLog,
    ActionRecord,
    ActionState,
    AgentRunRecord,
    JobRunState,
    QuestionItem,
    Task,
    TaskEventItem,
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
    ToolName.READ_FILES.value: "Read files",
    ToolName.UPDATE_FILE.value: "Update file",
    ToolName.GET_DIR_TREE.value: "Get directory tree",
    ToolName.SEARCH_FILES.value: "Search files",
    ToolName.SEARCH_CONTENT.value: "Search content",
    ToolName.EXECUTE_PYTHON.value: "Execute Python",
    ToolName.GET_API_DOCS.value: "Read API docs",
    ToolName.GET_STORE_DETAILS.value: "Read store details",
    "ask_questions": "Ask user questions",
}

_PRIMARY_ARG_KEYS: tuple[str, ...] = (
    "path",
    "paths",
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
        event_streamer: EventStreamer | None = None,
    ) -> None:
        self._state = JobRunState(
            run_id=run_id or str(uuid4()),
            job_id=job_id,
            store_id=store_id,
        )
        self._event_streamer: EventStreamer | None = event_streamer
        self._agent_runs: dict[str, AgentRunRecord] = {}
        self._actions: dict[str, ActionRecord] = {}
        self._action_logs: dict[str, ActionLog] = {}
        self._task_action_logs: dict[str, list[ActionLog]] = {}

    @property
    def run_id(self) -> str:
        return self._state.run_id

    @property
    def job_id(self) -> str:
        return self._state.job_id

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
        action_log = ActionLog(
            action_id=record.action_id,
            action_state=record.action_state,
            action_title=record.action_title,
            tool_name=record.tool_name,
            agent_id=agent_run_id,
            task_id=agent_run.task_id if agent_run is not None else None,
            stage=agent_run.stage if agent_run is not None else "",
            error=record.error,
        )
        self._action_logs[record.action_id] = action_log
        if agent_run is not None and agent_run.task_id is not None:
            self._task_action_logs.setdefault(agent_run.task_id, []).append(action_log)
        return record

    def complete_action(self, action_id: str) -> None:
        record = self._actions.get(action_id)
        if record is not None:
            record.action_state = ActionState.COMPLETED
        action_log = self._action_logs.get(action_id)
        if action_log is not None:
            action_log.action_state = ActionState.COMPLETED

    def fail_action(self, action_id: str, error: str | None = None) -> None:
        record = self._actions.get(action_id)
        if record is not None:
            record.action_state = ActionState.FAILED
            record.error = error
        action_log = self._action_logs.get(action_id)
        if action_log is not None:
            action_log.action_state = ActionState.FAILED
            action_log.error = error

    def complete(self) -> None:
        self._state.status = TaskStatus.COMPLETED

    def fail(self) -> None:
        self._state.status = TaskStatus.FAILED

    def get_task_action_logs(self, task_id: str) -> list[ActionLog]:
        return list(self._task_action_logs.get(task_id, []))

    def _build_task_event_items(self) -> list[TaskEventItem]:
        return [
            TaskEventItem(
                id=task.task_id,
                name=task.name,
                state=task.status,
                action_log=[
                    log.model_copy()
                    for log in self._task_action_logs.get(task.task_id, [])
                ],
            )
            for task in self._state.tasks
        ]

    async def emit_task_event(
        self,
        task_id: str | None = None,
        agent_id: str | None = None,
    ) -> None:
        if self._event_streamer is None:
            return
        await self._event_streamer.emit_task_event(
            job_id=self._state.job_id,
            task_list=self._build_task_event_items(),
            task_id=task_id,
            agent_id=agent_id,
        )

    async def emit_action_update(self, action_id: str) -> None:
        if self._event_streamer is None:
            return
        action_log = self._action_logs.get(action_id)
        if action_log is None:
            return
        if action_log.task_id is not None:
            await self._event_streamer.emit_task_event(
                job_id=self._state.job_id,
                task_list=self._build_task_event_items(),
                task_id=action_log.task_id,
                agent_id=action_log.agent_id or None,
            )
        else:
            await self._event_streamer.emit_action_event(
                job_id=self._state.job_id,
                action_log=action_log.model_copy(),
                agent_id=action_log.agent_id,
                stage=action_log.stage,
            )

        if action_log.action_state == ActionState.FAILED:
            await self.emit_error_event(
                error=action_log.error or f"Action '{action_log.action_title}' failed",
                task_id=action_log.task_id,
                agent_id=action_log.agent_id or None,
                action_id=action_log.action_id,
                stage=action_log.stage,
            )

    async def emit_message(
        self,
        message: str,
        stage: str = "",
        agent_id: str | None = None,
    ) -> None:
        if self._event_streamer is None:
            return
        await self._event_streamer.emit_message_event(
            job_id=self._state.job_id,
            message=message,
            stage=stage,
            agent_id=agent_id,
        )

    async def emit_questionnaire_event(
        self,
        questions: list[QuestionItem],
        timeout_seconds: float,
        stage: str = "planner",
        agent_id: str | None = None,
    ) -> None:
        if self._event_streamer is None:
            return
        await self._event_streamer.emit_questionnaire_event(
            job_id=self._state.job_id,
            questions=questions,
            timeout_seconds=timeout_seconds,
            stage=stage,
            agent_id=agent_id,
        )

    async def emit_usage_event(
        self,
        input_tokens: int,
        output_tokens: int,
        total_tokens: int,
    ) -> None:
        if self._event_streamer is None:
            return
        await self._event_streamer.emit_usage_event(
            job_id=self._state.job_id,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            total_tokens=total_tokens,
        )

    async def emit_end_event(
        self,
        status: TaskStatus = TaskStatus.COMPLETED,
        message: str = "",
    ) -> None:
        if self._event_streamer is None:
            return
        await self._event_streamer.emit_end_event(
            job_id=self._state.job_id,
            store_id=self._state.store_id,
            run_id=self._state.run_id,
            status=status,
            message=message,
        )

    async def emit_error_event(
        self,
        error: str,
        task_id: str | None = None,
        agent_id: str | None = None,
        action_id: str | None = None,
        stage: str = "",
    ) -> None:
        if self._event_streamer is None:
            return
        await self._event_streamer.emit_error_event(
            job_id=self._state.job_id,
            error=error,
            run_id=self._state.run_id,
            task_id=task_id,
            agent_id=agent_id,
            action_id=action_id,
            stage=stage,
        )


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
