#!/usr/bin/env bash

set -e

echo ">>> 1. Health Check"
curl -s https://nawaah.vercel.app/api/health \
  | jq . 2>/dev/null || cat

echo ">>> 2. Valid Access Code"
curl -s -X POST https://nawaah.vercel.app/api/auth/verify-code \
  -H "Content-Type: application/json" \
  -d '{"accessCode":"DEMO001"}' \
  | jq . 2>/dev/null || cat

echo ">>> 3. Invalid Access Code"
curl -s -X POST https://nawaah.vercel.app/api/auth/verify-code \
  -H "Content-Type: application/json" \
  -d '{"accessCode":"INVALID123"}' \
  | jq . 2>/dev/null || cat