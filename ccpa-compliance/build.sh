#!/bin/bash
# CCPA Build Helper — run this in Ubuntu terminal
# Usage: bash /mnt/d/WSL/ccpa-compliance/build.sh

echo "============================================"
echo " CCPA Compliance — Docker Build Helper"
echo "============================================"
echo ""
echo "Step 1: Enter your Hugging Face token"
echo "(Copy from https://huggingface.co/settings/tokens)"
echo ""
read -s -p "Paste HF token (input hidden): " HF_TOKEN
echo ""

if [[ -z "$HF_TOKEN" ]]; then
    echo "ERROR: No token entered. Exiting."
    exit 1
fi

if [[ ${#HF_TOKEN} -lt 20 ]]; then
    echo "ERROR: Token too short (${#HF_TOKEN} chars). Looks wrong. Exiting."
    exit 1
fi

echo "Token saved (${#HF_TOKEN} chars). Starting build..."
TOKEN_VALUE="$HF_TOKEN"
unset HF_TOKEN

echo ""
echo "Step 2: Building Docker image (baking model weights — this may take 10–30 min)..."
cd /mnt/d/WSL/ccpa-compliance
sudo docker build --build-arg HF_TOKEN="$TOKEN_VALUE" -t ccpa-compliance .

BUILD_RESULT=$?
unset TOKEN_VALUE
echo "Token cleared from memory."

if [ $BUILD_RESULT -eq 0 ]; then
    echo ""
    echo "============================================"
    echo " BUILD SUCCESS! Now run the container:"
    echo ""
    echo " sudo docker run --gpus all -p 8000:8000 \\"
    echo "   -v /mnt/d/WSL/ccpa-compliance/backend/ccpa_statute.pdf:/app/backend/ccpa_statute.pdf \\"
    echo "   ccpa-compliance"
    echo "============================================"
else
    echo ""
    echo "============================================"
    echo " BUILD FAILED. Copy the error above and"
    echo " paste it in the chat for help."
    echo "============================================"
fi
