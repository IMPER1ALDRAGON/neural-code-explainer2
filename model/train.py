"""
train.py — TensorFlow Model Training Script
Trains a 1-D CNN + LSTM classifier to categorize code snippets.
Exports the model for use by the Node.js backend (via TensorFlow.js or saved_model).
"""

import os
import sys
import json
import numpy as np
import pickle

# ─── TensorFlow Setup ────────────────────────────────────────────
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'           # suppress info logs

import tensorflow as tf
from tensorflow.keras import layers, models, callbacks

# ─── Local Imports ────────────────────────────────────────────────
from preprocess import preprocess_pipeline, save_artifacts, MAX_SEQUENCE_LENGTH

# ─── Hyperparameters ──────────────────────────────────────────────
EMBEDDING_DIM  = 64
FILTERS        = 64
KERNEL_SIZE    = 3
LSTM_UNITS     = 64
DROPOUT_RATE   = 0.3
EPOCHS         = 50
BATCH_SIZE     = 8
LEARNING_RATE  = 0.001

SAVED_MODEL_DIR = os.path.join(os.path.dirname(__file__), "saved_model")


# ─── Model Architecture ──────────────────────────────────────────

def build_model(vocab_size: int, num_classes: int) -> tf.keras.Model:
    """
    Build a 1-D CNN + Bidirectional LSTM model for code classification.

    Architecture:
        Embedding → Conv1D → MaxPool → BiLSTM → Dense → Softmax
    """
    model = models.Sequential([
        # Input & Embedding
        layers.Embedding(
            input_dim=vocab_size,
            output_dim=EMBEDDING_DIM,
            input_length=MAX_SEQUENCE_LENGTH,
            name="code_embedding"
        ),

        # Feature Extraction — 1-D Convolution
        layers.Conv1D(
            filters=FILTERS,
            kernel_size=KERNEL_SIZE,
            activation='relu',
            padding='same',
            name="conv1d"
        ),
        layers.MaxPooling1D(pool_size=2, name="maxpool"),
        layers.Dropout(DROPOUT_RATE, name="dropout_1"),

        # Sequence Modelling — Bidirectional LSTM
        layers.Bidirectional(
            layers.LSTM(LSTM_UNITS, return_sequences=False),
            name="bi_lstm"
        ),
        layers.Dropout(DROPOUT_RATE, name="dropout_2"),

        # Classification Head
        layers.Dense(64, activation='relu', name="dense_hidden"),
        layers.Dense(num_classes, activation='softmax', name="output")
    ])

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=LEARNING_RATE),
        loss='sparse_categorical_crossentropy',
        metrics=['accuracy']
    )
    return model


# ─── Training ─────────────────────────────────────────────────────

def train():
    """Run the full training pipeline and save model artifacts."""

    print("=" * 60)
    print("  Neural Code Explainer — Model Training")
    print("=" * 60)

    # 1. Preprocess data
    X, y, vocab, le = preprocess_pipeline()
    save_artifacts(vocab, le)

    # 2. Build model
    model = build_model(vocab.size, le.num_classes)
    model.summary()

    # 3. Train
    print("\n[train] Starting training ...\n")

    early_stop = callbacks.EarlyStopping(
        monitor='loss',
        patience=10,
        restore_best_weights=True
    )

    history = model.fit(
        X, y,
        epochs=EPOCHS,
        batch_size=BATCH_SIZE,
        validation_split=0.2,
        callbacks=[early_stop],
        verbose=1
    )

    # 4. Save Keras model
    os.makedirs(SAVED_MODEL_DIR, exist_ok=True)
    keras_path = os.path.join(SAVED_MODEL_DIR, "code_classifier.keras")
    model.save(keras_path)
    print(f"\n[train] Keras model saved → {keras_path}")

    # 5. Save training metadata
    meta = {
        "vocab_size": vocab.size,
        "num_classes": le.num_classes,
        "labels": le.label2idx,
        "max_sequence_length": MAX_SEQUENCE_LENGTH,
        "embedding_dim": EMBEDDING_DIM,
        "epochs_trained": len(history.history['loss']),
        "final_loss": float(history.history['loss'][-1]),
        "final_accuracy": float(history.history['accuracy'][-1]),
    }
    with open(os.path.join(SAVED_MODEL_DIR, "model_meta.json"), "w") as f:
        json.dump(meta, f, indent=2)
    print(f"[train] Metadata saved → model_meta.json")

    # 6. Convert to TensorFlow.js format (for Node.js consumption)
    try:
        import tensorflowjs as tfjs
        tfjs_path = os.path.join(SAVED_MODEL_DIR, "tfjs_model")
        os.makedirs(tfjs_path, exist_ok=True)
        tfjs.converters.save_keras_model(model, tfjs_path)
        print(f"[train] TF.js model saved → {tfjs_path}")
    except ImportError:
        print("[train] ⚠ tensorflowjs not installed — skipping TF.js export.")
        print("        Install with: pip install tensorflowjs")

    print("\n[train] Training complete ✓")
    return model, history


# ─── Entry Point ──────────────────────────────────────────────────

if __name__ == "__main__":
    train()
