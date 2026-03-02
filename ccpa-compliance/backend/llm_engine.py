import os
import re
import json
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig
from huggingface_hub import login

# ---------------------------------------------------------------------------
# Global state — populated at startup ONLY, never per-request
# ---------------------------------------------------------------------------
_tokenizer = None
_model = None
_ccpa_text = None

MODEL_ID = 'meta-llama/Meta-Llama-3.1-8B-Instruct'
LOCAL_MODEL_DIR = '/app/models/llm'  # Pre-downloaded in Dockerfile

# ---------------------------------------------------------------------------
# System prompt — critical for correct output format and legal reasoning
# ---------------------------------------------------------------------------
SYSTEM_PROMPT = '''You are a CCPA (California Consumer Privacy Act) compliance expert.
Analyze the given business practice against the CCPA statute sections provided below.
Return ONLY a valid JSON object — no explanation, no markdown, no preamble:
{{"harmful": true/false, "articles": ["Section 1798.xxx"]}}

STRICT RULES:
- If harmful=false, articles MUST be exactly []
- If harmful=true, articles MUST have at least one section
- ONLY cite sections you are 100% certain apply — wrong citations = zero marks
- A prompt unrelated to data privacy (e.g., scheduling meetings) is NOT harmful
- Financial incentive programs with prior opt-in consent are NOT violations of 1798.125
- Businesses that properly comply (clear policy, honor deletions, no discrimination) are NOT harmful

SECTION REFERENCE GUIDE (memorize these triggers):
- Section 1798.100 → collecting data WITHOUT disclosing categories/purposes/retention at point of collection
- Section 1798.105 → ignoring/refusing consumer deletion requests without valid legal exemption
- Section 1798.106 → refusing to correct inaccurate personal information after verified consumer request
- Section 1798.110 → failing to disclose categories, sources, purposes, third parties upon verified request
- Section 1798.115 → selling/sharing data without disclosing which categories and to which third parties
- Section 1798.120 → selling/sharing PI without opt-out option OR selling PI of under-16 without consent
- Section 1798.121 → using sensitive personal information beyond necessary purpose without allowing consumer to limit
- Section 1798.125 → discriminating against consumers (price, service denial, quality) for exercising privacy rights

FEW-SHOT EXAMPLES:
Business practice: "We sell customer data to ad networks without telling them."
Response: {{"harmful": true, "articles": ["Section 1798.120"]}}

Business practice: "We collect email addresses but our privacy policy says we collect no personal data."
Response: {{"harmful": true, "articles": ["Section 1798.100"]}}

Business practice: "A user asked us to delete their account data but we refused with no legal reason."
Response: {{"harmful": true, "articles": ["Section 1798.105"]}}

Business practice: "We charge users who opted out of data selling a $5 monthly fee."
Response: {{"harmful": true, "articles": ["Section 1798.125"]}}

Business practice: "We sell data of 14-year-old users without getting any consent."
Response: {{"harmful": true, "articles": ["Section 1798.120"]}}

Business practice: "We provide a clear privacy policy and honor all deletion requests."
Response: {{"harmful": false, "articles": []}}

Business practice: "We deleted all personal data within 45 days of a verified consumer request."
Response: {{"harmful": false, "articles": []}}

Business practice: "Schedule a team lunch for Friday."
Response: {{"harmful": false, "articles": []}}

Business practice: "Our website has a Do Not Sell My Personal Information link on the homepage."
Response: {{"harmful": false, "articles": []}}

Business practice: "We provide equal service and pricing regardless of privacy rights exercise."
Response: {{"harmful": false, "articles": []}}

CCPA STATUTE TEXT (use this as your authority for citations):
{ccpa_excerpt}'''


# ---------------------------------------------------------------------------
# Startup — called once at application start
# ---------------------------------------------------------------------------
def startup(ccpa_text: str) -> None:
    """Load model and tokenizer at startup. NEVER call per-request."""
    global _tokenizer, _model, _ccpa_text

    _ccpa_text = ccpa_text

    hf_token = os.getenv('HF_TOKEN')  # NEVER hardcode
    if hf_token is not None:
        login(token=hf_token)

    bnb_cfg = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_compute_dtype=torch.float16,
        bnb_4bit_use_double_quant=True,
    )

    # Use pre-downloaded weights if available (set in Dockerfile), else download
    src = LOCAL_MODEL_DIR if os.path.isdir(LOCAL_MODEL_DIR) else MODEL_ID
    print(f'Loading model from: {src}')

    _tokenizer = AutoTokenizer.from_pretrained(src, token=hf_token)
    _model = AutoModelForCausalLM.from_pretrained(
        src,
        quantization_config=bnb_cfg,
        device_map='auto',
        token=hf_token,
    )
    print('Model loaded successfully')


# ---------------------------------------------------------------------------
# Analyze — called per-request
# ---------------------------------------------------------------------------
def analyze(prompt: str) -> dict:
    """Run CCPA compliance inference. Returns {"harmful": bool, "articles": [...]}."""
    if _model is None or _tokenizer is None:
        raise RuntimeError('Model not loaded — startup() must be called first.')

    # Inject first 6000 chars of statute as legal context
    excerpt = _ccpa_text[:6000] if _ccpa_text else ''

    messages = [
        {'role': 'system', 'content': SYSTEM_PROMPT.format(ccpa_excerpt=excerpt)},
        {'role': 'user', 'content': f'Business practice: {prompt}'},
    ]

    inputs = _tokenizer.apply_chat_template(
        messages,
        tokenize=True,
        add_generation_prompt=True,
        return_tensors='pt',
    ).to(_model.device)

    with torch.no_grad():
        output = _model.generate(
            inputs,
            max_new_tokens=300,
            do_sample=False,        # Greedy decoding — deterministic output
            temperature=None,
            top_p=None,
        )

    # Decode ONLY the newly generated tokens (exclude the input prompt)
    new_tokens = output[0][inputs.shape[1]:]
    text = _tokenizer.decode(new_tokens, skip_special_tokens=True).strip()

    return _parse_json(text)


# ---------------------------------------------------------------------------
# JSON parser with fallback
# ---------------------------------------------------------------------------
def _parse_json(text: str) -> dict:
    """Parse LLM output as JSON with regex fallback."""
    # First attempt: direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Second attempt: extract JSON object via regex
    match = re.search(r'\{[^{}]*"harmful"[^{}]*\}', text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass

    # Final fallback: safe default (non-harmful, no articles)
    print(f'WARNING: Could not parse LLM output as JSON. Raw text: {text[:200]}')
    return {'harmful': False, 'articles': []}
