import React, { useMemo } from 'react';
import { Check, Minus, Plus, RotateCcw, Shield, Users, X } from 'lucide-react';
import { ALLY_AIRCRAFT_CATALOG } from '../game/types';
import { MAX_ALLY_COUNT, MIN_ALLY_COUNT, normalizeAllyCount } from '../game/rules';

interface AlliedSquadronModalProps {
  open: boolean;
  allyCount: number;
  gameMode: 'air' | 'naval';
  map: string;
  onChangeAllyCount: (count: number) => void;
  onConfirm: () => void;
}

const PRESETS = [0, 4, 8, 12, 20];

export const AlliedSquadronModal: React.FC<AlliedSquadronModalProps> = ({
  open,
  allyCount,
  gameMode,
  map,
  onChangeAllyCount,
  onConfirm,
}) => {
  const safeCount = normalizeAllyCount(allyCount);

  // Deterministic preview of representative international allied fighter aircraft
  const previewRoster = useMemo(() => {
    const count = Math.min(safeCount, 8);
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push(ALLY_AIRCRAFT_CATALOG[(i * 3) % ALLY_AIRCRAFT_CATALOG.length]);
    }
    return list;
  }, [safeCount]);

  // Formation positions for up to 20 allied wingmen around the center player lead jet
  const formationNodes = useMemo(() => {
    const nodes: Array<{ id: number; x: number; y: number }> = [];
    for (let i = 0; i < safeCount; i++) {
      const row = Math.floor(i / 2) + 1;
      const side = i % 2 === 0 ? -1 : 1;
      const x = 160 + side * (22 + row * 12.2);
      const y = 32 + row * 11.4;
      nodes.push({ id: i + 1, x, y });
    }
    return nodes;
  }, [safeCount]);

  if (!open) return null;

  const isMilitaryBase = gameMode === 'air' && map === 'base';
  const isNaval = gameMode === 'naval';

  return (
    <div
      data-testid="allied-squadron-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="allied-squadron-title"
    >
      <div className="tactical-panel rounded w-full max-w-2xl max-h-[92dvh] flex flex-col border-emerald-500/45 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-slate-800 bg-[#080c12]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-emerald-500/15 border border-emerald-400/60 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="allied-squadron-title"
                className="font-display text-sm sm:text-base font-bold tracking-[0.12em] sm:tracking-[0.14em] text-slate-50 uppercase truncate"
              >
                ALLIED SQUADRON COMMAND
              </h2>
              <p className="text-[10.5px] sm:text-[11px] text-slate-400 truncate">
                Deploy 0–20 independent AI allied fighter jets
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onConfirm}
            aria-label="Close Allied Squadron configuration"
            className="w-10 h-10 sm:w-auto sm:h-auto sm:p-1.5 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto tac-scroll p-4 sm:p-5 space-y-4">
          {/* Squadron Size Selector + Quick Presets */}
          <div className="bg-slate-950/85 border border-slate-800 rounded p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono-hud font-bold tracking-[0.15em] text-emerald-400 uppercase">
                  Active Allied Wingmen (0 – 20)
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {safeCount === 0
                    ? 'Solo sortie — zero allied fighter jets deployed'
                    : `${safeCount} randomized allied fighter ${safeCount === 1 ? 'jet' : 'jets'} operating independently across the theater`}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="ally-dec-btn"
                  disabled={safeCount <= MIN_ALLY_COUNT}
                  onClick={() => onChangeAllyCount(safeCount - 1)}
                  aria-label="Decrease allied fighter jets"
                  className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span
                  data-testid="ally-count-display"
                  className="min-w-[46px] sm:min-w-[54px] text-center font-mono-hud text-xl font-bold text-emerald-400"
                >
                  {safeCount}
                </span>
                <button
                  type="button"
                  data-testid="ally-inc-btn"
                  disabled={safeCount >= MAX_ALLY_COUNT}
                  onClick={() => onChangeAllyCount(safeCount + 1)}
                  aria-label="Increase allied fighter jets"
                  className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <input
              type="range"
              aria-label="Allied Squadron Size"
              data-testid="ally-count-slider"
              min={MIN_ALLY_COUNT}
              max={MAX_ALLY_COUNT}
              value={safeCount}
              onChange={(e) => onChangeAllyCount(Number(e.target.value))}
              className="w-full tac-slider"
            />

            <div className="grid grid-cols-5 gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  data-testid={`ally-preset-${p}`}
                  onClick={() => onChangeAllyCount(p)}
                  className={`min-h-[42px] sm:min-h-[38px] py-1.5 px-1 rounded-lg sm:rounded font-mono-hud text-[11px] sm:text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer ${
                    safeCount === p
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-900/75 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  <span className="sm:hidden">{p === 0 ? 'SOLO' : `${p}`}</span>
                  <span className="hidden sm:inline">{p === 0 ? 'SOLO (0)' : `${p} JETS`}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Visual Squadron Formation Preview */}
          <div className="bg-[#070b12] border border-slate-800 rounded p-3 sm:p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <span className="text-[10px] font-mono-hud font-bold tracking-[0.15em] text-slate-400 uppercase">
                Tactical Formation Preview
              </span>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-hud text-[9.5px] sm:text-[10px]">
                <span className="flex items-center gap-1.5 text-amber-300 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" aria-hidden="true" />
                  LEAD (YOU)
                </span>
                <span className="flex items-center gap-1.5 text-emerald-300 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-400 inline-block" aria-hidden="true" />
                  ALLY
                </span>
                <span className="flex items-center gap-1.5 text-red-300 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-red-500 inline-block" aria-hidden="true" />
                  HOSTILE
                </span>
              </div>
            </div>

            <div className="w-full h-36 bg-[#05080f] border border-slate-800/90 rounded overflow-hidden relative flex items-center justify-center">
              <svg
                viewBox="0 0 320 155"
                className="w-full h-full"
                aria-label={`Formation preview with player lead and ${safeCount} allied wingmen`}
              >
                {/* Tactical radar grid lines */}
                <line x1="160" y1="0" x2="160" y2="155" stroke="#1e293b" strokeWidth="0.8" strokeDasharray="3 3" />
                <line x1="0" y1="78" x2="320" y2="78" stroke="#1e293b" strokeWidth="0.8" strokeDasharray="3 3" />
                <circle cx="160" cy="78" r="56" fill="none" stroke="#1e293b" strokeWidth="0.8" />

                {/* Formation wing vectors */}
                {safeCount > 0 && (
                  <>
                    <line x1="160" y1="24" x2="26" y2="146" stroke="#10b981" strokeOpacity="0.22" strokeWidth="1" />
                    <line x1="160" y1="24" x2="294" y2="146" stroke="#10b981" strokeOpacity="0.22" strokeWidth="1" />
                  </>
                )}

                {/* Player Lead Fighter Jet */}
                <g transform="translate(160, 24)">
                  <path
                    d="M0 -10 L3.5 -2 L11 4 L11 6 L3 4 L2 10 L5 12 L0 10.5 L-5 12 L-2 10 L-3 4 L-11 6 L-11 4 L-3.5 -2 Z"
                    fill="#fbbf24"
                  />
                </g>

                {/* Allied Squadron Fighter Jets with Green HUD Circles */}
                {formationNodes.map((node) => (
                  <g key={node.id} transform={`translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})`}>
                    <circle cx="0" cy="0" r="7.5" fill="none" stroke="#34d399" strokeWidth="1.2" strokeOpacity="0.85" />
                    <path
                      d="M0 -5.5 L2 -1 L6 2.2 L6 3.4 L1.6 2.2 L1.1 5.5 L2.8 6.5 L0 5.6 L-2.8 6.5 L-1.1 5.5 L-1.6 2.2 L-6 3.4 L-6 2.2 L-2 -1 Z"
                      fill="#6ee7b7"
                    />
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Allied Squadron Composition & Rules of Engagement */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-slate-950/75 border border-slate-800 rounded p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-hud font-bold tracking-[0.14em] text-emerald-400 uppercase">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Squadron Armament &amp; ROE</span>
              </div>
              <ul className="text-[11px] text-slate-300 space-y-1 leading-snug">
                <li>• Continuous autocannons + homing missiles (10s per-jet cooldown)</li>
                <li>• 100% Friendly-Fire Protection (player &amp; allies immune)</li>
                <li>
                  •{' '}
                  {isMilitaryBase
                    ? 'Military Base ROE: Allies independently hunt enemy jets only (SAMs are yours to clear)'
                    : isNaval
                      ? 'Naval Strike ROE: Allies independently engage carrier jets, warships & carriers'
                      : 'Air Combat ROE: Allies spread out & independently hunt all hostile squadrons'}
                </li>
              </ul>
            </div>

            <div className="bg-slate-950/75 border border-slate-800 rounded p-3 space-y-1.5">
              <div className="text-[10px] font-mono-hud font-bold tracking-[0.14em] text-slate-400 uppercase">
                Randomized Allied Fleet Pool ({ALLY_AIRCRAFT_CATALOG.length} Types)
              </div>
              {safeCount === 0 ? (
                <p className="text-[11px] text-slate-500 leading-snug">
                  Increase squadron size above 0 to deploy randomized international allied fighter jets.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {previewRoster.map((jet, idx) => (
                    <span
                      key={`${jet.id}-${idx}`}
                      className="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 font-mono-hud text-[9.5px] text-emerald-200"
                    >
                      {jet.shortLabel}
                    </span>
                  ))}
                  {safeCount > previewRoster.length && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono-hud text-[9.5px] text-slate-300">
                      +{safeCount - previewRoster.length} MORE
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 sm:px-5 py-3 pb-safe border-t border-slate-800 bg-[#080c12]">
          <button
            type="button"
            data-testid="ally-reset-btn"
            onClick={() => onChangeAllyCount(0)}
            className="min-h-[42px] px-3.5 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-display text-xs font-semibold tracking-[0.12em] uppercase flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            data-testid="ally-confirm-btn"
            onClick={onConfirm}
            className="flex-1 sm:flex-initial min-h-[42px] px-4 sm:px-5 py-2 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-xs font-bold tracking-[0.12em] sm:tracking-[0.14em] uppercase flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Confirm ({safeCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
