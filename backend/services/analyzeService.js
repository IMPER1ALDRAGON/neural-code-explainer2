/**
 * analyzeService.js — Deep Code Analysis Service
 *
 * Provides line-by-line explanations, complexity estimation,
 * and an overall summary for submitted code.
 */

const { predict, tokenizeCode } = require('./modelLoader');

// ─── Complexity Rules ────────────────────────────────────────────
const COMPLEXITY_RULES = [
    { pattern: /for\s.*\s+in\s.*:\s*\n\s*for\s/,     level: 'O(n²)',      desc: 'Nested loops detected' },
    { pattern: /while\s.*:\s*\n\s*(for|while)\s/,     level: 'O(n²)',      desc: 'Nested iteration detected' },
    { pattern: /def\s+\w+\(.*\)[\s\S]*?\1\s*\(/,      level: 'O(2^n)',     desc: 'Possible exponential recursion' },
    { pattern: /(heapq|heappush|heappop)/,             level: 'O(n log n)', desc: 'Heap operations detected' },
    { pattern: /(sort\(|sorted\()/,                    level: 'O(n log n)', desc: 'Built-in sort used' },
    { pattern: /(binary_search|mid\s*=|\/\/\s*2)/,     level: 'O(log n)',   desc: 'Binary division pattern detected' },
    { pattern: /for\s.*\s+in\s/,                       level: 'O(n)',       desc: 'Single loop iteration' },
];


// ─── Main Handler ────────────────────────────────────────────────

async function analyzeCode(code, language = 'python') {
    // 1. Classify
    const prediction = await predict(code);

    // 2. Line-by-line explanation
    const explanation = generateLineExplanations(code);

    // 3. Complexity estimation
    const complexity = estimateComplexity(code);

    // 4. Summary
    const summary = buildSummary(prediction, code, complexity);

    return {
        summary,
        category:    prediction.label,
        confidence:  prediction.confidence,
        complexity:  complexity.level,
        complexityNote: complexity.desc,
        explanation,
        stats: {
            totalLines:    code.split('\n').length,
            codeLines:     code.split('\n').filter(l => l.trim() && !l.trim().startsWith('#')).length,
            tokenCount:    tokenizeCode(code).length,
            language
        },
        fallback: prediction.fallback || false
    };
}


// ─── Line Explainer ──────────────────────────────────────────────

function generateLineExplanations(code) {
    const lines = code.split('\n');
    const explanations = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        if (!trimmed || trimmed.startsWith('#')) continue;   // skip blanks & comments

        explanations.push({
            line: i + 1,
            code: line,
            text: explainLine(trimmed)
        });
    }

    return explanations;
}

function explainLine(line) {
    // Pattern-based line explanations
    if (/^def\s+\w+/.test(line))          return 'Function definition';
    if (/^class\s+\w+/.test(line))        return 'Class definition';
    if (/^return\s/.test(line))           return 'Return statement — sends a value back to the caller';
    if (/^if\s/.test(line))              return 'Conditional check — executes the block if the condition is true';
    if (/^elif\s/.test(line))            return 'Else-if branch — alternative condition';
    if (/^else\s*:/.test(line))          return 'Else branch — executes when no prior conditions matched';
    if (/^for\s+\w+\s+in\s/.test(line))  return 'For loop — iterates over a sequence';
    if (/^while\s/.test(line))           return 'While loop — repeats as long as the condition is true';
    if (/^import\s|^from\s/.test(line))  return 'Module import statement';
    if (/^print\s*\(/.test(line))        return 'Print statement — outputs to console';
    if (/^\w+\s*=\s*/.test(line))        return 'Variable assignment';
    if (/\.append\(/.test(line))         return 'Appends an element to a list';
    if (/\.pop\(/.test(line))            return 'Removes and returns an element';
    if (/\.insert\(/.test(line))         return 'Inserts an element at a specific position';
    if (/len\(/.test(line))              return 'Gets the length of a collection';
    if (/range\(/.test(line))            return 'Generates a sequence of numbers';
    if (/self\./.test(line))             return 'Instance attribute or method access';
    if (/raise\s/.test(line))            return 'Raises an exception';
    if (/try\s*:/.test(line))            return 'Start of a try-except error handling block';
    if (/except\s/.test(line))           return 'Exception handler — catches specific errors';
    return 'Code statement';
}


// ─── Complexity Estimator ────────────────────────────────────────

function estimateComplexity(code) {
    for (const rule of COMPLEXITY_RULES) {
        if (rule.pattern.test(code)) {
            return { level: rule.level, desc: rule.desc };
        }
    }
    return { level: 'O(1)', desc: 'Constant or simple operations' };
}


// ─── Summary Builder ─────────────────────────────────────────────

function buildSummary(prediction, code, complexity) {
    const lineCount = code.split('\n').filter(l => l.trim()).length;
    const category  = prediction.label.replace(/_/g, ' ');

    return (
        `This is a **${category}** code snippet with ${lineCount} lines of meaningful code. ` +
        `The estimated time complexity is **${complexity.level}** (${complexity.desc}). ` +
        `Classification confidence: ${(prediction.confidence * 100).toFixed(1)}%.`
    );
}


// ─── Export ──────────────────────────────────────────────────────

module.exports = { analyzeCode };
