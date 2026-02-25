const API_BASE = '/api';

// DOM Elements
const modelListEl = document.getElementById('modelList');
const modelsLoadingEl = document.getElementById('modelsLoading');
const presetScenarioEl = document.getElementById('presetScenario');
const customQuestionEl = document.getElementById('customQuestion');
const btnStartPhaseA = document.getElementById('btnStartPhaseA');
const errorMsgEl = document.getElementById('errorMsg');

const ollamaStatusText = document.getElementById('ollamaStatusText');
const btnToggleOllama = document.getElementById('btnToggleOllama');

const statusIndicator = document.getElementById('statusIndicator');
const pulseDot = statusIndicator.querySelector('.pulse-dot');
const currentPhaseLabel = document.getElementById('currentPhaseLabel');
const roundActions = document.getElementById('roundActions');
const btnNextRound = document.getElementById('btnNextRound');
const btnFinalConsensus = document.getElementById('btnFinalConsensus');
const debateFeed = document.getElementById('debateFeed');
const loaderOverlay = document.getElementById('loaderOverlay');
const loaderText = document.getElementById('loaderText');

// State Management
let availableModels = [];
let selectedModels = [];
let currentQuestion = '';
let currentRound = 0;
let previousResults = {}; // { modelName: responseText }
let logFilePath = ''; // Track the logger file path
let isOllamaRunning = false;
let pollingInterval = null;

// Ollama Management
async function checkOllamaStatus() {
    try {
        const res = await fetch(`${API_BASE}/ollama/status`);
        const data = await res.json();
        console.log("Ollama Status Check:", data.status);

        if (data.status === 'running') {
            if (!isOllamaRunning) {
                // Just came online or initial load
                console.log("Ollama is online. Fetching models...");
                isOllamaRunning = true;
                ollamaStatusText.innerText = 'Online';
                ollamaStatusText.className = 'status-online';
                btnToggleOllama.innerText = 'Stop Ollama';
                fetchModels(); // Refresh available models
            }
        } else {
            if (isOllamaRunning || ollamaStatusText.innerText === 'Checking...') {
                // Just went offline
                isOllamaRunning = false;
                ollamaStatusText.innerText = 'Offline';
                ollamaStatusText.className = 'status-offline';
                btnToggleOllama.innerText = 'Start Ollama';
                modelListEl.innerHTML = '<p class="text-sm error-msg">Ollama is offline.</p>';
                availableModels = [];
                selectedModels = [];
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

        // Polling will naturally pick up the change within a couple seconds
        setTimeout(() => { btnToggleOllama.disabled = false; }, 2000);

    } catch (e) {
        showError(`Failed to toggle Ollama: ${e.message}`);
        btnToggleOllama.disabled = false;
    }
}

// Fetch Models on Load
async function fetchModels() {
    console.log("Fetching models...");
    try {
        const res = await fetch(`${API_BASE}/models`);
        if (!res.ok) throw new Error(`HTTP Error: ${res.status}`);
        const data = await res.json();
        console.log("Fetched Models Data:", data);
        availableModels = data.models;
        renderModelList();
    } catch (err) {
        console.error("Fetch Models Error:", err);
        showError('Could not load models. Ensure Ollama is running.');
        modelsLoadingEl.innerHTML = 'Error loading models.';
    }
}

function renderModelList() {
    modelListEl.innerHTML = '';
    if (availableModels.length === 0) {
        modelListEl.innerHTML = '<p class="text-sm">No models found with valid scores.</p>';
        return;
    }

    availableModels.forEach(model => {
        const item = document.createElement('div');
        item.className = 'model-item';
        item.innerHTML = `
            <span class="model-name">${model.name}</span>
            <span class="score-badge">${model.score}%</span>
        `;

        item.addEventListener('click', () => {
            item.classList.toggle('selected');
            if (item.classList.contains('selected')) {
                selectedModels.push(model.name);
            } else {
                selectedModels = selectedModels.filter(m => m !== model.name);
            }
            validateStartBtn();
        });

        modelListEl.appendChild(item);
    });
}

// Input Handlers
presetScenarioEl.addEventListener('change', (e) => {
    if (e.target.value) {
        customQuestionEl.value = e.target.value;
    }
    validateStartBtn();
});

customQuestionEl.addEventListener('input', validateStartBtn);

function validateStartBtn() {
    const hasModels = selectedModels.length >= 2;
    const hasQuestion = customQuestionEl.value.trim().length > 10;

    if (hasModels && hasQuestion) {
        btnStartPhaseA.disabled = false;
        errorMsgEl.innerText = '';
    } else {
        btnStartPhaseA.disabled = true;
        if (!hasModels && selectedModels.length > 0) errorMsgEl.innerText = 'Select at least 2 models.';
        else if (!hasQuestion) errorMsgEl.innerText = 'Enter a valid scenario/question.';
    }
}

function showError(msg) {
    errorMsgEl.innerText = msg;
    setTimeout(() => errorMsgEl.innerText = '', 5000);
}

// UI State Transformers
function setProcessingState(isProcessing, text = "Processing...") {
    if (isProcessing) {
        loaderText.innerText = text;
        loaderOverlay.classList.remove('hidden');
        pulseDot.classList.add('active');
        btnStartPhaseA.disabled = true;
        roundActions.classList.add('hidden');
    } else {
        loaderOverlay.classList.add('hidden');
        pulseDot.classList.remove('active');
    }
}

function updatePhaseLabel(label) {
    currentPhaseLabel.innerText = label;
}

// API Calls
async function startPhaseA() {
    currentQuestion = customQuestionEl.value.trim();
    setProcessingState(true, "Phase A: Initializing...");
    updatePhaseLabel("Phase A: Independent Analysis");

    try {
        // Init Logger
        const initRes = await fetch(`${API_BASE}/init_logger`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                selected_models: selectedModels,
                question: currentQuestion
            })
        });
        if (!initRes.ok) throw new Error('Logger initialization failed');
        const initData = await initRes.json();
        logFilePath = initData.log_file_path;
        currentRound = 0;
        previousResults = {};

        debateFeed.innerHTML = '';
        const divider = document.createElement('div');
        divider.className = 'round-divider';
        divider.innerHTML = `<span>Phase A: Independent Analysis</span>`;
        debateFeed.appendChild(divider);

        // Fetch each model sequentially
        for (const model of selectedModels) {
            setProcessingState(true, `Phase A: Waiting for ${model}...`);
            const res = await fetch(`${API_BASE}/phase_a_step`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model_name: model,
                    question: currentQuestion,
                    log_file_path: logFilePath
                })
            });
            if (!res.ok) throw new Error(`Phase A failed for ${model}`);
            const data = await res.json();

            previousResults[model] = data.response;
            renderDebateCard(model, data.response, null); // render immediately
        }

        roundActions.classList.remove('hidden');
        document.querySelector('.sidebar').style.opacity = '0.5';
        document.querySelector('.sidebar').style.pointerEvents = 'none';

    } catch (err) {
        showError(err.message);
        updatePhaseLabel("Error Occurred");
    } finally {
        setProcessingState(false);
    }
}

async function runNextDebateRound() {
    currentRound++;
    updatePhaseLabel(`Phase C: Debate Round ${currentRound}`);

    const divider = document.createElement('div');
    divider.className = 'round-divider';
    divider.innerHTML = `<span>Round ${currentRound} Results</span>`;
    debateFeed.appendChild(divider);

    try {
        const newResults = {};
        let bestScore = 0;
        let bestModel = '';

        // Find leader for this round visually
        for (const m of availableModels) {
            if (selectedModels.includes(m.name) && m.score > bestScore) {
                bestScore = m.score;
                bestModel = m.name;
            }
        }

        for (const model of selectedModels) {
            setProcessingState(true, `Phase C: Waiting for ${model}...`);
            const res = await fetch(`${API_BASE}/debate_round_step`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model_name: model,
                    selected_models: selectedModels,
                    question: currentQuestion,
                    previous_results: previousResults, // Send full previous round context
                    round_num: currentRound,
                    log_file_path: logFilePath
                })
            });
            if (!res.ok) throw new Error(`Debate Round failed for ${model}`);
            const data = await res.json();

            newResults[model] = data.response;
            renderDebateCard(model, data.response, bestModel);
        }

        previousResults = newResults; // Update state for next round
        roundActions.classList.remove('hidden');

    } catch (err) {
        showError(err.message);
    } finally {
        setProcessingState(false);
    }
}

async function generateFinalConsensus() {
    setProcessingState(true, "Synthesizing Final Consensus...");
    updatePhaseLabel("Final Consensus Phase");

    try {
        const res = await fetch(`${API_BASE}/consensus`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                selected_models: selectedModels,
                question: currentQuestion,
                final_round_results: previousResults,
                log_file_path: logFilePath
            })
        });

        if (!res.ok) throw new Error('Consensus Failed');
        const data = await res.json();

        renderConsensus(data.leader, data.summary);

        roundActions.classList.add('hidden');
        updatePhaseLabel("Debate Concluded");

        // Show restart option
        const restartBtn = document.createElement('button');
        restartBtn.className = 'btn secondary';
        restartBtn.innerText = 'Start New Debate';
        restartBtn.style.marginTop = '24px';
        restartBtn.onclick = () => window.location.reload();
        debateFeed.appendChild(restartBtn);
        debateFeed.scrollTop = debateFeed.scrollHeight;

    } catch (err) {
        showError(err.message);
    } finally {
        setProcessingState(false);
    }
}

// Rendering
function renderDebateCard(modelName, markdownText, leaderName) {
    const modelInfo = availableModels.find(m => m.name === modelName);
    const score = modelInfo ? modelInfo.score : 'N/A';
    const isLeader = modelName === leaderName;

    const card = document.createElement('div');
    card.className = `glass-panel response-card ${isLeader ? 'leader' : ''}`;

    // Parse Markdown safely
    const htmlContent = DOMPurify.sanitize(marked.parse(markdownText));

    card.innerHTML = `
        <div class="card-header">
            <span class="model-title">
                ${isLeader ? '<span class="crown-icon">👑</span>' : ''}
                ${modelName}
            </span>
            <span class="score-pill">Score: ${score}%</span>
        </div>
        <div class="md-content">
            ${htmlContent}
        </div>
    `;

    debateFeed.appendChild(card);

    // Scroll to bottom
    setTimeout(() => {
        debateFeed.scrollTop = debateFeed.scrollHeight;
    }, 100);
}

function renderConsensus(leaderName, summaryText) {
    const divider = document.createElement('div');
    divider.className = 'round-divider';
    divider.innerHTML = `<span>Final Decision Support Report</span>`;
    debateFeed.appendChild(divider);

    const card = document.createElement('div');
    card.className = `glass-panel response-card consensus-card`;

    const htmlContent = DOMPurify.sanitize(marked.parse(summaryText));

    card.innerHTML = `
        <div class="card-header">
            <span class="model-title">
                <span class="crown-icon">📊</span>
                Synthesized by Chief Analyst: ${leaderName}
            </span>
            <span class="score-pill" style="background:var(--bg-color); color:var(--text-secondary)">Official Consensus Record</span>
        </div>
        <div class="md-content">
            ${htmlContent}
        </div>
    `;

    debateFeed.appendChild(card);
}

// Event Listeners
btnStartPhaseA.addEventListener('click', startPhaseA);
btnNextRound.addEventListener('click', runNextDebateRound);
btnFinalConsensus.addEventListener('click', generateFinalConsensus);
btnToggleOllama.addEventListener('click', toggleOllama);

// Init
checkOllamaStatus();
pollingInterval = setInterval(checkOllamaStatus, 3000);
