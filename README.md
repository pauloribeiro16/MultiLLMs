# MultiLLMs: Regulatory RAG & Expert Assessor

MultiLLMs is a sophisticated AI-driven platform for automated regulatory compliance analysis. It leverages Large Language Models (LLMs) and Retrieval-Augmented Generation (RAG) to evaluate the applicability of complex European regulations like the **AI Act**, **CRA**, **DORA**, **GDPR**, and **NIS 2**.

## 🚀 Key Features

### 1. Regulatory RAG QA
- **Context-Aware Retrieval**: Uses LlamaIndex and Qdrant to retrieve precise regulatory articles based on user queries.
- **Multilingual Support**: Processes legal texts and provides structured answers in English.
- **Pre-indexed Domains**: Includes built-in support for AI Act, Cyber Resilience Act (CRA), DORA, GDPR, and NIS 2.

### 2. Multi-Expert Assessor
A specialized 3-step pipeline for in-depth compliance evaluation:
1.  **Step 1: Criteria Extraction**: Identifies key regulatory obligations and conditions from the legal text.
2.  **Step 2: In-Depth Evaluation**: An "auditor view" that assesses the case against each extracted criterion.
3.  **Step 3: Final Applicability Decision**: Resolves complex Boolean logic (AND/OR/NOT) to determine final applicability, provided as a Markdown table.

### 3. LLM Consensus & Debate
- **Multi-Model Orchestration**: Supports simultaneous execution across multiple models (e.g., phi4, gemma, llama3).
- **Consensus Mechanism**: Weighted voting and debate rounds to minimize hallucination and ensure high-accuracy legal interpretation.

## 🛠️ Technical Stack
- **Backend**: FastAPI (Python)
- **RAG Engine**: LlamaIndex, Qdrant (Vector Store)
- **LLM Integration**: Ollama (local model serving)
- **Frontend**: Vanilla JS, CSS3, HTML5 (Telemetric Dashboards)

## ⚙️ Installation & Setup

### Prerequisites
- [Ollama](https://ollama.com/) installed and running on port `11434`.
- Python 3.10+ installed.

### Environment Setup
1.  Clone the repository and navigate to the project root.
2.  Use the recommended virtual environment:
    ```bash
    source ../shared-venv/bin/activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements_backup.txt
    ```

### Running the Application
Start the FastAPI server:
```bash
python3 api.py
```
Accesse the dashboards at:
- **Expert Assessor**: `http://localhost:8000/static/assessor.html`
- **Regulatory RAG**: `http://localhost:8000/static/rag.html`

## 📂 Project Structure
- `api.py`: FastAPI backend and REST endpoints.
- `src/rag_engine.py`: Core RAG and Expert pipeline logic.
- `src/config.py`: Domain registrations and system prompts.
- `static/`: Frontend dashboard assets.
- `data/`: Source regulatory texts (CRA.txt, AI_Act.txt, etc.).
- `storage/`: Qdrant vector indices.

---
*Created for Cyber Resilience and AI Regulation Analysis.*
