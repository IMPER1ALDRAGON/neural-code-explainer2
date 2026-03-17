/**
 * routes/analyze.js — Analyze API Route
 * POST /api/analyze
 */

const express = require('express');
const router  = express.Router();
const { analyzeCode } = require('../services/analyzeService');
const { validate }    = require('../middleware/validate');

router.post('/', validate('analyze'), async (req, res, next) => {
    try {
        const { code, language } = req.body;
        const result = await analyzeCode(code, language || 'python');

        res.json({
            summary:        result.summary,
            category:       result.category,
            confidence:     result.confidence,
            complexity:     result.complexity,
            complexityNote: result.complexityNote,
            explanation:    result.explanation,
            stats:          result.stats,
            fallback:       result.fallback
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
