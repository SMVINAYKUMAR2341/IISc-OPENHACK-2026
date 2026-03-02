# CCPA Compliance System — OPEN HACK 2026

> Team submission for OPEN HACK 2026 @ CSA, IISc.
> An AI-powered system that analyzes business practices against the California Consumer Privacy Act.

---

## 1. Solution Overview

- **LLM used:** Llama 3.1 8B Instruct (`meta-llama/Meta-Llama-3.1-8B-Instruct`) with 4-bit quantization via `bitsandbytes` (`BitsAndBytesConfig(load_in_4bit=True)`), reducing VRAM requirement to ~6–8 GB.
- **Legal knowledge base:** `ccpa_statute.pdf` is loaded at startup using `pdfplumber` and cached in memory as a single string. The first 6 000 characters are injected into every LLM inference call as the authoritative legal context — this keeps the prompt grounded and prevents hallucination.
- **Output format enforcement:** The LLM is instructed via a detailed system prompt with few-shot examples to return **only** a JSON object with exactly 2 keys: `"harmful"` (boolean) and `"articles"` (list of CCPA section strings). Post-generation, `backend/main.py` enforces all spec rules as a hard guard:
  - `articles` is forced to `[]` when `harmful=false`
  - A fallback citation (`Section 1798.100`) is added when `harmful=true` but the LLM produced an empty list
- **End-to-end data flow:**
  ```
  HTTP POST /analyze
    → ccpa_parser.load_ccpa_text()   (cached statute — no disk I/O per request)
    → llm_engine.analyze()           (4-bit LLaMA inference, greedy decoding)
    → spec enforcement in main.py
    → AnalyzeResponse(harmful, articles)
  ```
- **Frontend:** React 18 dashboard served as static files from `frontend/build/`. Includes all 8 sample test prompts as one-click buttons, a live history panel, and colour-coded results.

---

## 2. Docker Run Command

```bash
docker run --gpus all -p 8000:8000 -e HF_TOKEN=your_token_here smvinaykumar/ccpa-compliance:latest
```

### Build command:

```bash
docker build -t smvinaykumar/ccpa-compliance:latest .
```

> **Startup behaviour:**  
> The model downloads at first boot using `HF_TOKEN`. The server responds to `GET /health` immediately (returns `{"status":"ok"}`), while model loading runs in a background thread. `POST /analyze` waits for the model before responding (up to 270 s). `validate_format.py` polls `/health` every 5 s for up to 300 s — this is satisfied because `/health` is live from second 0.

---

## 3. Environment Variables

| Variable   | Required | Description                                                                 |
|------------|----------|-----------------------------------------------------------------------------|
| `HF_TOKEN` | Yes*     | Hugging Face read-only token for gated model access (`meta-llama/Meta-Llama-3.1-8B-Instruct`). Generate at https://huggingface.co/settings/tokens |

> *Not required if you switch to an ungated model such as `mistralai/Mistral-7B-Instruct-v0.3` (update `MODEL_ID` in `backend/llm_engine.py`).

**Never hardcode the token.** Pass it via `-e HF_TOKEN=...` at runtime or `--build-arg HF_TOKEN=...` at build time only.

---

## 4. GPU Requirements

| Item | Requirement |
|------|-------------|
| Recommended VRAM | 16 GB+ |
| Minimum VRAM | 8 GB (4-bit quant reduces actual usage to ~6–8 GB) |
| NVIDIA driver | 525+ |
| CUDA version | 12.1 |
| Container runtime | NVIDIA Container Toolkit (`nvidia-docker2`) |
| Docker flag | `--gpus all` |

**CPU-only fallback:** Supported but very slow (~3–5 min per inference request). Remove `--gpus all` from the run command and set `device_map='cpu'` in `llm_engine.py`.

---

## 5. Local Setup Instructions (Fallback — if Docker fails)

**Requirements:** Python 3.11, Ubuntu 20.04+, NVIDIA drivers + CUDA 12.1 (for GPU)

```bash
# 1. Clone / unzip project
cd ccpa-compliance

# 2. Place your CCPA statute PDF
cp /path/to/ccpa_statute.pdf backend/ccpa_statute.pdf

# 3. Create virtual environment
python3.11 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate

# 4. Install Python dependencies
pip install -r requirements.txt

# 5. Set your HF token
export HF_TOKEN=hf_your_token_here  # Windows: set HF_TOKEN=hf_your_token_here

# 6. (Optional) Build frontend
cd frontend && npm install && npm run build && cd ..

# 7. Start the FastAPI server
python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 8000

# 8. Run the grader (separate terminal)
python validate_format.py
```

**Install system packages if needed:**

```bash
sudo apt-get update && sudo apt-get install -y python3.11 python3-pip nodejs npm
# NVIDIA drivers + CUDA toolkit: https://developer.nvidia.com/cuda-downloads
# NVIDIA Container Toolkit: https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/install-guide.html
```

---

## 6. CCPA Sections Covered

| Section | Right / Duty | Violation Trigger |
|---------|-------------|-------------------|
| 1798.100 | General duties / data collection | Collecting data without disclosing categories, purposes or retention at collection point |
| 1798.105 | Right to delete | Ignoring/refusing verified deletion request without valid legal exemption |
| 1798.106 | Right to correct | Refusing to correct inaccurate personal information after verified consumer request |
| 1798.110 | Right to know / access | Failing to disclose categories, sources, purposes, third parties upon verified request |
| 1798.115 | Right to know what is sold/shared | Selling/sharing data without disclosing categories sold and third-party recipients |
| 1798.120 | Right to opt out of sale/sharing | Selling PI without opt-out option; OR selling PI of under-16 without affirmative consent |
| 1798.121 | Right to limit sensitive PI use | Using sensitive PI beyond necessary purpose without allowing consumer to limit |
| 1798.125 | No retaliation / no discrimination | Discriminatory pricing, service denial, or quality reduction for exercising privacy rights |

Source of truth: `backend/ccpa_statute.pdf` (California Consumer Privacy Act of 2018, effective 01/01/2025).
