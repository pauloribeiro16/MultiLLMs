// DOM Elements
const ollamaIndicator = document.getElementById('ollamaIndicator');
const btnToggleOllama = document.getElementById('btnToggleOllama');
const modelSelect = document.getElementById('modelSelect');
const domainCheckboxes = document.getElementById('domainCheckboxes');
const companyCaseInput = document.getElementById('companyCaseInput');
const btnLoadTinyTask = document.getElementById('btnLoadTinyTask');
const btnStartAssessment = document.getElementById('btnStartAssessment');
const resultsArea = document.getElementById('resultsArea');
const loader = document.getElementById('loader');
const errorMsg = document.getElementById('errorMsg');

// API Base
const API_BASE = 'http://127.0.0.1:8000/api';

// Example Case
const TINY_TASK_CASE = `- **Identidade & Localização:**
    - **Nome:** TinyTask Lda.
    - **Sede:** Lisboa, Portugal (Ecossistema de Startups).
    - **Dimensão:** Micro-empresa / Startup (8 funcionários, faturação < €2M).
- **Áreas de Serviço e Negócio:**
    - **Setor:** Tecnologia da Informação / Software.
    - **Sub-setor:** Ferramentas de Produtividade B2B (Business-to-Business).
    - **Serviço Essencial:** Não. A falha do serviço causa inconveniência, mas não paralisa a sociedade ou economia.
- **O "Produto" em Análise (Scope):**
    - **Nome:** *TinyTask Team Organizer*.
    - **Descrição:** Plataforma SaaS (Software as a Service) para gestão de tarefas partilhadas em equipas pequenas.
    - **Tecnologia:** Aplicação Web padrão e App Móvel simples. Lógica determinística (sem IA).
- **Dados Processados:**
    - **Tipos de Dados:** Dados de contacto (Email, Nome), Credenciais de Login, Conteúdo de tarefas (Texto livre não estruturado).
    - **Volume:** Baixo a Médio.

#### 1. Strategic & Regulatory Constraints
**1. Jurisdictional Footprint:** Domiciled in **Portugal (EU)**. Data processing occurs within the **European Economic Area (EEA)**.
**2. Organizational Scale & Economic Impact:** **Micro-enterprise**. 8 Employees. Revenue < €2 Million/year.
**3. Corporate Liability Structure:** **Autonomous Private Limited Company (Lda)**.
**4. Primary Industry Sector:** **Information Technology / Software**. Sub-sector: B2B Productivity Tools.
**5. Service Criticality:** **Non-Critical**.
**6. Regulated Financial Operations:** **No**.
**7. System/Product Classification:** **SaaS Platform** (Web & Mobile).
**8. Algorithmic Autonomy Profile:** **None**. Deterministic Logic (CRUD).
**9. Decision Impact Severity:** **N/A** (No automated decisions affecting rights).
**10. Data Stewardship Model:** **Hybrid** (Controller for billing, Processor for user content).
**11. Cryptographic Export Controls:** **Standard Commercial Encryption** (HTTPS/TLS).
**12. Data Retention & Archival Mandates:** **Commercial/Tax Law** (10 years for billing).

#### 2. Organizational Project Constraints
**13. Mandatory Technical Standards:** **None**.
**14. Software Distribution Model:** **Managed Subscription (SaaS)**.
**15. External Dependency Criticality:** **High** (Public Cloud PaaS/FaaS).
**16. Supply Chain Visibility:** **Public/Open Source**.
**17. Strategic Prioritization:** **Speed-to-Market**.
**18. Transactional Scope:** **Offloaded** (Stripe/PayPal).
**19. Mission Reliability Objectives:** **Best Effort / Commercial Standard**.
**20. Policy Inheritance:** **None**.

#### 3. Asset Characterization
**21. Special Category Processing:** **No**.
**22. Data Type Inventory:** **Standard PII**, **Credential Hashes**, **Unstructured User Content**.
**23. Processing Scale:** **Low to Medium**.
**24. Regulated Financial Assets:** **No**.
**25. Data Residency Constraints:** **Soft Preference** (EU).
**26. Derived Data Lifecycle:** **Operational Logs**.
**27. Asset Loss Valuation:** **Medium Impact** (Reputational).

#### 4. Operational Environment & Enabling Systems
**28. Technological Control Plane:** **Serverless / PaaS**.
**29. Remote Management & Update:** **Continuous Deployment**.
**30. Legacy Interconnection:** **None**.
**31. Identity Source:** **External/Federated**.
**32. Tenant Isolation Strategy:** **Logical**.

#### 5. Human Capability Profile
**33. Security Governance Maturity:** **Low**. 0 Dedicated security staff.
**34. Executive Liability Awareness:** **Low/Moderate**.
**35. Competency Baseline:** **Generalist**.
**36. Secure Engineering Proficiency:** **Ad-Hoc**.
**37. Operational Role Assignment:** **None** (Reliance on Automation).
**38. Sustainment Ownership:** **Provider-Managed**.`;

// Initialize Document
document.addEventListener('DOMContentLoaded', () => {
    checkOllamaStatus();
    loadModels();
    loadDomains();
});

// Load TinyTask Example
btnLoadTinyTask.addEventListener('click', () => {
    companyCaseInput.value = TINY_TASK_CASE;
    checkAssessmentReady();
});

// Validation for Button
companyCaseInput.addEventListener('input', checkAssessmentReady);
modelSelect.addEventListener('change', checkAssessmentReady);

function checkAssessmentReady() {
    const caseText = companyCaseInput.value.trim();
    const model = modelSelect.value;
    const checkedDomains = document.querySelectorAll('input[name="domains"]:checked');
    btnStartAssessment.disabled = !caseText || !model || checkedDomains.length === 0;
}

// Fetch available models
async function loadModels() {
    try {
        const response = await fetch(`${API_BASE}/models`);
        const data = await response.json();

        modelSelect.innerHTML = '<option value="">-- Select Expert Model --</option>';
        data.models.forEach(model => {
            const option = document.createElement('option');
            option.value = model.name;
            option.textContent = model.name;
            modelSelect.appendChild(option);
        });
    } catch (error) {
        modelSelect.innerHTML = '<option value="">Error loading models</option>';
    }
}

// Fetch available domains (Regulations)
async function loadDomains() {
    try {
        const response = await fetch(`${API_BASE}/rag/domains`);
        const data = await response.json();

        domainCheckboxes.innerHTML = '';
        domainCheckboxes.className = 'model-list'; // Apply existing scrollable list style

        Object.entries(data.domains).forEach(([key, name]) => {
            const label = document.createElement('label');
            label.className = 'model-item'; // Apply existing item style
            label.style.display = 'flex';
            label.style.justifyContent = 'flex-start';
            label.style.alignItems = 'center';
            label.style.gap = '12px';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.name = 'domains';
            checkbox.value = name;
            checkbox.style.cursor = 'pointer';
            checkbox.style.width = '18px';
            checkbox.style.height = '18px';

            label.addEventListener('click', (e) => {
                if (e.target !== checkbox) {
                    checkbox.checked = !checkbox.checked;
                    checkAssessmentReady();
                }
            });
            checkbox.addEventListener('change', checkAssessmentReady);

            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(' ' + name));
            domainCheckboxes.appendChild(label);
        });
    } catch (error) {
        domainCheckboxes.innerHTML = '<p class="error-text">Error loading domains</p>';
    }
}

// Start Assessment
btnStartAssessment.addEventListener('click', async () => {
    const caseText = companyCaseInput.value.trim();
    const model = modelSelect.value;
    const checkedDomains = Array.from(document.querySelectorAll('input[name="domains"]:checked')).map(cb => cb.value);

    // UI State
    btnStartAssessment.disabled = true;
    loader.classList.remove('hidden');
    errorMsg.classList.add('hidden');
    resultsArea.innerHTML = ''; // Clear previous results

    for (const domain of checkedDomains) {
        // Loading state card
        const cardId = 'card-' + domain.replace(/[^a-zA-Z0-9]/g, '-');
        const card = document.createElement('div');
        card.id = cardId;
        card.className = 'glass-card assessment-panel';
        card.style.padding = '24px';
        card.style.borderRadius = '16px';
        card.innerHTML = `
            <div style="display: flex; align-items: center; gap: 16px;">
                <div class="cube-loader" style="width: 24px; height: 24px;">
                    <div class="cube"><div class="cube-inner"></div></div>
                </div>
                <h2 style="color: var(--primary-blue); margin: 0;">Analyzing ${domain}...</h2>
            </div>
            <p style="color: var(--text-secondary); margin-top: 12px;">The expert is currently reviewing the company case against the regulatory criteria. This may take a few minutes...</p>
        `;
        resultsArea.appendChild(card);

        try {
            const response = await fetch(`${API_BASE}/assess_case`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model_name: model,
                    domains: [domain],
                    case_text: caseText
                })
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || 'Failed to execute assessment.');
            }

            const data = await response.json();
            const assessment = data.assessments[0];

            if (assessment.error) {
                document.getElementById(cardId).innerHTML = `
                    <h2 style="color: var(--primary-red); margin-top: 0;">${assessment.domain} Error</h2>
                    <p>${assessment.error}</p>
                `;
            } else {
                // Apply Markdown
                const criteriaHtml = DOMPurify.sanitize(marked.parse(assessment.step1_criteria));
                const evalHtml = DOMPurify.sanitize(marked.parse(assessment.step2_evaluation));
                const decisionHtml = DOMPurify.sanitize(marked.parse(assessment.step3_decision));

                document.getElementById(cardId).innerHTML = `
                    <h2 style="color: var(--primary-blue); margin-top: 0; border-bottom: 2px solid var(--glass-border); padding-bottom: 8px;">
                        Expert Analysis: ${assessment.domain}
                    </h2>
                    
                    <div class="assessment-step" style="margin-top: 16px;">
                        <h3 style="color: var(--text-secondary);">Step 1: Extracted Applicability Criteria</h3>
                        <div class="markdown-body" style="background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px;">
                            ${criteriaHtml}
                        </div>
                    </div>

                    <div class="assessment-step" style="margin-top: 24px;">
                        <h3 style="color: var(--text-secondary);">Step 2: In-Depth Evaluation (Auditor view)</h3>
                        <div class="markdown-body" style="background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px;">
                            ${evalHtml}
                        </div>
                        
                        <details class="rag-tier" style="margin-top: 12px;">
                            <summary style="cursor: pointer; color: var(--text-muted); font-size: 0.9em;">🔎 View RAG Evidence Trackers</summary>
                            <div style="margin-top: 8px; font-size: 0.8em;">
                                <strong>Initial Retrieval:</strong>
                                <pre style="max-height: 150px; overflow-y: auto;">${DOMPurify.sanitize(assessment.trace.initial || "No trace available")}</pre>
                                <strong>Reranked Retrieval:</strong>
                                <pre style="max-height: 150px; overflow-y: auto;">${DOMPurify.sanitize(assessment.trace.reranked || "No trace available")}</pre>
                            </div>
                        </details>
                    </div>

                    <div class="assessment-step" style="margin-top: 24px; border: 1px solid var(--primary-green); padding: 16px; border-radius: 12px; background: rgba(0,255,100,0.05);">
                        <h3 style="color: var(--primary-green); margin-top: 0;">Step 3: Final Applicability Decision</h3>
                        <div class="markdown-body">
                            ${decisionHtml}
                        </div>
                    </div>

                    <!-- Performance Metrics Dashboard -->
                    <div class="metrics-dashboard">
                        <div class="metric-card">
                            <div class="metric-label">Total Time</div>
                            <div class="metric-value color-time">${assessment.metrics.total_time}s</div>
                            <div style="font-size: 10px; color: var(--text-secondary); margin-top: 4px;">
                                E:${assessment.metrics.steps_breakdown.step1_extract}s | 
                                V:${assessment.metrics.steps_breakdown.step2_eval}s | 
                                S:${assessment.metrics.steps_breakdown.step3_synth}s
                            </div>
                        </div>
                        <div class="metric-card">
                            <div class="metric-label">Input Tokens</div>
                            <div class="metric-value color-tps">${assessment.metrics.tokens.prompt}</div>
                            <div style="font-size: 10px; color: var(--text-secondary); margin-top: 4px;">
                                Generated: ${assessment.metrics.tokens.generated} | TPS: ${assessment.metrics.tokens.tps}
                            </div>
                        </div>
                        <div class="metric-card">
                            <div class="metric-label">Ollama RAM</div>
                            <div class="metric-value color-ram">${assessment.metrics.system.ollama_ram_gb} GB</div>
                        </div>
                        <div class="metric-card">
                            <div class="metric-label">Model VRAM</div>
                            <div class="metric-value color-vram">${assessment.metrics.system.gpu_vram_mb} MB</div>
                        </div>
                    </div>
                `;
            }
        } catch (error) {
            document.getElementById(cardId).innerHTML = `
                <h2 style="color: var(--primary-red); margin-top: 0;">${domain} Error</h2>
                <p>${error.message}</p>
            `;
            errorMsg.textContent = error.message;
            errorMsg.classList.remove('hidden');
        }
    }

    loader.classList.add('hidden');
    btnStartAssessment.disabled = false;
});

// Ollama Status Polling (Reused)
async function checkOllamaStatus() {
    try {
        const response = await fetch(`${API_BASE}/ollama/status`);
        const data = await response.json();

        if (data.status === 'running') {
            ollamaIndicator.textContent = 'Running';
            ollamaIndicator.className = 'status-badge online';
            btnToggleOllama.textContent = 'Stop Ollama';
            btnToggleOllama.classList.remove('hidden');
        } else {
            ollamaIndicator.textContent = 'Stopped';
            ollamaIndicator.className = 'status-badge offline';
            btnToggleOllama.textContent = 'Start Ollama';
            btnToggleOllama.classList.remove('hidden');
        }
    } catch (error) {
        ollamaIndicator.textContent = 'Unreachable';
        ollamaIndicator.className = 'status-badge offline';
        btnToggleOllama.classList.add('hidden');
    }
}
setInterval(checkOllamaStatus, 5000);

btnToggleOllama.addEventListener('click', async () => {
    btnToggleOllama.disabled = true;
    const action = ollamaIndicator.textContent === 'Running' ? 'stop' : 'start';

    try {
        await fetch(`${API_BASE}/ollama/${action}`, { method: 'POST' });
        setTimeout(checkOllamaStatus, 2000);
    } catch (error) {
        console.error(`Failed to ${action} Ollama:`, error);
    } finally {
        btnToggleOllama.disabled = false;
    }
});
