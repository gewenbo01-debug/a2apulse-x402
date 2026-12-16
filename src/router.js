/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  A2APULSE_GUIDES,
  CANONICAL_URL,
  DEFAULT_COMPARE_URLS,
  DEFAULT_TARGET_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import {
  buildA2aAgentCard,
  buildLlmsTxt,
  buildMcpManifest,
  buildMcpServerCard,
  buildOpenApiSpec,
  buildX402Catalog,
} from "./discovery.js";
import { MCP_TOOLS, handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  auditAgentSurface,
  compareAgentSurfaces,
  getSampleAudit,
  getSampleCompare,
  getSampleLint,
  lintAgentCard,
  validateAuditUrl,
} from "./a2aEngine.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildCompactPaymentHeader,
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("a2apulse.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  runner,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  let bodyObj = {};
  if (req.method === "POST") {
    try {
      bodyObj = await readJsonBody(req);
    } catch {
      return sendJson(req, res, 400, { error: "Invalid JSON body" });
    }
  }

  try {
    validateInput(bodyObj);
  } catch (err) {
    return sendJson(req, res, 400, { error: err?.message || "Invalid request parameters" });
  }

  const settled = await verifyAndSettleX402({
    paymentPayload,
    amountAtomic,
    resourceUrl,
    description,
    preVerifyFn: async () => validateInput(bodyObj),
  });

  if (!settled.ok) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    const headerVal = buildCompactPaymentHeader({ amountAtomic, resourceUrl, description });
    return sendJson(
      req,
      res,
      402,
      { ...body, settlementError: settled.error, details: settled.details },
      { "PAYMENT-REQUIRED": headerVal }
    );
  }

  try {
    const data = await runner(bodyObj);
    return sendJson(req, res, 200, data, {
      "PAYMENT-RESPONSE": settled.paymentResponseHeader,
      "X-PAYMENT-RESPONSE": settled.paymentResponseHeader,
    });
  } catch (err) {
    return sendJson(req, res, 400, { error: err?.message || "Execution failed" });
  }
}

export async function handleHttpRequest(req, res) {
  const method = (req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url || "/", baseUrl);
  const pathname = urlObj.pathname;
  const isGetOrHead = method === "GET" || method === "HEAD";

  // Static assets
  if (pathname === "/icon.svg" && isGetOrHead) {
    const svg = fs.readFileSync(path.join(PUBLIC_DIR, "icon.svg"), "utf8");
    return sendRaw(req, res, 200, svg, { "Content-Type": "image/svg+xml; charset=utf-8" });
  }
  if ((pathname === "/og.png" || pathname === "/logo-400.png") && isGetOrHead) {
    const fname = pathname.slice(1);
    const fpath = path.join(PUBLIC_DIR, fname);
    if (fs.existsSync(fpath)) {
      return sendRaw(req, res, 200, fs.readFileSync(fpath), { "Content-Type": "image/png" });
    }
    return sendJson(req, res, 404, { error: `${fname} not found` });
  }

  // Pages & SEO
  if (pathname === "/" && isGetOrHead) {
    return sendHtml(req, res, 200, renderHomePage(baseUrl));
  }
  if (pathname.startsWith("/guides/") && isGetOrHead) {
    const slug = pathname.replace("/guides/", "").replace(/\/$/, "");
    const guide = A2APULSE_GUIDES.find((g) => g.slug === slug);
    if (!guide) return sendJson(req, res, 404, { error: "Guide not found" });
    return sendHtml(req, res, 200, renderGuidePage(guide, baseUrl));
  }
  if (pathname === "/robots.txt" && isGetOrHead) {
    return sendRaw(
      req,
      res,
      200,
      `User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`,
      { "Content-Type": "text/plain; charset=utf-8" }
    );
  }
  if (pathname === "/sitemap.xml" && isGetOrHead) {
    const urls = [
      `${baseUrl}/`,
      ...A2APULSE_GUIDES.map((g) => `${baseUrl}/guides/${g.slug}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u}</loc></url>`)
      .join("\n")}\n</urlset>\n`;
    return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
  }

  // Discovery descriptors
  if ((pathname === "/.well-known/agent-card.json" || pathname === "/.well-known/agent.json") && isGetOrHead) {
    return sendJson(req, res, 200, buildA2aAgentCard(baseUrl));
  }
  if (pathname === "/.well-known/mcp/server-card.json" && isGetOrHead) {
    return sendJson(req, res, 200, buildMcpServerCard(baseUrl));
  }
  if (pathname === "/.well-known/mcp.json" && isGetOrHead) {
    return sendJson(req, res, 200, buildMcpManifest(baseUrl));
  }
  if ((pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402") && isGetOrHead) {
    return sendJson(req, res, 200, buildX402Catalog(baseUrl));
  }
  if (pathname === "/openapi.json" && isGetOrHead) {
    return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
  }
  if (pathname === "/llms.txt" && isGetOrHead) {
    return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
  }

  // Shareable report & SVG badge
  if (pathname === "/report" && isGetOrHead) {
    const target = urlObj.searchParams.get("url") || DEFAULT_TARGET_URL;
    try {
      const report = await auditAgentSurface(target);
      return sendHtml(req, res, 200, renderReportPage({ report, baseUrl }));
    } catch (err) {
      return sendJson(req, res, 400, { error: err?.message || "Invalid URL" });
    }
  }
  if (pathname === "/badge.svg" && isGetOrHead) {
    const target = urlObj.searchParams.get("url");
    let score = 95;
    let grade = "A";
    if (target) {
      try {
        const rep = await auditAgentSurface(target);
        score = rep.trustScore;
        grade = rep.grade;
      } catch {
        score = 0;
        grade = "F";
      }
    }
    return sendRaw(req, res, 200, renderBadgeSvg({ score, grade }), {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=120",
    });
  }

  // Health & free sample/preview endpoints
  if (pathname === "/api/health" && isGetOrHead) {
    return sendJson(req, res, 200, {
      ok: true,
      service: SERVICE_ID,
      name: SERVICE_NAME,
      version: SERVICE_VERSION,
      payTo: PAY_TO_ADDRESS,
      mcpTools: MCP_TOOLS.map((t) => t.name),
    });
  }
  if (pathname === "/api/sample/audit" && isGetOrHead) {
    return sendJson(req, res, 200, getSampleAudit());
  }
  if (pathname === "/api/sample/lint" && isGetOrHead) {
    return sendJson(req, res, 200, getSampleLint());
  }
  if (pathname === "/api/sample/compare" && isGetOrHead) {
    return sendJson(req, res, 200, getSampleCompare());
  }
  if (pathname === "/api/kit-manifest" && isGetOrHead) {
    return sendJson(req, res, 200, getKitManifest());
  }
  if (pathname === "/api/sample-kit" && isGetOrHead) {
    const buf = buildSampleZipBuffer();
    return sendRaw(req, res, 200, buf, {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="a2apulse-starter-sample-v1.0.zip"',
    });
  }

  // Free live scan & free card linter
  if (pathname === "/api/scan" && isGetOrHead) {
    const target = urlObj.searchParams.get("url") || DEFAULT_TARGET_URL;
    try {
      const report = await auditAgentSurface(target);
      return sendJson(req, res, 200, report);
    } catch (err) {
      return sendJson(req, res, 400, { error: err?.message || "Scan failed" });
    }
  }
  if (pathname === "/api/lint" && method === "POST") {
    try {
      const body = await readJsonBody(req);
      const result = lintAgentCard(body.cardJson ?? body);
      return sendJson(req, res, 200, result);
    } catch (err) {
      return sendJson(req, res, 400, { error: err?.message || "Lint failed" });
    }
  }

  // Paid x402 routes (Base USDC)
  if (pathname === "/api/a2a/audit" && (isGetOrHead || method === "POST")) {
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.auditAtomic,
      description: "Live A2A, MCP & x402 cross-protocol trust & payTo spoofing audit ($0.004 Base USDC)",
      bazaarMeta: {
        name: "A2APulse Cross-Protocol Audit",
        method: method === "POST" ? "POST" : "GET",
        queryParams: { url: DEFAULT_TARGET_URL },
        bodyParams: { url: DEFAULT_TARGET_URL },
        requiredParams: [],
        outputExample: getSampleAudit(),
      },
      validateInput: (b) => {
        const u = b?.url || urlObj.searchParams.get("url") || DEFAULT_TARGET_URL;
        validateAuditUrl(u);
      },
      runner: (b) => {
        const u = b?.url || urlObj.searchParams.get("url") || DEFAULT_TARGET_URL;
        return auditAgentSurface(u);
      },
    });
  }

  if (pathname === "/api/a2a/card-lint" && (isGetOrHead || method === "POST")) {
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.cardLintAtomic,
      description: "Deterministic A2A Agent Card JSON validator, SSRF scan & normalizer ($0.002 Base USDC)",
      bazaarMeta: {
        name: "A2APulse Agent Card Linter",
        method: method === "POST" ? "POST" : "GET",
        queryParams: { url: DEFAULT_TARGET_URL },
        bodyParams: { cardJson: JSON.stringify(getSampleLint().normalizedCard) },
        requiredParams: [],
        outputExample: getSampleLint(),
      },
      validateInput: (b) => {
        if (b && (b.cardJson || b.name || b.url)) {
          lintAgentCard(b.cardJson ?? b);
        }
      },
      runner: async (b) => {
        if (b && (b.cardJson || b.name)) {
          return lintAgentCard(b.cardJson ?? b);
        }
        const target = b?.url || urlObj.searchParams.get("url");
        if (target) {
          const audit = await auditAgentSurface(target);
          return {
            origin: audit.origin,
            readinessScore: audit.protocols.a2aCard.readinessScore ?? 0,
            findings: audit.cardLintFindings,
            normalizedCard: audit.recommendedA2aCard,
          };
        }
        return getSampleLint();
      },
    });
  }

  if (pathname === "/api/a2a/trust-compare" && (isGetOrHead || method === "POST")) {
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.compareAtomic,
      description: "Compare up to 5 remote agent origins on A2A/MCP/x402 readiness & latency ($0.005 Base USDC)",
      bazaarMeta: {
        name: "A2APulse Multi-Agent Benchmark",
        method: method === "POST" ? "POST" : "GET",
        queryParams: { urls: DEFAULT_COMPARE_URLS.join(",") },
        bodyParams: { urls: DEFAULT_COMPARE_URLS.join(",") },
        requiredParams: [],
        outputExample: getSampleCompare(),
      },
      validateInput: (b) => {
        const raw = b?.urls || urlObj.searchParams.get("urls") || DEFAULT_COMPARE_URLS.join(",");
        const list = Array.isArray(raw) ? raw : String(raw).split(/[\s,]+/).filter(Boolean);
        if (list.length === 0 || list.length > 5) throw new Error("Provide 1 to 5 urls");
        for (const u of list) validateAuditUrl(u);
      },
      runner: (b) => {
        const raw = b?.urls || urlObj.searchParams.get("urls") || DEFAULT_COMPARE_URLS.join(",");
        return compareAgentSurfaces(raw);
      },
    });
  }

  // On-chain 5-chain USDC/USDT verification & ZIP download
  if (pathname === "/api/verify-tx" && method === "POST") {
    try {
      const body = await readJsonBody(req);
      const result = await verifyOnChainStablecoinOrder({ txHash: body.txHash, chain: body.chain });
      return sendJson(req, res, result.ok ? 200 : 400, result);
    } catch (err) {
      return sendJson(req, res, 400, { ok: false, error: err?.message || "Verification failed" });
    }
  }
  if (pathname === "/api/download-kit" && isGetOrHead) {
    const token = urlObj.searchParams.get("token") || "";
    const verified = verifyKitToken(token);
    if (!verified) {
      return sendJson(req, res, 403, { error: "Invalid or missing download token" });
    }
    const zipBuf = buildZipBuffer();
    return sendRaw(req, res, 200, zipBuf, {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="a2apulse-preflight-kit-v1.0.zip"',
    });
  }

  // MCP Streamable HTTP endpoint
  if (pathname === "/mcp") {
    if (isGetOrHead) {
      return sendJson(req, res, 200, {
        protocol: "mcp-streamable-http",
        server: SERVICE_ID,
        version: SERVICE_VERSION,
        tools: MCP_TOOLS,
      });
    }
    if (method === "POST") {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(req, res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
      }
      const out = await handleMcpRequest({ body, headers: req.headers, baseUrl });
      return sendJson(req, res, out.status, out.body);
    }
  }

  return sendJson(req, res, 404, { error: "Not found", path: pathname });
}
