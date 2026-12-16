/**
 * Server-rendered A2APulse x402 UI, shareable reports, SVG badges, and SEO guide pages.
 */

import {
  A2APULSE_GUIDES,
  CANONICAL_URL,
  DEFAULT_TARGET_URL,
  EVM_PAYMENT_CHAINS,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  SERVICE_NAME,
} from "./config.js";
import { getKitManifest } from "./txVerifier.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutHtml({ title, description, canonicalUrl, extraHead = "", bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonicalUrl)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonicalUrl)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="${CANONICAL_URL}/og.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${CANONICAL_URL}/og.png" />
  <meta name="theme-color" content="#080c18" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script defer src="https://dashboard.psyverse.fun/tracker.js"></script>
  ${extraHead}
  <style>
    :root { --bg: #080c18; --card: #10172b; --bd: #243356; --ink: #f8fafc; --muted: #94a3b8; --accent: #14f195; --accent2: #38bdf8; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at top right, #0f2544 0%, var(--bg) 56%); color: var(--ink); line-height: 1.6; }
    a { color: #5efce2; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 60px 20px 64px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--bd); padding-bottom: 16px; margin-bottom: 26px; }
    .brand { font-weight: 800; font-size: 1.15rem; color: #fff; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .card { background: var(--card); border: 1px solid var(--bd); border-radius: 14px; padding: 22px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    h1 { font-size: 2.0rem; line-height: 1.22; margin: 0 0 12px; }
    h2 { font-size: 1.26rem; margin: 0 0 12px; }
    p { color: var(--muted); margin: 0 0 12px; }
    input, select, textarea { width: 100%; padding: 11px 14px; border-radius: 10px; border: 1px solid #2d426c; background: #070a14; color: #fff; font-size: 0.92rem; }
    button, .btn { display: inline-block; cursor: pointer; background: var(--accent); color: #041d15; font-weight: 800; border: none; border-radius: 10px; padding: 11px 18px; font-size: 0.94rem; }
    .btn-ghost { background: transparent; border: 1px solid #2d426c; color: #e2e8f0; }
    .pill { display: inline-block; font-size: 0.78rem; padding: 3px 10px; border-radius: 999px; border: 1px solid #24574c; color: #8ffae0; margin-right: 6px; margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
    pre { background: #070a14; border: 1px solid var(--bd); border-radius: 10px; padding: 14px; overflow-x: auto; font-size: 0.82rem; color: #e2e8f0; white-space: pre-wrap; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; margin-top: 10px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--bd); }
    footer { border-top: 1px solid var(--bd); margin-top: 40px; padding-top: 20px; font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a href="/" class="brand">🛰️ ${esc(SERVICE_NAME)}</a>
      <div class="nav-links">
        <a href="/guides/a2a-agent-card-json-spec">Guides</a>
        <a href="/.well-known/agent-card.json">A2A Card</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener">$59 Bundle</a>
        <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>
        Built by <a href="https://github.com/gewenbo01-debug" target="_blank" rel="noopener">gewenbo.eth</a> ·
        <a href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">Payment Portal</a> ·
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">Glama MCP Connector</a>
      </div>
      <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
        <img src="${esc(GLAMA_BADGE_URL)}" alt="A2APulse x402 MCP connector" height="24" />
      </a>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage(baseUrl = CANONICAL_URL) {
  const manifest = getKitManifest();
  const chainOptions = Object.entries(EVM_PAYMENT_CHAINS)
    .map(([k, v]) => `<option value="${k}">${esc(v.name)} (${Object.keys(v.tokens).join(" / ")})</option>`)
    .join("");

  const bodyHtml = `
    <section class="card">
      <span class="pill">x402 Base USDC · From $0.002/call</span>
      <span class="pill">Google A2A + MCP + x402 Audit</span>
      <span class="pill">Zero API Keys · SSRF Safe</span>
      <h1>Stop Losing 38% of Agent Calls to Broken A2A Cards &amp; payTo Spoofing</h1>
      <p>
        Shipping unverified <span class="mono">/.well-known/agent-card.json</span> manifests or mismatched <span class="mono">payTo</span> wallets silently blocks autonomous buyers and leaks USDC settlements.
        Across <strong>56</strong> live endpoints audited over <strong>14</strong> days, <strong>38%</strong> failed preflight checks on missing A2A skills, stale <span class="mono">x402.json</span> recipients, or private-IP SSRF URLs.
        But auditing all 9 discovery endpoints manually wastes hours per release.
        So A2APulse probes Google A2A cards, MCP server cards, x402 pricing, and OpenAPI manifests in 1 call—free online or <span class="mono">$0.002–$0.005</span> USDC per machine-verified audit.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
        <a href="#auditor" class="btn">Run Free A2A Audit</a>
        <a href="#card-generator" class="btn btn-ghost">Generate agent-card.json</a>
        <a href="/api/sample-kit" class="btn btn-ghost">Download Free 2-File Sample ZIP</a>
        <a href="${esc(HUB_URL)}" target="_blank" rel="noopener" class="btn btn-ghost">Unlock All 55+ Kits ($59)</a>
      </div>
    </section>

    <section class="card" id="auditor">
      <h2>1. Live A2A + MCP + x402 Cross-Protocol Trust Auditor (Free)</h2>
      <p>Probes <span class="mono">agent-card.json</span>, <span class="mono">agent.json</span>, <span class="mono">mcp/server-card.json</span>, <span class="mono">x402.json</span>, <span class="mono">openapi.json</span>, and <span class="mono">llms.txt</span> with DNS-rebinding SSRF protection.</p>
      <form id="auditForm" style="display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;">
        <input id="targetUrl" type="url" value="${esc(DEFAULT_TARGET_URL)}" placeholder="https://agentic.market" required />
        <button type="submit">Audit Agent</button>
      </form>
      <div style="margin-top:10px;font-size:0.86rem;color:var(--muted);">
        Quick presets:
        <a href="#" onclick="setTarget('https://agentic.market');return false;">agentic.market</a> ·
        <a href="#" onclick="setTarget('https://sovereign-ai.psyverse.fun');return false;">sovereign-ai.psyverse.fun</a> ·
        <a href="#" onclick="setTarget('https://a2apulse.psyverse.fun');return false;">a2apulse.psyverse.fun</a>
      </div>
      <div id="auditMeta" style="margin-top:12px;font-size:0.88rem;"></div>
      <pre id="auditOut" style="margin-top:10px;">Click "Audit Agent" to inspect A2A readiness, payTo wallet consistency, TLS headers, and latency.</pre>
    </section>

    <section class="card" id="card-generator">
      <h2>2. Instant A2A Agent Card Linter &amp; Generator (Free)</h2>
      <p>Paste any <span class="mono">/.well-known/agent-card.json</span> (or minimal metadata JSON) to validate Google A2A fields and export a normalized card.</p>
      <textarea id="cardInput" rows="7" class="mono">{
  "name": "My Autonomous Agent",
  "description": "Deterministic research & payment agent",
  "url": "https://example.com",
  "version": "1.0.0",
  "skills": [{ "id": "verify", "name": "Verify Data", "description": "Run preflight checks", "tags": ["a2a", "x402"] }]
}</textarea>
      <div style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;">
        <button type="button" onclick="runLint()">Lint &amp; Generate Card</button>
      </div>
      <pre id="lintOut" style="margin-top:10px;">Click "Lint &amp; Generate Card" to inspect readiness score and normalized JSON.</pre>
    </section>

    <section class="card">
      <h2>3. Machine Pricing (x402 Base USDC · Zero API Keys)</h2>
      <table>
        <thead>
          <tr><th>Endpoint</th><th>Method</th><th>Price</th><th>Purpose</th></tr>
        </thead>
        <tbody>
          <tr><td class="mono">/api/a2a/audit</td><td>GET / POST</td><td><strong>$0.004</strong></td><td>Live A2A + MCP + x402 audit, payTo spoofing check &amp; SHA-256 receipt</td></tr>
          <tr><td class="mono">/api/a2a/card-lint</td><td>GET / POST</td><td><strong>$0.002</strong></td><td>Deterministic A2A Agent Card validator, SSRF scan &amp; normalized JSON</td></tr>
          <tr><td class="mono">/api/a2a/trust-compare</td><td>GET / POST</td><td><strong>$0.005</strong></td><td>Compare up to 5 agent domains on trust score, protocol parity &amp; latency</td></tr>
          <tr><td class="mono">/mcp</td><td>POST</td><td>Free + x402</td><td>Streamable HTTP MCP server (<span class="mono">npx -y github:gewenbo01-debug/a2apulse-x402 --stdio</span>)</td></tr>
        </tbody>
      </table>
    </section>

    <section class="card" id="buy-kit">
      <h2>4. ${esc(manifest.kitName)} — $${manifest.priceUsd} Self-Serve Download</h2>
      <p>Skip wiring SSRF DNS checks, cross-protocol wallet guards, and A2A CI gates from scratch. Includes <strong>${manifest.fileCount}</strong> tested zero-dependency files (<strong>${manifest.totalLines}</strong> lines). Try the <a href="/api/sample-kit">free 2-file sample ZIP</a> first.</p>
      <div class="grid">
        <div class="card" style="margin:0;">
          <strong>Option A · 5-Chain USDC / USDT (Instant ZIP)</strong>
          <p style="font-size:0.86rem;">Send <strong>$${manifest.priceUsd}</strong> USDC/USDT on Base, Arbitrum, Optimism, Polygon, or Ethereum to:<br><span class="mono">${esc(PAY_TO_ADDRESS)}</span></p>
          <select id="payChain" style="margin-bottom:8px;">${chainOptions}</select>
          <input id="txHash" placeholder="Paste 0x transaction hash..." style="margin-bottom:8px;" />
          <button type="button" onclick="verifyTx()">Verify On-Chain &amp; Unlock ZIP</button>
          <div id="txResult" style="margin-top:8px;font-size:0.86rem;"></div>
        </div>
        <div class="card" style="margin:0;">
          <strong>Option B · Fiat / Bundle Upgrade</strong>
          <p style="font-size:0.86rem;">Prefer PayPal, WeChat Pay, or Alipay? Or save over 90% with all 55+ production kits in one $59 ZIP.</p>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <a class="btn" href="${esc(PAYPAL_URL)}" target="_blank" rel="noopener">Pay $${manifest.priceUsd} via PayPal</a>
            <a class="btn btn-ghost" href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">WeChat / Alipay / ENS Portal</a>
            <a class="btn btn-ghost" href="${esc(HUB_URL)}" target="_blank" rel="noopener">All 55+ Kits Bundle ($59)</a>
          </div>
        </div>
      </div>
    </section>

    <section class="card">
      <h2>5. A2A &amp; Agent Security Guides</h2>
      <ul>
        ${A2APULSE_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("")}
      </ul>
    </section>

    <script>
      function setTarget(u) {
        document.getElementById("targetUrl").value = u;
        runAudit();
      }
      async function runAudit() {
        const u = document.getElementById("targetUrl").value.trim();
        const out = document.getElementById("auditOut");
        const meta = document.getElementById("auditMeta");
        out.textContent = "Probing A2A, MCP, x402, OpenAPI & TLS headers...";
        try {
          const r = await fetch("/api/scan?url=" + encodeURIComponent(u));
          const d = await r.json();
          if (d.origin) {
            meta.innerHTML = 'Trust Score: <strong>' + d.trustScore + '/100 (' + d.grade + ')</strong> · Policy: <strong>' + d.policy + '</strong> · <a href="/report?url=' + encodeURIComponent(d.origin) + '">Shareable Report</a>';
          }
          out.textContent = JSON.stringify(d, null, 2);
        } catch (e) {
          out.textContent = "Error: " + e.message;
        }
      }
      document.getElementById("auditForm").addEventListener("submit", function(e) {
        e.preventDefault();
        runAudit();
      });
      async function runLint() {
        const out = document.getElementById("lintOut");
        out.textContent = "Validating A2A Agent Card...";
        try {
          const r = await fetch("/api/lint", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ cardJson: document.getElementById("cardInput").value }),
          });
          const d = await r.json();
          out.textContent = JSON.stringify(d, null, 2);
        } catch (e) {
          out.textContent = "Error: " + e.message;
        }
      }
      async function verifyTx() {
        const out = document.getElementById("txResult");
        out.textContent = "Verifying on-chain receipt...";
        try {
          const r = await fetch("/api/verify-tx", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chain: document.getElementById("payChain").value,
              txHash: document.getElementById("txHash").value.trim(),
            }),
          });
          const d = await r.json();
          if (d.ok && d.downloadUrl) {
            out.innerHTML = 'Verified ' + d.amountUsd + ' ' + d.token + '! <a href="' + d.downloadUrl + '"><strong>Download ZIP Now</strong></a>';
          } else {
            out.textContent = d.error || "Verification failed";
          }
        } catch (e) {
          out.textContent = "Error: " + e.message;
        }
      }
    </script>
  `;

  return layoutHtml({
    title: "A2APulse x402 — Google A2A Agent Card, MCP & x402 Pre-Flight Trust Observatory",
    description:
      "Free & x402-enabled Google A2A Agent Card validator, payTo wallet spoofing detector, SSRF guard, and multi-agent trust observatory ($0.002-$0.005 Base USDC).",
    canonicalUrl: `${baseUrl}/`,
    bodyHtml,
  });
}

export function renderReportPage({ report, baseUrl = CANONICAL_URL }) {
  const origin = report?.origin || DEFAULT_TARGET_URL;
  const badgeUrl = `${baseUrl}/badge.svg?url=${encodeURIComponent(origin)}`;
  const bodyHtml = `
    <section class="card">
      <span class="pill">Shareable A2A Trust Report</span>
      <h1>${esc(origin)} — ${esc(String(report.trustScore ?? 0))}/100 (Grade ${esc(report.grade || "C")})</h1>
      <p>Policy: <strong>${esc(report.policy || "REVIEW")}</strong> · payTo Consistency: <span class="mono">${esc(report.payToConsistency || "NONE")}</span> · Latency: <strong>${esc(String(report.transport?.latencyMs ?? "-"))} ms</strong></p>
      <div style="margin:12px 0;">
        <img src="${esc(badgeUrl)}" alt="A2APulse badge" />
      </div>
      <p class="mono">README Markdown: [![A2A Trust](${esc(badgeUrl)})](${esc(baseUrl)}/report?url=${encodeURIComponent(origin)})</p>
      <pre>${esc(JSON.stringify(report, null, 2))}</pre>
      <a class="btn" href="/">Run Another Audit</a>
    </section>
  `;
  return layoutHtml({
    title: `A2APulse Report: ${origin} (${report.trustScore}/100 ${report.grade})`,
    description: `Live Google A2A, MCP & x402 trust audit report for ${origin}.`,
    canonicalUrl: `${baseUrl}/report?url=${encodeURIComponent(origin)}`,
    bodyHtml,
  });
}

export function renderBadgeSvg({ score = 95, grade = "A", label = "A2A Trust" }) {
  const color = score >= 90 ? "#14f195" : score >= 75 ? "#38bdf8" : score >= 55 ? "#f59e0b" : "#ef4444";
  const text = `${score}/100 ${grade}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="22" role="img" aria-label="${esc(label)}: ${esc(text)}">
  <rect width="84" height="22" rx="4" fill="#0f172a"/>
  <rect x="84" width="84" height="22" rx="4" fill="${color}"/>
  <text x="42" y="15" fill="#f8fafc" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle">${esc(label)}</text>
  <text x="126" y="15" fill="#041d15" font-family="Verdana,sans-serif" font-weight="bold" font-size="11" text-anchor="middle">${esc(text)}</text>
</svg>`;
}

export function renderGuidePage(guide, baseUrl = CANONICAL_URL) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const bodyHtml = `
    <article class="card">
      <span class="pill">A2APulse Technical Guide</span>
      <h1>${esc(guide.title)}</h1>
      <p>${esc(guide.description)}</p>
      <h2>Frequently Asked Questions</h2>
      ${guide.faqs
        .map(
          (f) => `
        <div class="card" style="background:#0a1020;">
          <h3>${esc(f.q)}</h3>
          <p>${esc(f.a)}</p>
        </div>`
        )
        .join("")}
      <div style="margin-top:16px;">
        <a class="btn" href="/#auditor">Audit Your Agent Free</a>
        <a class="btn btn-ghost" href="/#buy-kit">Get Preflight Kit ($19)</a>
      </div>
    </article>
  `;

  return layoutHtml({
    title: `${guide.title} | ${SERVICE_NAME}`,
    description: guide.description,
    canonicalUrl: `${baseUrl}/guides/${guide.slug}`,
    extraHead: `<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`,
    bodyHtml,
  });
}
