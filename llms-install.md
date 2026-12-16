# Installing A2APulse x402 in Cline

A2APulse x402 audits Google A2A Agent Cards (`/.well-known/agent-card.json`), MCP Server Cards, and x402 `payTo` wallets for spoofing, SSRF leaks, and latency SLAs. Zero API keys required.

## Remote Streamable HTTP

```json
{
  "mcpServers": {
    "a2apulse-x402": {
      "url": "https://a2apulse.psyverse.fun/mcp",
      "type": "streamableHttp"
    }
  }
}
```

## Local stdio MCP

```json
{
  "mcpServers": {
    "a2apulse-x402": {
      "command": "npx",
      "args": ["-y", "github:gewenbo01-debug/a2apulse-x402", "--stdio"],
      "disabled": false,
      "autoApprove": ["audit_a2a_url", "lint_a2a_card", "compare_a2a_agents"]
    }
  }
}
```
