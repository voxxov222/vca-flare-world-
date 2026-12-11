import { useEffect, useRef, useState } from 'react';
import InfrastructureStudio from './InfrastructureStudio';
import NodeOperations from './NodeOperations';
import { ExternalLink, RefreshCw, ShieldCheck, Wallet, Globe, Play, Square } from 'lucide-react';
import { FLARE_NETWORKS, SMART_CONTRACT_BLUEPRINTS } from '../domain/flareCatalog';
import { startGenieWorld, type GenieKeyInput, type GenieWorldController } from '../services/genieClient';
import type { CorporatePassport, FlareNetworkSnapshot, FtsoPriceFeed } from '../domain/types';

interface FlareWorkspaceProps {
  initialTab?: 'network' | 'passport' | 'contracts' | 'genie' | 'infrastructure' | 'nodes';
  passport: CorporatePassport;
  onUpdatePassport: (next: CorporatePassport) => void;
}

export default function FlareWorkspace({
  initialTab = 'network',
  passport,
  onUpdatePassport,
}: FlareWorkspaceProps) {
  const [tab, setTab] = useState<'network' | 'passport' | 'contracts' | 'genie' | 'infrastructure' | 'nodes'>(initialTab);
  const [network, setNetwork] = useState<'coston2' | 'mainnet'>('coston2');
  const [netSnapshot, setNetSnapshot] = useState<FlareNetworkSnapshot | null>(null);
  const [ftsoFeeds, setFtsoFeeds] = useState<FtsoPriceFeed[]>([]);
  const [loadingNet, setLoadingNet] = useState(false);
  const [netError, setNetError] = useState('');

  // Wallet & Tx Verification
  const [walletStatus, setWalletStatus] = useState('');
  const [txHashInput, setTxHashInput] = useState('');
  const [txResult, setTxResult] = useState<string>('');
  const [selectedContractIdx, setSelectedContractIdx] = useState(0);

  // Genie 4 Live World
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const genieCtrlRef = useRef<GenieWorldController | null>(null);
  const [geniePrompt, setGeniePrompt] = useState(
    'First-person hover-glider flight through a sleek obsidian and electric-blue futuristic entrepreneurship metropolis at twilight, smooth gliding propulsion, crisp ambient footsteps and glass city echoes.',
  );
  const [genieState, setGenieState] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [genieError, setGenieError] = useState('');
  const [steerInput, setSteerInput] = useState('');

  const fetchFlareTelemetry = async (targetNet: 'coston2' | 'mainnet') => {
    setLoadingNet(true);
    setNetError('');
    try {
      const [netRes, ftsoRes] = await Promise.all([
        fetch(`/api/flare/network?network=${targetNet}`),
        fetch(`/api/flare/ftso?network=${targetNet}`),
      ]);
      const netData = await netRes.json();
      setNetSnapshot(netData);
      if (ftsoRes.ok) {
        const ftsoData = await ftsoRes.json();
        setFtsoFeeds(ftsoData.feeds || []);
      } else {
        const errData = await ftsoRes.json();
        setNetError(errData.error || 'Failed to load FTSOv2 feeds.');
      }
    } catch (err) {
      setNetError(err instanceof Error ? err.message : 'Unable to reach Flare telemetry API.');
    } finally {
      setLoadingNet(false);
    }
  };

  useEffect(() => {
    fetchFlareTelemetry(network);
  }, [network]);

  // Mandatory Genie 4 cleanup on unmount so server billing stops immediately
  useEffect(() => {
    return () => {
      if (genieCtrlRef.current) {
        genieCtrlRef.current.stop();
        genieCtrlRef.current = null;
      }
    };
  }, []);

  const handleConnectWallet = async () => {
    setWalletStatus('');
    const eth = (window as unknown as { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
    if (!eth) {
      setWalletStatus('No browser EVM wallet detected (install MetaMask or compatible WalletConnect extension to sign Coston2 ownership challenges).');
      return;
    }
    try {
      const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
      const address = accounts[0];
      if (!address) throw new Error('No account selected.');
      const challenge = `VCA Genesis Corporate Passport Ownership Proof\nBusiness ID: ${passport.genesisBusinessId}\nTimestamp: ${new Date().toISOString()}`;
      const signature = (await eth.request({
        method: 'personal_sign',
        params: [challenge, address],
      })) as string;

      const verifyRes = await fetch('/api/flare/verify-wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, message: challenge, signature }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyData.verified) throw new Error(verifyData.error || 'Signature verification failed.');

      onUpdatePassport({
        ...passport,
        walletAddress: address,
        walletSignatureVerified: true,
        credentialHistory: [
          ...passport.credentialHistory,
          {
            type: 'Wallet Ownership Verified (Signed Challenge)',
            issuedAt: new Date().toISOString(),
            status: 'Active',
          },
        ],
      });
      setWalletStatus(`Verified wallet ownership: ${address}`);
    } catch (err) {
      setWalletStatus(err instanceof Error ? err.message : 'Wallet connection canceled.');
    }
  };

  const handleVerifyTx = async () => {
    if (!txHashInput.trim()) return;
    setTxResult('Querying Flare RPC...');
    try {
      const res = await fetch('/api/flare/verify-tx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hash: txHashInput.trim(), network }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transaction not found.');
      setTxResult(
        `Verified: ${data.status} · Block ${data.blockNumber} · Gas Used ${data.gasUsed} · Explorer: ${data.explorerUrl}`,
      );
    } catch (err) {
      setTxResult(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handleStartGenie = async () => {
    if (!videoRef.current) return;
    setGenieState('connecting');
    setGenieError('');
    try {
      const tokenRes = await fetch('/api/genie/session', { method: 'POST' });
      const tokenData = await tokenRes.json();
      if (!tokenRes.ok) throw new Error(tokenData.error || 'Unable to start Genie 4 session.');

      const ctrl = await startGenieWorld(
        videoRef.current,
        tokenData.interactionId,
        tokenData.authToken,
        geniePrompt,
        (msg) => {
          setGenieError(msg);
          setGenieState('error');
        },
        () => {
          setGenieState('idle');
          genieCtrlRef.current = null;
        },
      );
      genieCtrlRef.current = ctrl;
      setGenieState('live');
    } catch (err) {
      setGenieError(err instanceof Error ? err.message : 'Genie 4 session failed to start.');
      setGenieState('error');
    }
  };

  const handleStopGenie = async () => {
    if (genieCtrlRef.current) {
      await genieCtrlRef.current.stop();
      genieCtrlRef.current = null;
    }
    setGenieState('idle');
  };

  const sendGenieMove = (key: GenieKeyInput) => {
    if (!genieCtrlRef.current) return;
    genieCtrlRef.current.sendKey('key_down', key);
    setTimeout(() => genieCtrlRef.current?.sendKey('key_up', key), 220);
  };

  const netCfg = FLARE_NETWORKS[network];

  return (
    <div className="space-y-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Flare Network Centre & VCA Corporate Passport
          </h2>
          <p className="text-xs text-slate-400">
            Official Coston2 (Chain 114) & Mainnet (Chain 14) Telemetry · FTSOv2 · VCA Credentials
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-[#070b14] p-1 rounded-lg border border-slate-800">
          {[
            ['network', 'Live Network & FTSOv2'],
            ['infrastructure', 'Infrastructure & API Studio'],
            ['nodes', 'Node Operations Centre'],
            ['passport', 'Corporate Passport'],
            ['contracts', 'Smart Contracts'],
            ['genie', 'Genie 4 World Portal'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'infrastructure' && <InfrastructureStudio />}
      {tab === 'nodes' && <NodeOperations />}
      {tab === 'network' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-800 bg-[#0d1424] p-4 rounded-xl">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNetwork('coston2')}
                className={`px-3 py-1.5 rounded-lg font-semibold border ${
                  network === 'coston2'
                    ? 'border-sky-400 bg-blue-600 text-white'
                    : 'border-slate-700 text-slate-300'
                }`}
              >
                Coston2 Testnet (Chain 114 · Default)
              </button>
              <button
                type="button"
                onClick={() => setNetwork('mainnet')}
                className={`px-3 py-1.5 rounded-lg font-semibold border ${
                  network === 'mainnet'
                    ? 'border-red-400 bg-red-600 text-white'
                    : 'border-slate-700 text-slate-300'
                }`}
              >
                Flare Mainnet (Chain 14)
              </button>
            </div>
            <div className="flex items-center gap-3">
              <a
                href={netCfg.docsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sky-400 hover:underline"
              >
                dev.flare.network <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => fetchFlareTelemetry(network)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-200"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingNet ? 'animate-spin' : ''}`} /> Refresh RPC
              </button>
            </div>
          </div>

          {netError && (
            <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-950/25 text-amber-200">
              {netError}
            </div>
          )}

          {netSnapshot && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="border border-slate-800 bg-[#0d1424] p-3.5 rounded-xl">
                <div className="text-slate-400">Chain ID / Currency</div>
                <div className="font-mono-tabular text-base font-bold text-white mt-1">
                  {netSnapshot.chainId} · {netSnapshot.nativeCurrency}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#0d1424] p-3.5 rounded-xl">
                <div className="text-slate-400">Latest Block</div>
                <div className="font-mono-tabular text-base font-bold text-sky-300 mt-1">
                  {netSnapshot.blockNumber}
                </div>
              </div>
              <div className="border border-slate-800 bg-[#0d1424] p-3.5 rounded-xl">
                <div className="text-slate-400">Base Gas Price</div>
                <div className="font-mono-tabular text-base font-bold text-white mt-1">
                  {netSnapshot.gasPriceGwei} Gwei
                </div>
              </div>
              <div className="border border-slate-800 bg-[#0d1424] p-3.5 rounded-xl">
                <div className="text-slate-400">RPC Status</div>
                <div className="text-sm font-bold text-emerald-300 mt-1">{netSnapshot.status}</div>
              </div>
            </div>
          )}

          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3">
            <h3 className="font-display text-sm font-bold text-white">
              Live FTSOv2 Decentralized Price Feeds ({network.toUpperCase()})
            </h3>
            {ftsoFeeds.length === 0 ? (
              <p className="text-slate-400">Fetching live FTSOv2 feeds from ContractRegistry...</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {ftsoFeeds.map((f) => (
                  <div key={f.symbol} className="p-3 rounded-lg border border-slate-800 bg-[#070b14] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{f.symbol}</span>
                      <span className={f.isStale ? 'text-amber-400' : 'text-emerald-400'}>
                        {f.isStale ? 'Stale' : 'Fresh'}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-lg font-bold text-sky-300">
                      ${f.priceUsd.toLocaleString(undefined, { maximumFractionDigits: 5 })}
                    </div>
                    <div className="text-[11px] text-slate-400">{f.sourceLabel}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2.5">
            <h3 className="font-display text-sm font-bold text-white">
              Independent On-Chain Transaction Verification
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={txHashInput}
                onChange={(e) => setTxHashInput(e.target.value)}
                placeholder="Paste 0x... transaction hash on selected network"
                className="flex-1 bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 font-mono-tabular"
              />
              <button
                type="button"
                onClick={handleVerifyTx}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Verify Receipt
              </button>
            </div>
            {txResult && <div className="text-slate-200 font-mono-tabular pt-1">{txResult}</div>}
          </div>
        </div>
      )}

      {tab === 'passport' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-400" /> VCA Corporate Passport
              </h3>
              <span className="text-sky-300 font-semibold">{passport.verificationStatus}</span>
            </div>
            <div className="space-y-1.5 text-slate-300">
              <div><strong>Genesis Business ID:</strong> <span className="font-mono-tabular">{passport.genesisBusinessId}</span></div>
              <div><strong>Legal Name:</strong> {passport.legalName}</div>
              <div><strong>Jurisdiction:</strong> {passport.jurisdictionId}</div>
              <div><strong>Entity Type:</strong> {passport.entityType}</div>
              <div>
                <strong>Verified Wallet:</strong>{' '}
                <span className="font-mono-tabular text-sky-300">
                  {passport.walletAddress || 'Not yet verified'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-amber-300 border-t border-slate-800 pt-2">
              {passport.privacyNotice}
            </p>
            <button
              type="button"
              onClick={handleConnectWallet}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              <Wallet className="w-4 h-4" /> Verify Business Wallet via Signed Challenge
            </button>
            {walletStatus && <p className="text-slate-200 pt-1">{walletStatus}</p>}
          </div>

          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3">
            <h3 className="font-display text-sm font-bold text-white">Credential History & Non-Transferable Design</h3>
            <p className="text-slate-400">
              Credentials are issued on Flare only after off-chain evidence verification. They are non-transferable and never replace government-issued incorporation certificates.
            </p>
            <div className="space-y-2">
              {passport.credentialHistory.length === 0 ? (
                <div className="p-3 rounded-lg bg-[#070b14] border border-slate-800 text-slate-400">
                  No credentials issued yet. Verify wallet ownership or submit official incorporation evidence in City Hall.
                </div>
              ) : (
                passport.credentialHistory.map((c, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-[#070b14] border border-slate-800 flex justify-between">
                    <span className="font-semibold text-white">{c.type}</span>
                    <span className="text-emerald-400">{c.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'contracts' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            {SMART_CONTRACT_BLUEPRINTS.map((c, idx) => (
              <button
                key={c.name}
                type="button"
                onClick={() => setSelectedContractIdx(idx)}
                className={`px-3 py-1.5 rounded-lg border font-semibold ${
                  selectedContractIdx === idx
                    ? 'border-sky-400 bg-blue-600 text-white'
                    : 'border-slate-700 text-slate-300'
                }`}
              >
                {c.name}.sol
              </button>
            ))}
          </div>
          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2">
            <h3 className="font-display text-sm font-bold text-white">
              {SMART_CONTRACT_BLUEPRINTS[selectedContractIdx].name}
            </h3>
            <p className="text-slate-300">{SMART_CONTRACT_BLUEPRINTS[selectedContractIdx].purpose}</p>
            <div className="text-sky-300">
              Controls: {SMART_CONTRACT_BLUEPRINTS[selectedContractIdx].securityControls.join(' · ')}
            </div>
            <pre className="bg-[#070b14] border border-slate-800 p-3 rounded-lg font-mono-tabular text-[11px] text-slate-200 overflow-x-auto max-h-72">
              {SMART_CONTRACT_BLUEPRINTS[selectedContractIdx].soliditySource}
            </pre>
          </div>
        </div>
      )}

      {tab === 'genie' && (
        <div className="space-y-4 text-xs">
          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-400" /> Genie 4 Interactive World Portal (models/genie-4)
                </h3>
                <p className="text-slate-400">
                  Real-time 720p @ 24fps WebRTC world simulation over Live Interactions API (v1beta). Requires a billing-enabled paid Gemini API key in Secrets.
                </p>
              </div>
              {genieState === 'live' ? (
                <button
                  type="button"
                  onClick={handleStopGenie}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold"
                >
                  <Square className="w-3.5 h-3.5" /> Stop Session
                </button>
              ) : (
                <button
                  type="button"
                  disabled={genieState === 'connecting'}
                  onClick={handleStartGenie}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold"
                >
                  <Play className="w-3.5 h-3.5" /> {genieState === 'connecting' ? 'Connecting WebRTC...' : 'Launch Genie 4 World'}
                </button>
              )}
            </div>

            <input
              type="text"
              value={geniePrompt}
              onChange={(e) => setGeniePrompt(e.target.value)}
              className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
            />

            {genieError && (
              <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-950/30 text-amber-200">
                {genieError}
              </div>
            )}

            <div className="relative aspect-video w-full bg-[#070b14] border border-slate-800 rounded-xl overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              {genieState !== 'live' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-400 pointer-events-none">
                  <div className="font-display text-sm font-semibold text-slate-200">
                    Genie 4 WebRTC Viewport ({genieState})
                  </div>
                  <p className="max-w-md mt-1">
                    Click &ldquo;Launch Genie 4 World&rdquo; to mint a server-side ephemeral token and stream an interactive prototype environment.
                  </p>
                </div>
              )}
            </div>

            {genieState === 'live' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1.5">
                  {(['key_w', 'key_a', 'key_s', 'key_d'] as GenieKeyInput[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => sendGenieMove(k)}
                      className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#070b14] hover:border-sky-400 font-mono-tabular"
                    >
                      {k.replace('key_', '').toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 flex-1 max-w-md">
                  <input
                    type="text"
                    value={steerInput}
                    onChange={(e) => setSteerInput(e.target.value)}
                    placeholder="Steer world (e.g., enter illuminated glass showroom)"
                    className="flex-1 bg-[#070b14] border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (steerInput.trim()) genieCtrlRef.current?.steerWorld(steerInput.trim());
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    Steer
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
