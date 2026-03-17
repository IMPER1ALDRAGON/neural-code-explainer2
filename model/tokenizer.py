"""
tokenizer.py — Code Tokenizer Utility
Provides functions used by both the training pipeline and the backend inference service.
"""

import re


# ─── Token Patterns ───────────────────────────────────────────────
# Matches: identifiers, numbers, and individual operator/punctuation characters
TOKEN_PATTERN = re.compile(r'[a-zA-Z_]\w*|[0-9]+|[^\s\w]')

# Python keywords (extend for other languages as needed)
PYTHON_KEYWORDS = {
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
    'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
    'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
    'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
    'while', 'with', 'yield'
}

OPERATORS = {
    '+', '-', '*', '/', '%', '**', '//', '=', '==', '!=', '<', '>',
    '<=', '>=', '+=', '-=', '*=', '/=', '(', ')', '[', ']', '{', '}',
    ':', ',', '.', ';', '@', '->', '=>'
}


# ─── Public API ───────────────────────────────────────────────────

def tokenize(code: str) -> list:
    """
    Tokenize raw source code into a flat list of string tokens.

    Examples:
        >>> tokenize("def foo(x): return x + 1")
        ['def', 'foo', '(', 'x', ')', ':', 'return', 'x', '+', '1']
    """
    return TOKEN_PATTERN.findall(code)


def clean(code: str) -> str:
    """
    Normalise a code snippet before tokenization:
      - Remove single-line comments  (# ...)
      - Remove docstrings            (triple quotes)
      - Collapse whitespace
      - Lowercase
    """
    # Remove triple-quoted strings / docstrings
    code = re.sub(r'"""[\s\S]*?"""', '', code)
    code = re.sub(r"'''[\s\S]*?'''", '', code)
    # Remove single-line comments
    code = re.sub(r'#.*', '', code)
    # Collapse whitespace
    code = re.sub(r'\s+', ' ', code)
    return code.strip().lower()


def classify_token(token: str) -> str:
    """
    Return the category of a token:
      'keyword' | 'number' | 'operator' | 'identifier'
    """
    if token in PYTHON_KEYWORDS:
        return 'keyword'
    if token.isdigit():
        return 'number'
    if token in OPERATORS:
        return 'operator'
    return 'identifier'


def detailed_tokenize(code: str) -> list:
    """
    Return a list of dicts with token text and category.

    Example output:
        [
            {"token": "def",    "type": "keyword"},
            {"token": "foo",    "type": "identifier"},
            {"token": "(",      "type": "operator"},
            ...
        ]
    """
    cleaned = clean(code)
    raw_tokens = tokenize(cleaned)
    return [{"token": t, "type": classify_token(t)} for t in raw_tokens]


# ─── Main (demo) ─────────────────────────────────────────────────

if __name__ == "__main__":
    sample = """
def bubble_sort(arr):
    # Sort the array using bubble sort
    n = len(arr)
    for i in range(n):
        for j in range(0, n-i-1):
            if arr[j] > arr[j+1]:
                arr[j], arr[j+1] = arr[j+1], arr[j]
    return arr
"""
    print("=== Raw tokens ===")
    print(tokenize(sample))
    print()
    print("=== Detailed tokens ===")
    for entry in detailed_tokenize(sample):
        print(f"  {entry['type']:12s}  {entry['token']}")
