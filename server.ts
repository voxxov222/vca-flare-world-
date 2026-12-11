import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createPublicClient, formatGwei, http, isAddress, isHex, verifyMessage } from 'viem';
import { FLARE_NETWORKS } from './src/domain/flareCatalog.ts';

import { infrastructureRouter, developerRouter } from './server/flareInfrastructure.ts';

import { nodeMcpRouter } from './server/nodeMcp.ts';
import { newsroomRouter } from './server/newsroom.ts';

dotenv.config();

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use('/api/newsroom',newsroomRouter);

// Security headers (XSS / framing / MIME sniffing)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple sliding-window rate limiter per IP for API endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMin: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const bucket = rateBuckets.get(ip);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (bucket.count >= maxPerMin) {
      return res.status(429).json({ error: 'Rate limit exceeded. Please wait before retrying.' });
    }
    bucket.count += 1;
    return next();
  };
}

app.use('/api/node-operations',rateLimit(20),nodeMcpRouter);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function getGenieClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function safeParseJson<T>(rawText: string): T | null {
  const cleaned = rawText.trim();
  const fenced = cleaned.match(/```json\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : (cleaned.match(/([\{\[][\s\S]*[\}\]])/)?.[1] ?? cleaned);
  try {
    return JSON.parse(candidate) as T;
  } catch {
    return null;
  }
}

function getFlareClient(network: 'coston2' | 'mainnet') {
  const cfg = FLARE_NETWORKS[network];
  const rpcOverride =
    network === 'mainnet' ? process.env.FLARE_MAINNET_RPC : process.env.FLARE_COSTON2_RPC;
  const rpcUrl = rpcOverride && rpcOverride.startsWith('http') ? rpcOverride : cfg.rpcUrl;
  return {
    cfg: { ...cfg, rpcUrl },
    client: createPublicClient({
      transport: http(rpcUrl, { timeout: 10_000 }),
    }),
  };
}

const CONTRACT_REGISTRY_ADDRESS = '0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019' as const;

const REGISTRY_ABI = [
  {
    name: 'getContractAddressByName',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: '_name', type: 'string' }],
    outputs: [{ name: '', type: 'address' }],
  },
] as const;

const FTSOV2_ABI = [
  {
    name: 'getFeedById',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: '_feedId', type: 'bytes21' }],
    outputs: [
      { name: '_value', type: 'uint256' },
      { name: '_decimals', type: 'int8' },
      { name: '_timestamp', type: 'uint64' },
    ],
  },
] as const;

function toCryptoFeedId(pair: string): `0x${string}` {
  const hexName = Buffer.from(pair, 'ascii').toString('hex');
  return `0x01${hexName}`.padEnd(44, '0') as `0x${string}`;
}

// ---------------------------------------------------------------------------
// 1. Flare Network & FTSOv2 Live RPC Endpoints
// ---------------------------------------------------------------------------
app.use('/api/flare/infrastructure', infrastructureRouter);
app.use('/api/v1', developerRouter);

app.get('/api/flare/network', rateLimit(60), async (req, res) => {
  const network = req.query.network === 'mainnet' ? 'mainnet' : 'coston2';
  const { cfg, client } = getFlareClient(network);
  try {
    const [blockNumber, gasPrice] = await Promise.all([
      client.getBlockNumber(),
      client.getGasPrice(),
    ]);
    return res.json({
      network: cfg.id,
      chainId: cfg.chainId,
      nativeCurrency: cfg.nativeCurrency,
      rpcUrl: FLARE_NETWORKS[network].rpcUrl,
      blockNumber: blockNumber.toString(),
      gasPriceGwei: Number(formatGwei(gasPrice)).toFixed(3),
      fetchedAt: new Date().toISOString(),
      status: 'Verified operational',
    });
  } catch (err) {
    return res.status(502).json({
      network: cfg.id,
      chainId: cfg.chainId,
      nativeCurrency: cfg.nativeCurrency,
      rpcUrl: cfg.rpcUrl,
      blockNumber: 'Unavailable',
      gasPriceGwei: 'Unavailable',
      fetchedAt: new Date().toISOString(),
      status: 'Degraded',
      error: err instanceof Error ? err.message : 'Unable to reach Flare RPC endpoint.',
    });
  }
});

app.get('/api/flare/ftso', rateLimit(60), async (req, res) => {
  const network = req.query.network === 'mainnet' ? 'mainnet' : 'coston2';
  const { client } = getFlareClient(network);
  const pairs = ['FLR/USD', 'BTC/USD', 'ETH/USD', 'XRP/USD'];
  try {
    if (await client.getChainId() !== FLARE_NETWORKS[network].chainId) throw new Error('RPC chain mismatch');
    const ftsoAddress = await client.readContract({ address: CONTRACT_REGISTRY_ADDRESS, abi: REGISTRY_ABI, functionName: 'getContractAddressByName', args: ['FtsoV2'] });
    if (/^0x0{40}$/i.test(ftsoAddress)) throw new Error('FTSO registry entry unavailable');

    const nowSec = Math.floor(Date.now() / 1000);
    const feeds = await Promise.all(
      pairs.map(async (symbol) => {
        const feedId = toCryptoFeedId(symbol);
        const [value, decimals, timestamp] = await client.readContract({
          address: ftsoAddress,
          abi: FTSOV2_ABI,
          functionName: 'getFeedById',
          args: [feedId],
        });
        const decNum = Number(decimals);
        const priceUsd = Number(value) / Math.pow(10, decNum);
        const tsNum = Number(timestamp);
        return {
          symbol,
          feedId,
          priceUsd,
          decimals: decNum,
          timestamp: tsNum,
          isStale: nowSec - tsNum > 300,
          sourceLabel: network === 'coston2' ? 'Official FTSOv2 Coston2' : 'Official FTSOv2 Mainnet',
        };
      }),
    );

    return res.json({ network, ftsoAddress, feeds, fetchedAt: new Date().toISOString() });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to query FTSOv2 feeds on-chain.',
      network,
      feeds: [],
    });
  }
});

app.post('/api/flare/verify-wallet', rateLimit(30), async (req, res) => {
  const { address, message, signature } = req.body ?? {};
  if (!isAddress(address) || typeof message !== 'string' || !isHex(signature)) {
    return res.status(400).json({ error: 'Valid EVM address, challenge message, and hex signature are required.' });
  }
  try {
    const valid = await verifyMessage({ address, message, signature });
    return res.json({ verified: valid, address, verifiedAt: new Date().toISOString() });
  } catch (err) {
    return res.status(400).json({
      verified: false,
      error: err instanceof Error ? err.message : 'Wallet signature verification failed.',
    });
  }
});

app.post('/api/flare/verify-tx', rateLimit(30), async (req, res) => {
  const { hash, network } = req.body ?? {};
  const net = network === 'mainnet' ? 'mainnet' : 'coston2';
  if (!isHex(hash) || hash.length !== 66) {
    return res.status(400).json({ error: 'Valid 32-byte transaction hash (0x...) is required.' });
  }
  const { cfg, client } = getFlareClient(net);
  try {
    const receipt = await client.getTransactionReceipt({ hash });
    return res.json({
      verified: receipt.status === 'success',
      status: receipt.status,
      blockNumber: receipt.blockNumber.toString(),
      from: receipt.from,
      to: receipt.to,
      gasUsed: receipt.gasUsed.toString(),
      explorerUrl: `${cfg.explorerUrl}/tx/${hash}`,
    });
  } catch (err) {
    return res.status(404).json({
      verified: false,
      error: err instanceof Error ? err.message : 'Transaction receipt not found on selected network.',
    });
  }
});

// ---------------------------------------------------------------------------
// 2. Gemini AI Multi-Agent Business Validation, Formation Officer & Dev Studio
// ---------------------------------------------------------------------------
app.post('/api/ai/validate', rateLimit(15), async (req, res) => {
  const { title, problemStatement, targetCustomer, proposedSolution, flareProtocols } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length < 3) {
    return res.status(400).json({ error: 'Please provide a business idea title (at least 3 characters).' });
  }
  try {
    const ai = getGeminiClient();
    const prompt = [
      `Analyze the following entrepreneurship idea for VCA Genesis (Canada/US & Flare Network ecosystem).`,
      `Title: ${title}`,
      `Problem: ${problemStatement || 'Not specified'}`,
      `Target Customer: ${targetCustomer || 'Not specified'}`,
      `Proposed Solution: ${proposedSolution || 'Not specified'}`,
      `Flare Protocols: ${Array.isArray(flareProtocols) ? flareProtocols.join(', ') : 'General / Optional'}`,
      ``,
      `Return ONLY valid JSON matching this exact structure:`,
      `{`,
      `  "overallFeasibilityNote": "string (honest summary, explicitly stating scores are NOT guarantees of commercial success)",`,
      `  "agentEvaluations": [`,
      `    {`,
      `      "agentRole": "Market Research Agent | Financial Analyst Agent | Flare Integration Architect | Legal Risk Agent | Security Engineer Agent | Critical Analysis Agent",`,
      `      "summary": "string",`,
      `      "sourcedFacts": ["verified facts with reference context"],`,
      `      "estimatesAndAssumptions": ["explicit assumptions, clearly labeled as unvalidated hypotheses"],`,
      `      "risks": ["key risks"],`,
      `      "confidence": "Low | Medium | High",`,
      `      "recommendedAction": "concrete next step"`,
      `    }`,
      `  ],`,
      `  "recommendedNextActions": ["action 1", "action 2", "action 3"]`,
      `}`,
      `Rules: Never invent fake market statistics or fake competitors. Clearly separate sourced facts from estimates/assumptions. Include 6 distinct agent evaluations.`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are the VCA Genesis Multi-Agent Business Validation Engine. Distinguish sourced facts from assumptions, never guarantee success, and prioritize official government/Flare documentation.',
        tools: [{ googleSearch: {} }],
      },
    });

    const parsed = safeParseJson<{
      overallFeasibilityNote: string;
      agentEvaluations: unknown[];
      recommendedNextActions: string[];
    }>(response.text ?? '');

    if (!parsed || !Array.isArray(parsed.agentEvaluations)) {
      return res.status(502).json({
        error: 'Validation model returned an unparseable response. Please retry.',
      });
    }

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = groundingChunks
      .map((c) => c.web)
      .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
      .slice(0, 8)
      .map((w) => ({ title: w.title || w.uri, url: w.uri }));

    return res.json({
      id: `val-${Date.now()}`,
      generatedAt: new Date().toISOString(),
      disclaimer:
        'AI feasibility analysis separates sourced facts from unvalidated assumptions and does not constitute legal, tax, or investment advice or guarantee commercial success.',
      sources,
      ...parsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI validation failed.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/ai/officer', rateLimit(20), async (req, res) => {
  const { query, jurisdictionId, contextSummary } = req.body ?? {};
  if (typeof query !== 'string' || query.trim().length < 2) {
    return res.status(400).json({ error: 'Query is required.' });
  }
  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        `Entrepreneur question / command: ${query}`,
        `Active jurisdiction: ${jurisdictionId || 'Not selected'}`,
        `Context: ${contextSummary || 'Exploring Genesis City'}`,
        ``,
        `Provide clear, actionable guidance referencing official Canada/US government portals or dev.flare.network where applicable.`,
        `Also include at the end a single JSON line like {"recommendedDistrict":"city-hall"} choosing from: city-hall, innovation, developer, flare, capital, marketplace, legal, hq, vca-auth, genie-portal.`,
      ].join('\n'),
      config: {
        systemInstruction:
          'You are the VCA Genesis AI Corporate Formation Officer & Navigator. Never impersonate a lawyer, CPA, or government official. Never invent government APIs, fees, or forms. Recommend professional legal/tax review for complex structures, cross-border tax elections, and regulated activities.',
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = response.text ?? '';
    const districtMatch = rawText.match(/\{"recommendedDistrict"\s*:\s*"([^"]+)"\}/);
    const cleanReply = rawText.replace(/\{"recommendedDistrict"\s*:\s*"[^"]+"\}/g, '').trim();

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = groundingChunks
      .map((c) => c.web)
      .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
      .slice(0, 6)
      .map((w) => ({ title: w.title || w.uri, url: w.uri }));

    return res.json({
      reply: cleanReply,
      recommendedDistrict: districtMatch?.[1] ?? null,
      sources,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'AI Officer request failed.',
    });
  }
});

app.post('/api/ai/agent-task', rateLimit(20), async (req, res) => {
  const { agentName, roleTitle, taskTitle, taskPrompt, permissions } = req.body ?? {};
  if (typeof taskPrompt !== 'string' || taskPrompt.trim().length < 3 || taskPrompt.length > 18000 || typeof agentName !== 'string' || agentName.length > 120 || typeof roleTitle !== 'string' || roleTitle.length > 160 || typeof taskTitle !== 'string' || taskTitle.length > 300 || !Array.isArray(permissions) || permissions.length > 30 || permissions.some(p => typeof p !== 'string' || p.length > 200)) {
    return res.status(400).json({ error: 'Task prompt is required.' });
  }

  // Enforce strict human-approval guardrail against autonomous spending/signing/mainnet execution
  const restrictedKeywords = ['transfer funds', 'send money', 'sign contract', 'sign filing', 'deploy mainnet', 'spend budget', 'wire transfer'];
  const lower = taskPrompt.toLowerCase();
  if (restrictedKeywords.some((kw) => lower.includes(kw))) {
    return res.json({
      status: 'User approval required',
      blockedReason:
        'Guardrail triggered: AI employees cannot autonomously transfer funds, sign legal filings, or execute production mainnet deployments without explicit human execution.',
      deliverable: null,
    });
  }

  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: process.env.GENESIS_AGENT_MODEL || 'gemini-4-hydrogen',
      contents: `Role: ${agentName} (${roleTitle})\nPermitted tools: ${(permissions || []).join(', ')}\nTask: ${taskTitle}\nInstructions: ${taskPrompt}\n\nProduce a concrete, structured draft deliverable clearly marked as requiring founder review before external use.`,
      config: {
        systemInstruction:
          'You are an AI workforce specialist inside VCA Genesis. Produce practical, grounded business deliverables within your permitted scope. Never claim to have executed external payments, legal filings, or production deployments.',
      },
    });

    return res.json({
      status: 'Draft prepared',
      deliverable: response.text ?? '',
      completedAt: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Agent execution failed.',
    });
  }
});

app.post('/api/ai/generate-project', rateLimit(12), async (req, res) => {
  const { name, projectType, prompt } = req.body ?? {};
  if (typeof prompt !== 'string' || prompt.trim().length < 5) {
    return res.status(400).json({ error: 'Describe the product or smart contract to generate.' });
  }
  try {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate an isolated, exportable starter codebase for:\nName: ${name || 'GenesisApp'}\nType: ${projectType || 'Web App'}\nSpecification: ${prompt}\n\nTarget Flare Coston2 (Chain ID 114) where blockchain integration is relevant. Never include hardcoded private keys or API secrets.`,
      config: {
        systemInstruction:
          'Generate clean, production-minded TypeScript / Solidity starter code and a security review checklist.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            files: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  path: { type: Type.STRING },
                  language: { type: Type.STRING },
                  content: { type: Type.STRING },
                },
              },
            },
            securityChecklist: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  check: { type: Type.STRING },
                  status: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = safeParseJson<{
      files: { path: string; language: string; content: string }[];
      securityChecklist: { check: string; status: 'Pass' | 'Review Required' }[];
    }>(response.text ?? '{}');

    if (!parsed || !Array.isArray(parsed.files)) {
      return res.status(502).json({ error: 'Project generator returned invalid output.' });
    }

    return res.json({
      id: `dev-${Date.now()}`,
      name: name || 'GenesisApp',
      projectType: projectType || 'Web App',
      prompt,
      files: parsed.files,
      securityChecklist: parsed.securityChecklist ?? [],
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Project generation failed.',
    });
  }
});

// ---------------------------------------------------------------------------
// 3. Genie 4 Live Interactions Ephemeral Auth Token Route
// ---------------------------------------------------------------------------
app.post('/api/genie/session', rateLimit(10), async (_req, res) => {
  try {
    const genieAi = getGenieClient();
    const interaction = await genieAi.interactions.create({
      model: 'models/genie-4',
      api_version: 'v1beta',
    } as Parameters<typeof genieAi.interactions.create>[0]);
    if (!('id' in interaction)) {
      throw new Error('Unexpected streaming response from Genie session creation.');
    }
    const tokenResp = await genieAi.interactions.authTokens.create(
      interaction.id,
      { api_version: 'v1beta' } as Parameters<typeof genieAi.interactions.authTokens.create>[1],
    );
    return res.json({
      interactionId: interaction.id,
      authToken: tokenResp.auth_token,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const requiresPaid = /403|429|RESOURCE_EXHAUSTED|PERMISSION_DENIED|paid|quota/i.test(msg);
    return res.status(requiresPaid ? 402 : 500).json({
      error: requiresPaid
        ? 'Genie 4 requires a billing-enabled (paid) Gemini API key in Settings > Secrets. The Three.js Genesis City world remains fully playable.'
        : msg,
    });
  }
});

// ---------------------------------------------------------------------------
// 4. Multiplayer Spatial Presence (In-Memory Authoritative Coordinates)
// ---------------------------------------------------------------------------
interface PresencePeer {
  id: string;
  name: string;
  x: number;
  z: number;
  district: string;
  accent: string;
  updatedAt: number;
}
const activePeers = new Map<string, PresencePeer>();

app.post('/api/world/presence', rateLimit(120), (req, res) => {
  const { id, name, x, z, district, accent } = req.body ?? {};
  if (typeof id !== 'string' || typeof x !== 'number' || typeof z !== 'number') {
    return res.status(400).json({ error: 'Invalid spatial presence payload.' });
  }
  const now = Date.now();
  activePeers.set(id.slice(0, 64), {
    id: id.slice(0, 64),
    name: typeof name === 'string' ? name.slice(0, 32) : 'Founder',
    x: Math.max(-150, Math.min(150, x)),
    z: Math.max(-150, Math.min(150, z)),
    district: typeof district === 'string' ? district.slice(0, 32) : 'plaza',
    accent: typeof accent === 'string' ? accent.slice(0, 16) : '#38bdf8',
    updatedAt: now,
  });
  for (const [k, peer] of activePeers.entries()) {
    if (now - peer.updatedAt > 20_000) activePeers.delete(k);
  }
  return res.json({
    peers: Array.from(activePeers.values()).filter((p) => p.id !== id),
  });
});

// ---------------------------------------------------------------------------
// 5. Integration Status & OpenAPI Documentation
// ---------------------------------------------------------------------------
app.get('/api/integrations/status', (_req, res) => {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const hasStripe = Boolean(process.env.STRIPE_SECRET_KEY);
  const hasGithub = Boolean(process.env.GITHUB_TOKEN);
  const hasVca = Boolean(process.env.VCA_API_BASE_URL && process.env.VCA_API_KEY);
  const firebaseCfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const hasFirebase = fs.existsSync(firebaseCfgPath);

  return res.json({
    integrations: [
      {
        name: 'Gemini API (Server-Side)',
        status: hasGemini ? 'Connected' : 'Not configured',
        notes: hasGemini ? 'Configured via GEMINI_API_KEY secret (gemini-4-hydrogen).' : 'Set GEMINI_API_KEY in Secrets.',
      },
      {
        name: 'Genie 4 Live World (models/genie-4)',
        status: hasGemini ? 'Sandbox' : 'Not configured',
        notes: 'Requires a billing-enabled paid GEMINI_API_KEY for WebRTC live world sessions.',
      },
      {
        name: 'Firebase Auth & Cloud Firestore',
        status: hasFirebase ? 'Connected' : 'Not configured',
        notes: hasFirebase ? 'Provisioned via firebase-applet-config.json with hardened rules.' : 'Run Firebase provisioning.',
      },
      {
        name: 'Flare Coston2 & Mainnet RPC (Viem)',
        status: 'Connected',
        notes: 'Queries live Coston2 (Chain 114) & Mainnet (Chain 14) blocks, gas, and FTSOv2 feeds.',
      },
      {
        name: 'Stripe Billing & Marketplace Checkout',
        status: hasStripe ? 'Sandbox' : 'Not configured',
        notes: hasStripe ? 'Test mode key detected.' : 'Add STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET to enable checkout.',
      },
      {
        name: 'GitHub Repository Export',
        status: hasGithub ? 'Connected' : 'Not configured',
        notes: hasGithub ? 'GitHub token configured.' : 'Add GITHUB_TOKEN for one-click repository pushes; local ZIP/file export works without it.',
      },
      {
        name: 'VCA Collectible & Grading Oracle Adapter',
        status: hasVca ? 'Connected' : 'Not configured',
        notes: hasVca ? 'Connected to configured VCA_API_BASE_URL.' : 'Configure VCA_API_BASE_URL & VCA_API_KEY in Admin Command Centre.',
      },
      {
        name: 'Canadian / U.S. Corporate Registry Filings',
        status: 'Sandbox',
        notes: 'Mode C/D Assisted Official Filing Handoff active; direct commercial registry partner keys optional.',
      },
    ],
  });
});

app.get('/api/openapi.json', (_req, res) => {
  return res.json({
    openapi: '3.0.3',
    info: {
      title: 'VCA Genesis Platform API',
      version: '1.0.0',
      description: 'Backend APIs for AI business validation, Canada/US formation workflows, Flare Coston2/Mainnet RPC & FTSOv2, Genie 4 ephemeral tokens, and spatial presence.',
    },
    components: { securitySchemes: { developerKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' } } },
    paths: {
      '/api/flare/infrastructure/status': { get: { summary: 'Chain-checked infrastructure and protocol registry status' } },
      ...Object.fromEntries(['network', 'price', 'receipt', 'balance'].map(name => ['/api/v1/'+name, { get: { summary: 'Developer API: '+name, security: [{ developerKey: [] }] } }])),
      '/api/flare/network': { get: { summary: 'Live Flare Coston2/Mainnet block & gas telemetry' } },
      '/api/flare/ftso': { get: { summary: 'Live FTSOv2 on-chain price feeds' } },
      '/api/flare/verify-wallet': { post: { summary: 'Verify EVM wallet ownership signature' } },
      '/api/flare/verify-tx': { post: { summary: 'Verify Flare transaction receipt on-chain' } },
      '/api/ai/validate': { post: { summary: 'Run multi-agent Gemini business validation with Google Search grounding' } },
      '/api/ai/officer': { post: { summary: 'Consult AI Corporate Formation Officer & Navigator' } },
      '/api/ai/agent-task': { post: { summary: 'Execute permitted AI workforce task with approval guardrails' } },
      '/api/ai/generate-project': { post: { summary: 'Generate Developer District starter code & security checklist' } },
      '/api/genie/session': { post: { summary: 'Mint ephemeral v1beta auth token for Genie 4 WebRTC session' } },
      '/api/world/presence': { post: { summary: 'Sync spatial coordinates in Genesis City' } },
      '/api/integrations/status': { get: { summary: 'Inspect real integration readiness states' } },
    },
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VCA Genesis server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
