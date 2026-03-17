require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

// Paths
const PYTHON_EXEC = process.env.PYTHON_EXEC || (os.platform() === 'win32' ? 'py' : 'python3');
const PREDICT_SCRIPT = path.join(__dirname, '..', 'model', 'predict.py');

// Middleware
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health Check
app.get('/', (req, res) => {
    res.json({
        status: 'UP',
        timestamp: new Date().toISOString(),
        hasGroqKey: !!GROQ_API_KEY
    });
});

// Predict Route (Calls ML Model via Secure Temp File)
app.post('/predict', (req, res) => {
    const { code } = req.body;

    if (!code || typeof code !== 'string') {
        return res.status(400).json({ error: 'Valid "code" string is required.' });
    }

    // Securely write code to a temporary file instead of passing as CLI argument
    const tempFilePath = path.join(os.tmpdir(), `predict_${crypto.randomUUID()}.py`);
    
    try {
        fs.writeFileSync(tempFilePath, code, 'utf-8');
    } catch (writeErr) {
        console.error('[File Error]', writeErr);
        return res.status(500).json({ error: 'Failed to write temporary code file.' });
    }

    const command = `"${PYTHON_EXEC}" "${PREDICT_SCRIPT}" "${tempFilePath}"`;
    console.log(`[Debug] Executing: ${command}`);

    exec(command, { timeout: 15000 }, (error, stdout, stderr) => {
        // Clean up temp file immediately
        try { fs.unlinkSync(tempFilePath); } catch (e) { /* Ignore cleanup errors */ }

        // Parse stdout for our unique marker to ignore any TF/CUDA warning logs
        const match = stdout.match(/__PREDICT_RESULT__=(SAFE|MEDIUM|HIGH)/);
        
        if (!match) {
            console.error('[Predict Error]', stderr || error?.message || 'No prediction marker found');
            console.error('[Raw Output]', stdout);
            return res.status(500).json({
                error: 'Failed to run or parse prediction model.',
                details: process.env.NODE_ENV === 'development' ? (stderr || stdout) : undefined
            });
        }

        const label = match[1]; // Evaluates to 'SAFE', 'MEDIUM', or 'HIGH'
        res.json({ prediction: label, raw: stdout });
    });
});

// Chat Route (Calls Groq API / LLM)
app.post('/chat', async (req, res) => {
    const { message, context } = req.body;

    if (!message) {
        return res.status(400).json({ error: '"message" is required.' });
    }

    if (!GROQ_API_KEY) {
        return res.status(500).json({ error: 'Groq API key is not configured.' });
    }

    // We constrain the LLM to return strictly formatted Markdown headers 
    // so the frontend can reliably extract the tabs (Security, Performance, etc)
    const systemPrompt = `You are a Senior AI Code Reviewer. Be purely objective and structured.
If the user asks for a full analysis, strictly use these markdown headers:
### Summary
### Security Risks
### Performance & Complexity
Use clear bullet points and professional language.`;

    const userPrompt = context ? `Context Code:\n\`\`\`\n${context}\n\`\`\`\n\nUser Message: ${message}` : message;

    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${GROQ_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'llama3-8b-8192',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                temperature: 0.3, // Lower temp for more structured, predictable output
                max_tokens: 1500
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`[Groq Error ${response.status}]`, errorText);
            throw new Error(`Groq API Error (${response.status})`);
        }

        const data = await response.json();
        const reply = data.choices?.[0]?.message?.content || 'No response generated.';

        res.json({ reply });
    } catch (error) {
        console.error('[Chat API Error]', error.message);
        res.status(500).json({ error: 'Failed to communicate with LLM provider. ' + error.message });
    }
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error('[Unhandled Server Error]', err.stack);
    res.status(500).json({ error: 'Internal Server Error' });
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
