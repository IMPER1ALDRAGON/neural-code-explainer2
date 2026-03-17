"""
code_analysis_model.py — TensorFlow/Keras Code Risk Analysis Model

Classifies code snippets into three risk levels:
    0 = SAFE     → Clean, well-structured, no risky patterns
    1 = MEDIUM   → Some complexity or mild risk indicators
    2 = HIGH     → Dangerous patterns (eval, exec, shell, unsanitized input)
"""

import os
import numpy as np
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers

# ═══════════════════════════════════════════════════════════════════
# 1. DATASET
# ═══════════════════════════════════════════════════════════════════

code_samples = [
    ("def add(a, b): return a + b", 0),
    ("def greet(name): return 'Hello ' + name", 0),
    ("x = 10\ny = 20\nprint(x + y)", 0),
    ("def multiply(a, b): return a * b", 0),
    ("def is_even(n): return n % 2 == 0", 0),
    ("numbers = [1, 2, 3]\ntotal = sum(numbers)", 0),
    ("def max_val(a, b): return a if a > b else b", 0),
    ("def to_upper(s): return s.upper()", 0),
    ("import math\nresult = math.sqrt(16)", 0),
    ("def celsius_to_fahrenheit(c): return c * 9/5 + 32", 0),
    ("colors = ['red', 'green', 'blue']\nfor c in colors: print(c)", 0),
    ("def reverse_string(s): return s[::-1]", 0),
    ("def factorial(n):\n    if n <= 1: return 1\n    return n * factorial(n-1)", 0),
    ("class Point:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y", 0),
    ("def count_vowels(s): return sum(1 for c in s if c in 'aeiou')", 0),
    ("import json\ndata = json.loads('{\"key\": \"value\"}')", 0),
    ("def fibonacci(n):\n    a, b = 0, 1\n    for _ in range(n): a, b = b, a+b\n    return a", 0),
    ("def flatten(lst): return [x for sub in lst for x in sub]", 0),
    ("import requests\nresponse = requests.get('http://api.example.com/data')", 1),
    ("with open('config.txt', 'r') as f: data = f.read()", 1),
    ("import sqlite3\nconn = sqlite3.connect('database.db')", 1),
    ("import socket\ns = socket.socket(socket.AF_INET, socket.SOCK_STREAM)", 1),
    ("password = input('Enter password: ')", 1),
    ("import smtplib\nserver = smtplib.SMTP('smtp.gmail.com', 587)", 1),
    ("with open('output.log', 'w') as f: f.write('log entry')", 1),
    ("import threading\nt = threading.Thread(target=worker)\nt.start()", 1),
    ("import urllib.request\nurllib.request.urlopen('http://example.com')", 1),
    ("db_password = 'admin123'", 1),
    ("api_key = 'sk-12345abcdef'", 1),
    ("import pickle\ndata = pickle.load(open('data.pkl', 'rb'))", 1),
    ("from ftplib import FTP\nftp = FTP('ftp.example.com')", 1),
    ("import paramiko\nssh = paramiko.SSHClient()", 1),
    ("conn_str = 'mysql://root:pass@localhost/mydb'", 1),
    ("import csv\nwith open('users.csv') as f: reader = csv.reader(f)", 1),
    ("import logging\nlogging.basicConfig(filename='app.log')", 1),
    ("secret_token = 'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'", 1),
    ("eval(input('Enter expression: '))", 2),
    ("exec('import os; os.system(\"rm -rf /\")')", 2),
    ("import os\nos.system('rm -rf /')", 2),
    ("import subprocess\nsubprocess.call(['bash', '-c', user_input])", 2),
    ("__import__('os').system(command)", 2),
    ("os.popen('cat /etc/passwd').read()", 2),
    ("exec(compile(open('malware.py').read(), 'malware.py', 'exec'))", 2),
    ("import ctypes\nctypes.windll.kernel32.TerminateProcess(-1, 0)", 2),
    ("import shutil\nshutil.rmtree('/')", 2),
    ("globals()['__builtins__'].__import__('os').system('whoami')", 2),
    ("eval(f\"__import__('os').system('{cmd}')\")", 2),
    ("subprocess.Popen(user_input, shell=True)", 2),
    ("os.execvp('/bin/sh', ['sh', '-c', payload])", 2),
    ("import webbrowser\nwebbrowser.open('http://malicious-site.com')", 2),
    ("exec(base64.b64decode(encoded_payload))", 2),
    ("setattr(__builtins__, '__import__', custom_import)", 2),
    ("compile(source, '<string>', 'exec')", 2),
    ("os.remove('/etc/hosts')", 2),
]

texts  = [s[0] for s in code_samples]
labels = [s[1] for s in code_samples]

print(f"[dataset] Samples: {len(texts)}")
print(f"[dataset] SAFE: {labels.count(0)}, MEDIUM: {labels.count(1)}, HIGH: {labels.count(2)}")

# ═══════════════════════════════════════════════════════════════════
# 2. PREPROCESSING
# ═══════════════════════════════════════════════════════════════════

MAX_TOKENS = 2000
MAX_LEN    = 150

vectorizer = layers.TextVectorization(
    max_tokens=MAX_TOKENS,
    output_sequence_length=MAX_LEN,
    standardize=None,
    split='whitespace'
)

# Crucial: Adapt on lists of strings directly
vectorizer.adapt(texts)

# ═══════════════════════════════════════════════════════════════════
# 3. MODEL
# ═══════════════════════════════════════════════════════════════════

model = keras.Sequential([
    vectorizer,
    layers.Embedding(MAX_TOKENS, 64, mask_zero=True),
    layers.GlobalAveragePooling1D(),
    layers.Dense(64, activation='relu'),
    layers.Dropout(0.3),
    layers.Dense(32, activation='relu'),
    layers.Dense(3, activation='softmax')
])

model.compile(
    optimizer='adam',
    loss='sparse_categorical_crossentropy',
    metrics=['accuracy']
)

# Convert to tensors for training
X = tf.constant(texts)
y = tf.constant(labels)

print("\nStarting training...")
model.fit(X, y, epochs=50, batch_size=8, verbose=0)
print("Training complete.")

# ═══════════════════════════════════════════════════════════════════
# 4. SAVE
# ═══════════════════════════════════════════════════════════════════

SAVE_DIR = os.path.join(os.path.dirname(__file__), "saved_model")
os.makedirs(SAVE_DIR, exist_ok=True)

MODEL_PATH_KERAS = os.path.join(SAVE_DIR, "code_analysis_model.keras")
model.save(MODEL_PATH_KERAS)
print(f"Model saved to: {MODEL_PATH_KERAS}")

# Also save .h5 just for backup, though .keras is preferred
MODEL_PATH_H5 = os.path.join(SAVE_DIR, "code_analysis_model.h5")
model.save(MODEL_PATH_H5)
print(f"Model saved to: {MODEL_PATH_H5}")

# Quick verify
test_code = ["eval(input())", "print('hello')"]
preds = model.predict(tf.constant(test_code), verbose=0)
classes = ["SAFE", "MEDIUM", "HIGH"]
for i, p in enumerate(preds):
    print(f"Test: {test_code[i]} -> {classes[np.argmax(p)]}")
