import React, { useState } from 'react';
import {
  Check,
  Minus,
  Plus,
  Radar,
  RotateCcw,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  DEFAULT_DEFENCE_CONFIG,
  DEFENCE_SYSTEMS_CATALOG,
  DEFENCE_SYSTEM_IDS,
  type DefenceConfig,
  type DefenceSystemId,
} from '../game/types';
import {
  createZeroDefenceConfig,
  getTotalDefenceCount,
  normalizeDefenceConfig,
} from '../game/rules';

interface MilitaryDefenceConfigModalProps {
  open: boolean;
  config: DefenceConfig;
  onChange: (next: DefenceConfig) => void;
  onConfirm: () => void;
  onLaunchSortie: () => void;
}

export const MilitaryDefenceConfigModal: React.FC<MilitaryDefenceConfigModalProps> = ({
  open,
  config,
  onChange,
  onConfirm,
  onLaunchSortie,
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (!open) return null;

  const normalized = normalizeDefenceConfig(config);
  const totalActive = getTotalDefenceCount(normalized);

  const adjustQuantity = (id: DefenceSystemId, delta: number) => {
    const current = normalized[id] ?? 0;
    const nextQty = Math.max(0, Math.min(3, current + delta));
    if (nextQty === current) return;
    onChange({
      ...normalized,
      [id]: nextQty,
    });
  };

  const handleReset = () => {
    onChange(createZeroDefenceConfig());
  };

  const handleRestoreDefault = () => {
    onChange({ ...DEFAULT_DEFENCE_CONFIG });
  };

  return (
    <div
      data-testid="military-defence-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05080e]/88 p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="defence-config-title"
    >
      <div className="tactical-panel rounded w-full max-w-6xl max-h-[92dvh] flex flex-col border-slate-700/90 overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-6 py-3 sm:py-3.5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded bg-amber-500/15 border border-amber-400/60 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-mono-hud text-[9.5px] sm:text-[10px] text-amber-400 tracking-[0.14em] sm:tracking-[0.18em] uppercase font-bold truncate">
                Military Airbase · SAM Grid
              </div>
              <h2
                id="defence-config-title"
                className="font-display text-sm sm:text-xl font-bold tracking-[0.08em] sm:tracking-[0.12em] text-slate-50 uppercase leading-snug truncate"
              >
                Military Defence Configuration
              </h2>
            </div>
          </div>

          <div
            data-testid="defence-total-counter"
            className={`order-3 sm:order-2 w-full sm:w-auto px-3 py-1.5 rounded border font-mono-hud text-[11px] sm:text-xs font-bold flex items-center justify-center sm:justify-start gap-2 ${
              totalActive > 0
                ? 'bg-amber-950/75 border-amber-400/70 text-amber-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            <Radar className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">{totalActive} / 24 BATTERIES ACTIVE</span>
          </div>

          <button
            type="button"
            onClick={onConfirm}
            aria-label="Close Military Defence Configuration"
            className="order-2 sm:order-3 w-10 h-10 sm:w-auto sm:h-auto sm:p-2 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tactical Brief Strip */}
        <div className="px-3.5 sm:px-6 py-2 bg-slate-900/70 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-hud text-slate-300">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="sm:hidden text-[10.5px]">Deploy 0–3 batteries per SAM system.</span>
            <span className="hidden sm:inline">
              Deploy 0–3 active SAM batteries per air defence system around the airbase runways, hangars &amp; radar perimeter.
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              data-testid="defence-preset-default"
              onClick={handleRestoreDefault}
              className="min-h-[38px] sm:min-h-[32px] px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap cursor-pointer transition-colors"
            >
              Standard Grid
            </button>
            <button
              type="button"
              data-testid="defence-reset-btn"
              onClick={handleReset}
              className="min-h-[38px] sm:min-h-[32px] px-2.5 py-1 rounded bg-slate-900 hover:bg-red-950/70 border border-slate-700 hover:border-red-500/60 text-slate-300 hover:text-red-200 text-[10px] font-bold tracking-wider uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset All</span>
            </button>
          </div>
        </div>

        {/* Scrollable 8-System Grid */}
        <div className="flex-1 overflow-y-auto tac-scroll p-2.5 sm:p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {DEFENCE_SYSTEM_IDS.map((id) => {
              const spec = DEFENCE_SYSTEMS_CATALOG[id];
              const qty = normalized[id] ?? 0;
              const isActive = qty > 0;
              const imgFailed = failedImages[id];

              return (
                <article
                  key={id}
                  data-testid={`defence-card-${id}`}
                  className={`rounded border flex flex-row sm:flex-col overflow-hidden transition-colors ${
                    isActive
                      ? 'bg-slate-900/95 border-amber-400/80 shadow-[0_0_0_1px_rgba(245,158,11,0.2)]'
                      : 'bg-slate-950/85 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Realistic Reference Photograph */}
                  <div className="relative w-28 sm:w-full min-h-[112px] sm:min-h-0 sm:h-32 lg:h-26 shrink-0 bg-slate-950 overflow-hidden border-r sm:border-r-0 sm:border-b border-slate-800/90">
                    {!imgFailed ? (
                      <img
                        src={spec.imagePath}
                        alt={`${spec.name} (${spec.country})`}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [id]: true }))}
                        className={`w-full h-full object-cover transition-opacity duration-200 ${
                          isActive ? 'opacity-100' : 'opacity-70'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-400 font-mono-hud text-xs">
                        <Radar className="w-6 h-6 text-amber-400 mb-1" />
                        <span>{spec.shortName}</span>
                      </div>
                    )}

                    {/* Top-Left Country Tag */}
                    <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 px-1.5 sm:px-2 py-0.5 rounded-sm bg-[#070b12]/90 border border-slate-700/80 font-mono-hud text-[8.5px] sm:text-[9.5px] font-bold tracking-wider text-slate-200 uppercase">
                      {spec.country}
                    </div>

                    {/* Active Deployment Badge */}
                    <div
                      className={`absolute bottom-1.5 left-1.5 sm:bottom-auto sm:left-auto sm:top-2 sm:right-2 px-1.5 sm:px-2 py-0.5 rounded-sm font-mono-hud text-[8.5px] sm:text-[9.5px] font-bold tracking-wider uppercase border ${
                        isActive
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-[#070b12]/88 text-slate-400 border-slate-700'
                      }`}
                    >
                      {isActive ? `${qty} ACTIVE` : 'OFFLINE'}
                    </div>
                  </div>

                  {/* Specs & Controls */}
                  <div className="p-2 sm:p-2.5 flex-1 min-w-0 flex flex-col justify-between gap-1.5 sm:gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-xs sm:text-[13px] font-bold tracking-wide text-slate-50 leading-tight truncate">
                        {spec.name}
                      </h3>
                      <div className="font-mono-hud text-[9px] sm:text-[9.5px] text-amber-400/90 mt-0.5 truncate">
                        {spec.role}
                      </div>
                      <p className="hidden sm:line-clamp-2 text-[10.5px] text-slate-400 mt-1 leading-snug">
                        {spec.description}
                      </p>
                    </div>

                    <div className="space-y-1.5 sm:space-y-2 pt-1 sm:pt-1.5 border-t border-slate-800/80">
                      <div className="grid grid-cols-3 gap-1 font-mono-hud text-[8.5px] sm:text-[9px] text-center bg-slate-950/75 rounded py-1 px-1 border border-slate-800/80">
                        <div>
                          <div className="text-slate-500">RANGE</div>
                          <div className="text-slate-200 font-bold">{spec.rangeM}M</div>
                        </div>
                        <div>
                          <div className="text-slate-500">RELOAD</div>
                          <div className="text-slate-200 font-bold">{spec.cooldownSec}S</div>
                        </div>
                        <div>
                          <div className="text-slate-500">SALVO</div>
                          <div className="text-amber-300 font-bold">{spec.salvoSize}x</div>
                        </div>
                      </div>

                      {/* Independent Quantity Control (0..3) */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-hud text-[9.5px] sm:text-[10px] text-slate-400 uppercase tracking-wider">
                          Qty
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`defence-dec-${id}`}
                            aria-label={`Decrease ${spec.name} quantity`}
                            disabled={qty <= 0}
                            onClick={() => adjustQuantity(id, -1)}
                            className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <span
                            data-testid={`defence-qty-${id}`}
                            className={`w-7 sm:w-8 text-center font-mono-hud text-sm font-bold ${
                              isActive ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            {qty}
                          </span>

                          <button
                            type="button"
                            data-testid={`defence-inc-${id}`}
                            aria-label={`Increase ${spec.name} quantity`}
                            disabled={qty >= 3}
                            onClick={() => adjustQuantity(id, 1)}
                            className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg sm:rounded bg-slate-900 hover:bg-amber-950/80 disabled:opacity-35 disabled:cursor-not-allowed border border-slate-700 hover:border-amber-400/70 text-slate-100 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-3.5 pb-safe border-t border-slate-800 bg-slate-950/90 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="hidden sm:block font-mono-hud text-[11px] text-slate-400">
            {totalActive === 0
              ? 'Air defence perimeter offline — enemy fighter squadrons only.'
              : `${totalActive} active ground-based SAM ${totalActive === 1 ? 'installation' : 'installations'} armed for interception.`}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              data-testid="defence-confirm-btn"
              onClick={onConfirm}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 sm:px-5 py-2.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-display text-xs sm:text-sm font-bold tracking-[0.1em] sm:tracking-[0.12em] uppercase flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Confirm</span>
            </button>

            <button
              type="button"
              data-testid="defence-launch-btn"
              onClick={onLaunchSortie}
              className="flex-[1.35] sm:flex-initial min-h-[44px] px-4 sm:px-6 py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xs sm:text-sm font-bold tracking-[0.1em] sm:tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer transition-colors shadow-lg"
            >
              <span className="sm:hidden">Launch Base</span>
              <span className="hidden sm:inline">Launch Military Base</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
