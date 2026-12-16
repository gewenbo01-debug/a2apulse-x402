/**
 * Streamable HTTP & stdio MCP Server (JSON-RPC 2.0) for A2APulse x402.
 */

import {
  DEFAULT_COMPARE_URLS,
  DEFAULT_TARGET_URL,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import {
  auditAgentSurface,
  compareAgentSurfaces,
  getSampleLint,
  lintAgentCard,
  validateAuditUrl,
} from "./a2aEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

export const MCP_TOOLS = [
  {
    name: "audit_a2a_url",
    description:
      "FREE. Run a live SSRF-safe cross-protocol preflight audit across Google A2A (/.well-known/agent-card.json), MCP (/server-card.json), x402.json, OpenAPI, and llms.txt — detects payTo wallet spoofing and latency SLAs.",
    annotations: {
      title: "Free A2A, MCP & x402 Cross-Protocol Audit",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        url: {
          type: "string",
          format: "uri",
          maxLength: 2048,
          description: "Public HTTPS domain or URL of the target agent/API",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "lint_a2a_card",
    description:
      "FREE. Validate and normalize a raw Google A2A Agent Card JSON payload offline against required v0.2/v0.3 fields, input/output modes, and SSRF URL constraints.",
    annotations: {
      title: "Offline A2A Agent Card JSON Linter & Generator",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cardJson: {
          type: "string",
          maxLength: 100000,
          description: "Raw JSON string for an A2A /.well-known/agent-card.json object",
        },
      },
      required: ["cardJson"],
    },
  },
  {
    name: "compare_a2a_agents",
    description:
      "FREE. Compare up to 5 public agent origins side-by-side on A2A/MCP/x402 discovery parity, payTo wallet consistency, and TTFB latency.",
    annotations: {
      title: "Compare Multi-Agent Trust & Latency",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        urls: {
          type: "string",
          maxLength: 4096,
          description: "Comma-separated list of 1 to 5 public HTTPS agent URLs",
        },
      },
      required: ["urls"],
    },
  },
  {
    name: "paid_a2a_audit",
    description:
      "PAID ($0.004 Base USDC via x402). Machine-verified A2A, MCP & x402 cross-protocol audit with SHA-256 auditReceipt and allow/review/block policy.",
    annotations: {
      title: "Paid Verified A2A Cross-Protocol Audit (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        url: {
          type: "string",
          format: "uri",
          maxLength: 2048,
          description: "Public HTTPS domain or URL to audit",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "paid_a2a_card_lint",
    description:
      "PAID ($0.002 Base USDC via x402). Paid deterministic A2A Agent Card schema lint, SSRF check & normalized card output.",
    annotations: {
      title: "Paid A2A Agent Card Validator (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        cardJson: {
          type: "string",
          maxLength: 100000,
          description: "Raw JSON string of the A2A Agent Card",
        },
      },
      required: ["cardJson"],
    },
  },
  {
    name: "paid_a2a_trust_compare",
    description:
      "PAID ($0.005 Base USDC via x402). Ranked multi-agent benchmark across up to 5 origins on A2A/MCP/x402 trust & latency.",
    annotations: {
      title: "Paid Multi-Agent Trust Benchmark (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        urls: {
          type: "string",
          maxLength: 4096,
          description: "Comma-separated list of up to 5 public HTTPS URLs",
        },
      },
      required: ["urls"],
    },
  },
];

function okJsonRpc(id, result) {
  return { status: 200, body: { jsonrpc: "2.0", id: id ?? null, result } };
}

function errJsonRpc(id, code, message, data = undefined, httpStatus = 200) {
  return {
    status: httpStatus,
    body: {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message, ...(data !== undefined ? { data } : {}) },
    },
  };
}

export async function handleMcpRequest({ body, headers = {}, baseUrl }) {
  if (!body || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return errJsonRpc(body?.id, -32600, "Invalid JSON-RPC 2.0 request");
  }

  const { id, method, params = {} } = body;

  if (method === "initialize") {
    return okJsonRpc(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: { listChanged: false } },
      serverInfo: {
        name: SERVICE_ID,
        title: SERVICE_NAME,
        version: SERVICE_VERSION,
      },
    });
  }

  if (method === "notifications/initialized" || method === "ping") {
    return okJsonRpc(id, {});
  }

  if (method === "tools/list") {
    return okJsonRpc(id, { tools: MCP_TOOLS });
  }

  if (method !== "tools/call") {
    return errJsonRpc(id, -32601, `Method not found: ${method}`);
  }

  const toolName = params?.name;
  const args = params?.arguments || {};

  try {
    if (toolName === "audit_a2a_url") {
      const target = args.url || DEFAULT_TARGET_URL;
      const report = await auditAgentSurface(target);
      return okJsonRpc(id, {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        structuredContent: report,
      });
    }

    if (toolName === "lint_a2a_card") {
      const payload = args.cardJson || getSampleLint().normalizedCard;
      const report = lintAgentCard(payload);
      return okJsonRpc(id, {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        structuredContent: report,
      });
    }

    if (toolName === "compare_a2a_agents") {
      const report = await compareAgentSurfaces(args.urls || DEFAULT_COMPARE_URLS);
      return okJsonRpc(id, {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        structuredContent: report,
      });
    }

    if (toolName === "paid_a2a_audit" || toolName === "paid_a2a_card_lint" || toolName === "paid_a2a_trust_compare") {
      const routeMap = {
        paid_a2a_audit: {
          amountAtomic: PRICING.auditAtomic,
          resourceUrl: `${baseUrl}/api/a2a/audit`,
          description: "Live A2A, MCP & x402 cross-protocol audit ($0.004 Base USDC)",
          run: () => auditAgentSurface(args.url || DEFAULT_TARGET_URL),
          validate: () => validateAuditUrl(args.url || DEFAULT_TARGET_URL),
        },
        paid_a2a_card_lint: {
          amountAtomic: PRICING.cardLintAtomic,
          resourceUrl: `${baseUrl}/api/a2a/card-lint`,
          description: "Deterministic A2A Agent Card validator & normalizer ($0.002 Base USDC)",
          run: () => lintAgentCard(args.cardJson || getSampleLint().normalizedCard),
          validate: () => lintAgentCard(args.cardJson || getSampleLint().normalizedCard),
        },
        paid_a2a_trust_compare: {
          amountAtomic: PRICING.compareAtomic,
          resourceUrl: `${baseUrl}/api/a2a/trust-compare`,
          description: "Multi-agent A2A, MCP & x402 trust benchmark ($0.005 Base USDC)",
          run: () => compareAgentSurfaces(args.urls || DEFAULT_COMPARE_URLS),
          validate: () => {
            const list = String(args.urls || DEFAULT_COMPARE_URLS.join(",")).split(/[\s,]+/).filter(Boolean);
            for (const u of list) validateAuditUrl(u);
          },
        },
      };
      const cfg = routeMap[toolName];
      const paymentPayload = extractPaymentHeader(headers) || params?._meta?.payment || args._payment;
      if (!paymentPayload) {
        const challenge = buildPaymentRequiredBody({
          amountAtomic: cfg.amountAtomic,
          resourceUrl: cfg.resourceUrl,
          description: cfg.description,
        });
        return errJsonRpc(id, -32002, "Payment Required (x402 Base USDC)", challenge, 402);
      }

      const settled = await verifyAndSettleX402({
        paymentPayload,
        amountAtomic: cfg.amountAtomic,
        resourceUrl: cfg.resourceUrl,
        description: cfg.description,
        preVerifyFn: cfg.validate,
      });
      if (!settled.ok) {
        return errJsonRpc(id, -32002, settled.error || "x402 settlement failed", settled.details, 402);
      }
      const report = await cfg.run();
      return okJsonRpc(id, {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        structuredContent: report,
      });
    }

    return errJsonRpc(id, -32601, `Unknown tool: ${toolName}`);
  } catch (err) {
    return errJsonRpc(id, -32000, err?.message || "Tool execution failed");
  }
}
