import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

from src.mcp.client import MCPClientManager
from src.mcp.server import MCPServer
from src.services.command_execution import CommandExecutionError, CommandExecutionResult
from src.tools.base import ToolCallResult
from src.tools.create_file_or_folder import CreateFileOrFolderTool
from src.tools.create_zip import CreateZipTool
from src.tools.enums import ToolName
from src.tools.get_dir_tree import GetDirTreeTool
from src.tools.read_file import ReadFileTool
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
        tool = ReadFileTool(command_manager=self.mock_manager)
        with self.assertRaises(ValueError):
            await tool(path="../secret.txt", store_id="store-1")
        with self.assertRaises(ValueError):
            await tool(path="/etc/passwd", store_id="store-1")
        with self.assertRaises(ValueError):
            await tool(path=".", store_id="store-1")
        self.mock_manager.execute.assert_not_called()

    async def test_create_directory_and_file(self) -> None:
        tool = CreateFileOrFolderTool(command_manager=self.mock_manager)

        dir_res = await tool(
            path="src/components",
            store_id="store-1",
            is_directory=True,
            cwd="repository",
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
            store_id="store-1",
            content="export const x = 1;",
            overwrite=False,
            cwd="repository",
        )
        self.assertEqual(file_res, ToolCallResult(result="Created file: src/index.ts"))
        called_cmd = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertEqual(called_cmd[0], "bash")
        self.assertEqual(called_cmd[4], "src/index.ts")
        self.assertEqual(called_cmd[5], "export const x = 1;")

    async def test_remove_file_and_recursive_dir(self) -> None:
        tool = RemoveFileTool(command_manager=self.mock_manager)
        res = await tool(path="src/old.ts", store_id="store-1", recursive=False)
        self.assertEqual(res, ToolCallResult(result="Removed: src/old.ts"))
        called_cmd = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertIn("rm -f", called_cmd[2])

        res_rec = await tool(path="src/old_dir", store_id="store-1", recursive=True)
        self.assertEqual(res_rec, ToolCallResult(result="Removed: src/old_dir"))
        called_cmd_rec = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertIn("rm -rf", called_cmd_rec[2])

    async def test_read_file_and_line_slice(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=0, stdout="line1\nline2\n", stderr="")
        )
        tool = ReadFileTool(command_manager=self.mock_manager)

        out = await tool(path="README.md", store_id="store-1", start_line=1, end_line=2)
        self.assertEqual(out, ToolCallResult(result="line1\nline2\n"))
        called_cmd = self.mock_manager.execute.await_args.kwargs["command"]
        self.assertIn("sed -n \"1,2p\"", called_cmd[2])

        with self.assertRaises(ValueError):
            await tool(path="README.md", store_id="store-1", start_line=5, end_line=2)

    async def test_update_file_patch_and_content(self) -> None:
        tool = UpdateFileTool(command_manager=self.mock_manager)

        res = await tool(
            path="src/app.ts",
            store_id="store-1",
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
            store_id="store-1",
            content="const b = 3;",
        )
        self.assertEqual(res_full, ToolCallResult(result="Updated file: src/app.ts"))

        with self.assertRaises(ValueError):
            await tool(path="src/app.ts", store_id="store-1")

    async def test_get_dir_tree_flags_and_description(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=0, stdout=".\n└── src\n", stderr="")
        )
        tool = GetDirTreeTool(command_manager=self.mock_manager)
        self.assertIn("max_depth", tool.description)
        self.assertIn("token", tool.description.lower())

        out = await tool(
            store_id="store-1",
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
                "node_modules|.git",
                "repository",
            ],
            cwd=None,
            store_id="store-1",
        )

    async def test_search_files(self) -> None:
        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(
                exit_code=0, stdout="src/a.ts\nsrc/b.ts\n", stderr=""
            )
        )
        tool = SearchFilesTool(command_manager=self.mock_manager)
        out = await tool(
            pattern="*.ts",
            store_id="store-1",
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
                ")",
                "-prune",
                "-o",
                "-type",
                "f",
                "-iname",
                "*.ts",
                "-print",
            ],
            cwd=None,
            store_id="store-1",
        )

    async def test_search_content_matches_no_match_and_error(self) -> None:
        tool = SearchContentTool(command_manager=self.mock_manager)

        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(
                exit_code=0, stdout="src/a.ts:1:hello\n", stderr=""
            )
        )
        out = await tool(
            query="hello",
            store_id="store-1",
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
                "-rn",
                "-m",
                "50",
                "-F",
                "-i",
                "--include=*.ts",
                "--exclude-dir=node_modules",
                "--",
                "hello",
                "src",
            ],
            cwd=None,
            store_id="store-1",
        )

        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=1, stdout="", stderr="")
        )
        no_match = await tool(query="missing", store_id="store-1")
        self.assertEqual(no_match, ToolCallResult(result="No matches found."))

        self.mock_manager.execute = AsyncMock(
            return_value=CommandExecutionResult(exit_code=2, stdout="", stderr="grep: invalid")
        )
        with self.assertRaises(CommandExecutionError):
            await tool(query="bad", store_id="store-1")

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
            for param_name, param_schema in props.items():
                self.assertIn(
                    "description",
                    param_schema,
                    f"Missing description for {tool.name}.{param_name}",
                )


if __name__ == "__main__":
    unittest.main()
