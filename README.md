# A2APulse x402 🛰️

[![A2APulse x402 MCP connector](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/a2apulse-x402/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/a2apulse-x402)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-a2apulse-x402-3025e8bb/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-a2apulse-x402-3025e8bb)


**Zero-API-key Google A2A Agent Card (`/.well-known/agent-card.json`), MCP Server Card (`/.well-known/mcp/server-card.json`), and x402 cross-protocol pre-flight security observatory & `payTo` wallet spoofing detector.**

- **Live Observatory & Generator:** [a2apulse.psyverse.fun](https://a2apulse.psyverse.fun)
- **Remote MCP Endpoint (Streamable HTTP):** `https://a2apulse.psyverse.fun/mcp`
- **All-55-Kit Bundle ($59):** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Zero-Dependency Local CLI & stdio MCP

```bash
# Audit any live agent origin across A2A, MCP, x402 & OpenAPI
npx -y github:gewenbo01-debug/a2apulse-x402 --audit https://agentic.market

# Lint or normalize a local agent-card.json file
npx -y github:gewenbo01-debug/a2apulse-x402 --lint ./agent-card.json

# Run as local stdio MCP server
npx -y github:gewenbo01-debug/a2apulse-x402 --stdio
```

## Endpoints

| Endpoint | Method | Price | Description |
| --- | --- | --- | --- |
| `/api/scan?url=...` | `GET` | Free | Live SSRF-safe A2A + MCP + x402 cross-protocol audit |
| `/api/lint` | `POST` | Free | Offline Google A2A Agent Card JSON linter & generator |
| `/api/a2a/audit?url=...` | `GET/POST` | `$0.004` Base USDC | Verified cross-protocol audit + SHA-256 `auditReceipt` |
| `/api/a2a/card-lint` | `GET/POST` | `$0.002` Base USDC | Deterministic A2A Agent Card schema validator |
| `/api/a2a/trust-compare` | `GET/POST` | `$0.005` Base USDC | Compare up to 5 agent URLs on trust score & latency |
| `/mcp` | `POST` | Free + x402 | Streamable HTTP MCP (6 read-only annotated tools) |
| `/api/verify-tx` | `POST` | `$19` USDC/USDT | 5-chain receipt verification for A2APulse Preflight Kit ZIP |

## About

Part of the [Psyverse](https://psyverse.fun) ecosystem by [Gewenbo](https://psyverse.fun/payment).
