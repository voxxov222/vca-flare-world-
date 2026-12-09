import { useState } from 'react';
import {
  Building2,
  Compass,
  Eye,
  LogIn,
  LogOut,
  Map as MapIcon,
  Moon,
  Pause,
  Play,
  Send,
  Shield,
  SlidersHorizontal,
  Sun,
  Sunset,
  Terminal,
  X,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { CITY_DISTRICTS, getDistrictMeta, type CityDistrictMeta } from '../world/districts';
import type { DistrictId, OnboardingPathChoice, PlayerProgression } from '../domain/types';

export const ONBOARDING_CHOICES: OnboardingPathChoice[] = [
  {
    id: 'have-idea',
    title: 'I have a business idea',
    subtitle: 'Run 6-agent Gemini market validation, check Flare protocol fit, and generate an MVP roadmap.',
    targetDistrict: 'innovation',
  },
  {
    id: 'discover-opportunity',
    title: 'Help me discover an opportunity',
    subtitle: 'Explore real Flare ecosystem gaps (FTSOv2, FDC, VCA Provenance, Smart Accounts) and adopt a thesis.',
    targetDistrict: 'innovation',
  },
  {
    id: 'existing-business',
    title: 'I want to form or verify a real company',
    subtitle: 'Enter Genesis City Hall for Canada (14) & U.S. (51) formation workflows, documents, and Corporate Passport.',
    targetDistrict: 'city-hall',
  },
];

interface GenesisHudProps {
  progression: PlayerProgression;
  proposedBusinessName: string;
  jurisdictionId: string;
  walletVerified: boolean;
  userEmail: string | null;
  cloudSyncStatus: string;
  nearDistrict: CityDistrictMeta | null;
  playerPos: { x: number; z: number };
  cameraPerspective: 'third' | 'first';
  dayNightMode: 'night' | 'dusk' | 'day';
  qualityPreset: 'low' | 'medium' | 'high' | 'ultra';
  dockCollapsed: boolean;
  showMinimap: boolean;
  showOnboarding: boolean;
  showCommandTerminal: boolean;
  isPaused: boolean;
  onToggleDock: () => void;
  onToggleMinimap: () => void;
  onToggleCamera: () => void;
  onCycleDayNight: () => void;
  onCycleQuality: () => void;
  onTogglePause: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectDistrict: (id: DistrictId, shouldTeleport?: boolean) => void;
  onDismissOnboarding: (targetDistrict?: DistrictId) => void;
  onToggleCommandTerminal: (open: boolean) => void;
  onTouchInput: (moveX: number, moveZ: number, jump?: boolean) => void;
  onRestartOnboarding: () => void;
}

export default function GenesisHud({
  progression,
  proposedBusinessName,
  jurisdictionId,
  walletVerified,
  userEmail,
  cloudSyncStatus,
  nearDistrict,
  playerPos,
  cameraPerspective,
  dayNightMode,
  qualityPreset,
  dockCollapsed,
  showMinimap,
  showOnboarding,
  showCommandTerminal,
  isPaused,
  onToggleDock,
  onToggleMinimap,
  onToggleCamera,
  onCycleDayNight,
  onCycleQuality,
  onTogglePause,
  onSignIn,
  onSignOut,
  onSelectDistrict,
  onDismissOnboarding,
  onToggleCommandTerminal,
  onTouchInput,
  onRestartOnboarding,
}: GenesisHudProps) {
  const [cmdInput, setCmdInput] = useState('');
  const [cmdLoading, setCmdLoading] = useState(false);
  const [cmdError, setCmdError] = useState('');
  const [cmdReply, setCmdReply] = useState<{
    reply: string;
    recommendedDistrict: DistrictId | null;
    sources: { title: string; url: string }[];
  } | null>(null);

  const xpProgressPct =
    progression.nextLevelXp > 0
      ? Math.min(100, Math.round((progression.xp / progression.nextLevelXp) * 100))
      : 100;

  const handleRunCommand = async () => {
    if (!cmdInput.trim()) return;
    setCmdLoading(true);
    setCmdError('');
    try {
      const res = await fetch('/api/ai/officer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: cmdInput.trim(),
          jurisdictionId,
          contextSummary: `Business: ${proposedBusinessName || 'Unnamed'}; Level ${progression.level} (${progression.levelTitle})`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to process command.');
      setCmdReply({
        reply: data.reply,
        recommendedDistrict: data.recommendedDistrict as DistrictId | null,
        sources: data.sources || [],
      });
    } catch (err) {
      setCmdError(err instanceof Error ? err.message : 'Command error.');
    } finally {
      setCmdLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* TOP PERIMETER BAR */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left: Founder & Venture Status Card */}
        <div className="pointer-events-auto bg-[#0b101c]/95 border border-slate-700/80 rounded-xl px-3.5 py-2.5 shadow-lg max-w-xs sm:max-w-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-white truncate">
                {proposedBusinessName || 'Genesis Founder Venture'}
              </div>
              <div className="text-[11px] text-slate-300 font-mono-tabular whitespace-nowrap truncate">
                Lv.{progression.level} {progression.levelTitle} · {progression.xp} XP · {jurisdictionId.toUpperCase()}
              </div>
            </div>
            {userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`Signed in as ${userEmail} (${cloudSyncStatus})`}
                aria-label="Sign out"
                className="shrink-0 p-1.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-300 hover:text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                title="Sign in with Google to save to cloud"
                aria-label="Sign in with Google"
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 hover:border-sky-400 text-[11px] font-semibold text-sky-300"
              >
                <LogIn className="w-3 h-3" /> Sync
              </button>
            )}
          </div>
          <div className="mt-1.5 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-300"
              style={{ width: `${xpProgressPct}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
            <span>Wallet: {walletVerified ? 'Verified' : 'Unverified'}</span>
            <span>{userEmail ? cloudSyncStatus : 'Local Save'}</span>
          </div>
        </div>

        {/* Top-Right: Compact Simulation & Navigation Utilities */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#0b101c]/95 border border-slate-700/80 rounded-xl p-1.5 shadow-lg">
            <button
              type="button"
              onClick={() => onToggleCommandTerminal(true)}
              title="AI Command Terminal (/)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ask AI</span>
            </button>

            <button
              type="button"
              onClick={onToggleMinimap}
              title="Toggle City Map (M)"
              aria-label="Toggle City Map"
              className={`p-1.5 rounded-lg border text-xs transition-colors ${
                showMinimap
                  ? 'border-sky-400 bg-blue-950/60 text-sky-300'
                  : 'border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleCamera}
              title="Switch 1st/3rd Person Camera (V)"
              aria-label="Switch Camera Perspective"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 hover:border-sky-400"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden md:inline font-mono-tabular">
                {cameraPerspective === 'third' ? '3P' : '1P'}
              </span>
            </button>

            <button
              type="button"
              onClick={onCycleDayNight}
              title="Cycle Night / Dusk / Day"
              aria-label="Cycle Lighting Atmosphere"
              className="p-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-sky-400"
            >
              {dayNightMode === 'night' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : dayNightMode === 'dusk' ? (
                <Sunset className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onCycleQuality}
              title={`Graphics Quality: ${qualityPreset}`}
              aria-label="Cycle Graphics Quality"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-700 text-[11px] text-slate-300 hover:border-sky-400 font-mono-tabular uppercase"
            >
              <SlidersHorizontal className="w-3 h-3" /> {qualityPreset}
            </button>

            <button
              type="button"
              onClick={() => onSelectDistrict('admin', false)}
              title="Legal, Privacy & Integration Status"
              aria-label="Open Legal and Admin Centre"
              className="p-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-sky-400"
            >
              <Shield className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              title="Pause Menu (P / Esc)"
              aria-label="Pause Menu"
              className="p-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-sky-400"
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Optional Toggleable City Radar Minimap */}
          {showMinimap && (
            <div className="bg-[#0b101c]/95 border border-slate-700/80 rounded-xl p-2.5 shadow-lg w-44">
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                <span className="font-semibold text-slate-200">Genesis City GPS</span>
                <span className="font-mono-tabular">
                  {Math.round(playerPos.x)}, {Math.round(playerPos.z)}
                </span>
              </div>
              <div className="relative w-full aspect-square bg-[#060911] border border-slate-800 rounded-lg overflow-hidden">
                {CITY_DISTRICTS.map((d) => {
                  const leftPct = ((d.position[0] + 65) / 130) * 100;
                  const topPct = ((d.position[2] + 65) / 130) * 100;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDistrict(d.id, true)}
                      title={`Fast Travel: ${d.name}`}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        backgroundColor: d.accentColor,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full hover:scale-125 transition-transform"
                    />
                  );
                })}
                <div
                  style={{
                    left: `${Math.min(96, Math.max(4, ((playerPos.x + 65) / 130) * 100))}%`,
                    top: `${Math.min(96, Math.max(4, ((playerPos.z + 65) / 130) * 100))}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white bg-sky-400 pointer-events-none"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM PERIMETER: Proximity Prompt + Collapsible District Dock + Mobile Touch Controls */}
      <div className="flex flex-col items-center gap-2.5">
        {/* Mobile Touch Controls on narrow viewports */}
        <div className="md:hidden w-full flex items-end justify-between px-1 pointer-events-none">
          <div className="pointer-events-auto grid grid-cols-3 gap-1 bg-[#0b101c]/90 border border-slate-700/80 p-1.5 rounded-xl">
            <div />
            <button
              type="button"
              aria-label="Move Forward"
              onPointerDown={() => onTouchInput(0, 1)}
              onPointerUp={() => onTouchInput(0, 0)}
              onPointerLeave={() => onTouchInput(0, 0)}
              className="p-2.5 rounded-lg bg-slate-800 active:bg-blue-600 text-white"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={() => onTouchInput(-1, 0)}
              onPointerUp={() => onTouchInput(0, 0)}
              onPointerLeave={() => onTouchInput(0, 0)}
              className="p-2.5 rounded-lg bg-slate-800 active:bg-blue-600 text-white"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Move Backward"
              onPointerDown={() => onTouchInput(0, -1)}
              onPointerUp={() => onTouchInput(0, 0)}
              onPointerLeave={() => onTouchInput(0, 0)}
              className="p-2.5 rounded-lg bg-slate-800 active:bg-blue-600 text-white"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={() => onTouchInput(1, 0)}
              onPointerUp={() => onTouchInput(0, 0)}
              onPointerLeave={() => onTouchInput(0, 0)}
              className="p-2.5 rounded-lg bg-slate-800 active:bg-blue-600 text-white"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onTouchInput(0, 0, true)}
            className="pointer-events-auto px-4 py-3 rounded-xl bg-blue-600/95 text-white text-xs font-bold border border-sky-400/50"
          >
            Jump
          </button>
        </div>

        {/* Contextual Proximity Prompt */}
        {nearDistrict && (
          <button
            type="button"
            onClick={() => onSelectDistrict(nearDistrict.id, false)}
            className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#0b101c]/95 border border-sky-400/70 shadow-xl hover:bg-blue-950/90 transition-colors"
          >
            <Building2 className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="text-left">
              <div className="text-xs font-bold text-white">
                Enter {nearDistrict.name} <span className="text-sky-300">[E]</span>
              </div>
              <div className="text-[11px] text-slate-300">
                {nearDistrict.officerName} · {nearDistrict.keyAction}
              </div>
            </div>
          </button>
        )}

        {/* Collapsible District Dock (1-click access to every department & district) */}
        <div className="pointer-events-auto flex flex-col items-center gap-1 max-w-full">
          <button
            type="button"
            onClick={onToggleDock}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0b101c]/95 border border-b-0 border-slate-700/80 text-[11px] font-semibold text-slate-300 hover:text-white"
          >
            <Compass className="w-3 h-3 text-sky-400" />
            {dockCollapsed ? (
              <>
                Show City Districts <ChevronUp className="w-3 h-3" />
              </>
            ) : (
              <>
                District Directory (H) <ChevronDown className="w-3 h-3" />
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-[96vw] bg-[#0b101c]/95 border border-slate-700/80 rounded-xl p-1.5 shadow-xl">
              {CITY_DISTRICTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  data-district={d.id}
                  onClick={() => onSelectDistrict(d.id, true)}
                  className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#070b14] hover:border-sky-400 text-left transition-colors"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: d.accentColor }}
                  />
                  <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">
                    {d.shortName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3-PATH ONBOARDING MODAL */}
      {showOnboarding && (
        <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#060911]/80 p-4">
          <div className="max-w-2xl w-full bg-[#0b101c] border border-slate-700 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Welcome to Genesis City
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Choose where you want to start today, or dismiss to roam the 3D entrepreneurship metropolis freely.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDismissOnboarding()}
                aria-label="Close onboarding"
                className="p-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {ONBOARDING_CHOICES.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => onDismissOnboarding(choice.targetDistrict)}
                  className="text-left p-4 rounded-xl border border-slate-700 bg-[#0d1424] hover:border-sky-400 transition-colors space-y-1"
                >
                  <div className="font-display text-base font-bold text-white">{choice.title}</div>
                  <p className="text-xs text-slate-300">{choice.subtitle}</p>
                </button>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onDismissOnboarding()}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-700 text-slate-200 hover:border-sky-400"
              >
                Skip &amp; Explore 3D City
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI COMMAND TERMINAL MODAL (/) */}
      {showCommandTerminal && (
        <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#060911]/80 p-4">
          <div className="max-w-xl w-full bg-[#0b101c] border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-sky-400" />
                <h2 className="font-display text-base font-bold text-white">
                  AI City Navigator &amp; Formation Terminal
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onToggleCommandTerminal(false)}
                aria-label="Close AI Terminal"
                className="p-1 rounded-lg border border-slate-700 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRunCommand()}
                placeholder="Ask anything: e.g., Incorporate in Alberta, check Coston2 FTSOv2, validate my idea..."
                className="flex-1 bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
              <button
                type="button"
                disabled={cmdLoading}
                onClick={handleRunCommand}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold"
              >
                <Send className="w-3.5 h-3.5" /> {cmdLoading ? 'Routing...' : 'Ask'}
              </button>
            </div>

            {cmdError && (
              <div className="p-3 rounded-lg border border-red-500/40 bg-red-950/30 text-red-200">
                {cmdError}
              </div>
            )}

            {cmdReply && (
              <div className="space-y-3 p-3.5 rounded-xl border border-slate-800 bg-[#070b14] max-h-72 overflow-y-auto">
                <div className="whitespace-pre-wrap text-slate-200 leading-relaxed">{cmdReply.reply}</div>
                {cmdReply.sources.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                    {cmdReply.sources.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                      >
                        {s.title} <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
                {cmdReply.recommendedDistrict && (
                  <div className="pt-2 border-t border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleCommandTerminal(false);
                        onSelectDistrict(cmdReply.recommendedDistrict!, true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                    >
                      Navigate to {getDistrictMeta(cmdReply.recommendedDistrict)?.name ?? cmdReply.recommendedDistrict}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {isPaused && (
        <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-[#060911]/85 p-4">
          <div className="max-w-md w-full bg-[#0b101c] border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl text-xs">
            <h2 className="font-display text-xl font-bold text-white">Simulation Paused</h2>
            <p className="text-slate-300">
              All business records, jurisdiction drafts, and progression milestones remain safely persisted.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Resume Genesis City
              </button>
              <button
                type="button"
                onClick={() => {
                  onTogglePause();
                  onRestartOnboarding();
                }}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-200 font-semibold"
              >
                Reopen Founder Path Selector
              </button>
              <button
                type="button"
                onClick={() => {
                  onTogglePause();
                  onSelectDistrict('admin', false);
                }}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-200 font-semibold"
              >
                Legal, Privacy &amp; Integration Status
              </button>
            </div>
            <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800">
              Controls: WASD/Arrows Move · Shift Sprint · Space Jump · Mouse Drag Orbit · E Enter District · / AI Terminal · M Map · H Dock
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
