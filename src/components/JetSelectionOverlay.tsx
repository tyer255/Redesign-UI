import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Gauge,
  Moon,
  Palette,
  Plane,
  Radar,
  Shield,
  Star,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { getAircraftStarRating } from '../game/progression';
import {
  AIRCRAFT_CATALOG,
  AIRCRAFT_IDS,
  STANDARD_SKIN_KEYS,
  getSkinPalette,
  type AircraftId,
  type GameConfig,
  type NationalFlagId,
  type SkinKey,
  type TimeOfDay,
} from '../game/types';
import { useViewportLayout } from './useViewportLayout';

type FleetFilter = 'all' | 'stealth' | 'heavy' | 'delta' | 'light';
type MobileGarageTab = 'fleet' | 'skins' | 'specs';

const FLEET_FILTERS: Array<{ id: FleetFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'stealth', label: '5th-Gen' },
  { id: 'heavy', label: 'Twin' },
  { id: 'delta', label: 'Delta' },
  { id: 'light', label: 'Agile' },
];

const JET_FILTER_GROUPS: Record<AircraftId, FleetFilter[]> = {
  su30: ['heavy'],
  su57: ['stealth', 'heavy'],
  f35: ['stealth'],
  f22: ['stealth', 'heavy'],
  j20: ['stealth', 'delta', 'heavy'],
  a10: ['heavy'],
  mig35: ['heavy', 'light'],
  rafale: ['delta', 'heavy'],
  tejas: ['delta', 'light'],
  su35: ['heavy'],
  f15ex: ['heavy'],
  kaan: ['stealth', 'heavy'],
  gripen: ['delta', 'light'],
  f16: ['light'],
  typhoon: ['delta', 'heavy'],
  j10: ['delta', 'light'],
};

const EU_STAR_POINTS = Array.from({ length: 12 }, (_, idx) => {
  const ang = -Math.PI / 2 + (idx / 12) * Math.PI * 2;
  return { cx: 18 + Math.cos(ang) * 7.4, cy: 12 + Math.sin(ang) * 7.4 };
});

const NationalFlagBadge: React.FC<{ flagId?: NationalFlagId; compact?: boolean }> = ({
  flagId,
  compact = false,
}) => {
  const cls = compact
    ? 'w-5 h-3.5 rounded-[2px] border border-slate-600/80 shrink-0'
    : 'w-9 h-6 rounded-xs border border-slate-600/80 shrink-0';

  if (flagId === 'india') {
    return (
      <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
        <rect width="36" height="8" y="0" fill="#FF9933" />
        <rect width="36" height="8" y="8" fill="#FFFFFF" />
        <rect width="36" height="8" y="16" fill="#138808" />
        <circle cx="18" cy="12" r="3.1" fill="none" stroke="#000080" strokeWidth="0.9" />
        <circle cx="18" cy="12" r="0.8" fill="#000080" />
      </svg>
    );
  }
  if (flagId === 'russia') {
    return (
      <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
        <rect width="36" height="8" y="0" fill="#FFFFFF" />
        <rect width="36" height="8" y="8" fill="#0039A6" />
        <rect width="36" height="8" y="16" fill="#D52B1E" />
      </svg>
    );
  }
  if (flagId === 'france') {
    return (
      <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
        <rect width="12" height="24" x="0" fill="#002395" />
        <rect width="12" height="24" x="12" fill="#FFFFFF" />
        <rect width="12" height="24" x="24" fill="#ED2939" />
      </svg>
    );
  }
  if (flagId === 'turkey') {
    return (
      <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
        <rect width="36" height="24" fill="#E30A17" />
        <circle cx="15" cy="12" r="6" fill="#FFFFFF" />
        <circle cx="16.7" cy="12" r="4.8" fill="#E30A17" />
        <polygon
          points="21.5,12 24.4,13 22.6,10.5 22.6,13.5 24.4,11"
          fill="#FFFFFF"
        />
      </svg>
    );
  }
  if (flagId === 'sweden') {
    return (
      <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
        <rect width="36" height="24" fill="#005293" />
        <rect width="36" height="4.8" y="9.6" fill="#FECD00" />
        <rect width="4.8" height="24" x="11" fill="#FECD00" />
      </svg>
    );
  }
  if (flagId === 'eu') {
    return (
      <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
        <rect width="36" height="24" fill="#003399" />
        {EU_STAR_POINTS.map((pt, idx) => (
          <circle key={idx} cx={pt.cx} cy={pt.cy} r="1.05" fill="#FFCC00" />
        ))}
      </svg>
    );
  }
  if (flagId === 'china') {
    return (
      <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
        <rect width="36" height="24" fill="#DE2910" />
        <polygon points="7,3.5 8,6.6 11.2,6.6 8.6,8.5 9.6,11.5 7,9.6 4.4,11.5 5.4,8.5 2.8,6.6 6,6.6" fill="#FFDE00" />
        <circle cx="13.5" cy="4" r="1" fill="#FFDE00" />
        <circle cx="15.5" cy="6.6" r="1" fill="#FFDE00" />
        <circle cx="15.2" cy="9.8" r="1" fill="#FFDE00" />
        <circle cx="13" cy="11.8" r="1" fill="#FFDE00" />
      </svg>
    );
  }
  // USA
  return (
    <svg viewBox="0 0 36 24" className={cls} aria-hidden="true">
      <rect width="36" height="24" fill="#FFFFFF" />
      {[0, 3.7, 7.4, 11.1, 14.8, 18.5, 22.2].map((y) => (
        <rect key={y} width="36" height="1.9" y={y} fill="#B22234" />
      ))}
      <rect width="15" height="12.5" fill="#3C3B6E" />
      <circle cx="3.5" cy="3.2" r="0.9" fill="#FFFFFF" />
      <circle cx="7.5" cy="3.2" r="0.9" fill="#FFFFFF" />
      <circle cx="11.5" cy="3.2" r="0.9" fill="#FFFFFF" />
      <circle cx="5.5" cy="6.3" r="0.9" fill="#FFFFFF" />
      <circle cx="9.5" cy="6.3" r="0.9" fill="#FFFFFF" />
      <circle cx="3.5" cy="9.4" r="0.9" fill="#FFFFFF" />
      <circle cx="7.5" cy="9.4" r="0.9" fill="#FFFFFF" />
      <circle cx="11.5" cy="9.4" r="0.9" fill="#FFFFFF" />
    </svg>
  );
};

interface JetSelectionOverlayProps {
  config: GameConfig;
  onSelectAircraft: (aircraft: AircraftId) => void;
  onSelectSkin: (skin: SkinKey) => void;
  onToggleTimeOfDay: (timeOfDay: TimeOfDay) => void;
  onBackToHub: () => void;
  onLaunchMission: () => void;
}

interface StatBarProps {
  label: string;
  value: number;
  colorClass: string;
}

const StatBar: React.FC<StatBarProps> = ({ label, value, colorClass }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[10px] font-mono-hud tabular-nums">
      <span className="text-slate-400 uppercase tracking-wider">{label}</span>
      <span className="text-slate-100 font-bold">{value}</span>
    </div>
    <div className="w-full h-1.5 bg-slate-950 border border-slate-800 rounded-xs overflow-hidden">
      <div
        className={`h-full transition-all duration-300 ${colorClass}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  </div>
);

export const JetSelectionOverlay: React.FC<JetSelectionOverlayProps> = ({
  config,
  onSelectAircraft,
  onSelectSkin,
  onToggleTimeOfDay,
  onBackToHub,
  onLaunchMission,
}) => {
  const layoutMode = useViewportLayout();
  const [fleetFilter, setFleetFilter] = useState<FleetFilter>('all');
  const [mobileTab, setMobileTab] = useState<MobileGarageTab>('fleet');
  const [landscapeSideTab, setLandscapeSideTab] = useState<'none' | 'skins' | 'specs'>('none');
  const [sheetCollapsed, setSheetCollapsed] = useState(false);

  const activeJet = AIRCRAFT_CATALOG[config.aircraft] ?? AIRCRAFT_CATALOG.su30;
  const activeSkin = getSkinPalette(config.aircraft, config.skin);
  const natPalette = getSkinPalette(config.aircraft, 'national');
  const isNatSelected = config.skin === 'national';
  const totalSkins = AIRCRAFT_IDS.length * 5;
  const activeStars = getAircraftStarRating(config.aircraft);

  const filteredAircraftIds = useMemo(() => {
    if (fleetFilter === 'all') return AIRCRAFT_IDS;
    return AIRCRAFT_IDS.filter((id) => JET_FILTER_GROUPS[id]?.includes(fleetFilter));
  }, [fleetFilter]);

  const activeIndexInFleet = Math.max(0, AIRCRAFT_IDS.indexOf(config.aircraft)) + 1;

  const handleSelectFilter = (nextFilter: FleetFilter) => {
    setFleetFilter(nextFilter);
    if (nextFilter !== 'all') {
      const matching = AIRCRAFT_IDS.filter((id) => JET_FILTER_GROUPS[id]?.includes(nextFilter));
      if (matching.length > 0 && !matching.includes(config.aircraft)) {
        onSelectAircraft(matching[0]);
      }
    }
  };

  const stepAircraft = (dir: -1 | 1) => {
    const list = filteredAircraftIds.length > 0 ? filteredAircraftIds : AIRCRAFT_IDS;
    const idx = list.indexOf(config.aircraft);
    const nextIdx = idx === -1 ? 0 : (idx + dir + list.length) % list.length;
    onSelectAircraft(list[nextIdx]);
  };

  // Shared Mobile Tab Content (used cleanly in both Portrait bottom sheet and Landscape side drawer)
  const renderMobileGarageTabs = (compactLandscape: boolean) => (
    <>
      {/* 3-Tab Segmented Switcher */}
      <div
        role="tablist"
        aria-label="Garage Sections"
        className="grid grid-cols-3 gap-1 p-1.5 bg-[#070b11] border-b border-slate-800/90 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'fleet'}
          data-testid="garage-tab-fleet"
          onClick={() => setMobileTab('fleet')}
          className={`${compactLandscape ? 'min-h-[38px]' : 'min-h-[42px]'} px-1.5 rounded-lg font-display text-[11px] sm:text-xs font-bold tracking-[0.06em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            mobileTab === 'fleet'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/75'
              : 'text-slate-400 border border-transparent active:bg-slate-900'
          }`}
        >
          <Plane className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Fleet</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'skins'}
          data-testid="garage-tab-skins"
          onClick={() => setMobileTab('skins')}
          className={`${compactLandscape ? 'min-h-[38px]' : 'min-h-[42px]'} px-1.5 rounded-lg font-display text-[11px] sm:text-xs font-bold tracking-[0.06em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            mobileTab === 'skins'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/75'
              : 'text-slate-400 border border-transparent active:bg-slate-900'
          }`}
        >
          <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Skins</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'specs'}
          data-testid="garage-tab-specs"
          onClick={() => setMobileTab('specs')}
          className={`${compactLandscape ? 'min-h-[38px]' : 'min-h-[42px]'} px-1.5 rounded-lg font-display text-[11px] sm:text-xs font-bold tracking-[0.06em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            mobileTab === 'specs'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/75'
              : 'text-slate-400 border border-transparent active:bg-slate-900'
          }`}
        >
          <Gauge className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Specs</span>
        </button>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto tac-scroll p-2.5 sm:p-3 min-h-0">
        {mobileTab === 'fleet' && (
          <div className="space-y-2.5">
            {/* Ergonomic Class Filter Strip */}
            <div
              role="tablist"
              aria-label="Filter Aircraft by Class"
              className="flex overflow-x-auto tac-scroll-x gap-1.5 pb-0.5 sm:grid sm:grid-cols-5 sm:gap-1.5 sm:pb-0"
            >
              {FLEET_FILTERS.map((f) => {
                const active = fleetFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`fleet-filter-${f.id}`}
                    onClick={() => setFleetFilter(f.id)}
                    className={`min-h-[38px] px-3 sm:px-1.5 rounded-lg text-[11px] font-mono-hud font-semibold transition-colors cursor-pointer shrink-0 sm:shrink whitespace-nowrap ${
                      active
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/75'
                        : 'bg-slate-950/85 text-slate-400 border border-slate-800 active:bg-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {/* Clean Collision-Free Fleet Roster */}
            <div className={`grid ${compactLandscape ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'} gap-2`}>
              {filteredAircraftIds.map((id) => {
                const jet = AIRCRAFT_CATALOG[id];
                const isSelected = config.aircraft === id;
                const natSkin = jet.skins.national;
                const previewSkin = getSkinPalette(id, config.skin);
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`jet-card-${id}`}
                    onClick={() => onSelectAircraft(id)}
                    className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-slate-800/95 border-amber-400 ring-1 ring-amber-400/40'
                        : 'bg-slate-950/85 border-slate-800/95 active:bg-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <NationalFlagBadge flagId={natSkin.flagId} compact />
                          <span className="font-display text-[13px] font-bold tracking-wide text-slate-50 truncate">
                            {jet.designation}
                          </span>
                        </div>
                        {isSelected && (
                          <Check className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                        {natSkin.countryLabel} · {jet.role}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 font-mono-hud text-[10px] text-slate-300 tabular-nums">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs border shrink-0"
                          style={{
                            backgroundColor: previewSkin.swatchPrimary,
                            borderColor: previewSkin.swatchAccent,
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-slate-300">SPD {jet.stats.speed}</span>
                      </span>
                      <span className="text-amber-300/90 shrink-0">AGI {jet.stats.agility}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {mobileTab === 'skins' && (
          <div className="space-y-3">
            {/* Featured National Special Edition Flag Livery */}
            <div data-testid="national-special-section" className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono-hud uppercase">
                <span className="font-bold tracking-[0.12em] text-amber-400">National Special Edition</span>
                <span className="text-slate-400 truncate">{natPalette.countryLabel ?? activeJet.origin}</span>
              </div>
              <button
                type="button"
                data-testid="skin-btn-national"
                onClick={() => onSelectSkin('national')}
                className={`w-full min-h-[62px] p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isNatSelected
                    ? 'bg-amber-950/55 border-amber-400 text-white ring-1 ring-amber-400/45'
                    : 'bg-slate-950/85 border-slate-700/90 text-slate-200 active:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <NationalFlagBadge flagId={natPalette.flagId} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold tracking-wider text-slate-50 truncate">
                        {natPalette.name}
                      </span>
                      {isNatSelected && (
                        <span className="text-[10px] font-mono-hud font-bold text-amber-300 shrink-0">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                      {natPalette.countryLabel} · Ceremonial Flag Livery
                    </div>
                  </div>
                </div>
              </button>
            </div>

            {/* Standard Tactical Liveries (4) */}
            <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
              <div className="text-[10px] font-mono-hud font-bold tracking-[0.12em] text-slate-400 uppercase">
                Tactical Liveries (4)
              </div>
              <div className={`grid ${compactLandscape ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                {STANDARD_SKIN_KEYS.map((skinKey) => {
                  const palette = getSkinPalette(config.aircraft, skinKey);
                  const selected = config.skin === skinKey;
                  return (
                    <button
                      key={skinKey}
                      type="button"
                      data-testid={`skin-btn-${skinKey}`}
                      onClick={() => onSelectSkin(skinKey)}
                      className={`min-h-[56px] p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-slate-800 border-amber-400 text-white ring-1 ring-amber-400/35'
                          : 'bg-slate-950/85 border-slate-800 text-slate-300 active:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-6 h-6 rounded-md border shrink-0 overflow-hidden flex flex-col"
                          style={{ borderColor: palette.swatchAccent }}
                          aria-hidden="true"
                        >
                          <span className="flex-1 w-full" style={{ backgroundColor: palette.swatchPrimary }} />
                          <span className="h-2 w-full" style={{ backgroundColor: palette.swatchAccent }} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-semibold leading-tight truncate">{palette.name}</div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">{palette.category}</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {mobileTab === 'specs' && (
          <div className="space-y-3">
            <div>
              <div className="text-[10.5px] font-mono-hud text-amber-400 font-bold tracking-[0.1em] uppercase">
                {activeJet.origin} · {activeJet.role}
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mt-1">{activeJet.tagline}</p>
            </div>

            <div className={`grid ${compactLandscape ? 'grid-cols-1' : 'grid-cols-2'} gap-x-3.5 gap-y-2.5`}>
              <StatBar label="Top Speed" value={activeJet.stats.speed} colorClass="bg-sky-400" />
              <StatBar label="Agility" value={activeJet.stats.agility} colorClass="bg-amber-400" />
              <StatBar label="Maneuverability" value={activeJet.stats.maneuverability} colorClass="bg-emerald-400" />
              <StatBar label="Durability" value={activeJet.stats.durability} colorClass="bg-orange-400" />
            </div>

            <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3 font-mono-hud text-[10.5px] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                  <Crosshair className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>PRIMARY GUN</span>
                </span>
                <span className="text-slate-100 font-bold text-right truncate">{activeJet.handling.cannonLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>AIRFRAME</span>
                </span>
                <span className="text-slate-100 font-bold text-right tabular-nums">
                  {activeJet.handling.maxHp} HP · {activeJet.handling.hasAfterburner ? 'AFTERBURNER' : 'TURBOFAN'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                  <Radar className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  <span>AVIONICS</span>
                </span>
                <span className="text-slate-200 text-right truncate">{activeJet.handling.radarLabel}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pinned Thumb-Zone Action Bar */}
      <div className="grid grid-cols-2 gap-2 px-3 pt-2.5 pb-safe border-t border-slate-800 bg-[#070b11] shrink-0">
        <button
          type="button"
          data-testid="confirm-jet-select-btn"
          onClick={onBackToHub}
          className="min-h-[46px] px-3 rounded-xl bg-slate-800 active:bg-slate-700 border border-slate-600/90 text-slate-100 font-display text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>Select Jet</span>
        </button>
        <button
          type="button"
          data-testid="jet-select-launch-btn"
          onClick={onLaunchMission}
          className="min-h-[46px] px-3 rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-display text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-lg"
        >
          <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Fly Now</span>
        </button>
      </div>
    </>
  );

  // =========================================================================
  // MOBILE LANDSCAPE: FULL-STAGE 3D TURNTABLE + MILITARY TOP HUD +
  // UNIFIED BOTTOM DOCK (SWITCHES CLEANLY BETWEEN 16 JETS, 5 SKINS & SPECS)
  // =========================================================================
  if (layoutMode === 'mobile_landscape') {
    const activeDockMode: 'fleet' | 'skins' | 'specs' =
      landscapeSideTab === 'skins'
        ? 'skins'
        : landscapeSideTab === 'specs'
          ? 'specs'
          : 'fleet';

    const handleToggleLandscapeTab = (tab: 'skins' | 'specs') => {
      setLandscapeSideTab((prev) => (prev === tab ? 'none' : tab));
    };

    return (
      <div
        data-testid="jet-selection-screen"
        className="landscape-screen-grid fixed inset-0 z-30 pointer-events-none overflow-hidden"
      >
        {/* Subtle Top & Bottom Cinematic Edge Framing (keeps center 3D turntable 100% crisp) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-16 bg-gradient-to-b from-[#060a12]/80 via-[#060a12]/25 to-transparent -z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#05080f]/95 via-[#05080f]/55 to-transparent -z-10"
        />

        {/* =====================================================================
            ROW 1: TOP MILITARY-AVIATION HUD BAR (3-Column Responsive CSS Grid)
           ===================================================================== */}
        <header className="pointer-events-auto hud-top-bar w-full pt-safe pl-safe pr-safe">
          <div className="hud-top-grid h-10 px-2">
            {/* Grid Col 1: Back to Hub + Equipped Aircraft Identity & Active Skin Badge */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-testid="jet-select-back-btn"
                onClick={onBackToHub}
                aria-label="Back to Hub"
                className="game-chamfer-sm game-btn-teal h-7 px-2.5 font-display italic text-[11px] font-bold tracking-[0.12em] uppercase flex items-center gap-1 cursor-pointer shrink-0 active:translate-y-0.5 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>HUB</span>
              </button>

              <div className="flex items-center gap-2 min-w-0 pl-2 border-l border-cyan-500/35">
                <NationalFlagBadge flagId={activeJet.skins.national.flagId} compact />
                <div className="min-w-0 leading-none">
                  <div className="flex items-center gap-1.5">
                    <h1
                      data-testid="selected-jet-title"
                      className="font-display italic text-xs font-bold tracking-[0.08em] text-white uppercase truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
                    >
                      {activeJet.name}
                    </h1>
                    <div className="hidden min-[600px]:flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map((idx) => (
                        <Star
                          key={idx}
                          className={`w-2.5 h-2.5 ${
                            idx <= activeStars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 font-mono-hud text-[8.5px] text-slate-300 truncate">
                    <span
                      className="w-2 h-2 rounded-[1px] border shrink-0"
                      style={{
                        backgroundColor: activeSkin.swatchPrimary,
                        borderColor: activeSkin.swatchAccent,
                      }}
                      aria-hidden="true"
                    />
                    <span data-testid="selected-skin-name" className="text-amber-300 font-semibold truncate">
                      {activeSkin.name}
                    </span>
                    <span className="text-slate-500" aria-hidden="true">·</span>
                    <span className="text-cyan-300 shrink-0 tabular-nums font-bold">
                      {activeIndexInFleet}/{AIRCRAFT_IDS.length}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Grid Col 2: Day / Night Hangar Lighting Switcher */}
            <div className="game-chamfer-sm grid grid-cols-2 items-center bg-slate-950/95 border border-cyan-500/40 p-0.5 shadow-[inset_0_1px_4px_rgba(0,0,0,0.8)]">
              <button
                type="button"
                data-testid="hangar-day-btn"
                aria-label="Day Lighting"
                onClick={() => onToggleTimeOfDay('day')}
                className={`game-chamfer-sm h-6 px-2 text-[9.5px] font-display italic font-bold tracking-wider flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition ${
                  config.timeOfDay === 'day'
                    ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 shadow-[0_0_8px_rgba(245,158,11,0.4)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="w-3 h-3" aria-hidden="true" />
                <span>DAY</span>
              </button>
              <button
                type="button"
                data-testid="hangar-night-btn"
                aria-label="Night Lighting"
                onClick={() => onToggleTimeOfDay('night')}
                className={`game-chamfer-sm h-6 px-2 text-[9.5px] font-display italic font-bold tracking-wider flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition ${
                  config.timeOfDay === 'night'
                    ? 'bg-gradient-to-b from-sky-400 to-sky-600 text-slate-950 shadow-[0_0_8px_rgba(56,189,248,0.4)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Moon className="w-3 h-3" aria-hidden="true" />
                <span>NIGHT</span>
              </button>
            </div>

            {/* Grid Col 3: Angled Military Action CTAs (EQUIP & FLY NOW) */}
            <div className="grid grid-cols-2 items-center gap-1.5">
              <button
                type="button"
                data-testid="confirm-jet-select-btn"
                onClick={onBackToHub}
                className="nav-trap-mid-left game-btn-teal h-7 px-3.5 font-display italic text-[10.5px] font-bold tracking-[0.12em] uppercase flex items-center justify-center gap-1 cursor-pointer active:translate-y-0.5 transition whitespace-nowrap"
              >
                <Check className="w-3 h-3 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>EQUIP</span>
              </button>

              <button
                type="button"
                data-testid="jet-select-launch-btn"
                onClick={onLaunchMission}
                className="nav-trap-right game-btn-gold h-7 px-3.5 font-display italic text-[11px] font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-1 cursor-pointer active:translate-y-0.5 transition whitespace-nowrap"
              >
                <Zap className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                <span>FLY NOW</span>
              </button>
            </div>
          </div>
        </header>

        {/* =====================================================================
            ROW 2: MIDDLE 3D STAGE (2-Column Non-Overlapping Perimeter CSS Grid)
           ===================================================================== */}
        <div className="garage-stage-grid relative min-h-0 pl-safe pr-safe pt-0.5">
          {/* Grid Cell 1: Compact Top-Left Telemetry Badge */}
          <div className="pointer-events-none justify-self-start px-2.5 py-1 rounded-xs bg-slate-950/75 border-l-2 border-cyan-400/80 border-y border-r border-slate-700/60 shadow-[0_4px_12px_rgba(0,0,0,0.45)] max-w-full">
            <div className="flex items-center gap-2 font-mono-hud text-[8.5px] uppercase tracking-wider truncate">
              <span className="text-cyan-300 font-bold">{activeJet.origin}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-200 truncate">{activeJet.role}</span>
            </div>
            <div className="flex items-center gap-2.5 mt-0.5 font-mono-hud text-[9px] tabular-nums">
              <span className="text-sky-300">SPD {activeJet.stats.speed}</span>
              <span className="text-amber-300">AGI {activeJet.stats.agility}</span>
              <span className="text-emerald-300">HP {activeJet.handling.maxHp}</span>
            </div>
          </div>

          {/* Grid Cell 2: Compact Top-Right 360° Turntable Hint */}
          <div className="hidden min-[560px]:flex pointer-events-none justify-self-end items-center gap-1.5 px-2.5 py-1 rounded-xs bg-slate-950/70 border-r-2 border-amber-400/75 border-y border-l border-slate-700/50">
            <span className="font-mono-hud text-[8.5px] tracking-[0.16em] text-amber-300/95 uppercase whitespace-nowrap">
              DRAG 360° TO INSPECT
            </span>
          </div>
        </div>

        {/* =====================================================================
            ROW 3: UNIFIED BOTTOM MILITARY DOCK (2-Row Responsive CSS Grid)
            Row 3A: Primary Mode Switcher (JETS 16 | SKINS 5 | SPECS) + Contextual Filters
            Row 3B: Responsive CSS Grid Track (16 Jets OR 5 Skins OR 7-Col Specs Deck)
           ===================================================================== */}
        <section
          aria-label="Aircraft Garage Controls"
          className="pointer-events-auto w-full pb-safe pl-safe pr-safe"
        >
          <div className="garage-dock-grid bg-gradient-to-t from-[#04070d]/98 via-[#08101c]/96 to-[#0d1828]/94 border-t-2 border-cyan-400/55 px-2 pt-1.5 pb-1.5 shadow-[0_-10px_24px_rgba(0,0,0,0.82)]">
            {/* Dock Grid Row 1: Mode Switcher Tabs (Left Track) + Context Bar / Class Filters (Right Track) */}
            <div className="garage-dock-header-grid">
              {/* Primary 3-Tab Garage Mode Switcher Grid */}
              <div className="grid grid-flow-col auto-cols-max items-center gap-1" role="tablist" aria-label="Garage Mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDockMode === 'fleet'}
                  data-testid="garage-tab-fleet"
                  onClick={() => setLandscapeSideTab('none')}
                  className={`game-chamfer-sm h-6 px-2.5 font-display italic text-[10px] font-bold uppercase tracking-[0.1em] flex items-center gap-1 transition cursor-pointer whitespace-nowrap active:translate-y-0.5 ${
                    activeDockMode === 'fleet'
                      ? 'game-btn-gold'
                      : 'game-btn-teal opacity-90 hover:opacity-100'
                  }`}
                >
                  <Plane className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>JETS ({AIRCRAFT_IDS.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDockMode === 'skins'}
                  data-testid="garage-tab-skins"
                  onClick={() => handleToggleLandscapeTab('skins')}
                  className={`game-chamfer-sm h-6 px-2.5 font-display italic text-[10px] font-bold uppercase tracking-[0.1em] flex items-center gap-1 transition cursor-pointer whitespace-nowrap active:translate-y-0.5 ${
                    activeDockMode === 'skins'
                      ? 'game-btn-gold'
                      : 'game-btn-teal opacity-90 hover:opacity-100'
                  }`}
                >
                  <Palette className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>SKINS (5)</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDockMode === 'specs'}
                  data-testid="garage-tab-specs"
                  onClick={() => handleToggleLandscapeTab('specs')}
                  className={`game-chamfer-sm h-6 px-2.5 font-display italic text-[10px] font-bold uppercase tracking-[0.1em] flex items-center gap-1 transition cursor-pointer whitespace-nowrap active:translate-y-0.5 ${
                    activeDockMode === 'specs'
                      ? 'game-btn-gold'
                      : 'game-btn-teal opacity-90 hover:opacity-100'
                  }`}
                >
                  <Gauge className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>SPECS</span>
                </button>
              </div>

              {/* Right Context Controls: Class Filters in JETS mode, Livery Info in SKINS mode, Tagline in SPECS mode */}
              {activeDockMode === 'fleet' ? (
                <div
                  role="tablist"
                  aria-label="Filter Aircraft by Class"
                  className="justify-self-end grid grid-flow-col auto-cols-max items-center gap-1 overflow-x-auto tac-scroll-x max-w-full"
                >
                  {FLEET_FILTERS.map((f) => {
                    const active = fleetFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`fleet-filter-${f.id}`}
                        onClick={() => handleSelectFilter(f.id)}
                        className={`game-chamfer-sm h-6 px-2.5 font-mono-hud text-[9.5px] font-bold uppercase tracking-wider transition cursor-pointer whitespace-nowrap active:translate-y-0.5 ${
                          active
                            ? 'bg-cyan-400 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.4)]'
                            : 'bg-slate-900/95 text-slate-300 border border-slate-700/80 hover:border-cyan-400/60'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="justify-self-end flex items-center gap-2 min-w-0 max-w-full">
                  <span className="hidden sm:inline font-mono-hud text-[9.5px] text-amber-300 uppercase tracking-wider truncate">
                    {activeDockMode === 'skins'
                      ? `${activeJet.designation} LIVERY BAY · TAP ANY LIVERY TO EQUIP`
                      : `${activeJet.name} · ${activeJet.tagline}`}
                  </span>
                  <button
                    type="button"
                    data-testid="close-garage-side-panel-btn"
                    onClick={() => setLandscapeSideTab('none')}
                    className="game-chamfer-sm game-btn-teal h-6 px-2.5 font-display italic text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3 text-amber-300" aria-hidden="true" />
                    <span>ALL JETS</span>
                  </button>
                </div>
              )}
            </div>

            {/* Dock Grid Row 2: Active Mode Content Strip (Responsive CSS Grid Tracks) */}
            {activeDockMode === 'fleet' && (
              <div className="garage-carousel-grid">
                <button
                  type="button"
                  aria-label="Previous aircraft"
                  onClick={() => stepAircraft(-1)}
                  className="game-chamfer-sm game-btn-teal w-8 h-[52px] flex items-center justify-center cursor-pointer active:translate-y-0.5"
                >
                  <ChevronLeft className="w-4 h-4 text-cyan-200" aria-hidden="true" />
                </button>

                <div
                  data-testid="landscape-jet-carousel"
                  className="garage-fleet-track-grid overflow-x-auto tac-scroll-x py-0.5"
                >
                  {filteredAircraftIds.map((id) => {
                    const jet = AIRCRAFT_CATALOG[id];
                    const isSelected = config.aircraft === id;
                    const natSkin = jet.skins.national;
                    const previewSkin = getSkinPalette(id, config.skin);
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`jet-card-${id}`}
                        onClick={() => onSelectAircraft(id)}
                        className={`game-chamfer-card group relative h-[52px] w-full px-2.5 py-1.5 text-left transition grid grid-rows-[auto_auto] content-between cursor-pointer active:translate-y-0.5 ${
                          isSelected
                            ? 'bg-gradient-to-b from-amber-500/35 via-[#132034] to-[#09101b] border-2 border-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.35)]'
                            : 'game-tile-btn'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <NationalFlagBadge flagId={natSkin.flagId} compact />
                            <span
                              className={`font-display italic text-xs font-bold tracking-wider uppercase truncate ${
                                isSelected ? 'text-amber-300' : 'text-white group-hover:text-cyan-200'
                              }`}
                            >
                              {jet.designation}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1 font-mono-hud text-[9px] tabular-nums pt-0.5 border-t border-slate-700/60">
                          <span className="flex items-center gap-1 text-slate-200 truncate">
                            <span
                              className="w-2 h-2 rounded-[1px] border shrink-0"
                              style={{
                                backgroundColor: previewSkin.swatchPrimary,
                                borderColor: previewSkin.swatchAccent,
                              }}
                              aria-hidden="true"
                            />
                            <span>SPD {jet.stats.speed}</span>
                          </span>
                          <span className="text-amber-300 font-bold shrink-0">AGI {jet.stats.agility}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Next aircraft"
                  onClick={() => stepAircraft(1)}
                  className="game-chamfer-sm game-btn-teal w-8 h-[52px] flex items-center justify-center cursor-pointer active:translate-y-0.5"
                >
                  <ChevronRight className="w-4 h-4 text-cyan-200" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* SKINS MODE: Responsive 5-Column CSS Grid Livery Strip */}
            {activeDockMode === 'skins' && (
              <div
                data-testid="garage-side-panel-skins"
                aria-label="Aircraft Skins"
                className="garage-skins-grid overflow-x-auto tac-scroll-x py-0.5"
              >
                {/* 1. National Special Edition Flag Livery Card */}
                <button
                  type="button"
                  data-testid="skin-btn-national"
                  onClick={() => onSelectSkin('national')}
                  className={`game-chamfer-card h-[52px] w-full px-2.5 py-1.5 text-left transition grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 cursor-pointer active:translate-y-0.5 ${
                    isNatSelected
                      ? 'bg-gradient-to-b from-amber-500/40 via-[#1b1608] to-[#0d0a04] border-2 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.4)]'
                      : 'game-tile-btn'
                  }`}
                >
                  <NationalFlagBadge flagId={natPalette.flagId} />
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display italic text-xs font-bold uppercase tracking-wide text-amber-300 truncate">
                        {natPalette.name}
                      </span>
                      {isNatSelected && (
                        <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="font-mono-hud text-[9px] text-slate-300 truncate mt-0.5">
                      {natPalette.countryLabel} · National Flag
                    </div>
                  </div>
                </button>

                {/* 2–5. Four Standard Tactical Livery Cards in Responsive Grid Columns */}
                {STANDARD_SKIN_KEYS.map((skinKey) => {
                  const palette = getSkinPalette(config.aircraft, skinKey);
                  const selected = config.skin === skinKey;
                  return (
                    <button
                      key={skinKey}
                      type="button"
                      data-testid={`skin-btn-${skinKey}`}
                      onClick={() => onSelectSkin(skinKey)}
                      className={`game-chamfer-card h-[52px] w-full px-2.5 py-1.5 text-left transition grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 cursor-pointer active:translate-y-0.5 ${
                        selected
                          ? 'bg-gradient-to-b from-cyan-500/35 via-[#102235] to-[#08111c] border-2 border-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.35)]'
                          : 'game-tile-btn'
                      }`}
                    >
                      <span
                        className="w-6 h-7 rounded-[2px] border shrink-0 overflow-hidden flex flex-col shadow-inner"
                        style={{ borderColor: palette.swatchAccent }}
                        aria-hidden="true"
                      >
                        <span className="flex-1 w-full" style={{ backgroundColor: palette.swatchPrimary }} />
                        <span className="h-2 w-full" style={{ backgroundColor: palette.swatchAccent }} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`font-display italic text-[11px] font-bold uppercase tracking-wide truncate ${
                              selected ? 'text-amber-300' : 'text-white'
                            }`}
                          >
                            {palette.name}
                          </span>
                          {selected && (
                            <span className="w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <div className="font-mono-hud text-[8.5px] text-slate-400 truncate mt-0.5">
                          {palette.category}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* SPECS MODE: Responsive 7-Column CSS Grid Telemetry & Armament Strip */}
            {activeDockMode === 'specs' && (
              <div
                data-testid="garage-side-panel-specs"
                aria-label="Aircraft Specifications"
                className="garage-specs-grid h-[52px] overflow-x-auto tac-scroll-x py-0.5"
              >
                <div className="game-chamfer-sm bg-slate-950/90 border border-slate-700/80 px-2 py-1.5 flex flex-col justify-center">
                  <StatBar label="Speed" value={activeJet.stats.speed} colorClass="bg-sky-400" />
                </div>
                <div className="game-chamfer-sm bg-slate-950/90 border border-slate-700/80 px-2 py-1.5 flex flex-col justify-center">
                  <StatBar label="Agility" value={activeJet.stats.agility} colorClass="bg-amber-400" />
                </div>
                <div className="game-chamfer-sm bg-slate-950/90 border border-slate-700/80 px-2 py-1.5 flex flex-col justify-center">
                  <StatBar label="Maneuver" value={activeJet.stats.maneuverability} colorClass="bg-emerald-400" />
                </div>
                <div className="game-chamfer-sm bg-slate-950/90 border border-slate-700/80 px-2 py-1.5 flex flex-col justify-center">
                  <StatBar label="Armor" value={activeJet.stats.durability} colorClass="bg-orange-400" />
                </div>

                <div className="game-chamfer-sm bg-slate-950/90 border border-slate-700/80 px-2 py-1 flex flex-col justify-center min-w-0">
                  <span className="font-mono-hud text-[8px] text-slate-400 uppercase">PRIMARY GUN</span>
                  <span className="font-mono-hud text-[10px] font-bold text-amber-300 truncate">
                    {activeJet.handling.cannonLabel}
                  </span>
                </div>
                <div className="game-chamfer-sm bg-slate-950/90 border border-slate-700/80 px-2 py-1 flex flex-col justify-center min-w-0">
                  <span className="font-mono-hud text-[8px] text-slate-400 uppercase">AVIONICS</span>
                  <span className="font-mono-hud text-[10px] font-bold text-cyan-300 truncate">
                    {activeJet.handling.radarLabel}
                  </span>
                </div>
                <div className="game-chamfer-sm bg-slate-950/90 border border-slate-700/80 px-2 py-1 flex flex-col justify-center min-w-0">
                  <span className="font-mono-hud text-[8px] text-slate-400 uppercase">AIRFRAME</span>
                  <span className="font-mono-hud text-[10px] font-bold text-emerald-300 truncate">
                    {activeJet.handling.maxHp} HP · {activeJet.handling.hasAfterburner ? 'A/B' : 'TURBO'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // MOBILE PORTRAIT (< 1024px): SHOWROOM-FIRST 3D GARAGE + COLLAPSIBLE THUMB DOCK
  // =========================================================================
  if (layoutMode === 'mobile_portrait') {
    return (
      <div
        data-testid="jet-selection-screen"
        className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none"
      >
        {/* Unified Sleek Single-Row Mobile Top Bar */}
        <header className="flex items-center justify-between gap-2 px-3 pt-safe pb-1.5 pointer-events-auto">
          <button
            type="button"
            data-testid="jet-select-back-btn"
            onClick={onBackToHub}
            aria-label="Back to Hub"
            className="min-h-[44px] px-3 rounded-xl bg-[#0b0f16]/92 active:bg-slate-800 border border-slate-700/80 text-slate-100 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div className="min-w-0 text-center bg-[#0b0f16]/82 border border-slate-700/65 px-3 py-1.5 rounded-xl">
            <h1 className="font-display text-xs font-bold tracking-[0.12em] text-slate-50 uppercase leading-none truncate">
              GARAGE
            </h1>
            <div className="text-[10px] font-mono-hud text-amber-400/90 mt-0.5 tabular-nums">
              {activeIndexInFleet} / {AIRCRAFT_IDS.length} Jets
            </div>
          </div>

          {/* Day / Night Lighting Switcher */}
          <div className="flex items-center bg-[#0b0f16]/92 border border-slate-700/80 rounded-xl p-1 shrink-0">
            <button
              type="button"
              data-testid="hangar-day-btn"
              aria-label="Day Lighting"
              onClick={() => onToggleTimeOfDay('day')}
              className={`min-w-[38px] min-h-[36px] px-2 rounded-lg text-[10.5px] font-mono-hud flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                config.timeOfDay === 'day'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/65'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">DAY</span>
            </button>
            <button
              type="button"
              data-testid="hangar-night-btn"
              aria-label="Night Lighting"
              onClick={() => onToggleTimeOfDay('night')}
              className={`min-w-[38px] min-h-[36px] px-2 rounded-lg text-[10.5px] font-mono-hud flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                config.timeOfDay === 'night'
                  ? 'bg-indigo-950 text-sky-300 border border-sky-400/65'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">NIGHT</span>
            </button>
          </div>
        </header>

        {/* Open Interactive 3D Showcase Stage (Drag 360° freely!) */}
        <div className="flex-1 flex flex-col justify-end px-3 pb-2 pointer-events-none min-h-[150px]">
          <div className="flex items-center justify-between gap-2 bg-[#090d14]/88 border border-slate-700/75 rounded-xl p-1.5 pointer-events-auto shadow-lg">
            <button
              type="button"
              aria-label="Previous aircraft"
              onClick={() => stepAircraft(-1)}
              className="w-11 h-11 rounded-lg bg-slate-900 active:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1 text-center px-1">
              <div className="flex items-center justify-center gap-1.5">
                <NationalFlagBadge flagId={activeJet.skins.national.flagId} compact />
                <h2
                  data-testid="selected-jet-title"
                  className="font-display text-sm sm:text-base font-bold tracking-[0.06em] text-slate-50 uppercase truncate"
                >
                  {activeJet.name}
                </h2>
              </div>
              <div className="flex items-center justify-center gap-1.5 mt-0.5 text-[10.5px] font-mono-hud text-slate-300 truncate">
                <span
                  className="w-2.5 h-2.5 rounded-xs border shrink-0"
                  style={{
                    backgroundColor: activeSkin.swatchPrimary,
                    borderColor: activeSkin.swatchAccent,
                  }}
                  aria-hidden="true"
                />
                <span data-testid="selected-skin-name" className="text-amber-300 font-semibold truncate">
                  {activeSkin.name}
                </span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="text-slate-400 shrink-0">Drag 360°</span>
              </div>
            </div>

            <button
              type="button"
              aria-label="Next aircraft"
              onClick={() => stepAircraft(1)}
              className="w-11 h-11 rounded-lg bg-slate-900 active:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Ergonomic Collapsible Bottom Garage Sheet */}
        <section
          aria-label="Garage Controls"
          className={`tactical-panel rounded-t-2xl border-t border-slate-700/85 border-x-0 border-b-0 flex flex-col pointer-events-auto overflow-hidden ${
            sheetCollapsed ? 'h-auto' : 'h-[47dvh] min-h-[250px] max-h-[430px]'
          }`}
        >
          {/* Tap Handle Bar to Collapse/Expand 3D View */}
          <button
            type="button"
            onClick={() => setSheetCollapsed((prev) => !prev)}
            aria-label={sheetCollapsed ? 'Expand garage drawer' : 'Collapse garage drawer for full 3D view'}
            className="w-full py-1.5 px-3 bg-[#070b11] border-b border-slate-800/70 flex items-center justify-center gap-2 text-[10px] font-mono-hud text-slate-400 active:text-slate-200 shrink-0 cursor-pointer"
          >
            <span className="w-8 h-1 rounded-full bg-slate-600/80" aria-hidden="true" />
            <span className="uppercase tracking-wider">
              {sheetCollapsed ? 'Show Fleet & Liveries' : '3D Full View'}
            </span>
            {sheetCollapsed ? (
              <ChevronUp className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            )}
          </button>

          {sheetCollapsed ? (
            <div className="grid grid-cols-2 gap-2 px-3 pt-2.5 pb-safe bg-[#070b11] shrink-0">
              <button
                type="button"
                data-testid="confirm-jet-select-btn"
                onClick={onBackToHub}
                className="min-h-[46px] px-3 rounded-xl bg-slate-800 active:bg-slate-700 border border-slate-600/90 text-slate-100 font-display text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Select Jet</span>
              </button>
              <button
                type="button"
                data-testid="jet-select-launch-btn"
                onClick={onLaunchMission}
                className="min-h-[46px] px-3 rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-display text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shadow-lg"
              >
                <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Fly Now</span>
              </button>
            </div>
          ) : (
            renderMobileGarageTabs(false)
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // DESKTOP (>= 1100x640): RESPONSIVE 3-COLUMN PERIMETER CSS GRID HANGAR
  // =========================================================================
  return (
    <div
      data-testid="jet-selection-screen"
      className="landscape-screen-grid fixed inset-0 z-30 p-5 pointer-events-none"
    >
      {/* Top Bar: Hangar Header + Day/Night Lighting Inspection Toggle + Back Button */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 pointer-events-auto">
        <div className="flex items-center gap-3 bg-[#0b0f16]/90 border border-slate-700/70 px-3.5 py-2 rounded min-w-0 justify-self-start">
          <Plane className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold tracking-[0.14em] text-slate-50 uppercase leading-none truncate">
              AIRCRAFT HANGAR <span className="text-amber-400">&amp; LIVERY BAY</span>
            </h1>
            <p className="text-[11px] text-slate-400 mt-1 truncate">
              {AIRCRAFT_IDS.length} Combat Aircraft · {totalSkins} Tactical &amp; National Flag Skins · Live 360° Interactive Deck Inspection
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 justify-self-end">
          {/* Quick Day/Night Hangar Lighting Preview Switch */}
          <div className="grid grid-cols-2 items-center bg-[#0b0f16]/90 border border-slate-700/70 rounded p-0.5">
            <button
              type="button"
              data-testid="hangar-day-btn"
              onClick={() => onToggleTimeOfDay('day')}
              className={`px-2.5 py-1.5 rounded text-[11px] font-mono-hud flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                config.timeOfDay === 'day'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/60'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>DAY</span>
            </button>
            <button
              type="button"
              data-testid="hangar-night-btn"
              onClick={() => onToggleTimeOfDay('night')}
              className={`px-2.5 py-1.5 rounded text-[11px] font-mono-hud flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                config.timeOfDay === 'night'
                  ? 'bg-indigo-950 text-sky-300 border border-sky-400/60'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>NIGHT</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="jet-select-back-btn"
            onClick={onBackToHub}
            className="game-chamfer-sm game-btn-teal px-3.5 py-2 font-display italic text-xs font-bold tracking-[0.12em] uppercase flex items-center gap-1.5 transition cursor-pointer active:translate-y-0.5"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>BACK TO HUB</span>
          </button>
        </div>
      </div>

      {/* 3-Column Perimeter CSS Grid: Col 1 (16-Jet Fleet) | Col 2 (Protected 3D Turntable) | Col 3 (Specs & 5 Skins) */}
      <div className="desktop-garage-grid min-h-0 my-1">
        {/* Col 1: All 16 Playable Fighter Jets with Class Filter Tabs */}
        <aside
          aria-label="Playable Aircraft Fleet"
          className="tactical-panel rounded w-full max-h-full flex flex-col pointer-events-auto p-3 min-h-0"
        >
          <div className="flex items-center justify-between px-1 pb-1.5 border-b border-slate-800/80 shrink-0">
            <span className="text-[10px] font-mono-hud font-bold tracking-[0.15em] text-slate-400 uppercase">
              Combat Fleet ({filteredAircraftIds.length}/{AIRCRAFT_IDS.length})
            </span>
            <span className="text-[10px] font-mono-hud text-amber-400 font-bold">
              {activeJet.designation}
            </span>
          </div>

          {/* Class Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter Aircraft by Class"
            className="grid grid-cols-5 gap-1 py-2 border-b border-slate-800/70 shrink-0"
          >
            {FLEET_FILTERS.map((f) => {
              const active = fleetFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`fleet-filter-${f.id}`}
                  onClick={() => handleSelectFilter(f.id)}
                  className={`game-chamfer-sm py-1 px-1 text-[9.5px] font-display italic font-bold uppercase tracking-wider transition cursor-pointer truncate active:translate-y-0.5 ${
                    active
                      ? 'game-btn-gold'
                      : 'game-btn-teal opacity-85 hover:opacity-100'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto tac-scroll pt-2 pr-0.5 min-h-0">
            <div className="grid grid-cols-1 gap-1.5">
              {filteredAircraftIds.map((id) => {
                const jet = AIRCRAFT_CATALOG[id];
                const isSelected = config.aircraft === id;
                const jetSkin = getSkinPalette(id, config.skin);
                const natSkin = jet.skins.national;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`jet-card-${id}`}
                    onClick={() => onSelectAircraft(id)}
                    className={`w-full p-2.5 rounded border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/95 border-amber-400 shadow-[inset_3px_0_0_#f59e0b]'
                        : 'bg-slate-950/75 border-slate-800/90 hover:border-slate-600 hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <NationalFlagBadge flagId={natSkin.flagId} compact />
                        <span className="font-display text-[13px] font-bold tracking-wider text-slate-50 truncate">
                          {jet.name}
                        </span>
                      </div>
                      {isSelected && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/70 text-[8.5px] font-mono-hud font-bold text-amber-300 shrink-0">
                          <Check className="w-2.5 h-2.5" aria-hidden="true" />
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {natSkin.countryLabel} · {jet.role}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5 pt-1 border-t border-slate-800/70 font-mono-hud text-[9.5px] text-slate-400 tabular-nums">
                      <span className="flex items-center gap-1 truncate min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs border shrink-0"
                          style={{ backgroundColor: jetSkin.swatchPrimary, borderColor: jetSkin.swatchAccent }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{jet.handling.cannonLabel}</span>
                      </span>
                      <span className="text-slate-300 shrink-0">
                        SPD {jet.stats.speed} · HP {jet.handling.maxHp}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Col 2: Protected Open 3D Turntable Center Column */}
        <div aria-hidden="true" className="min-w-0 min-h-0 pointer-events-none" />

        {/* Col 3: Selected Jet Telemetry, Specs & 2-Category 5-Skin Livery Customization */}
        <section
          aria-label="Aircraft Specifications and Skin Customization"
          className="tactical-panel rounded w-full max-h-full overflow-y-auto tac-scroll pointer-events-auto p-3.5 space-y-3 min-h-0"
        >
          {/* Aircraft Header */}
          <div className="border-b border-slate-800 pb-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono-hud text-amber-400 font-bold tracking-[0.14em] uppercase truncate">
                {activeJet.origin}
              </span>
              <NationalFlagBadge flagId={activeJet.skins.national.flagId} compact />
            </div>
            <h2
              data-testid="selected-jet-title"
              className="font-display text-xl font-bold tracking-[0.1em] text-slate-50 uppercase mt-0.5"
            >
              {activeJet.name}
            </h2>
            <p className="text-[11px] text-slate-400 leading-relaxed mt-1">{activeJet.tagline}</p>
          </div>

          {/* Flight Performance Specification Bars */}
          <div className="space-y-2">
            <StatBar label="Top Speed" value={activeJet.stats.speed} colorClass="bg-sky-400" />
            <StatBar label="Agility" value={activeJet.stats.agility} colorClass="bg-amber-400" />
            <StatBar label="Maneuverability" value={activeJet.stats.maneuverability} colorClass="bg-emerald-400" />
            <StatBar label="Armor Durability" value={activeJet.stats.durability} colorClass="bg-orange-400" />
          </div>

          {/* Weapons & Avionics Summary */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-950/85 border border-slate-800 rounded p-2 font-mono-hud text-[10px]">
            <div>
              <div className="text-slate-500 flex items-center gap-1">
                <Crosshair className="w-3 h-3 text-amber-400" aria-hidden="true" />
                <span>PRIMARY GUN</span>
              </div>
              <div className="text-slate-100 font-bold mt-0.5 truncate">{activeJet.handling.cannonLabel}</div>
            </div>
            <div>
              <div className="text-slate-500 flex items-center gap-1">
                <Shield className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                <span>AIRFRAME HP</span>
              </div>
              <div className="text-slate-100 font-bold mt-0.5 tabular-nums">
                {activeJet.handling.maxHp} · {activeJet.handling.hasAfterburner ? 'AFTERBURNER' : 'TURBOFAN'}
              </div>
            </div>
            <div className="col-span-2 pt-1.5 mt-0.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[9.5px]">
              <span className="text-slate-400 flex items-center gap-1 truncate">
                <Radar className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{activeJet.handling.radarLabel}</span>
              </span>
              <span className="text-slate-300 shrink-0">{activeJet.handling.ordnanceLabel.replace('ORD: ', '')}</span>
            </div>
          </div>

          {/* Dedicated 2-Category Livery Selector: Standard Skins (4) + National Special Edition (1) */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono-hud font-bold tracking-[0.12em] text-slate-400 uppercase shrink-0 whitespace-nowrap">
                Standard Skins (4)
              </span>
              <span
                data-testid="selected-skin-name"
                className="text-[10px] font-mono-hud text-amber-300 font-semibold truncate min-w-0 text-right"
              >
                {activeSkin.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {STANDARD_SKIN_KEYS.map((skinKey) => {
                const palette = getSkinPalette(config.aircraft, skinKey);
                const selected = config.skin === skinKey;
                return (
                  <button
                    key={skinKey}
                    type="button"
                    data-testid={`skin-btn-${skinKey}`}
                    onClick={() => onSelectSkin(skinKey)}
                    className={`p-2 rounded border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-slate-800 border-amber-400 text-white'
                        : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-xs border shrink-0"
                        style={{
                          backgroundColor: palette.swatchPrimary,
                          borderColor: palette.swatchAccent,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10.5px] font-semibold leading-tight truncate">{palette.name}</div>
                        <div className="text-[9px] text-slate-400 truncate mt-0.5">{palette.category}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dedicated NATIONAL SPECIAL EDITION Flag Livery Section */}
            <div
              data-testid="national-special-section"
              className="pt-2 border-t border-slate-800/80 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono-hud font-bold tracking-[0.14em] text-amber-400 uppercase">
                  National Special Edition
                </span>
                <span className="text-[9.5px] font-mono-hud text-slate-400 uppercase">
                  {natPalette.countryLabel ?? activeJet.origin}
                </span>
              </div>
              <button
                type="button"
                data-testid="skin-btn-national"
                onClick={() => onSelectSkin('national')}
                className={`w-full p-2.5 rounded border text-left transition-all cursor-pointer ${
                  isNatSelected
                    ? 'bg-amber-950/50 border-amber-400 text-white shadow-[inset_3px_0_0_#f59e0b]'
                    : 'bg-slate-950/85 border-slate-700/90 text-slate-200 hover:border-amber-400/70 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <NationalFlagBadge flagId={natPalette.flagId} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display text-xs font-bold tracking-wider text-slate-50 truncate">
                        {natPalette.name}
                      </span>
                      {isNatSelected && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/70 text-[8.5px] font-mono-hud font-bold text-amber-300 shrink-0">
                          EQUIPPED
                        </span>
                      )}
                    </div>
                    <div className="text-[9.5px] text-slate-400 mt-0.5 truncate">
                      {natPalette.countryLabel} · Ceremonial Flag Livery
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Select / Deploy Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              data-testid="confirm-jet-select-btn"
              onClick={onBackToHub}
              className="nav-trap-mid-left game-btn-teal py-2.5 px-3 font-display italic text-xs font-bold tracking-[0.12em] uppercase flex items-center justify-center gap-1.5 cursor-pointer active:translate-y-0.5 transition"
            >
              <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              <span>EQUIP JET</span>
            </button>
            <button
              type="button"
              data-testid="jet-select-launch-btn"
              onClick={onLaunchMission}
              className="nav-trap-right game-btn-gold py-2.5 px-3 font-display italic text-xs font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-1.5 cursor-pointer active:translate-y-0.5 transition"
            >
              <Zap className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>FLY NOW</span>
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Interactive Inspection Hint */}
      <div className="flex items-center justify-between gap-2 pointer-events-none">
        <p className="text-xs text-slate-300/85 bg-[#0b0f16]/85 px-3 py-1.5 rounded border border-slate-800/75">
          Drag anywhere on the deck to rotate 360° around {activeJet.name} · Switch Day/Night to inspect nav lights, afterburners &amp; cockpit glow
        </p>
      </div>
    </div>
  );
};
