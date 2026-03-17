/**
 * predictService.js — Code Classification Service
 *
 * Takes raw code, runs it through the ML model (or fallback),
 * and returns the predicted category + confidence.
 */

const { predict } = require('./modelLoader');

async function classifyCode(code, language = 'python') {
    const result = await predict(code);

    return {
        label:       result.label,
        confidence:  result.confidence,
        language:    language,
        details:     buildDetails(result.label, result.confidence),
        probabilities: result.allProbabilities,
        fallback:    result.fallback || false
    };
}

function buildDetails(label, confidence) {
    const descriptions = {
        sorting:             'A sorting algorithm that arranges elements in a defined order.',
        searching:           'A searching algorithm that locates a target element within a collection.',
        recursion:           'A recursive function that solves problems by calling itself with smaller inputs.',
        dynamic_programming: 'A dynamic programming solution that optimises by storing sub-problem results.',
        data_structure:      'A data structure implementation for organized data storage and retrieval.',
        graph:               'A graph algorithm that operates on nodes and edges for traversal or pathfinding.',
        math:                'A mathematical computation or numerical algorithm.',
        string_manipulation: 'A string processing function that transforms or inspects text data.'
    };

    const desc = descriptions[label] || 'Code snippet analysed.';
    const level = confidence > 0.8 ? 'High' : confidence > 0.5 ? 'Medium' : 'Low';

    return `${desc} (Confidence: ${level})`;
}

module.exports = { classifyCode };
