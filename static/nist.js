// nist.js - NIST CSF 2.0 AI Chat Interface

document.addEventListener('DOMContentLoaded', () => {
    const ollamaStatusText = document.getElementById('ollamaStatusText');
    const modelSelect = document.getElementById('modelSelect');
    const presetSelect = document.getElementById('presetSelect');
    const btnSend = document.getElementById('btnSend');
    const btnClearChat = document.getElementById('btnClearChat');
    const chatInput = document.getElementById('chatInput');
    const chatFeed = document.getElementById('chatFeed');
    const emptyState = document.getElementById('emptyState');
    const currentStatusLabel = document.getElementById('currentStatusLabel');
    const errorMsg = document.getElementById('errorMsg');

    let chatHistory = [];

    // --- Helpers ---
    function showError(msg) {
        errorMsg.textContent = msg;
        setTimeout(() => { errorMsg.textContent = ''; }, 6000);
    }

    // --- Ollama Status ---
    async function checkOllamaStatus() {
        try {
            const resp = await fetch('/api/ollama/status');
            const data = await resp.json();
            if (data.status === 'running') {
                ollamaStatusText.textContent = 'Online';
                ollamaStatusText.className = 'status-online';
            } else {
                ollamaStatusText.textContent = 'Offline';
                ollamaStatusText.className = 'status-offline';
            }
        } catch (e) {
            ollamaStatusText.textContent = 'Offline';
            ollamaStatusText.className = 'status-offline';
        }
    }

    // --- Load Models ---
    async function loadModels() {
        try {
            const resp = await fetch('/api/models');
            const data = await resp.json();
            modelSelect.innerHTML = '<option value="">-- Select a Model --</option>';
            data.models.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.name;
                opt.textContent = m.name;
                modelSelect.appendChild(opt);
            });
            updateSendButton();
        } catch (e) {
            modelSelect.innerHTML = '<option value="">-- Error loading models --</option>';
        }
    }

    function updateSendButton() {
        btnSend.disabled = !modelSelect.value;
    }
    modelSelect.addEventListener('change', updateSendButton);

    // --- Preset questions ---
    presetSelect.addEventListener('change', (e) => {
        if (e.target.value) {
            chatInput.value = e.target.value;
            presetSelect.value = '';
            chatInput.dispatchEvent(new Event('input'));
        }
    });

    // --- Auto-resize textarea ---
    chatInput.addEventListener('input', () => {
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 160) + 'px';
    });

    // --- Send on Enter ---
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (!btnSend.disabled) btnSend.click();
        }
    });

    // --- Send Message ---
    btnSend.addEventListener('click', async () => {
        const message = chatInput.value.trim();
        const model = modelSelect.value;
        if (!message || !model) return;

        chatInput.value = '';
        chatInput.style.height = 'auto';
        btnSend.disabled = true;

        // Hide empty state
        if (emptyState) emptyState.style.display = 'none';

        // Render user message
        appendMessage('user', message);

        currentStatusLabel.textContent = `Thinking...`;

        try {
            const resp = await fetch('/api/nist/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model_name: model,
                    message: message,
                    history: chatHistory
                })
            });

            if (!resp.ok) {
                const err = await resp.json();
                throw new Error(err.detail || 'Server error');
            }

            const data = await resp.json();

            if (data.workflow_id) {
                addActiveAssessment(data.workflow_id);
            }

            appendMessage('assistant', data.response, model, data.tool_used);

            // Update history for multi-turn chat
            chatHistory.push({ role: 'user', content: message });
            chatHistory.push({ role: 'assistant', content: data.response });

            currentStatusLabel.textContent = data.tool_used
                ? `${model} used an MCP tool to answer.`
                : `${model} answered.`;

        } catch (err) {
            showError(err.message);
            currentStatusLabel.textContent = 'Error occurred.';
        } finally {
            updateSendButton();
        }
    });

    // --- Clear Chat ---
    btnClearChat.addEventListener('click', () => {
        chatHistory = [];
        chatFeed.innerHTML = '';
        if (emptyState) {
            emptyState.style.display = '';
            chatFeed.appendChild(emptyState);
        }
        currentStatusLabel.textContent = 'Ask the AI a NIST CSF 2.0 question.';
    });

    // --- Render Messages ---
    function appendMessage(role, content, model = '', toolUsed = false) {
        const wrapper = document.createElement('div');
        wrapper.className = `response-card ${role === 'user' ? 'user-message' : ''}`;

        let headerHtml = '';
        if (role === 'assistant') {
            const toolBadge = toolUsed
                ? `<span class="score-badge" style="background: var(--primary); color: white; font-size: 0.7rem; padding: 2px 8px; border-radius: 20px; margin-left: 8px;">🔧 MCP Tool Used</span>`
                : '';
            headerHtml = `<div class="card-header"><div class="model-title">🤖 ${model}${toolBadge}</div></div>`;
        } else {
            headerHtml = `<div class="card-header"><div class="model-title" style="color: var(--primary);">👤 You</div></div>`;
        }

        // Check for charts
        let cleanContent = content;
        let chartData = null;
        const chartRegex = /```json_chart\s*([\s\S]*?)\s*```/;
        const match = cleanContent.match(chartRegex);
        if (match) {
            try {
                chartData = JSON.parse(match[1].trim());
                cleanContent = cleanContent.replace(chartRegex, '<div class="chart-container" style="position: relative; height:300px; width:100%; max-width: 600px; margin: 20px 0;"><canvas class="assessment-chart"></canvas></div>');
            } catch (e) {
                console.error("Failed to parse chart JSON", e);
            }
        }

        const html = DOMPurify.sanitize(marked.parse(cleanContent));
        wrapper.innerHTML = `${headerHtml}<div class="md-content">${html}</div>`;
        chatFeed.appendChild(wrapper);

        // Render chart if present
        if (chartData && window.Chart) {
            const canvas = wrapper.querySelector('.assessment-chart');
            if (canvas) {
                new Chart(canvas, {
                    type: chartData.type || 'bar',
                    data: chartData.data,
                    options: { maintainAspectRatio: false }
                });
            }
        }

        chatFeed.scrollTop = chatFeed.scrollHeight;
    }

    // --- Init ---
    checkOllamaStatus();
    loadModels();
    setInterval(checkOllamaStatus, 15000);
});
