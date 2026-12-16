/**
 * Discovery descriptors for A2APulse x402:
 * /.well-known/agent-card.json, /.well-known/agent.json,
 * /.well-known/mcp/server-card.json, /.well-known/mcp.json,
 * /.well-known/x402.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  DEFAULT_COMPARE_URLS,
  DEFAULT_TARGET_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleAudit, getSampleCompare, getSampleLint } from "./a2aEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildA2aAgentCard(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_NAME,
    description:
      "Google A2A Agent Card, MCP server-card & x402 cross-protocol security observatory. Detects payTo wallet spoofing, SSRF skill URLs, and schema errors.",
    url: baseUrl,
    version: SERVICE_VERSION,
    provider: {
      organization: "Psyverse",
      url: "https://psyverse.fun",
    },
    documentationUrl: `${baseUrl}/llms.txt`,
    capabilities: {
      streaming: false,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json", "text/plain"],
    skills: [
      {
        id: "a2a-cross-protocol-audit",
        name: "A2A, MCP & x402 Pre-Flight Trust Audit",
        description:
          "Probe /.well-known/agent-card.json, mcp/server-card.json, x402.json, and openapi.json for payTo wallet mismatch, SSRF risks, and latency SLA.",
        tags: ["a2a", "mcp", "x402", "security", "payto-verification"],
      },
      {
        id: "a2a-card-linter",
        name: "A2A Agent Card JSON Linter & Generator",
        description:
          "Validate and normalize Google A2A Agent Card JSON against v0.2/v0.3 required fields and SSRF constraints.",
        tags: ["a2a", "json-schema", "linter"],
      },
      {
        id: "a2a-trust-compare",
        name: "Multi-Agent Trust & Latency Comparator",
        description:
          "Compare up to 5 autonomous agent domains side-by-side on A2A/MCP/x402 readiness, payTo consistency, and TTFB latency.",
        tags: ["benchmark", "trust-score", "agent-commerce"],
      },
    ],
    payment: {
      protocol: "x402",
      network: "eip155:8453",
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      portal: PAYMENT_PORTAL,
    },
  };
}

export function buildMcpServerCard(baseUrl = CANONICAL_URL) {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: `io.github.gewenbo01-debug/${SERVICE_ID}`,
    version: SERVICE_VERSION,
    title: SERVICE_NAME,
    description:
      "Audit Google A2A Agent Cards, MCP server cards, and x402 payTo wallets for spoofing, SSRF leaks, and latency SLAs.",
    websiteUrl: baseUrl,
    icons: [{ src: `${baseUrl}/icon.svg`, mimeType: "image/svg+xml" }],
    remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
  };
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/a2a/audit`,
      pricing: "$0.004 USDC (Base)",
      description:
        "SSRF-safe live A2A Agent Card, MCP server-card & x402 cross-protocol audit with payTo wallet spoofing detection & SHA-256 receipt ($0.004 Base USDC)",
      accepts: buildAccept(
        PRICING.auditAtomic,
        "Live A2A, MCP & x402 cross-protocol trust & payTo spoofing audit ($0.004 Base USDC)",
        `${baseUrl}/api/a2a/audit`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/a2a/card-lint`,
      pricing: "$0.002 USDC (Base)",
      description:
        "Deterministic A2A Agent Card JSON validator, SSRF URL scanner & normalized card generator ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.cardLintAtomic,
        "Deterministic A2A Agent Card JSON validator & normalizer ($0.002 Base USDC)",
        `${baseUrl}/api/a2a/card-lint`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/a2a/trust-compare`,
      pricing: "$0.005 USDC (Base)",
      description:
        "Compare up to 5 remote agent origins on A2A/MCP/x402 readiness, payTo wallet match & latency SLA ($0.005 Base USDC)",
      accepts: buildAccept(
        PRICING.compareAtomic,
        "Multi-agent A2A, MCP & x402 trust & latency benchmark ($0.005 Base USDC)",
        `${baseUrl}/api/a2a/trust-compare`
      ),
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Google A2A Agent Card, MCP & x402 Pre-Flight Security Observatory`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/audit`,
    resources: [
      `${baseUrl}/api/a2a/audit`,
      `${baseUrl}/api/a2a/card-lint`,
      `${baseUrl}/api/a2a/trust-compare`,
    ],
    accepts: endpoints[0].accepts,
    endpoints,
    discovery: {
      a2aCard: `${baseUrl}/.well-known/agent-card.json`,
      mcpServerCard: `${baseUrl}/.well-known/mcp/server-card.json`,
      mcpManifest: `${baseUrl}/.well-known/mcp.json`,
      openapi: `${baseUrl}/openapi.json`,
      llms: `${baseUrl}/llms.txt`,
      mcp: `${baseUrl}/mcp`,
    },
    hub: HUB_URL,
  };
}

export function buildMcpManifest(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_ID,
    displayName: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Audit Google A2A Agent Cards (/.well-known/agent-card.json), MCP server cards, and x402 payTo wallets for spoofing, SSRF leaks, and latency SLAs.",
    url: baseUrl,
    remotes: [{ type: "streamable-http", url: `${baseUrl}/mcp` }],
    x402: {
      network: "eip155:8453",
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      endpoints: [
        { path: "/api/a2a/audit", method: "GET", priceUsd: "0.004", amountAtomic: PRICING.auditAtomic },
        { path: "/api/a2a/card-lint", method: "POST", priceUsd: "0.002", amountAtomic: PRICING.cardLintAtomic },
        { path: "/api/a2a/trust-compare", method: "GET", priceUsd: "0.005", amountAtomic: PRICING.compareAtomic },
      ],
    },
    freeEndpoints: [
      "/api/health",
      "/api/scan",
      "/api/lint",
      "/api/sample/audit",
      "/api/sample/lint",
      "/api/sample/compare",
      "/api/sample-kit",
      "/mcp",
    ],
    repository: GITHUB_REPO_URL,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key Google A2A Agent Card, MCP server-card & x402 cross-protocol preflight trust observatory. Use FREE /api/scan, /api/lint, or /api/sample/* first, or call PAID Base USDC x402 routes.",
      contact: {
        name: "Psyverse",
        url: PAYMENT_PORTAL,
      },
      "x-guidance":
        "1. Try FREE GET /api/scan?url=https://agentic.market, POST /api/lint, or GET /api/sample/audit before spending USDC. 2. Paid x402 routes require EIP-3009 USDC on Base (eip155:8453) to 0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C via PAYMENT-SIGNATURE. 3. Unlock the $19 A2APulse Pre-Flight Kit ZIP via POST /api/verify-tx.",
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Service health & protocol metadata",
          security: [],
          responses: { "200": { description: "Healthy" } },
        },
      },
      "/api/scan": {
        get: {
          operationId: "scanAgentFree",
          summary: "Free live A2A + MCP + x402 preflight audit for any public HTTPS agent origin",
          security: [],
          parameters: [
            { name: "url", in: "query", required: false, schema: { type: "string", default: DEFAULT_TARGET_URL } },
          ],
          responses: { "200": { description: "Live trust & protocol report" } },
        },
      },
      "/api/sample/audit": {
        get: {
          operationId: "sampleAudit",
          summary: "Free deterministic sample A2A cross-protocol audit",
          security: [],
          responses: {
            "200": {
              description: "Sample audit JSON",
              content: { "application/json": { example: getSampleAudit() } },
            },
          },
        },
      },
      "/api/a2a/audit": {
        get: {
          operationId: "auditA2aX402",
          summary: "Paid live A2A Agent Card, MCP & x402 payTo spoofing audit ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          parameters: [
            { name: "url", in: "query", required: false, schema: { type: "string", default: DEFAULT_TARGET_URL } },
          ],
          responses: {
            "200": {
              description: "Verified cross-protocol A2A audit & SHA-256 receipt",
              content: { "application/json": { example: getSampleAudit() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postAuditA2aX402",
          summary: "Paid live A2A cross-protocol audit via JSON body ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    url: { type: "string", default: DEFAULT_TARGET_URL },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Verified cross-protocol A2A audit",
              content: { "application/json": { example: getSampleAudit() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/a2a/card-lint": {
        get: {
          operationId: "lintCardX402",
          summary: "Paid deterministic A2A Agent Card JSON linter & normalizer ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.002", currency: "USD" },
          },
          parameters: [
            { name: "card", in: "query", required: false, schema: { type: "string", default: "{}" } },
          ],
          responses: {
            "200": {
              description: "Validated & normalized A2A Agent Card",
              content: { "application/json": { example: getSampleLint() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postLintCardX402",
          summary: "Paid deterministic A2A Agent Card JSON linter & normalizer via POST ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.002", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    card: { type: "object" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Validated & normalized A2A Agent Card",
              content: { "application/json": { example: getSampleLint() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/a2a/trust-compare": {
        get: {
          operationId: "compareTrustX402",
          summary: "Paid multi-agent A2A, MCP & x402 trust and latency benchmark ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            {
              name: "urls",
              in: "query",
              required: false,
              schema: { type: "string", default: DEFAULT_COMPARE_URLS.join(",") },
            },
          ],
          responses: {
            "200": {
              description: "Ranked multi-agent preflight comparison",
              content: { "application/json": { example: getSampleCompare() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postCompareTrustX402",
          summary: "Paid multi-agent comparison via JSON body ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    urls: { type: "array", items: { type: "string" } },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Ranked multi-agent preflight comparison",
              content: { "application/json": { example: getSampleCompare() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/mcp": {
        post: {
          operationId: "mcpEndpoint",
          summary: "Streamable HTTP MCP server (6 read-only tools)",
          security: [],
          responses: { "200": { description: "JSON-RPC 2.0 MCP response" } },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return [
    `# ${SERVICE_NAME}`,
    ``,
    `> Zero-API-key Google A2A Agent Card (/.well-known/agent-card.json), MCP server-card & x402 cross-protocol trust observatory, payTo wallet spoofing detector, and Agent Card generator.`,
    ``,
    `## Free Endpoints (No Key Required)`,
    `- Live Cross-Protocol Audit: GET ${baseUrl}/api/scan?url=${DEFAULT_TARGET_URL}`,
    `- Free A2A Card Linter & Generator: POST ${baseUrl}/api/lint`,
    `- Sample Audit JSON: GET ${baseUrl}/api/sample/audit`,
    `- Sample Card Lint JSON: GET ${baseUrl}/api/sample/lint`,
    `- Sample Multi-Agent Compare: GET ${baseUrl}/api/sample/compare`,
    `- Free 2-File Starter ZIP: GET ${baseUrl}/api/sample-kit`,
    ``,
    `## Paid x402 Endpoints (Base USDC · eip155:8453)`,
    `- GET/POST ${baseUrl}/api/a2a/audit ($0.004 Base USDC) — Live A2A/MCP/x402 trust & payTo spoofing audit + SHA-256 receipt`,
    `- GET/POST ${baseUrl}/api/a2a/card-lint ($0.002 Base USDC) — Deterministic A2A Agent Card validator & normalizer`,
    `- GET/POST ${baseUrl}/api/a2a/trust-compare ($0.005 Base USDC) — Compare up to 5 agent URLs on trust score & latency`,
    ``,
    `## Discovery & Protocol Endpoints`,
    `- A2A Agent Card: ${baseUrl}/.well-known/agent-card.json`,
    `- MCP Server Card: ${baseUrl}/.well-known/mcp/server-card.json`,
    `- MCP Streamable HTTP: ${baseUrl}/mcp`,
    `- x402 Catalog: ${baseUrl}/.well-known/x402.json`,
    `- OpenAPI 3.1: ${baseUrl}/openapi.json`,
    `- Payment & Bundle: ${PAYMENT_PORTAL} | ${HUB_URL}`,
    ``,
  ].join("\n");
}
