/**
 * 5-Chain EVM USDC/USDT Transfer Verifier + HMAC-SHA256 Kit Token + Pure-Node ZIP Builder.
 */

import crypto from "node:crypto";
import { EVM_PAYMENT_CHAINS, LICENSE_SIGNING_SECRET, PAY_TO_ADDRESS, PRICING } from "./config.js";
import { buildA2aKitFiles, buildSampleKitFiles } from "./kitFiles.js";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(files = buildA2aKitFiles(), rootDir = "a2apulse-preflight-kit/") {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(`${rootDir}${file.name}`, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, dataBuf);
    centralParts.push(central);
    offset += local.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function buildSampleZipBuffer() {
  return buildZipBuffer(buildSampleKitFiles(), "a2apulse-starter-sample/");
}

export function getKitManifest() {
  const files = buildA2aKitFiles();
  return {
    kitName: "A2APulse Preflight & Cross-Protocol Kit (v1.0)",
    priceUsd: PRICING.kitUsd,
    fileCount: files.length,
    totalLines: files.reduce((sum, f) => sum + f.content.split("\n").length, 0),
    files: files.map((f) => ({ name: f.name, lines: f.content.split("\n").length })),
  };
}

export function signKitToken({ txHash, chain, tokenSymbol, amountAtomic }) {
  const payload = Buffer.from(
    JSON.stringify({
      txHash: String(txHash).toLowerCase(),
      chain,
      token: tokenSymbol,
      amountAtomic: String(amountAtomic),
      iat: Date.now(),
    }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", LICENSE_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyKitToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto
    .createHmac("sha256", LICENSE_SIGNING_SECRET)
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export function inspectStablecoinLogs({ logs, chainKey, minAtomic = PRICING.kitAtomic }) {
  const chainCfg = EVM_PAYMENT_CHAINS[chainKey];
  if (!chainCfg) throw new Error(`Unsupported chain: ${chainKey}`);
  const targetRecipient = PAY_TO_ADDRESS.toLowerCase();

  for (const log of logs || []) {
    const logAddr = String(log.address || "").toLowerCase();
    const matchedToken = Object.entries(chainCfg.tokens).find(
      ([, meta]) => meta.address.toLowerCase() === logAddr
    );
    if (!matchedToken) continue;

    const topics = log.topics || [];
    if (String(topics[0] || "").toLowerCase() !== TRANSFER_TOPIC) continue;
    if (topics.length < 3) continue;
    const toTopic = `0x${String(topics[2]).slice(-40).toLowerCase()}`;
    if (toTopic !== targetRecipient) continue;

    const amountAtomic = BigInt(log.data || "0x0");
    if (amountAtomic >= BigInt(minAtomic)) {
      const [tokenSymbol, tokenMeta] = matchedToken;
      return {
        matched: true,
        tokenSymbol,
        amountAtomic: amountAtomic.toString(),
        amountUsd: Number(amountAtomic) / 10 ** tokenMeta.decimals,
      };
    }
  }
  return { matched: false };
}

async function fetchReceiptFromChain(chainCfg, txHash) {
  for (const rpcUrl of chainCfg.rpcUrls || [chainCfg.rpcUrl]) {
    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_getTransactionReceipt",
          params: [txHash],
        }),
      });
      const json = await res.json();
      if (json && json.result) return json.result;
    } catch {
      // try fallback RPC
    }
  }
  return null;
}

export async function verifyOnChainStablecoinOrder({ txHash, chain = "base" }) {
  const cleanHash = String(txHash || "").trim();
  if (!/^0x[a-fA-F0-9]{64}$/.test(cleanHash)) {
    return { ok: false, error: "Invalid EVM transaction hash format (expected 0x + 64 hex chars)" };
  }
  const chainKey = String(chain || "base").toLowerCase();
  const chainCfg = EVM_PAYMENT_CHAINS[chainKey];
  if (!chainCfg) {
    return { ok: false, error: `Unsupported chain '${chain}'. Use base, arbitrum, optimism, polygon, or ethereum.` };
  }

  const receipt = await fetchReceiptFromChain(chainCfg, cleanHash);
  if (!receipt) {
    return { ok: false, error: `Transaction receipt not found yet on ${chainCfg.name}` };
  }
  if (receipt.status !== "0x1") {
    return { ok: false, error: `Transaction failed on-chain (status=${receipt.status})` };
  }

  const match = inspectStablecoinLogs({ logs: receipt.logs, chainKey, minAtomic: PRICING.kitAtomic });
  if (!match.matched) {
    return {
      ok: false,
      error: `No >= $${PRICING.kitUsd} USDC/USDT transfer to ${PAY_TO_ADDRESS} found in logs`,
    };
  }

  const downloadToken = signKitToken({
    txHash: cleanHash,
    chain: chainKey,
    tokenSymbol: match.tokenSymbol,
    amountAtomic: match.amountAtomic,
  });

  return {
    ok: true,
    chain: chainKey,
    chainName: chainCfg.name,
    txHash: cleanHash,
    explorerUrl: `${chainCfg.explorer}${cleanHash}`,
    token: match.tokenSymbol,
    amountUsd: match.amountUsd,
    downloadToken,
    downloadUrl: `/api/download-kit?token=${encodeURIComponent(downloadToken)}`,
  };
}
