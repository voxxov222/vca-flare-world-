import type { LineId } from './cityTransitNetwork';
import type { TransitSnapshot } from './cityTransit';

export default function CityRouteMap({
  snap,
  onClose,
  onChoose,
  onSkip,
  onLeave,
}: {
  snap: TransitSnapshot;
  onClose: () => void;
  onChoose: (stationId: string) => void;
  onSkip: () => void;
  onLeave: () => void;
}) {
  return (
    <section aria-label="VCA City transit map" role="dialog" aria-modal="true" className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(94vw,34rem)] max-h-[92dvh] overflow-y-auto rounded-2xl border border-cyan-400/60 bg-slate-950 p-4 text-white shadow-2xl">
      <div className="flex items-center justify-between gap-4">
        <strong>VCA City transit</strong>
        <button type="button" onClick={onClose} aria-label="Close transit map">✕</button>
      </div>
      <p className="mt-1 text-xs text-amber-200">Preview service. These trains are part of the fictional city. They are not a real railway, and there is no fare.</p>
      <div className="mt-3 space-y-3">
        {snap.lines.map((line) => (
          <div key={line.id}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold" style={{ color: line.color }}>{line.name}</span>
              <span className="text-slate-300">{line.status} · {line.speedKmh} km/h · {line.door > 0.8 ? 'Doors open' : 'Doors closed'}</span>
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1" aria-label={`${line.name} stations`}>
              {line.stations.map((station, index) => {
                const here = index === line.stopIndex;
                const chosen = snap.destinationId === station.id && snap.ridingLine === line.id;
                return (
                  <button
                    key={station.id}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => onChoose(station.id)}
                    className={'min-w-16 rounded px-2 py-1 text-left text-[11px] ' + (here ? 'bg-cyan-900' : 'bg-slate-900')}
                    style={{ borderTop: `3px solid ${line.color}` }}
                  >
                    {station.name}
                    {here ? <span className="block text-cyan-200">Train</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">Walk into a station, stand by the open doors, and press E or Use. Sky Line platforms are up the lit stair. Metro platforms are down the other stair. The amber Street Line boards at street level.</p>
      {snap.ridingLine ? (
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <button type="button" className="rounded bg-cyan-800 px-3 py-2" onClick={onSkip}>Skip to {snap.destinationId ? 'chosen stop' : 'this stop'}</button>
          <button type="button" className="rounded bg-slate-800 px-3 py-2" onClick={onLeave}>Step off</button>
        </div>
      ) : null}
      <p className="mt-2 text-[11px] text-slate-500">Line key: <LineSwatch id="sky" /> Sky · <LineSwatch id="street" /> Street · <LineSwatch id="metro" /> Metro</p>
    </section>
  );
}

function LineSwatch({ id }: { id: LineId }) {
  const color = id === 'sky' ? '#38bdf8' : id === 'street' ? '#f59e0b' : '#a78bfa';
  return <span className="inline-block h-2 w-4 align-middle" style={{ background: color }} />;
}
