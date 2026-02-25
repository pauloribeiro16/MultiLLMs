const API_BASE = '/api';

// DOM Elements
const domainSelect = document.getElementById('domainSelect');
const modelSelect = document.getElementById('modelSelect');
const presetScenario = document.getElementById('presetScenario');
const customQuestionRAG = document.getElementById('customQuestionRAG');
const btnStartRag = document.getElementById('btnStartRag');
const errorMsgEl = document.getElementById('errorMsg');
const currentDomainLabel = document.getElementById('currentDomainLabel');
const chatFeed = document.getElementById('chatFeed');
const emptyState = document.getElementById('emptyState');
const chatInputArea = document.getElementById('chatInputArea');
const chatInput = document.getElementById('chatInput');
const btnSend = document.getElementById('btnSend');
const loaderOverlay = document.getElementById('loaderOverlay');
const loaderText = document.getElementById('loaderText');

// Ollama DOM
const ollamaStatusText = document.getElementById('ollamaStatusText');
const btnToggleOllama = document.getElementById('btnToggleOllama');

// State
let isOllamaRunning = false;
let pollingInterval = null;
let currentDomain = null;
let currentModel = null;
let isInitialized = false;

// Initialization functions
async function checkOllamaStatus() {
    try {
        const res = await fetch(`${API_BASE}/ollama/status`);
        const data = await res.json();

        if (data.status === 'running') {
            if (!isOllamaRunning) {
                isOllamaRunning = true;
                ollamaStatusText.innerText = 'Online';
                ollamaStatusText.className = 'status-online';
                btnToggleOllama.innerText = 'Stop Ollama';
                fetchDomains();
                fetchModels();
            }
        } else {
            if (isOllamaRunning || ollamaStatusText.innerText === 'Checking...') {
                isOllamaRunning = false;
                ollamaStatusText.innerText = 'Offline';
                ollamaStatusText.className = 'status-offline';
                btnToggleOllama.innerText = 'Start Ollama';
                domainSelect.innerHTML = '<option value="">Ollama is offline.</option>';
                modelSelect.innerHTML = '<option value="">Ollama is offline.</option>';
                validateStartBtn();
            }
        }
    } catch (e) {
        console.error("Status check failed", e);
    }
}

async function toggleOllama() {
    try {
        const endpoint = isOllamaRunning ? '/ollama/stop' : '/ollama/start';
        btnToggleOllama.disabled = true;
        ollamaStatusText.innerText = isOllamaRunning ? 'Stopping...' : 'Starting...';
        ollamaStatusText.className = 'status-pending';

        await fetch(`${API_BASE}${endpoint}`, { method: 'POST' });
        setTimeout(() => { btnToggleOllama.disabled = false; }, 2000);
    } catch (e) {
        showError(`Failed to toggle Ollama: ${e.message}`);
        btnToggleOllama.disabled = false;
    }
}

async function fetchDomains() {
    try {
        const res = await fetch(`${API_BASE}/rag/domains`);
        if (!res.ok) throw new Error("Failed to load domains");
        const data = await res.json();

        domainSelect.innerHTML = '<option value="">-- Choose a Regulation --</option>';
        data.domains.forEach(d => {
            const opt = document.createElement('option');
            opt.value = d;
            opt.innerText = d;
            domainSelect.appendChild(opt);
        });
    } catch (e) {
        console.error(e);
        domainSelect.innerHTML = '<option value="">Error loading domains.</option>';
    }
}

async function fetchModels() {
    try {
        const res = await fetch(`${API_BASE}/models`);
        if (!res.ok) throw new Error("Failed to load models");
        const data = await res.json();

        modelSelect.innerHTML = '<option value="">-- Choose an LLM --</option>';
        data.models.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.name;
            opt.innerText = `${m.name} (Score: ${m.score})`;
            modelSelect.appendChild(opt);
        });
    } catch (e) {
        console.error(e);
        modelSelect.innerHTML = '<option value="">Error loading models.</option>';
    }
}

function validateStartBtn() {
    if (domainSelect.value && modelSelect.value && isOllamaRunning && !isInitialized) {
        btnStartRag.disabled = false;
    } else {
        btnStartRag.disabled = true;
    }
}

function initializeRag() {
    currentDomain = domainSelect.value;
    currentModel = modelSelect.value;
    isInitialized = true;

    // Lock UI
    domainSelect.disabled = true;
    modelSelect.disabled = true;
    btnStartRag.disabled = true;
    btnStartRag.innerHTML = `<span>Session Active 🟢</span>`;

    emptyState.classList.add('hidden');
    chatInputArea.classList.remove('hidden');
    currentDomainLabel.innerText = `Active Session: ${currentDomain}`;

    // Add greeting
    appendMessage('system', `Ready to query the **${currentDomain}** regulatory database using ${currentModel}. What would you like to know?`);

    // If a initial question was provided (either preset or custom), trigger it
    const initialQuestion = presetScenario.value || customQuestionRAG.value.trim();
    if (initialQuestion) {
        chatInput.value = initialQuestion;
        chatInput.dispatchEvent(new Event('input')); // Trigger resize
        sendQuery();
    }
}

function setLoader(active, text = "Processing...") {
    if (active) {
        loaderOverlay.classList.remove('hidden');
        loaderText.innerText = text;
    } else {
        loaderOverlay.classList.add('hidden');
    }
}

async function sendQuery() {
    const q = chatInput.value.trim();
    if (!q) return;

    chatInput.value = '';
    chatInput.style.height = '24px'; // Reset height
    appendMessage('user', q);

    setLoader(true, "Querying Database...");

    try {
        const res = await fetch(`${API_BASE}/rag/query`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model_name: currentModel,
                domain_key: currentDomain,
                question: q
            })
        });

        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(errorData.detail || "Query failed");
        }

        const data = await res.json();
        appendMessage('bot', data.response, data.citations, data.trace);

    } catch (e) {
        appendMessage('error', `Error: ${e.message}`);
    } finally {
        setLoader(false);
    }
}

function appendMessage(role, text, citations = null, trace = null) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-message ${role}`;

    let contentHtml = "";

    // If there is trace data (retrieval stages), render them first
    if (trace && role === 'bot') {
        contentHtml += `
            <div class="rag-step-container">
                <details class="rag-tier tier-1">
                    <summary>🧩 Tier 1: Initial Retrieval (Top 10)</summary>
                    <div class="rag-tier-content"><pre>${DOMPurify.sanitize(trace.initial || "No initial nodes.")}</pre></div>
                </details>
                <details class="rag-tier tier-2">
                    <summary>⚖️ Tier 2: Selected for LLM (Top 3 Reranked)</summary>
                    <div class="rag-tier-content"><pre>${DOMPurify.sanitize(trace.reranked || "No reranked nodes.")}</pre></div>
                </details>
                <details class="rag-tier tier-3">
                    <summary>📝 Tier 3: Final Model Prompt</summary>
                    <div class="rag-tier-content"><pre>${DOMPurify.sanitize(trace.final_prompt || "No prompt generated.")}</pre></div>
                </details>
            </div>
        `;
    }

    contentHtml += DOMPurify.sanitize(marked.parse(text));

    if (citations && citations.trim().length > 0) {
        contentHtml += `
            <details class="citations-panel">
                <summary>View Source IDs</summary>
                <div class="citations-content">
                    ${DOMPurify.sanitize(marked.parse(citations))}
                </div>
            </details>
        `;
    }

    msgDiv.innerHTML = `
        <div class="msg-avatar">${role === 'user' ? '🧑‍💻' : (role === 'system' ? '⚙️' : '🤖')}</div>
        <div class="msg-content">${contentHtml}</div>
    `;

    chatFeed.appendChild(msgDiv);
    chatFeed.scrollTop = chatFeed.scrollHeight;
}

// Event Listeners
domainSelect.addEventListener('change', validateStartBtn);
modelSelect.addEventListener('change', validateStartBtn);
btnToggleOllama.addEventListener('click', toggleOllama);
btnStartRag.addEventListener('click', initializeRag);
btnSend.addEventListener('click', sendQuery);

presetScenario.addEventListener('change', () => {
    chatInput.value = presetScenario.value;
    chatInput.dispatchEvent(new Event('input')); // Trigger resize
});

customQuestionRAG.addEventListener('input', () => {
    chatInput.value = customQuestionRAG.value;
    chatInput.dispatchEvent(new Event('input')); // Trigger resize
});

chatInput.addEventListener('input', () => {
    chatInput.style.height = '24px';
    chatInput.style.height = chatInput.scrollHeight + 'px';
});

chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendQuery();
    }
});

// Init
checkOllamaStatus();
pollingInterval = setInterval(checkOllamaStatus, 3000);
