/**
 * modelLoader.js — TensorFlow.js Model Loader
 *
 * Loads the trained code classifier model and provides
 * inference utilities shared by predict & analyze services.
 */

let tf;
try {
    tf = require('@tensorflow/tfjs');
} catch {
    tf = null;
    console.warn('[modelLoader] @tensorflow/tfjs not available — using fallback mode');
}

const fs   = require('fs');
const path = require('path');

// ─── State ───────────────────────────────────────────────────────
const state = {
    model: null,
    loaded: false,
    meta: null,
    vocab: null,
    labelMap: null
};

const MODEL_DIR  = path.join(__dirname, '..', '..', 'model', 'saved_model');
const META_PATH  = path.join(MODEL_DIR, 'model_meta.json');
const TFJS_PATH  = path.join(MODEL_DIR, 'tfjs_model', 'model.json');
const MAX_SEQ_LEN = 200;

// ─── Load Model ──────────────────────────────────────────────────

async function loadModel() {
    if (!tf) {
        throw new Error('TensorFlow.js runtime not available');
    }

    // Load model
    if (fs.existsSync(TFJS_PATH)) {
        state.model = await tf.loadLayersModel(`file://${TFJS_PATH}`);
        console.log('[modelLoader] Loaded TF.js model');
    } else {
        throw new Error(`Model not found at ${TFJS_PATH}. Run model/train.py first.`);
    }

    // Load metadata
    if (fs.existsSync(META_PATH)) {
        state.meta = JSON.parse(fs.readFileSync(META_PATH, 'utf-8'));
        // Invert label map:  { "sorting": 0 } → { 0: "sorting" }
        state.labelMap = {};
        for (const [label, idx] of Object.entries(state.meta.labels)) {
            state.labelMap[idx] = label;
        }
    }

    state.loaded = true;
}

// ─── Tokenizer (mirrors Python tokenizer.py) ────────────────────

function tokenizeCode(code) {
    const cleaned = code
        .replace(/#.*/g, '')          // remove comments
        .replace(/\s+/g, ' ')        // collapse whitespace
        .trim()
        .toLowerCase();

    const pattern = /[a-zA-Z_]\w*|[0-9]+|[^\s\w]/g;
    return cleaned.match(pattern) || [];
}

// ─── Encode & Pad ────────────────────────────────────────────────

function encodeTokens(tokens) {
    // Simple char-level hash when vocab is not available
    // (In production, load vocab.pkl and do proper lookup)
    return tokens.map(t => {
        let hash = 0;
        for (let i = 0; i < t.length; i++) {
            hash = ((hash << 5) - hash + t.charCodeAt(i)) & 0x7fffffff;
        }
        return (hash % (state.meta ? state.meta.vocab_size : 5000)) || 1;
    });
}

function padSequence(seq, maxLen = MAX_SEQ_LEN) {
    if (seq.length >= maxLen) return seq.slice(0, maxLen);
    return [...seq, ...new Array(maxLen - seq.length).fill(0)];
}

// ─── Predict ─────────────────────────────────────────────────────

async function predict(code) {
    if (!state.loaded || !state.model) {
        return fallbackPredict(code);
    }

    const tokens  = tokenizeCode(code);
    const encoded = padSequence(encodeTokens(tokens));
    const input   = tf.tensor2d([encoded], [1, MAX_SEQ_LEN]);
    const output  = state.model.predict(input);
    const probs   = await output.data();

    input.dispose();
    output.dispose();

    // Find top prediction
    let maxIdx = 0;
    for (let i = 1; i < probs.length; i++) {
        if (probs[i] > probs[maxIdx]) maxIdx = i;
    }

    return {
        label: state.labelMap ? state.labelMap[maxIdx] : `class_${maxIdx}`,
        confidence: parseFloat(probs[maxIdx].toFixed(4)),
        allProbabilities: state.labelMap
            ? Object.fromEntries(
                  Object.entries(state.labelMap).map(([idx, lbl]) => [lbl, parseFloat(probs[idx].toFixed(4))])
              )
            : null
    };
}

// ─── Fallback (no model loaded) ──────────────────────────────────

function fallbackPredict(code) {
    const lower = code.toLowerCase();

    const patterns = [
        { keywords: ['sort', 'bubble', 'swap', 'selection', 'merge', 'quick', 'partition'],  label: 'sorting' },
        { keywords: ['search', 'binary_search', 'linear_search', 'find', 'index'],           label: 'searching' },
        { keywords: ['factorial', 'recursive', 'base case', 'hanoi', 'power'],                label: 'recursion' },
        { keywords: ['dp', 'memo', 'tabulation', 'knapsack', 'lcs', 'coin_change', 'fibonacci'], label: 'dynamic_programming' },
        { keywords: ['class', 'node', 'linked', 'stack', 'queue', 'bst', 'tree', 'push', 'pop'], label: 'data_structure' },
        { keywords: ['graph', 'dfs', 'bfs', 'dijkstra', 'neighbor', 'visited', 'adj'],       label: 'graph' },
        { keywords: ['matrix', 'gcd', 'lcm', 'multiply', 'determinant'],                     label: 'math' },
        { keywords: ['palindrome', 'vowel', 'string', 'reverse', 'substring', 'anagram'],     label: 'string_manipulation' },
    ];

    for (const p of patterns) {
        const matchCount = p.keywords.filter(k => lower.includes(k)).length;
        if (matchCount >= 1) {
            return {
                label: p.label,
                confidence: Math.min(0.5 + matchCount * 0.15, 0.95),
                allProbabilities: null,
                fallback: true
            };
        }
    }

    return { label: 'unknown', confidence: 0.1, allProbabilities: null, fallback: true };
}

// ─── Exports ─────────────────────────────────────────────────────

function getModelState() {
    return { loaded: state.loaded, meta: state.meta };
}

module.exports = { loadModel, predict, tokenizeCode, getModelState };
