from typing import Any

from src.agent_manager.schemas import (
    WORKER_STATEMENT_STATE_KEY,
    GraphExecutionResult,
    PlanResult,
    Task,
    TaskStatus,
)
from src.agent_manager.tracking import get_current_run_tracker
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
            task.node_id: task for task in plan_result.task_list
        }
        accumulated_state: dict[str, Any] = dict(initial_state) if initial_state else {}
        worker_statements: list[str] = []
        tracker = get_current_run_tracker()
        run_id = tracker.run_id if tracker is not None else ""

        logger.info(
            f"Starting graph execution for store '{store_id}' "
            f"(run_id={run_id or 'none'}) with {len(plan_result.task_list)} task(s)"
        )

        if plan_result.task_list:
            plan_result.task_list[0].status = TaskStatus.RUNNING
            if tracker is not None:
                await tracker.emit_task_event(task_id=plan_result.task_list[0].task_id)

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
                    for pending_task in plan_result.task_list:
                        if pending_task.status == TaskStatus.PENDING:
                            pending_task.status = TaskStatus.RUNNING
                            break
                    if tracker is not None:
                        await tracker.emit_task_event(
                            task_id=task.task_id if task is not None else None
                        )
                    logger.info(
                        f"Completed graph node '{node_id}' "
                        f"(task_id={task.task_id if task is not None else 'unknown'}) "
                        f"for store '{store_id}'"
                    )
        except Exception as error:
            for task in plan_result.task_list:
                if task.status == TaskStatus.RUNNING:
                    task.status = TaskStatus.FAILED
                    if tracker is not None:
                        await tracker.emit_task_event(task_id=task.task_id)
                        await tracker.emit_error_event(
                            error=str(error),
                            task_id=task.task_id,
                            stage=f"worker:{task.node_id}",
                        )
            raise GraphExecutionError(
                f"Graph execution failed for store '{store_id}': {error}"
            ) from error

        completed_count = sum(1 for t in plan_result.task_list if t.completed)
        logger.info(
            f"Graph execution finished for store '{store_id}'. "
            f"Completed {completed_count}/{len(plan_result.task_list)} task(s)"
        )
        return GraphExecutionResult(
            run_id=run_id,
            final_state=accumulated_state,
            task_list=plan_result.task_list,
            worker_statements=worker_statements,
        )
