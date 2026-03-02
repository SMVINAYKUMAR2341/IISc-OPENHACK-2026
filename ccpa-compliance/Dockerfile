# ──────────────────────────────────────────────────────────────────────────────
# Base image with CUDA 12.1 support (required for GPU)
# ──────────────────────────────────────────────────────────────────────────────
FROM nvidia/cuda:12.1.1-cudnn8-devel-ubuntu22.04

# Environment variables
ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# System dependencies — install Node.js 18 LTS from NodeSource (Ubuntu default is v12, too old)
RUN apt-get update && apt-get install -y \
    python3.11 python3-pip python3.11-dev \
    curl git ca-certificates gnupg && \
    mkdir -p /etc/apt/keyrings && \
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg && \
    echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_18.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list && \
    apt-get update && apt-get install -y nodejs && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# ──────────────────────────────────────────────────────────────────────────────
# Python dependencies — cached layer, only re-runs if requirements.txt changes
# ──────────────────────────────────────────────────────────────────────────────
COPY requirements.txt .
RUN pip3 install --no-cache-dir -r requirements.txt

# ──────────────────────────────────────────────────────────────────────────────
# Copy backend source code
# ──────────────────────────────────────────────────────────────────────────────
COPY backend/ ./backend/

# ──────────────────────────────────────────────────────────────────────────────
# Copy frontend and build React static files
# ──────────────────────────────────────────────────────────────────────────────
COPY frontend/ ./frontend/
RUN cd frontend && npm install && \
    DISABLE_ESLINT_PLUGIN=true REACT_APP_API_URL=http://localhost:8000 npm run build

# Copy validation script to image root for convenience
COPY validate_format.py .

# ──────────────────────────────────────────────────────────────────────────────
# HF_TOKEN is passed at RUNTIME via: docker run -e HF_TOKEN=hf_xxx ...
# The grader provides this; llm_engine.startup() uses it to download the model
# on first boot. /health responds immediately while model loads in the background.
# ──────────────────────────────────────────────────────────────────────────────

# ──────────────────────────────────────────────────────────────────────────────
# Expose the required port — grader connects to 8000
# ──────────────────────────────────────────────────────────────────────────────
EXPOSE 8000

# CRITICAL: Use 0.0.0.0, NOT 127.0.0.1.
# 127.0.0.1 is the container's own loopback — unreachable from the host.
CMD ["python3", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
