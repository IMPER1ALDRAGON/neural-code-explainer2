# Neural Code Explainer with AI Chatbot

> **NNDL Project** — AI-powered tool to understand, classify, and explain code snippets using deep learning.

## Tech Stack

| Layer          | Technology                    |
|----------------|-------------------------------|
| Frontend       | HTML / CSS / JavaScript       |
| Backend        | Node.js + Express             |
| ML Model       | TensorFlow / Keras (Python)   |

## Quick Start

### 1. Train the Model (Optional)

```bash
cd model
pip install tensorflow numpy
python train.py
```

### 2. Start the Backend

```bash
cd backend
npm install
npm start
```

The server starts at **http://localhost:3000** and serves the frontend automatically.

### 3. Use the App

- **Code Editor** — Paste code, click Analyze or Classify
- **Results Panel** — See category, confidence, complexity, and line-by-line explanations
- **AI Chat** — Ask questions about your code

## API Endpoints

| Method | Endpoint        | Description                     |
|--------|-----------------|---------------------------------|
| POST   | `/api/chat`     | Chat with the AI assistant      |
| POST   | `/api/predict`  | Classify a code snippet         |
| POST   | `/api/analyze`  | Deep analysis with explanations |
| GET    | `/api/health`   | Server & model status check     |

## Project Structure

```
nndlhigh/
├── frontend/           # Presentation Layer
│   ├── index.html
│   ├── css/styles.css
│   └── js/app.js
├── backend/            # Application Layer
│   ├── server.js
│   ├── routes/
│   ├── services/
│   └── middleware/
├── model/              # Intelligence Layer
│   ├── train.py
│   ├── tokenizer.py
│   ├── preprocess.py
│   └── data/
└── README.md
```
