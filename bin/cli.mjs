#!/usr/bin/env node
/**
 * Local stdio MCP server & zero-dependency CLI for A2APulse x402.
 */
import fs from "node:fs";
import readline from "node:readline";
import { auditAgentSurface, compareAgentSurfaces, getSampleAudit, lintAgentCard } from "../src/a2aEngine.js";
import { CANONICAL_URL, DEFAULT_COMPARE_URLS, DEFAULT_TARGET_URL } from "../src/config.js";
import { handleMcpRequest } from "../src/mcp.js";

function runStdioMcp() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let body;
    try {
      body = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"
      );
      return;
    }
    if (body && typeof body.method === "string" && body.method.startsWith("notifications/") && body.id === undefined) {
      return;
    }
    const out = await handleMcpRequest({ body, headers: {}, baseUrl: CANONICAL_URL });
    if (body && body.id !== undefined) {
      process.stdout.write(JSON.stringify(out.body) + "\n");
    }
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--stdio") || (args.length === 0 && !process.stdin.isTTY)) {
    runStdioMcp();
    return;
  }
  if (args.includes("--sample")) {
    console.log(JSON.stringify(getSampleAudit(), null, 2));
    return;
  }
  if (args.includes("--audit")) {
    const target = args[args.indexOf("--audit") + 1] || DEFAULT_TARGET_URL;
    const report = await auditAgentSurface(target);
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (args.includes("--lint")) {
    const target = args[args.indexOf("--lint") + 1];
    if (!target) {
      console.error("Usage: a2apulse-x402 --lint <path-to-agent-card.json>");
      process.exit(1);
    }
    const raw = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target;
    console.log(JSON.stringify(lintAgentCard(raw), null, 2));
    return;
  }
  if (args.includes("--compare")) {
    const urls = args[args.indexOf("--compare") + 1] || DEFAULT_COMPARE_URLS.join(",");
    const report = await compareAgentSurfaces(urls);
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(
    `A2APulse x402 CLI\n` +
      `Usage:\n` +
      `  npx -y github:gewenbo01-debug/a2apulse-x402 --stdio\n` +
      `  npx -y github:gewenbo01-debug/a2apulse-x402 --sample\n` +
      `  npx -y github:gewenbo01-debug/a2apulse-x402 --audit https://agentic.market\n` +
      `  npx -y github:gewenbo01-debug/a2apulse-x402 --lint ./agent-card.json\n` +
      `Live Observatory: ${CANONICAL_URL}\n`
  );
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
