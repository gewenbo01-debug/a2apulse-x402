/**
 * x402 Payment Required (v2 + v1) verification and settlement via PayAI Facilitator on Base Mainnet.
 */

import {
  BASE_USDC_ADDRESS,
  DEFAULT_TARGET_URL,
  FACILITATOR_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
} from "./config.js";
import { getSampleAudit } from "./a2aEngine.js";

export function buildPaymentRequirements({ amountAtomic, resourceUrl, description }) {
  return {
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
  };
}

export function buildPaymentRequiredBody({
  amountAtomic,
  resourceUrl,
  description,
  bazaarMeta = null,
}) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  const method = bazaarMeta?.method || "GET";
  const queryParams = bazaarMeta?.queryParams || { url: DEFAULT_TARGET_URL };
  const bodyParams = bazaarMeta?.bodyParams || { url: DEFAULT_TARGET_URL };
  const requiredParams = bazaarMeta?.requiredParams || [];
  const outputExample = bazaarMeta?.outputExample || getSampleAudit();

  const inputSchemaProps =
    method === "GET"
      ? {
          queryParams: {
            type: "object",
            properties: Object.fromEntries(Object.keys(queryParams).map((k) => [k, { type: "string" }])),
            required: requiredParams,
          },
        }
      : {
          body: {
            type: "object",
            properties: Object.fromEntries(Object.keys(bodyParams).map((k) => [k, { type: "string" }])),
            required: requiredParams,
          },
        };

  return {
    x402Version: 2,
    error: "Payment Required",
    message: `This endpoint requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: {
      url: resourceUrl,
      description,
      mimeType: "application/json",
    },
    accepts: [requirements],
    extensions: {
      bazaar: {
        name: bazaarMeta?.name || "A2APulse x402",
        discoverable: true,
        category: "security",
        tags: ["a2a", "agent-card", "mcp", "security", "payto-audit", "x402"],
        info: {
          input: {
            type: "http",
            method,
            ...(method === "GET" ? { queryParams } : { bodyParams }),
            headers: {
              "PAYMENT-SIGNATURE": "x402 EIP-3009 USDC payment signature (Base mainnet)",
            },
          },
          output: {
            type: "json",
            example: outputExample,
          },
        },
        schema: {
          $schema: "https://json-schema.org/draft/2020-12/schema",
          type: "object",
          properties: {
            input: {
              type: "object",
              properties: {
                method: { type: "string", const: method },
                ...inputSchemaProps,
              },
              required: ["method", method === "GET" ? "queryParams" : "body"],
            },
            output: {
              type: "object",
              properties: {
                type: { type: "string", const: "json" },
                example: { type: "object" },
              },
              required: ["type"],
            },
          },
          required: ["input", "output"],
        },
      },
    },
    paymentPortal: PAYMENT_PORTAL,
  };
}

export function encodeBase64Json(obj) {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
}

export function buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }) {
  const requirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const priceUsd = (Number(amountAtomic) / 1e6).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return encodeBase64Json({
    x402Version: 2,
    error: "Payment Required",
    message: `Requires $${priceUsd} USDC on Base (eip155:8453) via x402.`,
    resource: { url: resourceUrl, description, mimeType: "application/json" },
    accepts: [requirements],
  });
}

export function extractPaymentHeader(headers) {
  const raw =
    headers["payment-signature"] ||
    headers["PAYMENT-SIGNATURE"] ||
    headers["x-payment"] ||
    headers["X-PAYMENT"];
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(Buffer.from(raw.trim(), "base64").toString("utf8"));
  } catch {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
}

function normalizePaymentRequirements(paymentPayload, fallbackRequirements) {
  const req = { ...fallbackRequirements };
  const accepted = paymentPayload?.accepted && typeof paymentPayload.accepted === "object" ? paymentPayload.accepted : null;
  const maxAmount = accepted?.maxAmountRequired ?? accepted?.amount ?? paymentPayload?.maxAmountRequired;
  const ver = paymentPayload?.x402Version;
  if (ver === 1 || (accepted && accepted.maxAmountRequired !== undefined && accepted.amount === undefined)) {
    req.maxAmountRequired = String(maxAmount ?? req.amount);
    if (accepted?.network) req.network = accepted.network;
    if (accepted?.resource) req.resource = accepted.resource;
  } else if (accepted?.amount !== undefined) {
    req.amount = String(accepted.amount);
  }
  return req;
}

export async function verifyAndSettleX402({
  paymentPayload,
  amountAtomic,
  resourceUrl,
  description,
  preVerifyFn,
}) {
  if (!paymentPayload) {
    return { ok: false, status: 402, error: "Missing PAYMENT-SIGNATURE header" };
  }
  if (typeof preVerifyFn === "function") {
    await preVerifyFn();
  }

  const baseRequirements = buildPaymentRequirements({ amountAtomic, resourceUrl, description });
  const paymentRequirements = normalizePaymentRequirements(paymentPayload, baseRequirements);

  const verifyResp = await fetch(`${FACILITATOR_URL}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      x402Version: paymentPayload.x402Version || 2,
      paymentPayload,
      paymentRequirements,
    }),
  });
  const verifyData = await verifyResp.json().catch(() => ({}));
  if (!verifyResp.ok || !verifyData.isValid) {
    return {
      ok: false,
      status: 402,
      error: verifyData.invalidReason || verifyData.error || "x402 verification failed",
      details: verifyData,
    };
  }

  const settleResp = await fetch(`${FACILITATOR_URL}/settle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      x402Version: paymentPayload.x402Version || 2,
      paymentPayload,
      paymentRequirements,
    }),
  });
  const settleData = await settleResp.json().catch(() => ({}));
  if (!settleResp.ok || !settleData.success) {
    return {
      ok: false,
      status: 402,
      error: settleData.errorReason || settleData.error || "x402 settlement failed",
      details: settleData,
    };
  }

  return {
    ok: true,
    status: 200,
    settlement: settleData,
    paymentResponseHeader: encodeBase64Json(settleData),
  };
}
