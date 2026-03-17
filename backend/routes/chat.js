/**
 * routes/chat.js — Chat API Route
 * POST /api/chat
 */

const express = require('express');
const router  = express.Router();
const { handleChat } = require('../services/chatService');
const { validate }   = require('../middleware/validate');

router.post('/', validate('chat'), async (req, res, next) => {
    try {
        const { message, context } = req.body;
        const result = await handleChat(message, context || null);

        res.json({
            reply:     result.reply,
            prediction: result.prediction || null,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
