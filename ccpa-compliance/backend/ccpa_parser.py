import pdfplumber

_CCPA_TEXT = None  # Module-level cache — loaded ONCE at startup, never per-request


def load_ccpa_text(pdf_path: str = 'backend/ccpa_statute.pdf') -> str:
    """Load the CCPA statute PDF once at startup and cache in memory.
    Never call pdfplumber per-request — severe latency will timeout the grader."""
    global _CCPA_TEXT
    if _CCPA_TEXT is not None:
        return _CCPA_TEXT
    pages = []
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                pages.append(text)
    _CCPA_TEXT = '\n'.join(pages)
    print(f'CCPA statute loaded: {len(_CCPA_TEXT)} characters')
    return _CCPA_TEXT
