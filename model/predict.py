"""
predict.py — Code Risk Prediction CLI

Usage (File-based input to prevent shell injection):
    python predict.py "path/to/code_file.py"
"""

import sys
import os

os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'  # Suppress TF logs

import numpy as np
import tensorflow as tf

# ─── Config ───────────────────────────────────────────────────────
MODEL_PATH  = os.path.join(os.path.dirname(os.path.abspath(__file__)), "saved_model", "code_analysis_model.keras")
CLASS_NAMES = ["SAFE", "MEDIUM", "HIGH"]

# ─── Main ─────────────────────────────────────────────────────────

def main():
    # 1. Validate arguments
    if len(sys.argv) < 2:
        print("Usage: python predict.py <path_to_code_file>")
        sys.exit(1)

    file_path = sys.argv[1]
    
    if not os.path.exists(file_path):
        print(f"Error: Code file not found at {file_path}")
        sys.exit(1)
        
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            code = f.read()
    except Exception as e:
        print(f"Error reading code file: {e}")
        sys.exit(1)

    # 2. Load model safely
    # print(f"[Debug] Checking model at: {MODEL_PATH}")
    if not os.path.exists(MODEL_PATH):
        print(f"Error: Model not found at {MODEL_PATH}")
        sys.exit(1)

    try:
        model = tf.keras.models.load_model(MODEL_PATH)
    except Exception as e:
        print(f"Error loading model: {e}")
        sys.exit(1)

    # 3. Predict & Output distinct marker
    try:
        # Wrap in tf.constant with explicit string dtype
        prediction = model.predict(tf.constant([code], dtype=tf.string), verbose=0)
        class_idx  = np.argmax(prediction[0])
        label      = CLASS_NAMES[class_idx]
        
        # Use a distinct marker so Node.js regex can find it despite TF logs
        print(f"__PREDICT_RESULT__={label}")
        
    except Exception as e:
        print(f"Error during prediction: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
