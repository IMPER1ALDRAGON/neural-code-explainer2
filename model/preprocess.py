"""
preprocess.py — Data Preprocessing Pipeline
Loads raw code snippets, tokenizes them, and prepares training data for the TensorFlow model.
"""

import json
import os
import re
import numpy as np
import pickle


# ─── Configuration ───────────────────────────────────────────────
MAX_SEQUENCE_LENGTH = 200   # max tokens per code snippet
MAX_VOCAB_SIZE = 5000       # vocabulary cap
DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "sample_data.json")
ARTIFACTS_DIR = os.path.join(os.path.dirname(__file__), "saved_model")


# ─── Tokenization Helpers ────────────────────────────────────────

def clean_code(code: str) -> str:
    """
    Normalize a code snippet:
      - Strip single-line comments (# ...)
      - Collapse multiple whitespace
      - Lowercase
    """
    code = re.sub(r'#.*', '', code)            # remove comments
    code = re.sub(r'\s+', ' ', code)           # collapse whitespace
    code = code.strip().lower()
    return code


def tokenize_code(code: str) -> list:
    """
    Split code into tokens:
      - Identifiers, keywords
      - Operators and punctuation as individual tokens
    """
    pattern = r'[a-zA-Z_]\w*|[0-9]+|[^\s\w]'
    return re.findall(pattern, code)


# ─── Vocabulary Builder ──────────────────────────────────────────

class Vocabulary:
    """Maps tokens ↔ integer indices."""

    PAD_TOKEN = "<PAD>"
    UNK_TOKEN = "<UNK>"

    def __init__(self, max_size=MAX_VOCAB_SIZE):
        self.max_size = max_size
        self.token2idx = {self.PAD_TOKEN: 0, self.UNK_TOKEN: 1}
        self.idx2token = {0: self.PAD_TOKEN, 1: self.UNK_TOKEN}
        self.token_counts = {}

    def build(self, token_lists: list):
        """Build vocabulary from a list of token lists."""
        for tokens in token_lists:
            for token in tokens:
                self.token_counts[token] = self.token_counts.get(token, 0) + 1

        # Sort by frequency (descending) and keep top max_size
        sorted_tokens = sorted(self.token_counts.items(), key=lambda x: -x[1])
        for token, _ in sorted_tokens[: self.max_size - 2]:   # -2 for PAD, UNK
            idx = len(self.token2idx)
            self.token2idx[token] = idx
            self.idx2token[idx] = token

    def encode(self, tokens: list) -> list:
        """Convert a token list to a list of integer indices."""
        return [self.token2idx.get(t, 1) for t in tokens]     # 1 = UNK

    @property
    def size(self):
        return len(self.token2idx)


# ─── Label Encoder ────────────────────────────────────────────────

class LabelEncoder:
    """Maps category strings ↔ integer labels."""

    def __init__(self):
        self.label2idx = {}
        self.idx2label = {}

    def fit(self, labels: list):
        unique = sorted(set(labels))
        for i, label in enumerate(unique):
            self.label2idx[label] = i
            self.idx2label[i] = label

    def encode(self, label: str) -> int:
        return self.label2idx[label]

    def decode(self, idx: int) -> str:
        return self.idx2label[idx]

    @property
    def num_classes(self):
        return len(self.label2idx)


# ─── Padding ──────────────────────────────────────────────────────

def pad_sequence(seq: list, max_len: int, pad_value: int = 0) -> list:
    """Pad or truncate a sequence to max_len."""
    if len(seq) >= max_len:
        return seq[:max_len]
    return seq + [pad_value] * (max_len - len(seq))


# ─── Main Pipeline ────────────────────────────────────────────────

def load_data(path: str = DATA_PATH) -> list:
    """Load the JSON dataset."""
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def preprocess_pipeline(data_path: str = DATA_PATH):
    """
    Full preprocessing pipeline:
      1. Load raw data
      2. Clean & tokenize code
      3. Build vocabulary & label encoder
      4. Encode & pad sequences
      5. Return numpy arrays ready for training

    Returns:
        X      — np.ndarray of shape (N, MAX_SEQUENCE_LENGTH)
        y      — np.ndarray of shape (N,)
        vocab  — Vocabulary instance
        le     — LabelEncoder instance
    """
    # 1. Load
    data = load_data(data_path)
    print(f"[preprocess] Loaded {len(data)} samples")

    # 2. Tokenize
    token_lists = [tokenize_code(clean_code(sample["code"])) for sample in data]
    labels = [sample["label"] for sample in data]

    # 3. Build vocab & label encoder
    vocab = Vocabulary(max_size=MAX_VOCAB_SIZE)
    vocab.build(token_lists)
    print(f"[preprocess] Vocabulary size: {vocab.size}")

    le = LabelEncoder()
    le.fit(labels)
    print(f"[preprocess] Labels ({le.num_classes}): {list(le.label2idx.keys())}")

    # 4. Encode & pad
    X = np.array([
        pad_sequence(vocab.encode(tokens), MAX_SEQUENCE_LENGTH)
        for tokens in token_lists
    ])
    y = np.array([le.encode(label) for label in labels])

    print(f"[preprocess] X shape: {X.shape}  y shape: {y.shape}")
    return X, y, vocab, le


def save_artifacts(vocab: Vocabulary, le: LabelEncoder):
    """Persist vocabulary and label encoder for inference."""
    os.makedirs(ARTIFACTS_DIR, exist_ok=True)

    with open(os.path.join(ARTIFACTS_DIR, "vocab.pkl"), "wb") as f:
        pickle.dump(vocab, f)

    with open(os.path.join(ARTIFACTS_DIR, "label_encoder.pkl"), "wb") as f:
        pickle.dump(le, f)

    print(f"[preprocess] Artifacts saved to {ARTIFACTS_DIR}")


# ─── CLI ──────────────────────────────────────────────────────────

if __name__ == "__main__":
    X, y, vocab, le = preprocess_pipeline()
    save_artifacts(vocab, le)
    print("[preprocess] Done ✓")
