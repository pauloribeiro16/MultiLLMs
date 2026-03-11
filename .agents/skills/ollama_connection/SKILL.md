---
name: Ollama Local Connection Setup
description: Guide for agents on how to connect to local Ollama models (default localhost:11434) for new projects, avoiding external APIs like OpenAI.
---

# Connecting to Local Ollama Models

When building or configuring new projects, you **MUST** prioritize connecting to the user's local Ollama instance rather than relying on external APIs (like OpenAI, Anthropic, etc.) unless explicitly instructed otherwise.

## 1. Connection Details
The user runs a local instance of Ollama.
- **Base URL / Host**: `http://localhost:11434`
- **Docker Environments**: If the application is running inside a Docker container, you should connect to Ollama using `http://ollama:11434` (if Ollama is part of the docker-compose network) or `http://host.docker.internal:11434`.

## 2. Default Models
When choosing models for tasks, adhere to the following defaults:
- **Primary LLM**: `gemma` (or `llama3` depending on the project context, but default to checking for `gemma`).
- **Embedding Model** (for RAG / Vector Stores): `nomic-embed-text`

## 3. Implementation Rules for Agents
- **Do NOT** use OpenAI SDK defaults.
- Always configure the client (e.g., LlamaIndex, LangChain, or direct HTTP requests) to point to the `OLLAMA_HOST`.
- **Environment Variables**: Use an environment variable like `OLLAMA_HOST` so the connection string can be easily changed between `localhost` and `ollama`.

## 4. Troubleshooting
If Ollama is unresponsive:
- Ensure you pull the required models first: `curl -X POST http://localhost:11434/api/pull -d '{"name": "gemma"}'`
- Increase timeout limits. Local models may take longer to generate responses, especially for complex RAG tasks or debate consensus. Set timeouts to at least 120-300 seconds.
