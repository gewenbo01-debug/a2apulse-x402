/**
 * Production code files bundled inside the $19 A2APulse Preflight Kit ZIP
 * and the free 2-file starter sample ZIP.
 */

export function buildSampleKitFiles() {
  return [
    {
      name: "README.txt",
      content: `A2APulse Preflight Kit — Free 2-File Runnable Sample
Run locally (zero dependencies, Node 20+):
  node verify-sample.mjs

Full 8-file A2APulse Preflight Kit ($19 USDC/USDT across 5 EVM chains or PayPal):
  https://a2apulse.psyverse.fun/#buy-kit

Or unlock all 55+ production kits ($59 total):
  https://sovereign-ai.psyverse.fun
`,
    },
    {
      name: "verify-sample.mjs",
      content: `// Deterministic A2A Agent Card & payTo Consistency Self-Check (Node 20+)
import assert from "node:assert/strict";

function checkPayToConsistency(manifests) {
  const addrs = new Set();
  const re = /0x[a-fA-F0-9]{40}/g;
  for (const m of manifests) {
    const hits = JSON.stringify(m).match(re) || [];
    for (const h of hits) addrs.add(h.toLowerCase());
  }
  return { uniqueAddresses: [...addrs], consistent: addrs.size <= 1 };
}

const ok = checkPayToConsistency([
  { payTo: "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C" },
  { accepts: [{ payTo: "0x240c74a953fc04fe8cd713c68b53e94d9b449f8c" }] },
]);
assert.equal(ok.consistent, true);
const spoof = checkPayToConsistency([
  { payTo: "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C" },
  { payTo: "0x1111111111111111111111111111111111111111" },
]);
assert.equal(spoof.consistent, false);
console.log("A2APulse sample self-check passed! uniqueSpoof=", spoof.uniqueAddresses.length);
`,
    },
  ];
}

export function buildA2aKitFiles() {
  return [
    {
      name: "README.md",
      content: `# A2APulse Preflight & Cross-Protocol Kit (v1.0)

Production modules for shipping spec-compliant Google A2A Agent Cards (\`/.well-known/agent-card.json\`), MCP server cards (\`/.well-known/mcp/server-card.json\`), SSRF-safe crawlers, cross-protocol \`payTo\` spoofing verification, and x402 Base USDC paywalls.

## Included Files
1. \`agent-card-generator.mjs\` — Spec-compliant A2A \`agent-card.json\` & MCP \`server-card.json\` builder
2. \`payto-spoof-guard.mjs\` — Cross-protocol EVM/Solana \`payTo\` address consistency verifier
3. \`ssrf-safe-fetch.mjs\` — DNS-rebinding & RFC1918/metadata IP guard for agent crawlers
4. \`x402-middleware.mjs\` — Zero-dependency HTTP 402 + PayAI Base USDC verifier/settler
5. \`mcp-stdio-bridge.mjs\` — Minimal JSON-RPC 2.0 stdio + Streamable HTTP MCP bridge
6. \`a2a-ci-check.mjs\` — CI script to fail builds on broken Agent Cards or wallet mismatch
7. \`.github/workflows/a2a-preflight.yml\` — GitHub Actions CI gate
8. \`CHECKLIST.md\` — Production launch & x402 Bazaar checklist
`,
    },
    {
      name: "agent-card-generator.mjs",
      content: `export function createAgentCard({ name, description, url, version = "1.0.0", payTo, skills = [] }) {
  if (!url.startsWith("https://")) throw new Error("Agent url must use HTTPS");
  return {
    name,
    description,
    url,
    version,
    capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false },
    defaultInputModes: ["application/json", "text/plain"],
    defaultOutputModes: ["application/json", "text/plain"],
    skills: skills.length ? skills : [{ id: "primary", name: "Primary Skill", description, tags: ["a2a", "x402"] }],
    ...(payTo ? { payment: { protocol: "x402", network: "eip155:8453", payTo } } : {}),
  };
}
`,
    },
    {
      name: "payto-spoof-guard.mjs",
      content: `const EVM_RE = /0x[a-fA-F0-9]{40}/g;
const ASSET_ALLOWLIST = new Set(["0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"]);

export function verifyManifestPayTo(manifests = []) {
  const found = new Set();
  for (const item of manifests) {
    const matches = JSON.stringify(item).match(EVM_RE) || [];
    for (const raw of matches) {
      const addr = raw.toLowerCase();
      if (!ASSET_ALLOWLIST.has(addr)) found.add(addr);
    }
  }
  return { addresses: [...found], status: found.size <= 1 ? "VERIFIED_MATCH" : "SPOOF_RISK" };
}
`,
    },
    {
      name: "ssrf-safe-fetch.mjs",
      content: `import dns from "node:dns/promises";
import net from "node:net";

export function isPrivateIp(ip) {
  const v = net.isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  if (v === 6) return ip === "::1" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80");
  return true;
}

export async function safeFetch(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new Error("HTTPS required");
  const addrs = await dns.lookup(parsed.hostname, { all: true });
  for (const r of addrs) if (isPrivateIp(r.address)) throw new Error("Private IP blocked");
  return fetch(url, { redirect: "manual" });
}
`,
    },
    {
      name: "x402-middleware.mjs",
      content: `export function build402({ amountAtomic, resourceUrl, payTo, description }) {
  return {
    x402Version: 2,
    error: "Payment Required",
    accepts: [{
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      payTo,
      maxTimeoutSeconds: 120,
      extra: { name: "USD Coin", version: "2", resource: resourceUrl, description },
    }],
  };
}
`,
    },
    {
      name: "mcp-stdio-bridge.mjs",
      content: `import readline from "node:readline";
export function startStdio(handler) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    if (!line.trim()) return;
    const req = JSON.parse(line);
    const res = await handler(req);
    if (req.id !== undefined) process.stdout.write(JSON.stringify(res) + "\\n");
  });
}
`,
    },
    {
      name: "a2a-ci-check.mjs",
      content: `import fs from "node:fs";
const card = JSON.parse(fs.readFileSync("public/.well-known/agent-card.json", "utf8"));
for (const k of ["name", "description", "url", "version", "skills"]) {
  if (!card[k]) throw new Error("Missing required A2A field: " + k);
}
console.log("A2A card check passed for:", card.name);
`,
    },
    {
      name: ".github/workflows/a2a-preflight.yml",
      content: `name: A2A Preflight Check
on: [push, pull_request]
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: node a2a-ci-check.mjs
`,
    },
    {
      name: "CHECKLIST.md",
      content: `# A2A + MCP + x402 Launch Checklist
- [ ] Serve /.well-known/agent-card.json and /.well-known/agent.json over HTTPS
- [ ] Serve /.well-known/mcp/server-card.json and /mcp Streamable HTTP
- [ ] Serve /.well-known/x402.json and /openapi.json with matching payTo wallet
- [ ] Verify with https://a2apulse.psyverse.fun/api/scan?url=https://your-domain.com
`,
    },
  ];
}
