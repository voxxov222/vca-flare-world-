import { useEffect } from 'react';

interface TitleScreenProps {
  onStart: () => void;
  onSignIn: () => void;
  userEmail?: string | null;
}

export default function TitleScreen({ onStart, onSignIn, userEmail }: TitleScreenProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-6 md:p-12">
      {/* Subtle scrim on left third for high-contrast typography over 3D flyover */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,9,17,0.88) 0%, rgba(6,9,17,0.58) 42%, rgba(6,9,17,0.12) 100%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <svg
            width="42"
            height="42"
            viewBox="0 0 42 42"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon
              points="21,2 38,11.5 38,30.5 21,40 4,30.5 4,11.5"
              stroke="#38BDF8"
              strokeWidth="2"
              fill="#0B101C"
            />
            <polygon points="21,8 31,26 26,26 21,16.5 16,26 11,26" fill="#F8FAFC" />
            <polygon points="21,22 25.5,31 16.5,31" fill="#DC2626" />
          </svg>
          <div>
            <div className="font-display text-lg font-bold tracking-wide text-white">
              VCA GENESIS
            </div>
            <div className="text-xs text-slate-300">
              Verified Card Authority · Built on Flare Network
            </div>
          </div>
        </div>

        <div className="pointer-events-auto">
          {userEmail ? (
            <span className="text-xs text-slate-300 font-mono-tabular">{userEmail}</span>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-600 bg-[#0b101c]/90 text-slate-100 hover:border-sky-400 transition-colors"
            >
              Sign In with Google
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 max-w-xl space-y-6 my-auto">
        <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.08] text-balance">
          Build Your World. Build Your Business. Build on Flare.
        </h1>

        <div className="space-y-1.5 text-sm md:text-base text-slate-200 leading-relaxed max-w-lg">
          <p className="font-semibold text-sky-300">
            You are not entering a simulation. You are entering an economy.
          </p>
          <p className="text-slate-300">
            Turn validated ideas into exportable software, Flare smart contracts, and real Canadian or U.S. business formations inside an interactive 3D metropolis.
          </p>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-4 pt-2">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-6 py-3 text-sm font-bold rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-lg transition-colors whitespace-nowrap"
          >
            Enter Genesis City
          </button>
          {!userEmail && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-3 text-sm font-semibold rounded-lg border border-slate-500 bg-[#0b101c]/90 hover:border-sky-400 text-slate-100 transition-colors whitespace-nowrap"
            >
              Sign In & Sync Progress
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <span>WASD Move · Mouse Drag Orbit · Space Jump · E Enter District · Click Ground to Walk</span>
        <span>Independent platform built on Flare technology · Not affiliated with Nintendo or Pokémon</span>
      </div>
    </div>
  );
}
