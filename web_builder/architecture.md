# Architecture Documentation

This document outlines the system architecture, component design, infrastructure integrations, and design patterns for the `web_builder` microservice.

---

## 1. System Overview

`web_builder` is an AI microservice node within the **easeinv** ecosystem. Its primary objective is powering an AI agent capable of building online store web platforms.

---

## 2. Infrastructure & Storage Architecture

External infrastructure dependencies run via Docker Compose (`docker-compose.yml`):

### S3 Object Storage (SeaweedFS)
- **Service:** SeaweedFS running in all-in-one server mode with S3 support (`weed server -s3`).
- **Container Name:** `easeinv_seaweedfs`
- **Host ports:** `8334` (S3 API), `8889` (Filer/Web UI), `9334` (Master), mapped to the container defaults `8333`, `8888` and `9333` so it can run beside the `server/` SeaweedFS
- **Credentials:** `seaweedfs/s3.json` defines the admin identity and must match `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`. There is no anonymous access. SeaweedFS creates the bucket on the first admin upload.
- **Volume:** `seaweedfs_data` mapped to `/data`
- **SDK:** `boto3`
- **Configuration Layer:** `src/config/s3.py` provides `S3Config` (implementing `S3ClientProvider` protocol) and client factory functions (`get_s3_config`, `get_s3_client`).
- **Settings:** Configured via `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION_NAME`, `S3_BUCKET_NAME` in `src/settings.py`.
- **Storage Layout:** Store artifacts are placed under `web_stores/store-<store_id>/draft/repository.zip` (excluding `.env`), and environment files are stored under `web_stores/store-<store_id>/environments/development/.env` and `web_stores/store-<store_id>/environments/production/.env`.

### Vector Database (Qdrant)
- **Service:** Qdrant vector database (`qdrant/qdrant:latest`).
- **Container Name:** `easeinv_qdrant`
- **Ports:** `6333` (HTTP REST API and Web UI), `6334` (gRPC API)
- **Volume:** `qdrant_data` mapped to `/qdrant/storage`
- **SDK:** `qdrant-client`
- **Configuration Layer:** `src/config/qdrant.py` provides `QdrantConfig` (implementing `QdrantClientProvider` protocol) and client factory functions (`get_qdrant_config`, `get_qdrant_client` returning `AsyncQdrantClient`).
- **Settings:** Configured via `QDRANT_HOST`, `QDRANT_PORT`, `QDRANT_GRPC_PORT`, `QDRANT_API_KEY`, `QDRANT_URL` in `src/settings.py`.

### Job Database (PostgreSQL)
- **Service:** `postgres:16-alpine`, container `easeinv_web_builder_postgres`, volume `postgres_data`. It is separate from the `server/` database.
- **Host port:** `5435`, bound to localhost only.
- **SDK:** SQLAlchemy (async) with `asyncpg`. `src/config/postgres.py` provides `PostgresConfig` and `get_postgres_engine`.
- **Settings:** `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`.
- **Migrations (`src/db/migrations/`):** Alembic. The service applies pending migrations at startup; `make migrate` does it by hand. After changing a model, create one with `make migration NAME="..."` and review it.
- **Repositories (`src/db/repository/`):** the only code that queries the database. Services depend on the abstract `JobRepository`.
- **Tables (`src/db/models/`):**
  - `jobs`: one row per `job_id` with `store_id`, `type`, `status`, the reached `stage`, and the `base_commit` its changes build on.
  - `agent_sessions`: one row per job and stage with the agent's conversation (`messages`), `output`, `error`, and token usage.
  - `questionnaires`: one row per job that asked the owner, with the questions, the answers, the expiry, and the message that continues the job.

### Message Broker (RabbitMQ)
- **Service:** RabbitMQ AMQP broker running with management plugin (`rabbitmq:3-management`).
- **SDK:** `aio-pika` (asynchronous AMQP 0-9-1 client).
- **Configuration Layer:** `src/config/rabbitmq.py` provides `RabbitMQConfig` (implementing `RabbitMQConnectionProvider` protocol) and client factory functions (`get_rabbitmq_config`). `declare_event_stream_queue(channel)` declares the durable outbound `EVENT_STREAM_QUEUE` (`event_stream_queue`), and `declare_user_event_queue(channel)` declares the durable inbound `USER_EVENT_QUEUE` (`user_event_queue`).
- **Settings:** Configured via `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, and `RABBITMQ_PASSWORD` (which automatically compute `RABBITMQ_CONNECTION_URI`), `WEB_BUILDER_JOB_QUEUE`, `EVENT_STREAM_QUEUE`, `USER_EVENT_QUEUE`, `RABBITMQ_RETRY_DELAY_MS`, and `PLANNER_QUESTION_TIMEOUT_SECONDS` in `src/settings.py`.

---

## 3. External API Integrations

### Exa Search & Content Retrieval
- **SDK:** `exa-py`
- **Configuration Layer:** `src/config/exa.py` provides `ExaConfig` (implementing `ExaClientProvider` protocol) and client factory functions (`get_exa_config`, `get_exa_client`).
- **Settings:** Configured via `EXA_API_KEY` in `src/settings.py`.

### OpenRouter LLM
- **SDK:** `langchain-openrouter` (official `ChatOpenRouter` integration)
- **Configuration Layer:** `src/llm/openrouter.py` provides `OpenRouterLLM` wrapping settings, instantiating `ChatOpenRouter` via `get_chat_model()`, and providing `invoke_loop(messages, tools=None, output_schema=None, max_iterations=None, store_id=None)` to run tool-calling reasoning loops (setting the async-safe `store_id` execution context via `ContextVar` when provided). Each `invoke_loop` execution generates a UUID `agent_run_id` (stored on `last_run` and registered with any active `RunTracker`), and each tool call generates a UUID `action_id`, human-readable `action_title`, and `action_state` (`running` → `completed` / `failed`). Factory function `get_openrouter_llm()` constructs from settings.
- **Settings:** Configured via `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `AGENT_MAX_ITERATIONS`, and `VERIFICATION_MAX_ITERATIONS` in `src/settings.py`.

---

## 4. Messaging & Job Processing Architecture

The service processes asynchronous store building tasks via an event-driven RabbitMQ pipeline:

### Queue Triplet Pattern
Each logical queue asserts a 3-queue topology with dead-letter exchange (DLX) routing:
1. **Main Queue (`WEB_BUILDER_JOB_QUEUE`):**
   - Durable queue receiving incoming jobs from API clients or previous stages.
   - Configured with `x-dead-letter-exchange: ""` and `x-dead-letter-routing-key: <queue>_retry`.
2. **Retry Queue (`<queue>_retry`):**
   - Durable queue holding failed jobs for a delayed retry interval (`RABBITMQ_RETRY_DELAY_MS`).
   - Configured with message TTL (`x-message-ttl: RETRY_DELAY_MS`), `x-dead-letter-exchange: ""`, and `x-dead-letter-routing-key: <queue>` so expired messages automatically route back to the main queue.
3. **Dead-Letter Queue (`<queue>_dlq`):**
   - Durable terminal queue receiving unparseable messages, expired jobs, or jobs that have exceeded `max_retries`.

### Job Data Models (`src/schemas/job.py`)
- `JobType`: Enum defining supported jobs:
  - `WEB_BUILDER_STORE_INIT`: Initial creation and setup of the store codebase.
  - `WEB_BUILDER_STORE_DEVELOP`: Ongoing iterative feature development driven by the Agent Manager.
- `JobPayload`: DTO carrying user prompt and context.
- `Job`: Envelope DTO containing `job_id`, `store_id`, `type`, `stage` (attached by the web builder; producers leave it out), `retry_count`, `max_retries`, `expiry`, and `payload`.

### Job Manager (`src/services/job_manager.py`)
- Service entrypoint and consumer listening to `WEB_BUILDER_JOB_QUEUE` and `USER_EVENT_QUEUE`.
- Spawns worker execution asynchronously in the Python event loop (`asyncio.create_task`) without blocking consumer throughput.
- Saves inbound `QuestionAnswerEvent` answers from `USER_EVENT_QUEUE` and releases the waiting job (see Waiting for Answers).
- Reports the start of every attempt to the server (`EaseinvClient.start_job`), which marks the job as running. A job that the server has already ended (`409`) is dropped. When the server cannot be reached, the job runs anyway.
- Enforces payload validation, expiration checks, and programmatic retry management before routing to the retry queue or DLQ.
- **Workspace Cleanup (`_execute_job`):** After every init or develop job, whether it succeeds, fails, or is cancelled, removes the whole `workspace/store-{id}` directory through `CommandExecutionManager.remove_store_workspace`. S3 holds the saved copy, and the checkpoint of an unfinished job holds its unsaved work. A cleanup failure is logged and does not fail the job.
- **Per-Store Serialization:** Jobs of the same store run one at a time under an in-process lock that also covers cleanup; jobs of different stores run concurrently.
- **Worker Map Resolution (`WORKER_MAP`):** Uses an extensible registry mapping `JobType` to `BaseJobWorker` classes (`dict[JobType, type[BaseJobWorker]]`). Workers are looked up by type and instantiated via dependency injection (`_instantiate_worker`), adhering to the Open/Closed Principle (OCP) without procedural branching.
- Integrated into FastAPI application lifecycle (`src/app.py`). No jobs are consumed when PostgreSQL or RabbitMQ is unreachable at startup.

### Stages and Retry (`src/agent_manager/stage_runner.py`)
A develop job runs as numbered stages: `1` planner, `2…N+1` one per planned worker, then verification, result, and save (commit and upload). `StageRunner` runs each one:
1. **Retry in place:** a failed stage runs again up to `STAGE_MAX_RETRIES` times, waiting `STAGE_RETRY_DELAY_SECONDS` × attempt. It continues its `AgentSession` from the last finished step.
2. **Retry of the job:** when the stage still fails, its progress is saved, `Job.stage` is attached to the message, and the job goes to the retry queue. The next attempt returns the saved output of completed stages without calling the LLM, and continues the failed stage. The database decides where to continue; `Job.stage` in the message is informative.
3. **Repeated delivery:** a job that is already completed is not run again.

- **`JobRepository` (`src/db/repository/job_repository.py`):** abstract store of job progress, implemented by `PostgresJobRepository`. Conversations are dropped once the job completes. Those of a dead-lettered job are kept, so publishing it again with the same `job_id` and `retry_count: 0` continues it.
- **`WorkspaceCheckpoint` (`src/services/workspace_checkpoint.py`):** after every stage and failure, stores the changes since `base_commit` as a git patch, plus `.env`, under `web_stores/store-<store_id>/checkpoints/<job_id>/` in S3. It is written before the conversation, which must never describe lost edits. It is deleted when the job completes.
- **Interrupted steps:** the loop saves every tool result as it arrives, so a stage continues with the calls of its last step that have no result yet.
- **Fallback:** when the draft no longer matches `base_commit` or the checkpoint cannot be applied, the job starts over.
- A process that is killed loses only the stage that was running. A normal shutdown saves it.

### Waiting for Answers
No process waits for the owner. The job ends its attempt and is continued by a new message:
1. **Pause:** `AskQuestionsTool` saves the questions and raises `JobPausedError`. `StageRunner` saves the planner's conversation and the job becomes `waiting`. `JobManager` then emits the `questionnaire_event` and acknowledges the message.
2. **Answered:** the answers are saved, and the job is released.
3. **Not answered:** `JobManager` checks every `WAITING_JOBS_CHECK_INTERVAL_SECONDS` for waiting jobs whose questions are answered or older than `PLANNER_QUESTION_TIMEOUT_SECONDS`, and releases them.
4. **Continue:** the planner's open `ask_questions` call runs again. It returns the saved answers, or the recommended `options[0]` of every question when the wait is over.

- **Release (`JobRepository.release_waiting_jobs`):** changes the job from `waiting` to `running` and publishes it in one transaction with a row lock. A job is therefore published once, and keeps waiting when publishing fails.
- A job asks only once. If it starts over, the saved questions and answers are used again.
- The job expiry set by the server must be longer than the wait.

---

## 5. Agent Manager Architecture

The Agent Manager is the AI orchestration layer responsible for building and planning a LangGraph workflow for each `WEB_BUILDER_STORE_DEVELOP` job. It operates in three sequential stages: workspace bootstrap → context assembly → workflow planning.

### LLM Provider (`src/llm/`)
- `OpenRouterLLM`: Wrapper around `ChatOpenRouter` from `langchain-openrouter`, sourcing `model` and `openrouter_api_key` from settings via `get_chat_model()`. `invoke_loop(...)` runs the tool loop first and then makes one separate `with_structured_output(..., method="json_schema", strict=True)` call for the final output. Factory function `get_openrouter_llm()` constructs from settings.

- `AgentSession` (`agent_session.py`): conversation and token usage of the current stage, passed through a `ContextVar`. Its `session_id` (`<job_id>:<stage>`) keeps the calls of a stage on one provider, so that its prompt cache is used.

**Token limits.** Every step resends the whole conversation, so the loop bounds its length and the number of steps:
- `ToolCallGuard` (`tool_call_guard.py`): skips a read that was already made while nothing changed, and any other call made three times, including the same successful edit. After three steps of only skipped calls the loop ends.
- `compact_tool_results` (`context_compactor.py`): clears old tool results when they exceed 80,000 characters together, keeping the latest 30,000 and the owner's answers.
- One tool result is cut at 30,000 characters. File reads are cut at the end of a line and tell the agent the `start_line` to continue from (`src/tools/file_view.py`); `read_files` shares the limit between its files.
- `find_unsafe_overwrite` (`file_coverage.py`): refuses to replace a whole file of which the conversation shows only a part. The lines each result shows are kept in `ToolMessage.artifact`, which is saved with the session but not sent to the model. Cleared results count as unseen.
- `AGENT_MAX_ITERATIONS` counts the steps of a stage over all its retries. The agent is warned near the limit; at the limit it must return its output and state what is undone.
- Each completed agent run logs its steps and its input, cached, and output tokens.

### Prompt Assets (`src/prompt/`)
- `agent-guidelines.md`: Shared behavioral guidelines injected into every agent node's context. Covers role boundaries, task completion criteria, output format constraints, error handling, and safety rules.
- `store-architecture.md`: Common architecture guide for every generated storefront (stack, layers, rendering, API integration, security, permanent elements). It is the only architectural source for stores, is injected into the planner, agent worker, and verification prompts, and is never modified by agents. Agents take every architectural decision from it and never ask the user about architecture. Store repositories do not carry their own `architecture.md`.
- `api-docs.md`: External Easeinv storefront API usage guide (`/api/v1/*`) covering authentication, scopes, response envelopes, request/response DTOs, and BFF security rules. Loaded on demand via the `get_api_docs` tool instead of being injected into every system prompt.
- `agent-instruction.md`: Common base instruction prompt for all node agent workers defining execution loop, scope adherence, context ingestion, assigned skill injection (`{skill_name}`, `{skill_instructions}`), and output contracts.
- `agent-human.md`: Human message template for node agent workers specifying stage details, assigned work context, input contexts from prior stages, and overall store objective.
- `planner-system.md`: Master workflow planner system prompt loaded via `PromptLoader`, embedding linear planning rules, skill assignment rules (`uiux_designer` vs `web_developer`), and store context sections (`design.md`, `changelog.md`, `store-architecture.md`, and `agent-guidelines.md`).
- `planner-human.md`: Human message template holding the initial starter user prompt (`prompt`) and the rule for when to ask the owner: major open preferences, contradictions, or missing facts.
- `verification-system.md`: System prompt for `VerificationManager` restricting verification scope to modified files, `changelog.md`, and graph execution worker statements, and requiring compliance with `store-architecture.md`.
- `verification-human.md`: Human message template for `VerificationManager` carrying `prompt`, `worker_statements`, `modified_files`, and `git_diff`.
- `result-system.md`: System prompt for `ResultManager` instructing it to write the `changelog.md` entry and produce a git commit message and a non-technical `user_message`.
- `result-human.md`: Human message template for `ResultManager` carrying `prompt`, `worker_statements`, `modified_files`, and `git_diff`.
- `skills/uiux_designer.md`: Skill instructions for designing UI/UX updates and producing structured UI design specifications without modifying code.
- `skills/web_developer.md`: Skill instructions for implementing UI designs from `uiux_designer` and handling all general coding and engineering tasks.
- `loader.py`: `PromptLoader` static utility to read prompt files from the prompt directory, plus `SKILL_PROMPT_MAP` mapping skill name keys (`uiux_designer`, `web_developer`) to their markdown prompt files via `PromptLoader.load_skill(skill_name)`.

### Agent Manager (`src/agent_manager/manager.py`)
`AgentManager` coordinates the full lifecycle for a store, creating a `RunTracker` with a UUID `run_id` per job (`get_job_run_state(job_id)` / `get_run_state(run_id)`) and propagating it via `run_tracker_context`:
1. **Workspace Bootstrap (`_setup_workspace`):** Downloads `web_stores/store-{id}/draft/repository.zip` from S3 into memory (`download_fileobj`), extracts it to `workspace/store-{id}/repository/`, replacing any previous extraction, runs `create_store_user` so the sandbox user that the tools run as owns the files, and copies `web_stores/store-{id}/environments/development/.env` into `workspace/store-{id}/repository/.env`.
2. **Context Build:** Delegates to `ContextBuilder`.
3. **Workflow Planning:** Delegates to `Planner` (registering the resulting `task_list` with `RunTracker`).
4. **Graph Execution:** Delegates to `GraphExecutor` to compile and execute the planned workflow graph, keeping the returned `worker_statements` in memory (`_job_statements`) keyed by `job_id` for the duration of that job's `run` call. Completed workers of an earlier attempt return their saved output.
5. **Verification:** Delegates to `VerificationManager` after graph execution to verify modified files using `git diff`, `changelog.md`, `store-architecture.md`, and the job's held `worker_statements`.
6. **Result Finalization:** Delegates to `ResultManager` after verification to add an entry to `changelog.md` using the held `worker_statements` and repository git changes. The save stage then commits all changes to git.
7. **Workspace Finalization (`_save_workspace`):** Removes symlinks that leave the repository, moves any `.env` in `workspace/store-{id}/repository/.env` back to `web_stores/store-{id}/environments/development/.env`, purges gitignored files (`git clean -fdX`), zips `workspace/store-{id}/repository/` (without `.env`), and uploads `repository.zip` to `web_stores/store-{id}/draft/repository.zip`.

Steps 3 to 7 run as stages (see Stages and Retry). `tools`, `command_executor`, and `job_repository` are required; `AgentManager` raises `AgentManagerError` when `tools` is empty.

### Context Builder (`src/agent_manager/context_builder.py`)
`ContextBuilder` assembles a `StoreContext` by reading four files:
- `workspace/store-{id}/repository/design.md`
- `workspace/store-{id}/repository/changelog.md`
- `src/prompt/store-architecture.md`
- `src/prompt/agent-guidelines.md`

Only the latest 4,000 characters of the changelog are used, because it grows with every job.

Raises `ContextBuildError` with a precise message if any required file is absent.

### Planner (`src/agent_manager/planner.py`)
`Planner` coordinates workflow generation using `OpenRouterLLM.invoke_loop` with structured output (`WorkflowPlan`):
- **Input:** Contexts (`design.md`, `changelog.md`, `store-architecture.md`, `agent-guidelines.md`) embedded in the system prompt alongside linear graph rules, and the starter user request (`prompt`) in the human prompt.
- **Question Interruption (`AskQuestionsTool`):** Only `Planner` receives `AskQuestionsTool` (`src/tools/ask_questions.py`), allowing it to ask all clarifying questions in a single batch once per planning run. It pauses the job until the owner answers or the wait ends (see Waiting for Answers).
- **Tools:** The planner and `uiux_designer` workers only get `READ_ONLY_TOOLS`; `web_developer` workers get all agent tools.
- **Loop Execution:** Delegates to `OpenRouterLLM.invoke_loop(...)` supporting tool calling and structured conclusions.
- **Output:** Returns a `PlanResult` containing both:
  1. `graph`: A LangGraph `StateGraph` with a dynamically typed state schema (all context keys → `str`), connected sequentially `START → node_0 → … → node_N → END`.
  2. `task_list`: A transformed list of `Task` objects derived from `WorkflowPlan.nodes`, each with `status: TaskStatus = TaskStatus.PENDING` and `completed: bool = False`.
- Raises `PlannerError` on unexpected LLM output type or empty plan.

### Agent Worker (`src/agent_manager/agent_worker.py`)
`AgentWorker` is the callable execution worker associated with each node in the LangGraph graph (`StateGraph`):
- **Role:** Executes a single workflow stage using `OpenRouterLLM.invoke_loop(...)` specialized by the node's assigned `skill`.
- **Inputs:** Ingests input context values from the shared graph `state` matching `node.input_context_keys`.
- **Prompts:** Loads skill-specific instructions via `PromptLoader.load_skill(node.skill)`, formats the common base instruction prompt (`agent-instruction.md`) embedding the assigned skill and full store context, and formats the stage human prompt (`agent-human.md`) embedding stage details, assigned work context, and prior stage input contexts.
- **Outputs:** Concludes with `NodeOutput(outputs=..., summary=...)`, extracting and returning a state dictionary mapping each required `output_context_key` to its computed value, plus `WORKER_STATEMENT_STATE_KEY` when `summary` is non-empty, propagating outputs and change statements to subsequent stages and `GraphExecutor`.

### Graph Executor (`src/agent_manager/graph_executor.py`)
`GraphExecutor` compiles and runs the LangGraph `StateGraph` produced by `Planner`:
- **Execution:** Streams node updates asynchronously via `compiled_graph.astream(..., stream_mode="updates")`.
- **State & Task Tracking:** Maps tasks by `node_id`, marks tasks `TaskStatus.RUNNING` while active, accumulates state updates across stages (extracting `WORKER_STATEMENT_STATE_KEY` into `worker_statements` without polluting `final_state`), updates each corresponding `Task` in `task_list` to `TaskStatus.COMPLETED` (`completed=True`) upon node completion, and marks active tasks `TaskStatus.FAILED` on error.
- **Output:** Returns `GraphExecutionResult(run_id=..., final_state=..., task_list=..., worker_statements=...)`. Raises `GraphExecutionError` on missing graph or execution failure.

### Run, Task, and Action Tracking (`src/agent_manager/tracking.py`)
- `RunTracker`: Maintains in-memory `JobRunState` for each job run (`run_id`), tracking `Task` progress, `AgentRunRecord` instances (`agent_run_id` per `invoke_loop` execution), `ActionRecord` instances (`action_id`, `action_state`, `action_title` per tool call), and per-task `ActionLog` histories. When configured with an `EventStreamer`, `RunTracker` streams real-time `task_event`, `action_event`, `message_event`, `usage_event`, `end_event`, and `error_event` payloads.
- `ContextVar` helpers (`run_tracker_context`, `task_execution_context`, `stage_execution_context`) propagate active tracking context across async stages without coupling worker signatures.
- `build_action_title(tool_name, args)`: Generates human-readable action titles from `ToolName` and primary tool arguments.

### Event Streaming (`src/agent_manager/event_streamer.py`)
- `EventStreamPublisher`: Protocol defining `async def publish(queue_name, payload)` for decoupling event emission from the message broker.
- `RabbitMQEventPublisher`: Implements `EventStreamPublisher` over an `aio-pika` channel (`default_exchange.publish`), publishing persistent JSON payloads to `event_stream_queue`.
- `EventStreamer`: Serializes and emits seven event types to `EVENT_STREAM_QUEUE` (logging warnings on broker errors without failing the active job):
  - `task_event` (`TaskEvent`): Emitted on task state transitions and task-scoped worker tool calls, carrying `job_id`, `task_id`, `agent_id`, and `task_list` (`id`, `name`, `state`, `action_log`).
  - `action_event` (`ActionEvent`): Emitted for tool calls by non-tasking agents outside the planned graph (e.g., `VerificationManager`, `Planner`, `ResultManager`), carrying `job_id`, `agent_id`, `stage`, and `action_log`.
  - `message_event` (`MessageEvent`): Emitted by `ResultManager` after writing the changelog entry, carrying the `user_message` shown to the shop owner as the reply to their request.
  - `questionnaire_event` (`QuestionnaireEvent`): Emitted by `JobManager` when a job pauses for questions, carrying `job_id`, `questionnaire_id`, `stage`, `agent_id`, `questions` (`QuestionItem` list with `options[0]` recommended), and `timeout_seconds`.
  - `usage_event` (`UsageEvent`): Emitted once per LLM response by `TokenUsageCallback` (attached to every `ChatOpenRouter` model in `src/llm/openrouter.py`), carrying `job_id`, `input_tokens`, `output_tokens`, and `total_tokens` of that single call. The consumer sums them.
  - `end_event` (`EndEvent`): Emitted by `AgentManager` and `StoreInitWorker` upon job completion, and by `JobManager` with `status: failed` when a job is dead-lettered (retries exhausted or expired). It is the only terminal event.
  - `error_event` (`ErrorEvent`): Emitted upon job run, task, or action failure. Not terminal, since the job may still be retried.

### Agent Manager Schemas (`src/agent_manager/schemas.py`)
- `StoreContext`: Full context payload carrying `store_id`, `prompt`, `design`, `changelog`, `architecture`, `agent_guidelines`.
- `SkillName`: StrEnum with `UIUX_DESIGNER = "uiux_designer"` and `WEB_DEVELOPER = "web_developer"`.
- `WorkflowNode`: Single graph node descriptor with `node_id`, `name`, `skill: SkillName`, `work_context`, `input_context_keys`, `output_context_keys`, `depends_on`.
- `WorkflowPlan`: Wrapper holding the ordered list of `WorkflowNode` objects returned by the Planner LLM.
- `TaskStatus`: StrEnum with `PENDING = "pending"`, `RUNNING = "running"`, `COMPLETED = "completed"`, and `FAILED = "failed"`.
- `ActionState`: StrEnum with `RUNNING = "running"`, `COMPLETED = "completed"`, and `FAILED = "failed"`.
- `Task`: Task model transformed from `WorkflowNode` carrying a generated UUID `task_id`, `node_id`, `name`, `skill: SkillName`, `work_context`, `input_context_keys`, `output_context_keys`, `depends_on`, `status: TaskStatus`, and `completed: bool`.
- `ActionRecord`: Tool call tracking DTO carrying `action_id` (UUID), `agent_run_id`, `tool_name`, `action_title`, `action_state: ActionState`, and `error`.
- `AgentRunRecord`: Agent loop tracking DTO carrying `agent_run_id` (UUID), `job_run_id`, `task_id`, `stage`, `status: TaskStatus`, and `actions: list[ActionRecord]`.
- `JobRunState`: Job-level tracking DTO carrying `run_id` (UUID), `job_id`, `store_id`, `status: TaskStatus`, `tasks: list[Task]`, `agent_runs: list[AgentRunRecord]`, and `actions: list[ActionRecord]`.
- `PlanResult`: Envelope containing `graph` (`StateGraph`) and `task_list` (`list[Task]`). Supports iterable unpacking (`graph, tasks = result`).
- `StrictOutput`: Base class of all LLM output schemas, marking every field required and forbidding extra fields as strict mode needs.
- `NodeOutput`: Structured output schema for `AgentWorker` containing `outputs` and `summary: str`. `build_node_output_schema(output_keys)` creates the per-node version with one required field per output key.
- `GraphExecutionResult`: Result envelope returned by `GraphExecutor` containing `run_id: str`, `final_state: dict[str, Any]`, `task_list: list[Task]`, and `worker_statements: list[str]`.
- `VerificationResult`: Structured output schema for `VerificationManager` containing `passed: bool`, `issues: list[str]`, and `summary: str`.
- `ResultOutput`: Structured output schema for `ResultManager` containing `changelog_entry: str`, `commit_message: str`, and `user_message: str` (plain language, no file names or technical details).

### Verification Manager (`src/agent_manager/verification_manager.py`)
`VerificationManager` runs after `GraphExecutor` completes:
- **Inputs:** Collects modified file names and patch via `GitTool.collect_changes(...)` from `resolve_repo_dir(store_id)` (`workspace/store-{id}/repository/`), combined with `StoreContext` (`changelog`, `architecture`, `agent_guidelines`, `prompt`) and the held `worker_statements` from graph execution.
- **Execution:** Runs `OpenRouterLLM.invoke_loop(..., output_schema=VerificationResult)` with the read-only tools and `execute_python`, limited to `VERIFICATION_MAX_ITERATIONS` steps, to verify only the modified files against the changelog and the store architecture guide.
- **Issue Handling:** Currently logs any reported issues or verification failures and drops them without failing the job.

### Result Manager (`src/agent_manager/result_manager.py`)
`ResultManager` runs after `VerificationManager` completes:
- **Inputs:** Receives `StoreContext` and `AgentManager`'s held `worker_statements`, and collects changed files and `git diff` via `GitTool.collect_changes(...)` from `resolve_repo_dir(store_id)` (`workspace/store-{id}/repository/`).
- **Execution:** Runs `OpenRouterLLM.invoke_loop(..., output_schema=ResultOutput)` in a single call without tools, to produce the `changelog.md` entry, a commit message, and the user message.
- **Documentation & Git Commit:** `finalize` appends the entry with a timestamp to `changelog.md`. `commit`, called in the save stage, stages and commits all pending changes via `GitTool.commit(...)` using `GIT_USER` from settings. Agent workers are prohibited from committing changes in git.

### Store Develop Worker (`src/workers/develop_worker.py`)
`StoreDevelopWorker` implements `BaseJobWorker` for `WEB_BUILDER_STORE_DEVELOP` jobs. It instantiates `AgentManager` with the tools from `get_agent_tools()` and the `CommandExecutionManager`, and calls `run(job)`, which returns `GraphExecutionResult` after executing the planned workflow graph.

---

## 6. Command Execution & Worker Architecture

### Command Execution Container Architecture
Command execution is sandboxed within a dedicated Docker container defined in `docker/Dockerfile` and managed via `docker-compose.yml`:
- **Service Name:** `command_executor` (`easeinv-sandbox`).
- **Base Environment:** Debian-based Node.js runtime (`node:20-bookworm-slim`) with Python 3.12 and `pip` (from `python:3.12-slim-bookworm`) and system-wide tools available under root: `git`, `npm`, `node`, `python3`, `pip`, `curl`, `bash`, and `tree`.
- **Security & Privileges:** Runs strictly unprivileged (`privileged: false`) to safeguard the host kernel.
- **Network Isolation:** Bound to a dedicated custom Docker network (`sandbox-network`).
- **Resource Constraints:** Hard limits enforced on CPU and memory (e.g. 2.0 CPUs, 2048MB memory limit with 512MB reservation).
- **Volume Binding:** Host `./workspace` is bind-mounted directly to `/workspace` inside the container, ensuring bidirectional reflection of filesystem updates between the host and container volume.
- **Per-Store User Isolation:** On store initialization, a dedicated Linux user (`store-<store_id>`) is created inside the container with home directory `/workspace/store-<store_id>`. The store user owns the files; sandbox commands run with `umask 002` and `create_store_user.sh` grants group write, so the worker's host user (same group) can move and delete them.
  - Workspace directory permissions are enforced as `2770` with setgid.
  - Store users belong to their private primary groups and cannot read, traverse, or modify other store directories (other permissions: `---`).
  - Setgid ensures new artifacts inherit group ownership matching the host user (`node` / GID 1000) for cross-boundary archiving and management.
- **Strict Bounding:** Command executions specify `store_id`, causing commands to run under the store user's credentials (`docker exec -i -u <username> -e HOME=<store_home> -w <cwd>`). Any requested working directory is strictly verified against the store's workspace boundary (`/workspace/store-<store_id>`), rejecting traversal attempts.

### Command Execution Abstraction (`src/services/command_execution.py`)
- `CommandExecutionManager`: Abstract Base Class defining `create_store_user(store_id: str)`, `remove_store_workspace(store_id: str)`, and `execute(command, cwd=None, store_id=None)`. `remove_store_workspace` runs `remove_store_workspace.sh` as root in the container, killing the store user's leftover processes and deleting its workspace directory; the Linux user is kept.
- `DockerCommandExecutionManager`: Concrete implementation executing commands inside the dedicated Docker container via asynchronous subprocesses.
- `CommandExecutionResult`: DTO carrying `exit_code`, `stdout`, and `stderr`.
- `CommandExecutionError`: Exception indicating container command failures or path boundary violations.
- Factory function: `get_command_execution_manager()` provides configured manager instances.

### Easeinv Client (`src/services/easeinv_client.py`)
- `EaseinvClient`: HTTP client for the worker API of the Easeinv server (`/backend/api/v1/worker`), authenticated with `EASEINV_WORKER_AUTH_TOKEN` and used by `StoreInitManager` and `GetStoreDetailsTool`. Raises `EaseinvApiError`.
  - `get_or_create_store_key(store_id)`: Calls the worker endpoint `POST /backend/api/v1/worker/store-keys/<store_id>` for the development key.
  - `get_store_details(store_id)`: Calls `GET /backend/api/v1/worker/store/<store_id>`.

### Workers (`src/workers/`) & Store Init Manager (`src/services/store_init_manager.py`)
- `BaseJobWorker`: Abstract interface requiring async `execute(job: Job) -> None`.
- `StoreInitWorker`: Thin worker delegating `execute(job)` to `StoreInitManager.init_store(job)`, then emitting the `end_event`.
- `StoreInitManager`: Service orchestrating store initialization:
  1. Validates `STARTER_REPO_URL`, `EASEINV_API_URL`, and `EASEINV_WORKER_AUTH_TOKEN` from configuration.
  2. Ensures store workspace directory exists (`workspace/store-<store_id>`).
  3. Provisions the dedicated isolated store user inside the container (`create_store_user`).
  4. Clones the repository using sparse clone (`git clone --depth 1 --filter=blob:none --sparse <STARTER_REPO_URL> easeinv`) inside the store user boundary.
  5. Sparse checkouts the template directory (`git sparse-checkout set <STARTER_TEMPLATE_DIR>`).
  6. Moves the template directory outside `easeinv/` to `workspace/store-<store_id>/repository` and removes `easeinv/`.
  7. Calls Easeinv's worker endpoint `POST /backend/api/v1/worker/store-keys/<store_id>` with `{"environment": "DEVELOPMENT"}` and `Authorization: Bearer <EASEINV_WORKER_AUTH_TOKEN>` to create or retrieve the development store accessor key.
  8. Removes any `.env` inside `repository/` (preserving template keys without duplicating `EASEINV_API_URL` / `STORE_API_KEY`), injects `EASEINV_API_URL` and `STORE_API_KEY` into `workspace/store-<store_id>/environments/development/.env`, creates an empty `workspace/store-<store_id>/environments/production/.env`, and uploads both to S3 under `web_stores/store-<store_id>/environments/{development,production}/.env` using `StoreEnvironment` (`src/utils/store.py`).
  9. Removes any existing `.git` directory inside `repository/`, then initializes a clean git repository (`git init`, `git add -A`, and `git commit -m "Project initialized"` configured with `GIT_USER` from settings for both name and email).
  10. Cleans and purges all gitignored files and directories (`git clean -fdX`) prior to archiving.
  11. Packages the project directory (excluding `.env`) into `repository.zip` via `CreateZipTool` and uploads it to S3 at `web_stores/store-<store_id>/draft/repository.zip`.

---

## 6. MCP (Model Context Protocol) Architecture

The service leverages FastMCP for tool discovery, registration, and invocation:

### FastMCP Server
- Implemented in `src/mcp/server.py` (`MCPServer` implementing `MCPServerProvider` protocol).
- Initialized with `MCP_SERVER_NAME` from `src/settings.py`.
- Registers tools using `src/mcp/registry.py`.

### FastMCP Client
- Implemented in `src/mcp/client.py` (`MCPClientManager` implementing `MCPClientProvider` protocol).
- Manages an async client session connected to the FastMCP server.
- Connected and disconnected through FastAPI application lifespan context (`src/app.py`), made available at `app.state.mcp_client`.

### Tool Registry & Tool Abstraction Layer
- **Tool Protocol / Base Class:** `src/tools/base.py` defines `ToolCallResult` (Pydantic `BaseModel` wrapping `result: Any`) and `BaseTool` abstract base class requiring `name`, `description`, and async `__call__(...) -> ToolCallResult` execution. `src/tools/command_base.py` defines `CommandTool`, a shared base class injecting `CommandExecutionManager`, resolving `store_id` from bound instance state or the async `ContextVar` execution context (`set_current_store_id`/`store_execution_context`) so `store_id` is never exposed as an LLM tool parameter, and running every command inside the store's `repository/` directory with validated relative paths and `cwd`.
- **Tool Enums:** `src/tools/enums.py` defines `ToolName` Enum identifying tools (`web_search`, `web_fetch`, `create_zip`, `create_file_or_folder`, `remove_file`, `read_file`, `read_files`, `update_file`, `get_dir_tree`, `search_files`, `search_content`, `execute_python`, `get_api_docs`, `get_store_details`).
- **Registry:** `src/mcp/registry.py` defines `TOOLS_MAP` mapping each `ToolName` to its tool implementation, tool lookup utilities, `get_agent_tools()` for the tools bound directly to agents (all except `create_zip`, which runs on the host), and `register_tools(...)` to expose tools via FastMCP. Agents call the tool objects directly, not through the MCP client.
- **Implementations:**
  - `src/tools/web_search.py`: `WebSearchTool` uses Exa API client to search the web.
  - `src/tools/web_fetch.py`: `WebFetchTool` uses Exa API client to fetch web page contents.
  - `src/tools/create_zip.py`: `CreateZipTool` compresses a directory tree into a zip archive.
  - `src/tools/create_file_or_folder.py`: `CreateFileOrFolderTool` creates files or directories inside the store working directory via `CommandExecutionManager`.
  - `src/tools/remove_file.py`: `RemoveFileTool` removes files or directories inside the store working directory via `CommandExecutionManager`.
  - `src/tools/read_file.py`: `ReadFileTool` reads file contents (full or line-sliced) inside the store working directory via `CommandExecutionManager`.
  - `src/tools/read_files.py`: `ReadFilesTool` reads multiple files in a single call and returns a list of `{path, content}` entries (with per-file `error` on read failure).
  - `src/tools/update_file.py`: `UpdateFileTool` updates existing files via exact text replacement or full overwrite inside the store working directory via `CommandExecutionManager`.
  - `src/tools/get_dir_tree.py`: `GetDirTreeTool` executes `tree` inside the store working directory with depth, hidden-file, directory-only, and exclusion controls. Like both search tools, it always skips `node_modules`, `.git`, and `.next`.
  - `src/tools/search_files.py`: `SearchFilesTool` searches for files/directories by name/glob using `find` bound to the store working directory.
  - `src/tools/search_content.py`: `SearchContentTool` searches file contents using `grep` bound to the store working directory.
  - `src/tools/execute_python.py`: `ExecutePythonTool` executes inline Python 3.12 `code` directly inside the store working directory via `CommandExecutionManager`.
  - `src/tools/get_api_docs.py`: `GetApiDocsTool` returns the requested sections of `src/prompt/api-docs.md`, always with its common rules.
  - `src/tools/get_store_details.py`: `GetStoreDetailsTool` returns the current details of the store bound in the execution context through `EaseinvClient`. Agents use it to update the details hard coded in the store code. It runs on the host, so the worker token never reaches the agent.
  - `src/tools/git.py`: `GitTool` registers reusable git actions (`status`, `diff`, `collect_changes`, `add`, `commit`) for internal codebase orchestration (`VerificationManager`, `ResultManager`) without exposing git commit capabilities to agent workers. `AgentManager` gives it the `CommandExecutionManager`, so git runs in the sandbox and repository hooks never execute on the host.

---

## 7. Architectural Invariants & Patterns

- **Dependency Inversion:** High-level domain services depend on abstract protocols (`Protocol`) or ABCs, not concrete low-level SDK clients. Client providers and executors are injected via constructors.
- **Factory Pattern:** Client instances and configurations are instantiated through factory functions (`get_*_config`, `get_*_client`).
- **Unified Settings:** Centralized Pydantic settings in `src/settings.py` read from `.env` with fallback defaults.
- **Decoupled MCP Architecture:** Tools are defined independently of FastMCP server implementation and dynamically registered through the registry.
- **Asynchronous Execution:** Background jobs run concurrently as non-blocking tasks in the event loop.

---

## 8. Project Directory Structure

```
web_builder/
├── AGENTS.md                      # Agent and developer guidelines and engineering rules
├── CLAUDE.md                      # Symlink to AGENTS.md
├── GEMINI.md                      # Symlink to AGENTS.md
├── architecture.md                # System architecture and design documentation (this file)
├── README.md                      # Project documentation and setup guide
├── pyproject.toml                 # uv package configuration and dependencies
├── uv.lock                        # Locked dependency graph
├── .python-version                # Pinned Python version (3.12+)
├── .env.example                   # Environment variable template
├── alembic.ini                    # Alembic configuration
├── Makefile                       # Development, testing, linting, and container build automation
├── docker/
│   └── Dockerfile                 # Command executor container definition (Node, npm, Python 3.12, pip, git)
├── docker-compose.yml             # Docker services (SeaweedFS, Qdrant, PostgreSQL, Command Executor)
├── main.py                        # Service entrypoint
├── scripts/                       # Container lifecycle scripts
│   ├── create_store_user.sh       # Isolated store user provisioning script
│   └── remove_store_workspace.sh  # Store process and workspace removal script
├── src/
│   ├── app.py                     # FastAPI application instance and lifecycle
│   ├── settings.py                # Configuration and environment settings
│   ├── agent_manager/             # Agent Manager orchestration module
│   │   ├── __init__.py            # Empty: exports here would import the tools in a circle
│   │   ├── agent_worker.py        # AgentWorker: node worker executing stage agent loop
│   │   ├── context_builder.py     # ContextBuilder: assembles StoreContext from workspace and shared prompt md files
│   │   ├── graph_executor.py      # GraphExecutor: compiles and executes LangGraph StateGraph
│   │   ├── manager.py             # AgentManager: workspace bootstrap, context build, planning, execution
│   │   ├── planner.py             # Planner: LLM call → WorkflowPlan → LangGraph StateGraph
│   │   ├── schemas.py             # StoreContext, WorkflowNode, WorkflowPlan, Task, PlanResult, NodeOutput, GraphExecutionResult, tracking DTOs
│   │   ├── stage_runner.py        # StageRunner: numbered stages, in-place retry, and resume
│   │   └── tracking.py            # RunTracker, ContextVar helpers, and build_action_title
│   ├── config/                    # Infrastructure and client connection configurations
│   │   ├── __init__.py            # Config module exports
│   │   ├── exa.py                 # Exa API configuration and async client provider
│   │   ├── postgres.py            # PostgreSQL connection configuration and async engine
│   │   ├── qdrant.py              # Qdrant vector DB connection configuration and async client provider
│   │   ├── rabbitmq.py            # RabbitMQ connection configuration and queue declarations
│   │   └── s3.py                  # S3/SeaweedFS connection configuration and client provider
│   ├── db/                        # Database layer
│   │   ├── migrations/            # Alembic environment, versions/, and the startup runner
│   │   ├── models/                # SQLAlchemy models: jobs and agent_sessions
│   │   └── repository/            # JobRepository: saved job progress and agent sessions
│   ├── llm/                       # LLM provider layer
│   │   ├── __init__.py            # LLM module exports
│   │   ├── agent_session.py       # AgentSession: conversation and token usage of a stage
│   │   ├── context_compactor.py   # Clears old tool results from long conversations
│   │   ├── file_coverage.py       # Refuses overwriting files that were only partly read
│   │   ├── tool_call_guard.py     # ToolCallGuard: skips repeated tool calls
│   │   └── openrouter.py          # OpenRouterLLM: ChatOpenRouter integration for OpenRouter API
│   ├── mcp/                       # FastMCP server and client infrastructure
│   │   ├── __init__.py            # MCP module exports
│   │   ├── client.py              # MCP client manager and lifecycle connection provider
│   │   ├── registry.py            # Tool mapping, registry, and FastMCP registration
│   │   └── server.py              # FastMCP server provider and instance configuration
│   ├── prompt/                    # Shared prompt assets and loader
│   │   ├── agent-guidelines.md    # Common behavioral guidelines for all agent nodes
│   │   ├── agent-human.md         # Stage human prompt template for node agent workers
│   │   ├── agent-instruction.md   # Common base instruction prompt for node agent workers
│   │   ├── api-docs.md            # External storefront API usage documentation (/api/v1/*)
│   │   ├── loader.py              # PromptLoader utility
│   │   ├── planner-human.md       # Human message template
│   │   ├── planner-system.md      # Planner system prompt
│   │   └── store-architecture.md  # Common architecture guide for all generated storefronts
│   ├── schemas/                   # Data transfer objects and validation schemas
│   │   ├── __init__.py            # Schemas module exports
│   │   └── job.py                 # Job, JobType, and JobPayload DTOs
│   ├── services/                  # Business logic domain services (OOP classes)
│   │   ├── __init__.py            # Services module exports
│   │   ├── command_execution.py   # CommandExecutionManager ABC, DockerCommandExecutionManager, and execution results
│   │   ├── easeinv_client.py      # EaseinvClient: store keys, store details, and job start on the Easeinv server
│   │   ├── job_manager.py         # JobManager RabbitMQ listener and worker dispatcher
│   │   └── workspace_checkpoint.py # WorkspaceCheckpoint: unfinished store changes in S3
│   ├── tools/                     # MCP tools and execution implementations
│   │   ├── __init__.py            # Tools module exports
│   │   ├── base.py                # BaseTool abstract base class
│   │   ├── command_base.py        # CommandTool base class for CommandExecutionManager-backed tools
│   │   ├── create_file_or_folder.py # CreateFileOrFolderTool file/directory creation
│   │   ├── create_zip.py          # CreateZipTool zip compression implementation
│   │   ├── enums.py               # ToolName Enum definition
│   │   ├── execute_python.py      # ExecutePythonTool inline Python 3.12 execution
│   │   ├── file_view.py           # FileView: size-limited part of a file, cut at a line
│   │   ├── get_api_docs.py        # GetApiDocsTool on-demand external API docs reader
│   │   ├── get_dir_tree.py        # GetDirTreeTool directory tree via tree command
│   │   ├── get_store_details.py   # GetStoreDetailsTool current store details reader
│   │   ├── read_file.py           # ReadFileTool file reading
│   │   ├── remove_file.py         # RemoveFileTool file/directory removal
│   │   ├── search_content.py      # SearchContentTool grep content search
│   │   ├── search_files.py        # SearchFilesTool find file/folder search
│   │   ├── update_file.py         # UpdateFileTool file update/patch
│   │   ├── web_fetch.py           # Exa web content fetching tool implementation
│   │   └── web_search.py          # Exa web search tool implementation
│   ├── utils/                     # Shared utilities and logging
│   │   ├── __init__.py
│   │   ├── logger.py              # Logging setup
│   │   ├── message_builder.py     # Template message rendering utility
│   │   └── store.py               # Store identifier, folder, and S3 key normalization utilities
│   └── workers/                   # Job workers implementing BaseJobWorker
│       ├── __init__.py            # Workers module exports
│       ├── base.py                # BaseJobWorker abstract base class
│       ├── develop_worker.py      # StoreDevelopWorker: delegates to AgentManager
│       └── init_worker.py         # StoreInitWorker implementation
└── tests/                         # Unit and integration test suite
    ├── fakes.py                   # In-memory job store, S3, and local command executor
    ├── test_agent_loop.py         # Tool loop limits, repeated calls, and compaction tests
    ├── test_job_resume.py         # Stage retry, job resume, checkpoint, and PostgresJobRepository tests
    ├── test_agent_worker.py       # AgentWorker execution, prompts, and output unit tests
    ├── test_command_execution.py  # Command execution manager unit and integration tests
    ├── test_graph_executor.py     # GraphExecutor sequential execution, state, and task tracking tests
    ├── test_init_worker.py        # StoreInitWorker unit tests
    ├── test_job_manager.py        # JobManager unit tests
    ├── test_planner.py            # Planner live LLM, task list, and graph verification tests
    ├── test_rabbitmq_config.py    # RabbitMQConfig unit tests
    ├── test_schemas.py            # Job schema validation tests
    └── test_tools.py              # Tool unit tests
```

---

## 9. Architecture Maintenance Policy

- `architecture.md` must be updated whenever any architectural change, structural modification, component addition, or design pattern change is made.
- Do not add dates to this document.
