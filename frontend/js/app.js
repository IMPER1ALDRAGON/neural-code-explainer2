/**
 * app.js — Frontend API Client & UI Logic
 *
 * Connects to the Express backend and drives the three panels:
 *   1. Code Editor  → /api/analyze  |  /api/predict
 *   2. Results      → Displays analysis output
 *   3. Chat         → /api/chat
 */

// ─── Configuration ───────────────────────────────────────────────
const API_BASE = window.location.origin + '/api';


// ─── DOM Elements ────────────────────────────────────────────────
const codeInput        = document.getElementById('code-input');
const languageSelect   = document.getElementById('language-select');
const btnAnalyze       = document.getElementById('btn-analyze');
const btnPredict       = document.getElementById('btn-predict');
const btnClear         = document.getElementById('btn-clear');

const resultsPlaceholder = document.getElementById('results-placeholder');
const resultsContent     = document.getElementById('results-content');
const summaryEl          = document.getElementById('result-summary');
const categoryEl         = document.getElementById('result-category');
const confidenceBar      = document.getElementById('confidence-bar');
const confidenceText     = document.getElementById('result-confidence');
const complexityEl       = document.getElementById('result-complexity');
const explanationCard    = document.getElementById('explanation-card');
const explanationList    = document.getElementById('explanation-list');

const chatMessages = document.getElementById('chat-messages');
const chatForm     = document.getElementById('chat-form');
const chatInput    = document.getElementById('chat-input');

const loadingOverlay = document.getElementById('loading-overlay');
const statusDot      = document.querySelector('.status-dot');
const statusText     = document.getElementById('status-text');


// ─── API Helpers ─────────────────────────────────────────────────

async function apiPost(endpoint, body) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Request failed (${res.status})`);
    }
    return res.json();
}

async function checkHealth() {
    try {
        const res = await fetch(`${API_BASE}/health`);
        const data = await res.json();
        statusDot.classList.add('online');
        statusDot.classList.remove('error');
        statusText.textContent = data.modelLoaded ? 'Model Ready' : 'Fallback Mode';
    } catch {
        statusDot.classList.add('error');
        statusDot.classList.remove('online');
        statusText.textContent = 'Offline';
    }
}


// ─── Loading State ───────────────────────────────────────────────

function showLoading(msg = 'Analyzing code…') {
    loadingOverlay.querySelector('p').textContent = msg;
    loadingOverlay.style.display = 'flex';
}

function hideLoading() {
    loadingOverlay.style.display = 'none';
}


// ─── Analyze Handler ─────────────────────────────────────────────

async function handleAnalyze() {
    const code = codeInput.value.trim();
    if (!code) return shake(btnAnalyze);

    showLoading('Analyzing code…');
    try {
        const data = await apiPost('/analyze', {
            code,
            language: languageSelect.value
        });

        showResults(data);
    } catch (err) {
        showError(err.message);
    } finally {
        hideLoading();
    }
}


// ─── Predict Handler ─────────────────────────────────────────────

async function handlePredict() {
    const code = codeInput.value.trim();
    if (!code) return shake(btnPredict);

    showLoading('Classifying code…');
    try {
        const data = await apiPost('/predict', {
            code,
            language: languageSelect.value
        });

        showResults({
            summary: data.details,
            category: data.label,
            confidence: data.confidence,
            complexity: '—',
            complexityNote: '',
            explanation: []
        });
    } catch (err) {
        showError(err.message);
    } finally {
        hideLoading();
    }
}


// ─── Display Results ─────────────────────────────────────────────

function showResults(data) {
    resultsPlaceholder.style.display = 'none';
    resultsContent.style.display = 'flex';

    // Summary
    summaryEl.innerHTML = formatMarkdown(data.summary || 'Analysis complete.');

    // Category badge
    categoryEl.textContent = (data.category || '—').replace(/_/g, ' ').toUpperCase();

    // Confidence bar
    const pct = Math.round((data.confidence || 0) * 100);
    confidenceBar.style.width = `${pct}%`;
    confidenceText.textContent = `${pct}%`;

    // Complexity
    complexityEl.textContent = data.complexity || '—';

    // Line-by-line explanation
    if (data.explanation && data.explanation.length > 0) {
        explanationCard.style.display = 'block';
        explanationList.innerHTML = '';
        data.explanation.forEach((item, i) => {
            const row = document.createElement('div');
            row.className = 'explanation-row';
            row.style.animationDelay = `${i * 0.04}s`;
            row.innerHTML = `
                <span class="line-num">L${item.line}</span>
                <span class="line-text">${escapeHTML(item.text)}</span>
            `;
            explanationList.appendChild(row);
        });
    } else {
        explanationCard.style.display = 'none';
    }
}


// ─── Chat Handler ────────────────────────────────────────────────

async function handleChat(e) {
    e.preventDefault();
    const message = chatInput.value.trim();
    if (!message) return;

    // Show user message
    appendMessage('user', message);
    chatInput.value = '';

    // Show typing indicator
    const typingEl = appendMessage('bot', '…', true);

    try {
        const context = codeInput.value.trim() || null;
        const data = await apiPost('/chat', { message, context });

        // Replace typing indicator with actual reply
        typingEl.querySelector('.msg-body').innerHTML = formatMarkdown(data.reply);
    } catch (err) {
        typingEl.querySelector('.msg-body').innerHTML =
            `<span style="color:var(--danger)">Error: ${escapeHTML(err.message)}</span>`;
    }
}

function appendMessage(role, text, isTyping = false) {
    const div = document.createElement('div');
    div.className = `message ${role === 'user' ? 'user-message' : 'bot-message'}`;

    const avatar = role === 'user' ? '👤' : '🤖';
    div.innerHTML = `
        <div class="msg-avatar">${avatar}</div>
        <div class="msg-body ${isTyping ? 'typing' : ''}">${
            isTyping ? '<span class="typing-dots">●●●</span>' : formatMarkdown(text)
        }</div>
    `;

    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return div;
}


// ─── Utilities ───────────────────────────────────────────────────

function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatMarkdown(text) {
    if (!text) return '';
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\n/g, '<br>')
        .replace(/^## (.*?)$/gm, '<h4>$1</h4>')
        .replace(/^• /gm, '&bull; ');
}

function shake(element) {
    element.classList.add('shake');
    setTimeout(() => element.classList.remove('shake'), 500);
}

function showError(msg) {
    resultsPlaceholder.style.display = 'none';
    resultsContent.style.display = 'flex';
    summaryEl.innerHTML = `<span style="color:var(--danger)">⚠ Error: ${escapeHTML(msg)}</span>`;
    categoryEl.textContent = '—';
    confidenceBar.style.width = '0%';
    confidenceText.textContent = '0%';
    complexityEl.textContent = '—';
    explanationCard.style.display = 'none';
}


// ─── Event Listeners ─────────────────────────────────────────────

btnAnalyze.addEventListener('click', handleAnalyze);
btnPredict.addEventListener('click', handlePredict);

btnClear.addEventListener('click', () => {
    codeInput.value = '';
    resultsContent.style.display = 'none';
    resultsPlaceholder.style.display = 'flex';
    explanationCard.style.display = 'none';
});

chatForm.addEventListener('submit', handleChat);

// Tab key support in code editor
codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
        e.preventDefault();
        const start = codeInput.selectionStart;
        const end   = codeInput.selectionEnd;
        codeInput.value = codeInput.value.substring(0, start) + '    ' + codeInput.value.substring(end);
        codeInput.selectionStart = codeInput.selectionEnd = start + 4;
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl+Enter → Analyze
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleAnalyze();
    }
});


// ─── Init ────────────────────────────────────────────────────────

checkHealth();
setInterval(checkHealth, 30000);   // poll health every 30s

console.log('%c🧠 Neural Code Explainer', 'font-size:16px;font-weight:bold;color:#6366f1;');
console.log('%cFrontend loaded ✓', 'color:#10b981;');
