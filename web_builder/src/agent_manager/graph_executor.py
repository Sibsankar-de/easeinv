from typing import Any

from src.agent_manager.schemas import (
    WORKER_STATEMENT_STATE_KEY,
    GraphExecutionResult,
    PlanResult,
    Task,
    TaskStatus,
)
from src.utils.logger import get_logger

logger = get_logger(__name__)


class GraphExecutionError(Exception):
    pass


class GraphExecutor:
    async def execute(
        self,
        plan_result: PlanResult,
        initial_state: dict[str, Any] | None = None,
        store_id: str = "",
    ) -> GraphExecutionResult:
        if plan_result.graph is None:
            raise GraphExecutionError("Cannot execute workflow: graph is None.")

        compiled_graph = plan_result.graph.compile()
        task_map: dict[str, Task] = {
            task.task_id: task for task in plan_result.task_list
        }
        accumulated_state: dict[str, Any] = dict(initial_state) if initial_state else {}
        worker_statements: list[str] = []

        logger.info(
            f"Starting graph execution for store '{store_id}' "
            f"with {len(plan_result.task_list)} task(s)"
        )

        try:
            async for chunk in compiled_graph.astream(
                accumulated_state, stream_mode="updates"
            ):
                if not isinstance(chunk, dict):
                    continue
                for node_id, state_update in chunk.items():
                    if isinstance(state_update, dict):
                        update_copy = dict(state_update)
                        statement = update_copy.pop(WORKER_STATEMENT_STATE_KEY, None)
                        if isinstance(statement, str) and statement.strip():
                            worker_statements.append(statement.strip())
                        accumulated_state.update(update_copy)
                    task = task_map.get(node_id)
                    if task is not None:
                        task.status = TaskStatus.COMPLETED
                        task.completed = True
                    logger.info(
                        f"Completed graph node '{node_id}' for store '{store_id}'"
                    )
        except Exception as error:
            raise GraphExecutionError(
                f"Graph execution failed for store '{store_id}': {error}"
            ) from error

        completed_count = sum(1 for t in plan_result.task_list if t.completed)
        logger.info(
            f"Graph execution finished for store '{store_id}'. "
            f"Completed {completed_count}/{len(plan_result.task_list)} task(s)"
        )
        return GraphExecutionResult(
            final_state=accumulated_state,
            task_list=plan_result.task_list,
            worker_statements=worker_statements,
        )
