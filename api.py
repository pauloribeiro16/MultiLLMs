from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Dict
import uvicorn
import os
import subprocess
import requests
from fastapi.middleware.cors import CORSMiddleware

from MultiLLM import get_valid_models, MODEL_SCORES, run_phase_a_step, run_debate_round_step, run_final_consensus, CouncilLogger
from src.config import DOMAINS, OLLAMA_BASE_URL, LOGS_DIR, SYSTEM_PROMPT
from src.rag_engine import RAGEngine

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serving static files for the frontend
static_dir = os.path.join(os.path.dirname(__file__), "static")
if not os.path.exists(static_dir):
    os.makedirs(static_dir)

app.mount("/static", StaticFiles(directory=static_dir), name="static")

# Models for Request Validation
class SetupRequest(BaseModel):
    selected_models: List[str]
    question: str

class PhaseAStepRequest(BaseModel):
    model_name: str
    question: str
    log_file_path: str

class DebateStepRequest(BaseModel):
    model_name: str
    selected_models: List[str]
    question: str
    previous_results: Dict[str, str]
    round_num: int
    log_file_path: str

class ConsensusRequest(BaseModel):
    selected_models: List[str]
    question: str
    final_round_results: Dict[str, str]
    log_file_path: str

# RAG Models
class RagQueryRequest(BaseModel):
    model_name: str
    domain_key: str
    question: str

class AssessmentRequest(BaseModel):
    model_name: str
    domains: List[str]
    case_text: str

def format_source_nodes(source_nodes):
    if not source_nodes:
        return "No source nodes found."
    
    formatted_output = []
    for i, node_with_score in enumerate(source_nodes):
        node = node_with_score.node
        score = node_with_score.score
        meta = node.metadata
        
        # Construct identifier from available metadata
        identifier_parts = []
        if 'cwe_id' in meta: identifier_parts.append(f"{meta['cwe_id']}")
        if 'capec_id' in meta: identifier_parts.append(f"{meta['capec_id']}")
        if 'type' in meta: identifier_parts.append(str(meta['type']))
        if 'article_number' in meta: identifier_parts.append(f"Art. {meta['article_number']}")
        if 'paragraph' in meta: identifier_parts.append(f"Para. {meta['paragraph']}")
        if 'recital_number' in meta: identifier_parts.append(f"Recital {meta['recital_number']}")
        
        identifier = ", ".join(identifier_parts) if identifier_parts else "Metadata: " + str(meta)
        formatted_output.append(f"--- SOURCE NODE {i+1} (Score: {score:.4f}) | {identifier} ---\n{node.get_content()}")
        
    return "\n\n".join(formatted_output)

# Endpoints
@app.get("/api/ollama/status")
def get_ollama_status():
    """Check if Ollama is running by calling its API directly."""
    try:
        resp = requests.get("http://127.0.0.1:11435/api/tags", timeout=2)
        if resp.status_code == 200:
            return {"status": "running"}
        return {"status": "stopped"}
    except requests.exceptions.RequestException:
        return {"status": "stopped"}

@app.post("/api/ollama/start")
def start_ollama():
    """Start Ollama process."""
    try:
        subprocess.Popen(["env", "OLLAMA_MODELS=/500G/ollama_models", "OLLAMA_HOST=127.0.0.1:11435", "ollama", "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return {"status": "starting"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/ollama/stop")
def stop_ollama():
    """Kill Ollama process safely."""
    try:
        subprocess.run(["pkill", "ollama"], check=False)
        return {"status": "stopping"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/models")
def get_models():
    """Retrieve available models and their scores."""
    valid_models = get_valid_models()
    valid_models.sort(key=lambda m: MODEL_SCORES.get(m, 0), reverse=True)
    models_info = [{"name": m, "score": MODEL_SCORES.get(m, 0)} for m in valid_models]
    return {"models": models_info}

@app.post("/api/init_logger")
def init_logger(req: SetupRequest):
    """Initialize the logger and return the file path."""
    logger = CouncilLogger()
    logger.initialize(req.selected_models, req.question)
    return {"log_file_path": logger.filepath}

@app.post("/api/phase_a_step")
def execute_phase_a_step(req: PhaseAStepRequest):
    """Execute Phase A of the debate for a single model."""
    logger = CouncilLogger()
    logger.filepath = req.log_file_path # Re-attach the existing log file
    
    resp = run_phase_a_step(req.model_name, req.question, logger)
    return {
        "model": req.model_name,
        "response": resp
    }

@app.post("/api/debate_round_step")
def execute_debate_round_step(req: DebateStepRequest):
    """Execute a single round of debate for a single model."""
    logger = CouncilLogger()
    logger.filepath = req.log_file_path # Re-attach the existing log file
    
    resp = run_debate_round_step(req.model_name, req.selected_models, req.question, req.previous_results, logger, req.round_num)
    
    return {
        "model": req.model_name,
        "response": resp
    }

@app.post("/api/consensus")
def execute_consensus(req: ConsensusRequest):
    """Generate final consensus."""
    logger = CouncilLogger()
    logger.filepath = req.log_file_path # Re-attach the existing log file
    
    leader_model, summary = run_final_consensus(req.selected_models, req.question, req.final_round_results, logger)
    
    return {
        "leader": leader_model,
        "summary": summary
    }

# --- RAG ENDPOINTS ---
@app.get("/api/rag/domains")
def get_rag_domains():
    """Retrieve available regulatory domains."""
    return {"domains": list(DOMAINS.keys())}

@app.post("/api/rag/query")
def execute_rag_query(req: RagQueryRequest):
    """Execute a single RAG chat query."""
    if req.domain_key not in DOMAINS:
        raise HTTPException(status_code=400, detail="Invalid domain selected.")
        
    selected_config = DOMAINS[req.domain_key]
    
    try:
        engine = RAGEngine(llm_model_name=req.model_name)
        index = engine.get_index(selected_config)
        query_engine = engine.get_chat_engine(index)
        
        response = query_engine.chat(req.question)
        
        # Capture traces
        initial_retrieval = format_source_nodes(engine.trace_initial) if hasattr(engine, 'trace_initial') else ""
        reranked_retrieval = format_source_nodes(engine.trace_reranked) if hasattr(engine, 'trace_reranked') else ""
        
        # Reconstruct the Final Prompt (roughly)
        # The context chat engine combines system prompt + context nodes + user question
        context_str = "\n\n".join([n.node.get_content() for n in engine.trace_reranked]) if hasattr(engine, 'trace_reranked') else ""
        final_prompt = f"--- SYSTEM PROMPT ---\n{SYSTEM_PROMPT}\n\n--- CONTEXT ---\n{context_str}\n\n--- USER QUESTION ---\n{req.question}"
        
        citations = ""
        if hasattr(response, 'source_nodes') and response.source_nodes:
            # We use the final source nodes for citations
            citations = format_source_nodes(response.source_nodes)
            
        return {
            "model": req.model_name,
            "response": str(response),
            "citations": citations,
            "trace": {
                "initial": initial_retrieval,
                "reranked": reranked_retrieval,
                "final_prompt": final_prompt
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/assess_case")
def assess_case(req: AssessmentRequest):
    """
    Executes the multi-step applicability assessment across multiple domains.
    """
    try:
        results = []
        for domain_name in req.domains:
            # Find domain config
            if domain_name not in DOMAINS:
                results.append({"domain": domain_name, "error": f"Domain {domain_name} not found in configuration."})
                continue
            
            domain_config = DOMAINS[domain_name].copy()
            domain_config['name'] = domain_name
            
            # Ensure logs directory exists
            if not os.path.exists(LOGS_DIR):
                os.makedirs(LOGS_DIR)
            
            # Use RAGEngine
            engine = RAGEngine(log_file=os.path.join(LOGS_DIR, f"assessment_{domain_name}.log"))
            assessment_result = engine.assess_applicability_multistep(domain_config, req.model_name, req.case_text)
            results.append(assessment_result)
            
        return {"model": req.model_name, "assessments": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run("api:app", host="127.0.0.1", port=8000, reload=True)
