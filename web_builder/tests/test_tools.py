import json
import tempfile
from typing import Any
import unittest
import zipfile
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
from langchain_core.messages import AIMessage, HumanMessage

from src.llm.openrouter import OpenRouterLLM
from src.mcp.client import MCPClientManager
from src.mcp.registry import get_agent_tools
from src.mcp.server import MCPServer
from src.services.command_execution import CommandExecutionError, CommandExecutionResult
from src.services.easeinv_client import EaseinvApiError, EaseinvClient
from src.settings import Settings
from src.tools.base import MAX_TOOL_RESULT_CHARS, ToolCallResult
from src.tools.command_base import store_execution_context
from src.tools.create_file_or_folder import CreateFileOrFolderTool
from src.tools.create_zip import CreateZipTool
from src.tools.enums import ToolName
from src.tools.execute_python import ExecutePythonTool
from src.tools.get_api_docs import GetApiDocsTool
from src.tools.get_dir_tree import GetDirTreeTool
from src.tools.get_store_details import GetStoreDetailsTool
from src.tools.read_file import ReadFileTool
from src.tools.read_files import ReadFilesTool
from src.tools.remove_file import RemoveFileTool
from src.tools.search_content import SearchContentTool
from src.tools.search_files import SearchFilesTool
from src.tools.update_file import UpdateFileTool
from src.tools.web_fetch import WebFetchTool
from src.tools.web_search import WebSearchTool


class TestCreateZipTool(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.base_path = Path(self.temp_dir.name)
        self.tool = CreateZipTool()

    async def asyncTearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_tool_metadata(self) -> None:
        self.assertEqual(self.tool.name, ToolName.CREATE_ZIP)
        self.assertEqual(self.tool.name.value, "create_zip")
        self.assertTrue(len(self.tool.description) > 0)

    async def test_create_zip_success(self) -> None:
        source_dir = self.base_path / "source"
        source_dir.mkdir()
        (source_dir / "index.js").write_text("console.log('hello');")

        sub_dir = source_dir / "sub"
        sub_dir.mkdir()
        (sub_dir / "styles.css").write_text("body { margin: 0; }")

        output_zip = self.base_path / "output" / "archive.zip"

        result = await self.tool(source_dir=source_dir, output_zip=output_zip)

        self.assertEqual(result, ToolCallResult(result=str(output_zip.resolve())))
        self.assertTrue(output_zip.exists())

        with zipfile.ZipFile(output_zip, "r") as archive:
            names = archive.namelist()
            self.assertIn("index.js", names)
            self.assertIn("sub/styles.css", names)
            self.assertEqual(archive.read("index.js").decode("utf-8"), "console.log('hello');")

    async def test_create_zip_nonexistent_source_raises(self) -> None:
        nonexistent = self.base_path / "does_not_exist"
        output_zip = self.base_path / "archive.zip"

        with self.assertRaises(FileNotFoundError) as ctx:
            await self.tool(source_dir=nonexistent, output_zip=output_zip)
        self.assertIn("Source directory does not exist", str(ctx.exception))


class TestCommandBackedTools(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.mock_manager = MagicMock()
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=0, stdout="", stderr="")
        )

    async def test_path_validation_rejects_traversal_and_absolute(self) -> None:
        tool = ReadFileTool(command_manager=self.mock_manager, store_id="store-1")
        with self.assertRaises(ValueError):
            await tool(path="../secret.txt")
        with self.assertRaises(ValueError):
            await tool(path="/etc/passwd")
        with self.assertRaises(ValueError):
            await tool(path=".")
        self.mock_manager.execute.assert_not_called()

    async def test_create_directory_and_file(self) -> None:
        tool = CreateFileOrFolderTool(
            command_manager=self.mock_manager, store_id="store-1"
        )

        dir_res = await tool(
            path="src/components",
            is_directory=True,
        )
        self.assertEqual(
            dir_res, ToolCallResult(result="Created directory: src/components")
        )
        self.mock_manager.execute.assert_awaited_with(
            command=["mkdir", "-p", "--", "src/components"],
            cwd="repository",
            store_id="store-1",
        )

        file_res = await tool(
            path="src/index.ts",
            content="export const x = 1;",
            overwrite=False,
        )
        self.assertEqual(file_res.result, "Created file: src/index.ts")
        called_cmd = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertEqual(called_cmd[0], "bash")
        self.assertEqual(called_cmd[4], "src/index.ts")
        self.assertEqual(called_cmd[5], "export const x = 1;")

    async def test_remove_file_and_recursive_dir(self) -> None:
        tool = RemoveFileTool(command_manager=self.mock_manager, store_id="store-1")
        res = await tool(path="src/old.ts", recursive=False)
        self.assertEqual(res, ToolCallResult(result="Removed: src/old.ts"))
        called_cmd = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertIn("rm -f", called_cmd[2])

        res_rec = await tool(path="src/old_dir", recursive=True)
        self.assertEqual(res_rec, ToolCallResult(result="Removed: src/old_dir"))
        called_cmd_rec = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertIn("rm -rf", called_cmd_rec[2])

    async def test_read_file_and_line_slice(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=0, stdout="line1\nline2\nline3\n", stderr="")
        )
        tool = ReadFileTool(command_manager=self.mock_manager, store_id="store-1")

        out = await tool(path="README.md", start_line=1, end_line=2)
        self.assertEqual(out.result, "line1\nline2\n\n[Lines 1-2 of 3.]")
        self.assertEqual((await tool(path="README.md")).result, "line1\nline2\nline3\n")
        with self.assertRaisesRegex(ValueError, "only 3 lines"):
            await tool(path="README.md", start_line=4)

        with self.assertRaises(ValueError):
            await tool(path="README.md", start_line=5, end_line=2)

    async def test_update_file_patch_and_content(self) -> None:
        tool = UpdateFileTool(command_manager=self.mock_manager, store_id="store-1")

        res = await tool(
            path="src/app.ts",
            old_text="const a = 1;",
            new_text="const a = 2;",
            replace_all=False,
        )
        self.assertEqual(res, ToolCallResult(result="Updated file: src/app.ts"))
        called_cmd = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertEqual(called_cmd[0], "node")
        self.assertEqual(called_cmd[3], "src/app.ts")
        self.assertEqual(called_cmd[4], "const a = 1;")
        self.assertEqual(called_cmd[5], "const a = 2;")
        self.assertEqual(called_cmd[6], "0")

        res_full = await tool(
            path="src/app.ts",
            content="const b = 3;",
        )
        self.assertEqual(res_full.result, "Updated file: src/app.ts")

        with self.assertRaises(ValueError):
            await tool(path="src/app.ts")

    async def test_get_dir_tree_flags_and_description(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=0, stdout=".\n└── src\n", stderr="")
        )
        tool = GetDirTreeTool(command_manager=self.mock_manager, store_id="store-1")
        self.assertIn("max_depth", tool.description)
        self.assertIn("token", tool.description.lower())

        out = await tool(
            path="repository",
            max_depth=2,
            show_hidden=True,
            dirs_only=True,
            exclude_patterns=["node_modules", ".git"],
        )
        self.assertIsInstance(out, ToolCallResult)
        self.assertIn("src", out.result)
        self.mock_manager.execute.assert_awaited_with(
            command=[
                "tree",
                "--dirsfirst",
                "-a",
                "-d",
                "-L",
                "2",
                "-I",
                "node_modules|.git|.next",
                "repository",
            ],
            cwd="repository",
            store_id="store-1",
        )

    async def test_search_files(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(
                exit_code=0, stdout="src/a.ts\nsrc/b.ts\n", stderr=""
            )
        )
        tool = SearchFilesTool(command_manager=self.mock_manager, store_id="store-1")
        out = await tool(
            pattern="*.ts",
            path="src",
            entry_type="f",
            max_depth=3,
            exclude_dirs=["node_modules", ".git"],
            case_insensitive=True,
        )
        self.assertEqual(out, ToolCallResult(result="src/a.ts\nsrc/b.ts"))
        self.mock_manager.execute.assert_awaited_with(
            command=[
                "find",
                "src",
                "-maxdepth",
                "3",
                "(",
                "-name",
                "node_modules",
                "-o",
                "-name",
                ".git",
                "-o",
                "-name",
                ".next",
                ")",
                "-prune",
                "-o",
                "-type",
                "f",
                "-iname",
                "*.ts",
                "-print",
            ],
            cwd="repository",
            store_id="store-1",
        )

    async def test_search_content_matches_no_match_and_error(self) -> None:
        tool = SearchContentTool(command_manager=self.mock_manager, store_id="store-1")

        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(
                exit_code=0, stdout="src/a.ts:1:hello\n", stderr=""
            )
        )
        out = await tool(
            query="hello",
            path="src",
            is_regex=False,
            case_insensitive=True,
            include_glob="*.ts",
            exclude_dirs=["node_modules"],
            max_results=50,
        )
        self.assertEqual(out, ToolCallResult(result="src/a.ts:1:hello"))
        self.mock_manager.execute.assert_awaited_with(
            command=[
                "grep",
                "-rnI",
                "-m",
                "50",
                "-F",
                "-i",
                "--include=*.ts",
                "--exclude-dir=node_modules",
                "--exclude-dir=.git",
                "--exclude-dir=.next",
                "--exclude=package-lock.json",
                "--exclude=*.tsbuildinfo",
                "--",
                "hello",
                "src",
            ],
            cwd="repository",
            store_id="store-1",
        )

        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=1, stdout="", stderr="")
        )
        no_match = await tool(query="missing")
        self.assertEqual(no_match, ToolCallResult(result="No matches found."))

        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=2, stdout="", stderr="grep: invalid")
        )
        with self.assertRaises(CommandExecutionError):
            await tool(query="bad")

    async def test_execute_python_inline_code(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(
                exit_code=0, stdout="hello world\n", stderr=""
            )
        )
        tool = ExecutePythonTool(command_manager=self.mock_manager, store_id="store-1")
        self.assertEqual(tool.name, ToolName.EXECUTE_PYTHON)

        out_ok = await tool(
            code="import sys; print(sys.argv[1])",
            cli_args=["hello"],
        )
        self.assertEqual(
            out_ok,
            ToolCallResult(
                result={"exit_code": 0, "stdout": "hello world\n", "stderr": ""}
            ),
        )
        self.mock_manager.execute.assert_awaited_with(
            command=["python3", "-c", "import sys; print(sys.argv[1])", "hello"],
            cwd="repository",
            store_id="store-1",
        )

        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(
                exit_code=1, stdout="", stderr="ZeroDivisionError"
            )
        )
        out_err = await tool(
            code="print(1 / 0)",
        )
        self.assertEqual(
            out_err,
            ToolCallResult(
                result={"exit_code": 1, "stdout": "", "stderr": "ZeroDivisionError"}
            ),
        )
        self.mock_manager.execute.assert_awaited_with(
            command=["python3", "-c", "print(1 / 0)"],
            cwd="repository",
            store_id="store-1",
        )

        with self.assertRaises(ValueError):
            await tool(code="   ")

        unbound_tool = ExecutePythonTool(command_manager=self.mock_manager)
        with self.assertRaises(ValueError):
            await unbound_tool(code="print(1)")

    async def test_web_search_and_fetch_return_tool_call_result(self) -> None:
        mock_exa = MagicMock()
        search_response = MagicMock()
        fetch_response = MagicMock()
        mock_exa.search = AsyncMock(return_value=search_response)
        mock_exa.get_contents = AsyncMock(return_value=fetch_response)

        search_tool = WebSearchTool(client=mock_exa)
        search_out = await search_tool(query="easeinv")
        self.assertEqual(
            search_out, ToolCallResult(result={"search_results": search_response})
        )

        fetch_tool = WebFetchTool(client=mock_exa)
        fetch_out = await fetch_tool(urls="https://example.com")
        self.assertEqual(
            fetch_out, ToolCallResult(result={"fetch_results": fetch_response})
        )

    async def test_mcp_server_registers_all_tools(self) -> None:
        server = MCPServer(name="test-mcp")
        manager = MCPClientManager(server=server.get_server())
        async with manager.connect() as client:
            tool_names = await manager.list_tool_names()
            tools = await client.list_tools()
        for expected in ToolName:
            self.assertIn(expected, tool_names)
        for tool in tools:
            props = tool.input_schema.get("properties", {})
            self.assertNotIn(
                "store_id",
                props,
                f"store_id must not be exposed to LLM in {tool.name}",
            )
            for param_name, param_schema in props.items():
                self.assertIn(
                    "description",
                    param_schema,
                    f"Missing description for {tool.name}.{param_name}",
                )

    async def test_invoke_loop_injects_store_id_and_hides_from_llm_schema(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=0, stdout="ok\n", stderr="")
        )
        py_tool = ExecutePythonTool(command_manager=self.mock_manager)
        llm = OpenRouterLLM()

        bound_tools_captured: list[Any] = []
        mock_bound_model = MagicMock()
        mock_bound_model.ainvoke = AsyncMock(
            side_effect=[
                AIMessage(
                    content="",
                    tool_calls=[
                        {
                            "name": "execute_python",
                            "args": {"code": "print('ok')"},
                            "id": "call-1",
                        }
                    ],
                ),
                AIMessage(content="done"),
            ]
        )

        mock_chat_model = MagicMock()

        def _capture_bind_tools(tools: list[Any]) -> MagicMock:
            bound_tools_captured.extend(tools)
            return mock_bound_model

        mock_chat_model.bind_tools.side_effect = _capture_bind_tools

        with patch.object(llm, "get_chat_model", return_value=mock_chat_model):
            res = await llm.invoke_loop(
                messages=[HumanMessage(content="run python")],
                tools=[py_tool],
                store_id="store-injected-123",
            )

        self.assertIsInstance(res, AIMessage)
        self.assertEqual(len(bound_tools_captured), 1)
        llm_schema_props = bound_tools_captured[0].tool_call_schema.model_json_schema()[
            "properties"
        ]
        self.assertNotIn("store_id", llm_schema_props)
        self.assertIn("code", llm_schema_props)
        self.mock_manager.execute.assert_awaited_once_with(
            command=["python3", "-c", "print('ok')"],
            cwd="repository",
            store_id="store-injected-123",
        )

    async def test_read_files_tool_returns_list_of_path_and_content(self) -> None:
        self.mock_manager.execute = AsyncMock(
            side_effect=[
                CommandExecutionResult(exit_code=0, stdout="app code", stderr=""),
                CommandExecutionResult(exit_code=0, stdout='{"name":"store"}', stderr=""),
            ]
        )
        tool = ReadFilesTool(command_manager=self.mock_manager, store_id="store-1")

        out = await tool(paths=["src/app.tsx", "package.json"])

        self.assertEqual(
            out.result,
            [
                {"path": "src/app.tsx", "content": "app code"},
                {"path": "package.json", "content": '{"name":"store"}'},
            ],
        )
        self.assertEqual(self.mock_manager.execute.await_count, 2)

    async def test_long_file_is_cut_at_a_line_and_can_be_continued(self) -> None:
        text = "".join(f'const value{i} = "{i}";\n' for i in range(3_000))
        self.mock_manager.execute.return_value = CommandExecutionResult(
            exit_code=0, stdout=text, stderr=""
        )
        tool = ReadFileTool(command_manager=self.mock_manager, store_id="store-1")

        seen = ""
        start = 1
        while start <= 3_000:
            out = await tool(path="long.ts", start_line=start)
            self.assertLessEqual(len(out.result), MAX_TOOL_RESULT_CHARS)
            last = out.file_ranges[0].last
            if last < 3_000:
                self.assertIn(f"start_line={last + 1}.]", out.result)
            seen += out.result.rsplit("\n[", 1)[0]
            start = last + 1
        self.assertEqual(seen, text)

    async def test_read_files_shares_the_limit_between_files(self) -> None:
        def reply(command: list[str], **_: Any) -> CommandExecutionResult:
            size = {"big.ts": 5_000, "other.ts": 5_000, "small.ts": 3}[command[-1]]
            return CommandExecutionResult(exit_code=0, stdout='a = "b"\n' * size, stderr="")

        self.mock_manager.execute.side_effect = reply
        tool = ReadFilesTool(command_manager=self.mock_manager, store_id="store-1")
        out = await tool(paths=["big.ts", "other.ts", "small.ts"])

        big, other, small = out.result
        self.assertEqual(big["content"], other["content"])
        self.assertGreater(len(big["content"]), 8_000)
        self.assertIn("Continue with read_file", other["note"])
        self.assertEqual(small, {"path": "small.ts", "content": 'a = "b"\n' * 3})
        self.assertLessEqual(
            len(json.dumps(out.result, ensure_ascii=False)), MAX_TOOL_RESULT_CHARS
        )

    async def test_read_files_tool_handles_partial_read_failure(self) -> None:
        self.mock_manager.execute = AsyncMock(
            side_effect=[
                CommandExecutionResult(exit_code=0, stdout="ok", stderr=""),
                CommandExecutionResult(
                    exit_code=1, stdout="", stderr="File does not exist: missing.ts"
                ),
            ]
        )
        tool = ReadFilesTool(command_manager=self.mock_manager, store_id="store-1")

        out = await tool(paths=["src/ok.ts", "missing.ts"])

        self.assertEqual(len(out.result), 2)
        self.assertEqual(out.result[0], {"path": "src/ok.ts", "content": "ok"})
        self.assertEqual(out.result[1]["path"], "missing.ts")
        self.assertEqual(out.result[1]["content"], "")
        self.assertIn("error", out.result[1])

    async def test_read_files_tool_rejects_empty_paths_and_traversal(self) -> None:
        tool = ReadFilesTool(command_manager=self.mock_manager, store_id="store-1")
        with self.assertRaises(ValueError):
            await tool(paths=[])
        with self.assertRaises(ValueError):
            await tool(paths=["../secret.txt"])


class TestGetApiDocsTool(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.tool = GetApiDocsTool()

    def test_tool_metadata(self) -> None:
        self.assertEqual(self.tool.name, ToolName.GET_API_DOCS)
        self.assertEqual(self.tool.name.value, "get_api_docs")
        self.assertIn("api", self.tool.description.lower())

    async def test_returns_requested_sections_with_common_rules(self) -> None:
        out = await self.tool(sections=["products"])
        self.assertIn("/api/v1/inventory/products", out.result)
        self.assertNotIn("/api/v1/orders/verify-coupon", out.result)
        self.assertLess(len(out.result), 15_000)
        self.assertIn("https://api.easeinv.app", out.result)
        self.assertIn("statuscode", out.result)
        self.assertIn("messege", out.result)

    async def test_rejects_unknown_section(self) -> None:
        with self.assertRaisesRegex(ValueError, "Available: store, products"):
            await self.tool(sections=["wishlist"])

    async def test_registered_on_mcp_server(self) -> None:
        server = MCPServer(name="test-api-docs")
        client = MCPClientManager(server=server.get_server())
        async with client.connect():
            names = await client.list_tool_names()
        self.assertIn(ToolName.GET_API_DOCS, names)



class TestGetStoreDetailsTool(unittest.IsolatedAsyncioTestCase):
    def _build_tool(self, details_status: int = 200) -> GetStoreDetailsTool:
        self.requests: list[tuple[str, str, str | None]] = []

        def handler(request: httpx.Request) -> httpx.Response:
            self.requests.append(
                (request.method, request.url.path, request.headers.get("authorization"))
            )
            if details_status >= 400:
                return httpx.Response(details_status, json={"message": "Store is suspended"})
            return httpx.Response(200, json={"data": {"name": "Test store"}})

        return GetStoreDetailsTool(
            EaseinvClient(
                httpx.AsyncClient(transport=httpx.MockTransport(handler)),
                Settings(
                    EASEINV_API_URL="http://localhost:4000/",
                    EASEINV_WORKER_AUTH_TOKEN="worker-token",
                ),
            )
        )

    async def test_reads_details_of_the_bound_store(self) -> None:
        tool = self._build_tool()
        with store_execution_context("store-200"):
            out = await tool()
        self.assertEqual(out.result, {"name": "Test store"})
        self.assertEqual(
            self.requests,
            [("GET", "/backend/api/v1/worker/store/200", "Bearer worker-token")],
        )

    async def test_api_error_raises(self) -> None:
        tool = self._build_tool(details_status=403)
        with store_execution_context("200"):
            with self.assertRaisesRegex(EaseinvApiError, "Store is suspended"):
                await tool()

    async def test_requires_a_bound_store(self) -> None:
        with self.assertRaises(ValueError):
            await self._build_tool()()

    def test_available_to_agents(self) -> None:
        self.assertIn(
            ToolName.GET_STORE_DETAILS, [tool.name for tool in get_agent_tools()]
        )


if __name__ == "__main__":
    unittest.main()
