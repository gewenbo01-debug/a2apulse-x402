/**
 * Core configuration for A2APulse x402.
 */

export const SERVICE_ID = "a2apulse-x402";
export const SERVICE_NAME = "A2APulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://a2apulse.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/a2apulse-x402";
export const GLAMA_CONNECTOR_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/a2apulse-x402";
export const GLAMA_BADGE_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/a2apulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.A2APULSE_LICENSE_SECRET || "a2apulse-x402-preflight-kit-secret-2026";

export const PRICING = {
  auditAtomic: "4000", // $0.004 USDC on Base
  cardLintAtomic: "2000", // $0.002 USDC on Base
  compareAtomic: "5000", // $0.005 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const DEFAULT_TARGET_URL = "https://agentic.market";
export const DEFAULT_COMPARE_URLS = [
  "https://agentic.market",
  "https://sovereign-ai.psyverse.fun",
  "https://solswap.psyverse.fun",
];

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    nativeSymbol: "ETH",
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: [
      "https://mainnet.base.org",
      "https://base-rpc.publicnode.com",
      "https://1rpc.io/base",
    ],
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    nativeSymbol: "ETH",
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: [
      "https://arb1.arbitrum.io/rpc",
      "https://arbitrum-one-rpc.publicnode.com",
      "https://1rpc.io/arb",
    ],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    nativeSymbol: "ETH",
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: [
      "https://mainnet.optimism.io",
      "https://optimism-rpc.publicnode.com",
      "https://1rpc.io/op",
    ],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    nativeSymbol: "POL",
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: [
      "https://polygon-bor-rpc.publicnode.com",
      "https://1rpc.io/matic",
      "https://polygon-rpc.com",
    ],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    nativeSymbol: "ETH",
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: [
      "https://ethereum-rpc.publicnode.com",
      "https://1rpc.io/eth",
      "https://cloudflare-eth.com",
    ],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
};

export const A2APULSE_GUIDES = [
  {
    slug: "a2a-agent-card-json-spec",
    title: "Google A2A Agent Card (/.well-known/agent-card.json) Spec & Linter Guide",
    description:
      "How to structure /.well-known/agent-card.json and /.well-known/agent.json with capabilities, skills, input/output modes, and security schemes.",
    faqs: [
      {
        q: "Where should an A2A Agent Card be hosted?",
        a: "Publish your Agent Card JSON at /.well-known/agent-card.json (and mirror /.well-known/agent.json for backward compatibility with early A2A 0.1/0.2 clients) over HTTPS.",
      },
      {
        q: "Which fields are required for clean A2A agent discovery?",
        a: "Include name, description, url, version, capabilities (streaming, pushNotifications), defaultInputModes, defaultOutputModes, and at least one structured entry in skills[] with id, name, description, and tags.",
      },
    ],
  },
  {
    slug: "a2a-vs-mcp-vs-x402",
    title: "A2A vs MCP vs x402: The Complete 2026 Agent-Commerce Stack",
    description:
      "How Agent-to-Agent (A2A) discovery cards, Model Context Protocol (MCP) tools, and HTTP 402 x402 USDC settlement fit together.",
    faqs: [
      {
        q: "How do A2A, MCP, and x402 complement each other?",
        a: "A2A (/.well-known/agent-card.json) advertises agent identity and task delegation, MCP (/mcp and /.well-known/mcp/server-card.json) exposes deterministic tool schemas, and x402 (/.well-known/x402.json) settles per-call USDC micropayments.",
      },
      {
        q: "Why should a single endpoint pass all three discovery checks?",
        a: "Different agent runtimes discover via different entrypoints—Claude/Cline check MCP, enterprise orchestrators check A2A, and autonomous payment routers check x402.",
      },
    ],
  },
  {
    slug: "prevent-agent-payto-wallet-spoofing",
    title: "Preventing Cross-Protocol payTo Wallet Spoofing in Autonomous Agents",
    description:
      "Detecting mismatched EVM or Solana payTo addresses across agent-card.json, x402.json, openapi.json, and live 402 challenges.",
    faqs: [
      {
        q: "What is cross-protocol payTo spoofing?",
        a: "If a compromised proxy, stale cache, or third-party manifest injects a different 0x payTo wallet in x402.json vs agent-card.json or live HTTP 402 headers, autonomous payers can silently route USDC to an attacker.",
      },
      {
        q: "How does A2APulse detect wallet mismatch?",
        a: "A2APulse extracts every EVM 0x address across /.well-known/agent-card.json, /.well-known/x402.json, /.well-known/mcp.json, and /openapi.json and flags SPOOF_RISK whenever more than one distinct payTo address appears.",
      },
    ],
  },
  {
    slug: "agent-card-ssrf-security",
    title: "Blocking SSRF & Private-IP Leaks in A2A Skill & MCP Endpoints",
    description:
      "Why autonomous agent directories must reject localhost, 169.254.169.254 metadata IPs, and RFC1918 targets inside Agent Card skill URLs.",
    faqs: [
      {
        q: "How can an A2A Agent Card trigger SSRF?",
        a: "A malicious Agent Card can set its service url, provider.url, or documentationUrl to http://169.254.169.254/latest/meta-data/ or http://127.0.0.1:8080, tricking naive orchestrators into probing internal cloud metadata.",
      },
      {
        q: "How do you prevent Agent Card SSRF in production?",
        a: "Validate protocol (HTTPS only), reject literal private IPv4/IPv6 ranges, and inspect dns.lookup({ all: true }) resolved addresses prior to every outbound request.",
      },
    ],
  },
  {
    slug: "agent-preflight-trust-score",
    title: "Agent Pre-Flight Trust Scoring: Latency SLA, TLS & Allow/Block Policy",
    description:
      "How autonomous buyers score remote A2A and MCP endpoints before authorizing EIP-3009 USDC settlements.",
    faqs: [
      {
        q: "What makes up the A2APulse 0-100 Trust Score?",
        a: "It weights A2A Agent Card spec completeness (30 pts), MCP & x402/OpenAPI discovery parity (25 pts), payTo wallet consistency & zero SSRF leaks (25 pts), and HTTPS/HSTS headers plus sub-1500ms latency (20 pts).",
      },
      {
        q: "When should an agent return a BLOCK policy?",
        a: "Return BLOCK immediately if cross-protocol payTo addresses conflict, any private/loopback URL is detected inside card manifests, or HTTPS is missing.",
      },
    ],
  },
];
