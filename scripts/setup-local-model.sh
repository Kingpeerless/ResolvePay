#!/usr/bin/env bash
# Linux x86_64, about 1.2 GB download. No secret or subscription required.
set -euo pipefail
if [[ $(uname -s) != Linux || $(uname -m) != x86_64 ]]; then echo 'Use llama.cpp for your platform and the Qwen model listed in README.md.' >&2; exit 1; fi
cd "$(dirname "$0")/.."
mkdir -p .local-model
cd .local-model
fetch_verified(){
  local url="$1" filename="$2" sha="$3"
  if [[ -f "$filename" ]] && printf '%s  %s\n' "$sha" "$filename" | sha256sum -c --status; then return; fi
  curl -fL --retry 2 "$url" -o "$filename.part"
  printf '%s  %s\n' "$sha" "$filename.part" | sha256sum -c
  mv "$filename.part" "$filename"
}
fetch_verified 'https://github.com/ggml-org/llama.cpp/releases/download/b13729/llama-b13729-bin-ubuntu-x64.tar.gz' llama.tar.gz '13beb4f4e63e957da0488131eaf19358097f2870ecb690e42eac845575c65d9e'
fetch_verified 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf' model.gguf '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e'
tar xzf llama.tar.gz
if [[ ! -s api-key ]]; then (umask 077; node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex")+"\n")' > api-key); fi
printf 'Model ready. Run bash scripts/start-local-model.sh from project root.\n'
