/**
 * routes/predict.js — Prediction API Route
 * POST /api/predict
 */

const express = require('express');
const router  = express.Router();
const { classifyCode } = require('../services/predictService');
const { validate }     = require('../middleware/validate');

router.post('/', validate('predict'), async (req, res, next) => {
    try {
        const { code, language } = req.body;
        const result = await classifyCode(code, language || 'python');

        res.json({
            label:       result.label,
            confidence:  result.confidence,
            details:     result.details,
            language:    result.language,
            probabilities: result.probabilities,
            fallback:    result.fallback
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
