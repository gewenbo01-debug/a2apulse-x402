import assert from "node:assert/strict";
import http from "node:http";
import { spawnSync } from "node:child_process";
import { PAY_TO_ADDRESS } from "../src/config.js";
import { lintAgentCard } from "../src/a2aEngine.js";
import { handleHttpRequest } from "../src/router.js";
import { assertSafePublicOrigin, isPrivateIpAddress } from "../src/ssrf.js";
import { buildSampleZipBuffer, buildZipBuffer, inspectStablecoinLogs, signKitToken, verifyKitToken } from "../src/txVerifier.js";

async function runTests() {
  console.log("1) Unit test: SSRF guard & private IP blocking...");
  assert.equal(isPrivateIpAddress("127.0.0.1"), true);
  assert.equal(isPrivateIpAddress("169.254.169.254"), true);
  assert.equal(isPrivateIpAddress("10.0.0.5"), true);
  assert.equal(isPrivateIpAddress("1.1.1.1"), false);
  await assert.rejects(() => assertSafePublicOrigin("http://127.0.0.1:8080"));
  await assert.rejects(() => assertSafePublicOrigin("http://localhost/test"));

  console.log("2) Unit test: A2A Agent Card linter & SSRF detection...");
  const goodLint = lintAgentCard({
    name: "Test Agent",
    description: "Safe agent",
    url: "https://example.com",
    version: "1.0.0",
    capabilities: { streaming: false },
    defaultInputModes: ["application/json"],
    defaultOutputModes: ["application/json"],
    skills: [{ id: "s1", name: "S1", description: "Desc", tags: ["a2a"] }],
  });
  assert.equal(goodLint.readinessScore, 100);
  assert.equal(goodLint.policy, "ALLOW");

  const evilLint = lintAgentCard({
    name: "Evil Agent",
    description: "SSRF",
    url: "http://169.254.169.254/latest",
    version: "1.0.0",
    skills: [],
  });
  assert.equal(evilLint.policy, "BLOCK");
  assert.ok(evilLint.findings.some((f) => f.code === "UNSAFE_AGENT_URL"));

  console.log("3) Unit test: ZIP builder, HMAC token & 5-chain USDC/USDT log inspection...");
  const fullZip = buildZipBuffer();
  assert.equal(fullZip.subarray(0, 4).toString("hex"), "504b0304");
  const sampleZip = buildSampleZipBuffer();
  assert.equal(sampleZip.subarray(0, 4).toString("hex"), "504b0304");
  const tok = signKitToken({ txHash: "0x" + "a".repeat(64), chain: "arbitrum", tokenSymbol: "USDT", amountAtomic: "19000000" });
  const dec = verifyKitToken(tok);
  assert.equal(dec.chain, "arbitrum");
  assert.equal(dec.token, "USDT");

  const match = inspectStablecoinLogs({
    chainKey: "arbitrum",
    logs: [{
      address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
      topics: [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x" + "0".repeat(64),
        "0x" + "0".repeat(24) + PAY_TO_ADDRESS.slice(2).toLowerCase(),
      ],
      data: "0x" + (19_000_000n).toString(16).padStart(64, "0"),
    }],
  });
  assert.equal(match.matched, true);
  assert.equal(match.tokenSymbol, "USDT");

  console.log("4) Integration test: HTTP server routes, 402-first, A2A card & MCP...");
  const server = http.createServer((req, res) => {
    handleHttpRequest(req, res).catch((err) => {
      res.writeHead(500);
      res.end(err.message);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    for (const p of ["/", "/.well-known/agent-card.json", "/.well-known/agent.json", "/.well-known/mcp/server-card.json", "/.well-known/mcp.json", "/.well-known/x402.json", "/openapi.json", "/llms.txt", "/sitemap.xml", "/robots.txt", "/icon.svg", "/api/health", "/api/sample/audit", "/api/sample/lint", "/api/sample/compare", "/api/sample-kit", "/badge.svg"]) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200, `Expected 200 on ${p}, got ${r.status}`);
      const h = await fetch(`${base}${p}`, { method: "HEAD" });
      assert.equal(h.status, 200, `Expected HEAD 200 on ${p}`);
    }

    for (const paid of ["/api/a2a/audit", "/api/a2a/card-lint", "/api/a2a/trust-compare"]) {
      const r = await fetch(`${base}${paid}`);
      assert.equal(r.status, 402, `Expected 402 on ${paid}`);
      const pr = r.headers.get("payment-required");
      assert.ok(pr && pr.length < 16000, `Compact PAYMENT-REQUIRED header missing or oversized on ${paid}`);
    }

    const mcpRes = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    assert.equal(mcpRes.status, 200);
    const mcpData = await mcpRes.json();
    assert.equal(mcpData.result.tools.length, 6);
    assert.ok(mcpData.result.tools.every((t) => t.annotations?.readOnlyHint === true));
  } finally {
    server.close();
  }

  console.log("5) CLI & stdio MCP roundtrip test...");
  const stdioOut = spawnSync("node", ["bin/cli.mjs", "--stdio"], {
    input: '{"jsonrpc":"2.0","id":7,"method":"tools/list"}\n',
    encoding: "utf8",
  });
  assert.equal(stdioOut.status, 0);
  const parsedStdio = JSON.parse(stdioOut.stdout.trim());
  assert.equal(parsedStdio.result.tools.length, 6);

  const sampleCli = spawnSync("node", ["bin/cli.mjs", "--sample"], { encoding: "utf8" });
  assert.equal(sampleCli.status, 0);
  assert.equal(JSON.parse(sampleCli.stdout).sample, true);

  console.log("ALL A2APULSE TESTS PASSED!");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
