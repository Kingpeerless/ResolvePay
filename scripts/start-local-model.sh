#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
exec .local-model/llama-b13729/llama-server -m .local-model/model.gguf --alias resolvepay-qwen --host 127.0.0.1 --port 8080 -t "${MODEL_THREADS:-4}" -c 3072 -np 1 --cors-origins localhost --no-cors-credentials --no-agent --api-key-file .local-model/api-key
