import unittest
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

from langchain_core.messages import (
    AIMessage,
    HumanMessage,
    ToolMessage,
    messages_from_dict,
    messages_to_dict,
)
from pydantic import BaseModel

from src.agent_manager.tracking import get_current_run_tracker
from src.llm.agent_session import AgentSession, agent_session_context
from src.llm.context_compactor import compact_tool_results
from src.llm.file_coverage import find_unsafe_overwrite
from src.llm.openrouter import OpenRouterLLM
from src.llm.tool_call_guard import ToolCallGuard
from src.schemas.job import JobPausedError
from src.settings import Settings
from src.tools.base import BaseTool, FileRange, ToolCallResult
from src.tools.enums import ToolName


class _Output(BaseModel):
    done: bool = True


class _RecordingTool(BaseTool):
    description = "Test tool"

    def __init__(self, name: ToolName, result: str = "content") -> None:
        self.name = name
        self.result = result
        self.file_ranges: list[FileRange] = []
        self.error: Exception | None = None
        self.calls: list[str] = []

    async def __call__(self, path: str, content: str | None = None) -> ToolCallResult:
        if self.error is not None:
            raise self.error
        self.calls.append(path)
        return ToolCallResult(result=self.result, file_ranges=self.file_ranges)


def _call(name: ToolName, path: str = "a.ts", call_id: str = "c") -> AIMessage:
    return AIMessage(
        content="", tool_calls=[{"name": name.value, "args": {"path": path}, "id": call_id}]
    )


class TestAgentLoop(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.assertIsNone(get_current_run_tracker())
        self.llm = OpenRouterLLM(
            Settings(OPENROUTER_API_KEY="k", OPENROUTER_MODEL="m", AGENT_MAX_ITERATIONS=24)
        )
        self.model = MagicMock()
        self.structured = AsyncMock(return_value=_Output())
        chat = MagicMock()
        chat.bind_tools.return_value = self.model
        chat.with_structured_output.return_value.ainvoke = self.structured
        self.enterContext(patch.object(self.llm, "get_chat_model", return_value=chat))
        self.read = _RecordingTool(ToolName.READ_FILE)
        self.write = _RecordingTool(ToolName.UPDATE_FILE)

    async def _run(self, responses: Any, session: AgentSession | None = None) -> _Output:
        self.model.ainvoke = AsyncMock(side_effect=responses)
        with agent_session_context(session or AgentSession("s")):
            return await self.llm.invoke_loop(
                messages=[HumanMessage(content="go")],
                tools=[self.read, self.write],
                output_schema=_Output,
            )

    async def test_repeated_read_runs_again_only_after_a_change(self) -> None:
        await self._run(
            [
                _call(ToolName.READ_FILE),
                _call(ToolName.READ_FILE),
                _call(ToolName.UPDATE_FILE),
                _call(ToolName.READ_FILE),
                AIMessage(content="done"),
            ]
        )
        self.assertEqual(self.read.calls, ["a.ts", "a.ts"])

    async def test_agent_that_only_repeats_itself_is_stopped(self) -> None:
        await self._run(_call(ToolName.READ_FILE) for _ in range(100))
        self.assertEqual(self.model.ainvoke.await_count, 4)
        self.assertIn("cannot use more tools", self.structured.call_args.args[0][-1].content)

    async def test_step_limit_warns_and_then_forces_the_output(self) -> None:
        session = AgentSession("s")
        result = await self._run(
            (_call(ToolName.READ_FILE, f"{i}.ts") for i in range(100)), session
        )
        self.assertEqual(result, _Output())
        self.assertEqual(self.model.ainvoke.await_count, 24)
        warnings = [
            m for m in session.messages[1:] if isinstance(m, HumanMessage)
        ]
        self.assertEqual(len(warnings), 1)
        self.assertIn("Only 3 steps are left", warnings[0].content)

    async def test_failed_loop_continues_from_the_last_finished_step(self) -> None:
        session = AgentSession("s")
        with self.assertRaises(ConnectionError):
            await self._run([_call(ToolName.READ_FILE), ConnectionError("down")], session)
        self.assertEqual(len(session.messages), 3)

        await self._run([AIMessage(content="done")], session)
        self.assertEqual(self.read.calls, ["a.ts"])

    async def test_failed_final_output_does_not_run_the_loop_again(self) -> None:
        session = AgentSession("s")
        self.structured.side_effect = [ValueError("bad json"), _Output()]
        with self.assertRaises(ValueError):
            await self._run([AIMessage(content="done")], session)
        await self._run([], session)
        self.model.ainvoke.assert_not_awaited()

    async def test_malformed_tool_call_is_answered_instead_of_ending_the_loop(self) -> None:
        broken = AIMessage(
            content="",
            invalid_tool_calls=[
                {"name": "read_file", "args": "{", "id": "x", "error": None}
            ],
        )
        session = AgentSession("s")
        await self._run([broken, AIMessage(content="done")], session)
        self.assertIsInstance(session.messages[2], ToolMessage)
        self.assertEqual(self.model.ainvoke.await_count, 2)

    async def test_paused_step_continues_with_its_unanswered_calls(self) -> None:
        step = AIMessage(
            content="",
            tool_calls=[
                {"name": "read_file", "args": {"path": "a.ts"}, "id": "1"},
                {"name": "update_file", "args": {"path": "b.ts"}, "id": "2"},
                {"name": "read_file", "args": {"path": "c.ts"}, "id": "3"},
            ],
        )
        session = AgentSession("s")
        with patch.object(self.write, "error", JobPausedError(MagicMock(job_id="j"))):
            with self.assertRaises(JobPausedError):
                await self._run([step], session)
        self.assertEqual(len(session.messages), 3)

        await self._run([AIMessage(content="done")], session)
        self.assertEqual(self.read.calls, ["a.ts", "c.ts"])
        self.assertEqual(self.write.calls, ["b.ts"])
        self.assertEqual(
            [m.tool_call_id for m in session.messages if isinstance(m, ToolMessage)],
            ["1", "2", "3"],
        )

    async def test_partly_read_file_is_not_overwritten(self) -> None:
        overwrite = AIMessage(
            content="",
            tool_calls=[
                {"name": "update_file", "args": {"path": "a.ts", "content": "n"}, "id": "c"}
            ],
        )
        self.read.file_ranges = [FileRange(path="a.ts", first=1, last=5, total=9)]
        session = AgentSession("s")
        await self._run(
            [_call(ToolName.READ_FILE), overwrite, AIMessage(content="done")], session
        )
        self.assertEqual(self.write.calls, [])
        self.assertIn("only a part of a.ts (9 lines)", session.messages[4].content)

    async def test_long_results_are_cut(self) -> None:
        self.read.result = "x" * 100_000
        session = AgentSession("s")
        await self._run([_call(ToolName.READ_FILE), AIMessage(content="done")], session)
        self.assertLess(len(session.messages[2].content), 31_000)
        self.assertIn("of 100000 characters", session.messages[2].content)


class TestContextCompactor(unittest.TestCase):
    def test_clears_old_results_but_keeps_recent_ones_and_answers(self) -> None:
        def result(name: str, size: int) -> ToolMessage:
            return ToolMessage(content="x" * size, tool_call_id="c", name=name)

        messages: list[Any] = [
            result("ask_questions", 1_000),
            *(result("read_file", 20_000) for _ in range(5)),
        ]
        self.assertTrue(compact_tool_results(messages))
        sizes = [len(message.content) for message in messages]
        self.assertEqual(sizes[0], 1_000)
        self.assertEqual(sizes[-1], 20_000)
        self.assertTrue(all(size < 100 for size in sizes[1:-1]))
        self.assertFalse(compact_tool_results(messages))


class TestToolCallGuard(unittest.TestCase):
    def test_other_tools_may_repeat_a_few_times(self) -> None:
        guard = ToolCallGuard()
        args = {"code": "check()"}
        for _ in range(3):
            self.assertIsNone(guard.check("execute_python", args))
            guard.record("execute_python", args, True)
        self.assertIsNotNone(guard.check("execute_python", args))
        guard.record("update_file", {"path": "a"}, True)
        self.assertIsNone(guard.check("execute_python", args))

    def test_same_successful_edit_is_limited(self) -> None:
        guard = ToolCallGuard()
        args = {"path": "a", "content": "x"}
        for _ in range(3):
            self.assertIsNone(guard.check("update_file", args))
            guard.record("update_file", args, True)
        self.assertIsNotNone(guard.check("update_file", args))
        self.assertIsNone(guard.check("update_file", {"path": "b", "content": "x"}))


class TestUnsafeOverwrite(unittest.TestCase):
    ARGS = {"path": "src/a.ts", "content": "new"}

    @staticmethod
    def _read(first: int, last: int, path: str = "src/a.ts") -> ToolMessage:
        return ToolMessage(
            content="x" * 90_000, tool_call_id="c", name="read_file",
            artifact=[{"path": path, "first": first, "last": last, "total": 100}],
        )

    def _check(self, *messages: ToolMessage, args: dict[str, Any] | None = None) -> str | None:
        return find_unsafe_overwrite("update_file", args or self.ARGS, messages)

    def test_refused_only_while_lines_are_missing(self) -> None:
        self.assertIsNone(self._check())
        self.assertIsNone(self._check(self._read(1, 50, "src/b.ts")))
        self.assertIn("100 lines", self._check(self._read(1, 50)) or "")
        self.assertIsNotNone(self._check(self._read(1, 50), self._read(60, 100)))
        self.assertIsNone(self._check(self._read(51, 100), self._read(1, 50)))
        self.assertIsNone(
            self._check(self._read(1, 50), args={"path": "src/a.ts", "old_text": "a", "new_text": "b"})
        )
        self.assertIsNotNone(
            self._check(self._read(1, 50), args={"path": "a.ts", "cwd": "src", "content": "n"})
        )

    def test_cleared_and_restored_reads_count_as_unseen(self) -> None:
        messages: list[Any] = [self._read(1, 100), self._read(1, 100, "src/b.ts")]
        self.assertIsNone(self._check(*messages))
        compact_tool_results(messages)
        restored = messages_from_dict(messages_to_dict(messages))
        self.assertIsNotNone(self._check(*restored))
