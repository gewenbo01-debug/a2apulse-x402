/**
 * Core Google A2A Agent Card, MCP Server Card & x402 Cross-Protocol Security Engine.
 * 100% zero-API-key deterministic probing, payTo consistency verification, and card linting.
 */

import crypto from "node:crypto";
import { DEFAULT_COMPARE_URLS, DEFAULT_TARGET_URL } from "./config.js";
import { assertSafePublicOrigin, normalizeTargetOrigin, scanEmbeddedUrlSafety } from "./ssrf.js";

const CACHE_TTL_MS = 120_000;
const auditCache = new Map();

const EVM_ADDR_RE = /0x[a-fA-F0-9]{40}/g;

function extractEvmAddresses(value, sourceTag, foundMap) {
  if (!value) return;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const matches = text.match(EVM_ADDR_RE) || [];
  for (const raw of matches) {
    const addr = raw.toLowerCase();
    // Skip zero address and canonical Base USDC / EVM ERC20 asset addresses when clearly marked as asset
    if (addr === "0x0000000000000000000000000000000000000000") continue;
    if (addr === "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913") continue;
    if (!foundMap.has(addr)) foundMap.set(addr, new Set());
    foundMap.get(addr).add(sourceTag);
  }
}

function collectPayToAddresses(obj, sourceTag, payToMap) {
  if (!obj || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    for (const item of obj) collectPayToAddresses(item, sourceTag, payToMap);
    return;
  }
  for (const [k, v] of Object.entries(obj)) {
    if ((k === "payTo" || k === "pay_to" || k === "recipient" || k === "treasury") && typeof v === "string") {
      extractEvmAddresses(v, sourceTag, payToMap);
    } else if (v && typeof v === "object") {
      collectPayToAddresses(v, sourceTag, payToMap);
    }
  }
}

async function fetchProbe(url, timeoutMs = 4500, accept = "application/json, text/plain, */*") {
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: ctrl.signal,
      headers: {
        "User-Agent": "A2APulse-Observatory/1.0 (+https://a2apulse.psyverse.fun)",
        Accept: accept,
      },
    });
    const latencyMs = Date.now() - t0;
    const text = await res.text();
    let json = null;
    if (text && (text.trim().startsWith("{") || text.trim().startsWith("["))) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    return {
      url,
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      latencyMs,
      headers: {
        hsts: res.headers.get("strict-transport-security") || null,
        xcto: res.headers.get("x-content-type-options") || null,
        csp: res.headers.get("content-security-options") || res.headers.get("content-security-policy") || null,
        contentType: res.headers.get("content-type") || null,
      },
      json,
      textLength: text.length,
    };
  } catch (err) {
    return {
      url,
      ok: false,
      status: 0,
      latencyMs: Date.now() - t0,
      headers: {},
      json: null,
      textLength: 0,
      error: err?.name === "AbortError" ? "timeout" : err?.message || "fetch_failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function lintAgentCard(rawInput) {
  let card = rawInput;
  if (typeof rawInput === "string") {
    try {
      card = JSON.parse(rawInput);
    } catch {
      throw new Error("card_json must be valid JSON");
    }
  }
  if (!card || typeof card !== "object" || Array.isArray(card)) {
    throw new Error("A2A Agent Card payload must be a JSON object");
  }

  const findings = [];
  const fixes = [];
  let score = 100;

  const requiredStrings = ["name", "description", "url", "version"];
  for (const field of requiredStrings) {
    if (typeof card[field] !== "string" || !card[field].trim()) {
      score -= 12;
      findings.push({ severity: "HIGH", code: `MISSING_${field.toUpperCase()}`, message: `Missing required string field: ${field}` });
      fixes.push(`Add top-level "${field}" string to /.well-known/agent-card.json`);
    }
  }

  if (typeof card.url === "string" && card.url.trim()) {
    const urlCheck = scanEmbeddedUrlSafety(card.url);
    if (!urlCheck.safe) {
      score -= 25;
      findings.push({
        severity: "CRITICAL",
        code: "UNSAFE_AGENT_URL",
        message: `Agent card url failed SSRF/HTTPS safety check (${urlCheck.reason})`,
      });
      fixes.push("Set agent url to a public https:// endpoint without private/loopback IP literals");
    }
  }

  if (!card.capabilities || typeof card.capabilities !== "object") {
    score -= 8;
    findings.push({ severity: "MEDIUM", code: "MISSING_CAPABILITIES", message: "Missing capabilities object (streaming / pushNotifications)" });
    fixes.push('Add "capabilities": { "streaming": false, "pushNotifications": false }');
  }

  if (!Array.isArray(card.defaultInputModes) || card.defaultInputModes.length === 0) {
    score -= 6;
    findings.push({ severity: "LOW", code: "MISSING_INPUT_MODES", message: "Missing defaultInputModes array (e.g. [\"application/json\", \"text/plain\"])" });
    fixes.push('Add "defaultInputModes": ["application/json", "text/plain"]');
  }
  if (!Array.isArray(card.defaultOutputModes) || card.defaultOutputModes.length === 0) {
    score -= 6;
    findings.push({ severity: "LOW", code: "MISSING_OUTPUT_MODES", message: "Missing defaultOutputModes array" });
    fixes.push('Add "defaultOutputModes": ["application/json", "text/plain"]');
  }

  const skills = Array.isArray(card.skills) ? card.skills : [];
  if (skills.length === 0) {
    score -= 15;
    findings.push({ severity: "HIGH", code: "EMPTY_SKILLS", message: "A2A Agent Card declares 0 skills" });
    fixes.push("Declare at least one skill object with id, name, description, and tags");
  } else {
    skills.forEach((sk, idx) => {
      if (!sk || typeof sk !== "object" || !sk.id || !sk.name || !sk.description) {
        score -= 5;
        findings.push({
          severity: "MEDIUM",
          code: "INCOMPLETE_SKILL_ENTRY",
          message: `skills[${idx}] is missing id, name, or description`,
        });
      }
      if (sk?.url) {
        const skCheck = scanEmbeddedUrlSafety(sk.url);
        if (!skCheck.safe) {
          score -= 20;
          findings.push({
            severity: "CRITICAL",
            code: "SSRF_SKILL_URL",
            message: `skills[${idx}].url failed SSRF/HTTPS safety (${skCheck.reason})`,
          });
        }
      }
    });
  }

  if (card.provider?.url) {
    const pCheck = scanEmbeddedUrlSafety(card.provider.url);
    if (!pCheck.safe) {
      score -= 10;
      findings.push({ severity: "HIGH", code: "UNSAFE_PROVIDER_URL", message: `provider.url unsafe (${pCheck.reason})` });
    }
  }

  const boundedScore = Math.max(0, Math.min(100, score));
  const grade = boundedScore >= 90 ? "A" : boundedScore >= 75 ? "B" : boundedScore >= 55 ? "C" : "D";
  const policy = findings.some((f) => f.severity === "CRITICAL")
    ? "BLOCK"
    : boundedScore >= 75
      ? "ALLOW"
      : "REVIEW";

  const normalizedCard = {
    name: String(card.name || "Untitled Agent").trim(),
    description: String(card.description || "Autonomous A2A service").trim(),
    url: String(card.url || "https://example.com").trim(),
    version: String(card.version || "1.0.0").trim(),
    capabilities: {
      streaming: Boolean(card.capabilities?.streaming),
      pushNotifications: Boolean(card.capabilities?.pushNotifications),
      stateTransitionHistory: Boolean(card.capabilities?.stateTransitionHistory),
    },
    defaultInputModes:
      Array.isArray(card.defaultInputModes) && card.defaultInputModes.length > 0
        ? card.defaultInputModes
        : ["application/json", "text/plain"],
    defaultOutputModes:
      Array.isArray(card.defaultOutputModes) && card.defaultOutputModes.length > 0
        ? card.defaultOutputModes
        : ["application/json", "text/plain"],
    skills:
      skills.length > 0
        ? skills.map((sk, idx) => ({
            id: String(sk?.id || `skill-${idx + 1}`),
            name: String(sk?.name || `Skill ${idx + 1}`),
            description: String(sk?.description || "Describe what this skill returns"),
            tags: Array.isArray(sk?.tags) && sk.tags.length > 0 ? sk.tags : ["agent-tool"],
          }))
        : [
            {
              id: "default-task",
              name: "Primary Task",
              description: "Describe the deterministic task or paid x402 API action.",
              tags: ["a2a", "x402"],
            },
          ],
    ...(card.securitySchemes ? { securitySchemes: card.securitySchemes } : {}),
  };

  return {
    readinessScore: boundedScore,
    grade,
    policy,
    skillsCount: skills.length,
    findingsCount: findings.length,
    findings,
    fixes,
    normalizedCard,
    auditedAt: new Date().toISOString(),
  };
}

export function validateAuditUrl(inputUrl) {
  return normalizeTargetOrigin(inputUrl);
}

export async function auditAgentSurface(rawUrl) {
  const origin = await assertSafePublicOrigin(rawUrl);
  const now = Date.now();
  const cached = auditCache.get(origin);
  if (cached && now - cached.ts < CACHE_TTL_MS) {
    return { ...cached.data, cacheHit: true };
  }

  const [
    rootRes,
    a2aWellKnown,
    a2aLegacy,
    mcpServerCard,
    mcpWellKnown,
    x402Json,
    x402Legacy,
    openApi,
    llmsTxt,
  ] = await Promise.all([
    fetchProbe(`${origin}/`, 4500, "text/html,application/json"),
    fetchProbe(`${origin}/.well-known/agent-card.json`),
    fetchProbe(`${origin}/.well-known/agent.json`),
    fetchProbe(`${origin}/.well-known/mcp/server-card.json`),
    fetchProbe(`${origin}/.well-known/mcp.json`),
    fetchProbe(`${origin}/.well-known/x402.json`),
    fetchProbe(`${origin}/.well-known/x402`),
    fetchProbe(`${origin}/openapi.json`),
    fetchProbe(`${origin}/llms.txt`, 4500, "text/plain"),
  ]);

  const activeA2a = a2aWellKnown.ok && a2aWellKnown.json ? a2aWellKnown : a2aLegacy.ok && a2aLegacy.json ? a2aLegacy : null;
  const activeMcp = mcpServerCard.ok && mcpServerCard.json ? mcpServerCard : mcpWellKnown.ok && mcpWellKnown.json ? mcpWellKnown : null;
  const activeX402 = x402Json.ok && x402Json.json ? x402Json : x402Legacy.ok && x402Legacy.json ? x402Legacy : null;

  const payToMap = new Map();
  if (activeA2a?.json) collectPayToAddresses(activeA2a.json, "a2a-card", payToMap);
  if (activeMcp?.json) collectPayToAddresses(activeMcp.json, "mcp-card", payToMap);
  if (activeX402?.json) collectPayToAddresses(activeX402.json, "x402", payToMap);
  if (openApi.ok && openApi.json) collectPayToAddresses(openApi.json, "openapi", payToMap);

  const payToAddresses = Array.from(payToMap.entries()).map(([address, sources]) => ({
    address,
    sources: Array.from(sources),
  }));

  const payToConsistency =
    payToAddresses.length === 0
      ? "NONE_DECLARED"
      : payToAddresses.length === 1
        ? "VERIFIED_MATCH"
        : "SPOOF_RISK_MISMATCH";

  const cardLint = activeA2a?.json ? lintAgentCard(activeA2a.json) : null;

  let trustScore = 0;
  const riskSignals = [];

  // 1. A2A Card presence & quality (up to 30 pts)
  if (cardLint) {
    trustScore += Math.round(cardLint.readinessScore * 0.3);
    for (const f of cardLint.findings) {
      if (f.severity === "CRITICAL" || f.severity === "HIGH") {
        riskSignals.push({ severity: f.severity, code: f.code, message: f.message });
      }
    }
  } else {
    riskSignals.push({
      severity: "MEDIUM",
      code: "NO_A2A_CARD",
      message: "Missing /.well-known/agent-card.json and /.well-known/agent.json",
    });
  }

  // 2. Cross-protocol discovery parity (up to 30 pts: MCP 10, x402 10, OpenAPI 5, llms.txt 5)
  if (activeMcp) trustScore += 10;
  if (activeX402) trustScore += 10;
  if (openApi.ok && openApi.json) trustScore += 5;
  if (llmsTxt.ok && llmsTxt.textLength > 20) trustScore += 5;

  // 3. payTo consistency & zero spoofing (20 pts)
  if (payToConsistency === "VERIFIED_MATCH") {
    trustScore += 20;
  } else if (payToConsistency === "NONE_DECLARED") {
    trustScore += 12;
  } else {
    riskSignals.push({
      severity: "CRITICAL",
      code: "PAYTO_WALLET_MISMATCH",
      message: `Detected ${payToAddresses.length} distinct payTo EVM addresses across manifests`,
    });
  }

  // 4. HTTPS + Security headers + Latency SLA (20 pts)
  const isHttps = origin.startsWith("https://");
  if (isHttps) trustScore += 8;
  else riskSignals.push({ severity: "HIGH", code: "NO_HTTPS", message: "Origin is not HTTPS" });

  if (rootRes.ok) {
    trustScore += 4;
    if (rootRes.headers.hsts) trustScore += 2;
    if (rootRes.headers.xcto) trustScore += 2;
    if (rootRes.latencyMs <= 1500) trustScore += 4;
    else if (rootRes.latencyMs <= 3000) trustScore += 2;
  } else {
    riskSignals.push({ severity: "MEDIUM", code: "ROOT_UNHEALTHY", message: `Root probe returned HTTP ${rootRes.status}` });
  }

  const boundedScore = Math.max(0, Math.min(100, trustScore));
  const grade = boundedScore >= 90 ? "A" : boundedScore >= 75 ? "B" : boundedScore >= 55 ? "C" : "D";
  const policy =
    payToConsistency === "SPOOF_RISK_MISMATCH" || riskSignals.some((r) => r.severity === "CRITICAL")
      ? "BLOCK"
      : boundedScore >= 70
        ? "ALLOW"
        : "REVIEW";

  const report = {
    origin,
    trustScore: boundedScore,
    grade,
    policy,
    payToConsistency,
    payToAddresses,
    protocols: {
      a2aCard: {
        present: Boolean(activeA2a),
        endpoint: activeA2a?.url || `${origin}/.well-known/agent-card.json`,
        status: activeA2a?.status || a2aWellKnown.status,
        readinessScore: cardLint?.readinessScore ?? null,
        skillsCount: cardLint?.skillsCount ?? 0,
        name: activeA2a?.json?.name || null,
      },
      mcpCard: {
        present: Boolean(activeMcp),
        endpoint: activeMcp?.url || `${origin}/.well-known/mcp/server-card.json`,
        status: activeMcp?.status || mcpServerCard.status,
      },
      x402: {
        present: Boolean(activeX402),
        endpoint: activeX402?.url || `${origin}/.well-known/x402.json`,
        status: activeX402?.status || x402Json.status,
      },
      openApi: {
        present: Boolean(openApi.ok && openApi.json),
        status: openApi.status,
      },
      llmsTxt: {
        present: Boolean(llmsTxt.ok && llmsTxt.textLength > 20),
        status: llmsTxt.status,
      },
    },
    transport: {
      https: isHttps,
      rootStatus: rootRes.status,
      latencyMs: rootRes.latencyMs,
      hsts: Boolean(rootRes.headers.hsts),
      xContentTypeOptions: Boolean(rootRes.headers.xcto),
    },
    riskSignals,
    cardLintFindings: cardLint?.findings || [],
    recommendedA2aCard: cardLint ? cardLint.normalizedCard : lintAgentCard({
      name: new URL(origin).hostname,
      description: `A2A Agent Card template generated by A2APulse for ${origin}`,
      url: origin,
      version: "1.0.0",
    }).normalizedCard,
    auditedAt: new Date().toISOString(),
    cacheHit: false,
  };

  report.auditReceipt = crypto
    .createHash("sha256")
    .update(JSON.stringify({ origin: report.origin, trustScore: report.trustScore, policy: report.policy, payToConsistency: report.payToConsistency }))
    .digest("hex");

  auditCache.set(origin, { ts: now, data: report });
  return report;
}

export async function compareAgentSurfaces(rawUrls) {
  const list = Array.isArray(rawUrls)
    ? rawUrls
    : String(rawUrls || "")
        .split(/[\s,]+/)
        .map((x) => x.trim())
        .filter(Boolean);

  if (list.length === 0) throw new Error("Provide at least 1 url (up to 5)");
  if (list.length > 5) throw new Error("Maximum 5 URLs per comparison");

  const results = await Promise.all(
    list.map(async (u) => {
      try {
        return await auditAgentSurface(u);
      } catch (err) {
        return {
          origin: u,
          error: err?.message || "Audit failed",
          trustScore: 0,
          grade: "F",
          policy: "BLOCK",
          payToConsistency: "ERROR",
          transport: { latencyMs: null },
        };
      }
    })
  );

  const ranked = [...results].sort((a, b) => (b.trustScore || 0) - (a.trustScore || 0));
  return {
    comparedCount: ranked.length,
    winner: ranked[0]?.origin || null,
    results: ranked.map((r, idx) => ({
      rank: idx + 1,
      origin: r.origin,
      trustScore: r.trustScore,
      grade: r.grade,
      policy: r.policy,
      payToConsistency: r.payToConsistency,
      latencyMs: r.transport?.latencyMs ?? null,
      protocols: r.protocols
        ? {
            a2a: r.protocols.a2aCard.present,
            mcp: r.protocols.mcpCard.present,
            x402: r.protocols.x402.present,
            openApi: r.protocols.openApi.present,
            llmsTxt: r.protocols.llmsTxt.present,
          }
        : null,
      error: r.error || null,
    })),
    auditedAt: new Date().toISOString(),
  };
}

export function getSampleAudit() {
  return {
    origin: DEFAULT_TARGET_URL,
    trustScore: 86,
    grade: "B",
    policy: "ALLOW",
    payToConsistency: "VERIFIED_MATCH",
    payToAddresses: [{ address: "0x240c74a953fc04fe8cd713c68b53e94d9b449f8c", sources: ["x402", "a2a-card"] }],
    protocols: {
      a2aCard: { present: true, endpoint: `${DEFAULT_TARGET_URL}/.well-known/agent-card.json`, status: 200, readinessScore: 94, skillsCount: 2 },
      mcpCard: { present: true, endpoint: `${DEFAULT_TARGET_URL}/.well-known/mcp/server-card.json`, status: 200 },
      x402: { present: true, endpoint: `${DEFAULT_TARGET_URL}/.well-known/x402.json`, status: 200 },
      openApi: { present: true, status: 200 },
      llmsTxt: { present: true, status: 200 },
    },
    transport: { https: true, rootStatus: 200, latencyMs: 142, hsts: true, xContentTypeOptions: true },
    riskSignals: [],
    auditReceipt: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    auditedAt: "2026-12-16T14:30:00.000Z",
    sample: true,
  };
}

export function getSampleLint() {
  return lintAgentCard({
    name: "A2APulse Demo Agent",
    description: "Deterministic A2A + MCP + x402 preflight observatory",
    url: "https://a2apulse.psyverse.fun",
    version: "1.0.0",
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json", "text/plain"],
    skills: [
      {
        id: "a2a-preflight-audit",
        name: "A2A & x402 Preflight Audit",
        description: "Verify Agent Card compliance and cross-protocol payTo consistency.",
        tags: ["a2a", "security", "x402"],
      },
    ],
  });
}

export function getSampleCompare() {
  return {
    comparedCount: DEFAULT_COMPARE_URLS.length,
    winner: DEFAULT_COMPARE_URLS[1],
    results: [
      { rank: 1, origin: DEFAULT_COMPARE_URLS[1], trustScore: 92, grade: "A", policy: "ALLOW", payToConsistency: "VERIFIED_MATCH", latencyMs: 118 },
      { rank: 2, origin: DEFAULT_COMPARE_URLS[2], trustScore: 88, grade: "B", policy: "ALLOW", payToConsistency: "VERIFIED_MATCH", latencyMs: 134 },
      { rank: 3, origin: DEFAULT_COMPARE_URLS[0], trustScore: 76, grade: "B", policy: "ALLOW", payToConsistency: "NONE_DECLARED", latencyMs: 165 },
    ],
    auditedAt: "2026-12-16T14:30:00.000Z",
    sample: true,
  };
}
