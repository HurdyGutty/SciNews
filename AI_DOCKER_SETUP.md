# Ollama-only Docker setup for SciNews AI summaries

This project uses Docker only for the local AI service. The backend and frontend can still run normally with `npm run dev`.

## What this starts

`docker-compose.ai.yml` starts:

- `ollama`: the local Ollama API server on `http://localhost:11434`
- `ollama-pull`: a one-time helper container that automatically downloads `qwen2.5:1.5b`

The selected model is `qwen2.5:1.5b` because it is a Qwen model that is safely under 2 GB and easier to ship/run than `qwen2.5:3b`.

## Start Ollama and auto-download the model

From the project root:

```bash
docker compose -f docker-compose.ai.yml up -d
```

The first run will download the model into the Docker volume `ollama-data`. Later runs reuse the cached model.

## Backend environment

In `backend/.env`, use:

```env
SUMMARIZATION_PROVIDER="ollama"
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:1.5b"
OLLAMA_TIMEOUT_MS="30000"
```

`SUMMARIZATION_PROVIDER="ollama"` is the default backend summarization mode. It sends a non-streaming `POST /api/generate` request to Ollama, asks the configured model for a concise two-sentence abstract summary, and limits generation with low temperature plus a short prediction budget.

For development without Docker/Ollama, switch to the deterministic fallback provider:

```env
SUMMARIZATION_PROVIDER="extractive"
```

The extractive provider summarizes by returning the first sentence, or a short trimmed slice when no sentence boundary is found. It is useful for tests and offline development, but it is not the default smart-summary path.

## Backend startup warm-up

When the backend starts, it calls the configured summarization provider once with a tiny warm-up abstract. This loads the local Ollama model before the first user-triggered summary request.

- Successful warm-up logs `Summarization service warm-up completed.`
- Failed warm-up logs a warning and does not stop the API server.
- If Ollama remains unavailable, uncached summary requests return `502 UPSTREAM_ERROR`.

## Run the app normally

Start the backend:

```bash
cd backend
npm run dev
```

Start the frontend:

```bash
cd frontend
npm run dev
```

## Use summaries

When Ollama is running, the existing backend endpoint generates summaries through the local Dockerized AI service:

```txt
POST /api/papers/:paperId/summary
```

Summary behavior is cache-first:

- If a paper already has a non-empty `summary`, the endpoint returns it with `cached: true` and does not call Ollama.
- If the summary is missing or blank, the backend calls Ollama, stores the generated text on the paper record, emits `paper.summarized`, and returns `cached: false`.
- Empty Ollama responses, HTTP failures, connection failures, and timeouts are converted to client-safe upstream errors.

## Health checks and troubleshooting

Check that the containers are running:

```bash
docker compose -f docker-compose.ai.yml ps
```

Check that Ollama exposes the downloaded model:

```bash
curl http://localhost:11434/api/tags
```

If summaries fail locally:

1. Confirm Docker is running.
2. Confirm `scinews-ollama` is healthy and port `11434` is available.
3. Confirm `qwen2.5:1.5b` appears in `/api/tags`.
4. Confirm `backend/.env` uses `OLLAMA_BASE_URL="http://localhost:11434"`.
5. Increase `OLLAMA_TIMEOUT_MS` if the machine is slow on first model load.

## Stop Ollama

```bash
docker compose -f docker-compose.ai.yml down
```

To remove the downloaded model volume too:

```bash
docker compose -f docker-compose.ai.yml down -v
```