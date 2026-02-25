import sys
import os
import requests
import beaupy
from datetime import datetime
from src.config import DOMAINS, OLLAMA_BASE_URL, LOGS_DIR, SYSTEM_PROMPT
from src.rag_engine import RAGEngine

def get_ollama_models():
    try:
        response = requests.get(f"{OLLAMA_BASE_URL}/api/tags")
        response.raise_for_status()
        data = response.json()
        return [model["name"] for model in data.get("models", [])]
    except Exception as e:
        print(f"Error connecting to Ollama: {e}")
        return []

def format_source_nodes(source_nodes):
    if not source_nodes:
        return "  No source nodes found."
    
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

def main():
    print("==========================================")
    print("   🛡️  AI COMPLIANCE CENTRAL SYSTEM   ")
    print("==========================================\n")

    # 1. Seleção do Domínio
    domain_names = list(DOMAINS.keys())
    print("Which regulation do you want to work on today?")
    selected_domain_key = beaupy.select(domain_names, cursor="> ", cursor_style="cyan")
    
    if not selected_domain_key:
        print("No domain selected. Exiting.")
        sys.exit(0)

    # 1.5 Seleção do Modelo
    print("\nWhich LLM model do you want to use?")
    available_models = get_ollama_models()
    if not available_models:
        print("⚠️  No models found in Ollama. Check if the service is running.")
        sys.exit(1)
        
    selected_model = beaupy.select(available_models, cursor="> ", cursor_style="cyan")
    if not selected_model:
        print("No model selected. Exiting.")
        sys.exit(0)
    print(f"🧠 Selected model: {selected_model}")

    selected_config = DOMAINS[selected_domain_key]
    print(f"\n📂 Loading context for: {selected_domain_key}")
    print(f"📄 Files: {selected_config['files']}")

    # Create log file
    os.makedirs(LOGS_DIR, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    log_file = os.path.join(LOGS_DIR, f"rag_log_{timestamp}.txt")
    
    with open(log_file, "w", encoding="utf-8") as f:
        f.write(f"--- RAG SESSION LOG ---\n")
        f.write(f"Timestamp: {timestamp}\n")
        f.write(f"Domain: {selected_domain_key}\n")
        f.write(f"Model: {selected_model}\n")
        f.write(f"System Prompt: {SYSTEM_PROMPT}\n")
        f.write("-" * 50 + "\n")
    
    print(f"📝 Logging to: {log_file}")

    # 2. Inicializar Motor
    engine = RAGEngine(llm_model_name=selected_model, log_file=log_file)
    try:
        index = engine.get_index(selected_config)
    except Exception as e:
        print(f"Critical error loading index: {e}")
        sys.exit(1)

    # 3. Configurar Motor de Chat
    # Uses the engine method to include reranking and logging
    query_engine = engine.get_chat_engine(index)

    # 4. Loop de Chat
    print(f"\n✅ System ready! You can ask questions about {selected_domain_key}.")
    print("Type 'exit' or 'quit' to finish.\n")

    while True:
        user_input = input("❓ Question: ")
        if user_input.lower() in ["sair", "exit", "quit"]:
            break
        
        if not user_input.strip():
            continue

        with open(log_file, "a", encoding="utf-8") as f:
            f.write(f"\n\n{'='*20} NEW QUERY {'='*20}\n")
            f.write(f"❓ User Prompt: {user_input}\n")

        response = query_engine.chat(user_input)
        
        with open(log_file, "a", encoding="utf-8") as f:
            if hasattr(response, 'source_nodes') and response.source_nodes:
                f.write(f"\n  [DEBUG] RETRIEVED NODES (Context for LLM):\n")
                f.write(format_source_nodes(response.source_nodes))
                f.write("\n")
            else:
                f.write("\n  [DEBUG] No source nodes retrieved.\n")
            f.write(f"\n🤖 Model Response:\n{response}\n")
            f.write("-" * 50 + "\n")
            
        print(f"\n🤖 Answer:\n{response}\n")
        print("-" * 40)

if __name__ == "__main__":
    main()