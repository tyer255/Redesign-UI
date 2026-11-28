import React, { useEffect, useState } from 'react';
import {
  Anchor,
  Calendar,
  Check,
  Coins,
  Crosshair,
  Gem,
  Gift,
  Package,
  Play,
  Shield,
  SlidersHorizontal,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  DAILY_REWARDS,
  canClaimDailyReward,
  canClaimSupplyCrate,
  formatCountdownHhMmSs,
  getRankForXp,
  getSupplyCrateRemainingMs,
  type PilotProfile,
} from '../game/progression';
import {
  DEFENCE_SYSTEM_IDS,
  type AirDifficulty,
  type AirMap,
  type GameConfig,
  type GameMode,
  type NavalDifficulty,
} from '../game/types';
import { EnvironmentWeatherPanel } from './EnvironmentWeatherPanel';

const AIR_MAPS: Array<{ id: AirMap; label: string; subtitle: string }> = [
  { id: 'snow', label: 'Snow Mountain', subtitle: 'Alpine peaks & high-altitude dogfight' },
  { id: 'desert', label: 'Desert Canyon', subtitle: 'Red-rock valleys & arid thermals' },
  { id: 'city', label: 'Metro Skyline', subtitle: 'Urban towers & coastal bay' },
  { id: 'base', label: 'Military Base', subtitle: 'Fortified airfield & SAM grid' },
];

const AIR_DIFFICULTIES: Array<{ id: AirDifficulty; label: string }> = [
  { id: 'slow', label: 'Recruit' },
  { id: 'normal', label: 'Veteran' },
  { id: 'fast', label: 'Fast' },
  { id: 'ace', label: 'Ace' },
];

const NAVAL_DIFFICULTIES: Array<{ id: NavalDifficulty; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

interface RewardsModalProps {
  open: boolean;
  profile: PilotProfile;
  onClaimDaily: () => void;
  onClaimCrate: () => void;
  onClose: () => void;
}

export const RewardsModal: React.FC<RewardsModalProps> = ({
  open,
  profile,
  onClaimDaily,
  onClaimCrate,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const dailyReady = canClaimDailyReward(profile, nowMs);
  const crateReady = canClaimSupplyCrate(profile, nowMs);
  const crateRem = getSupplyCrateRemainingMs(profile, nowMs);
  const nextDayIndex = profile.dailyStreak % DAILY_REWARDS.length;

  return (
    <div
      data-testid="rewards-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-5"
    >
      <div className="tactical-panel w-full max-w-2xl max-h-[92dvh] rounded-sm border border-amber-500/35 grid grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 bg-slate-950/90 border-b border-slate-700/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wider text-white truncate">
                PILOT REWARDS & SUPPLY DROPS
              </h2>
              <p className="text-[10px] font-mono-hud text-slate-400 uppercase tracking-wider truncate">
                DAILY LOGIN STREAK: {profile.dailyStreak}/7 · CREDITS {(Number.isFinite(profile.credits) ? profile.credits : 0).toLocaleString()} · GEMS {Number.isFinite(profile.gems) ? profile.gems : 0}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rewards"
            className="w-8 h-8 rounded-xs bg-slate-800 hover:bg-slate-700 border border-slate-600/80 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 overflow-y-auto tac-scroll p-3.5 sm:p-4 grid gap-3.5 content-start">
          {/* Timed Supply Crate Banner */}
          <div className="rounded-xs bg-slate-900/95 border border-sky-500/35 p-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xs bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5 text-sky-300" />
              </div>
              <div>
                <div className="font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                  TACTICAL SUPPLY CRATE
                </div>
                <div className="text-[11px] text-slate-300 flex items-center gap-3 mt-0.5 font-mono-hud">
                  <span className="text-amber-300">+950 CR</span>
                  <span className="text-cyan-300">+12 GEMS</span>
                  <span className="text-emerald-300">+25 FUEL</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="claim-crate-btn"
              disabled={!crateReady}
              onClick={onClaimCrate}
              className={`px-4 py-2 rounded-xs font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 border transition cursor-pointer ${
                crateReady
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-200/70'
                  : 'bg-slate-800 text-slate-400 border-slate-700 cursor-not-allowed'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              {crateReady ? 'CLAIM CRATE' : `READY IN ${formatCountdownHhMmSs(crateRem)}`}
            </button>
          </div>

          {/* 7-Day Daily Login Track */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono-hud text-[10px] uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> 7-DAY SORTIE ATTENDANCE
              </span>
              <button
                type="button"
                data-testid="claim-daily-btn"
                disabled={!dailyReady}
                onClick={onClaimDaily}
                className={`px-3.5 py-1.5 rounded-xs font-display font-bold text-xs uppercase tracking-wider border transition cursor-pointer ${
                  dailyReady
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200/70'
                    : 'bg-slate-800 text-slate-400 border-slate-700 cursor-not-allowed'
                }`}
              >
                {dailyReady ? `CLAIM DAY ${nextDayIndex + 1}` : 'CLAIMED TODAY'}
              </button>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(82px,1fr))] gap-2">
              {DAILY_REWARDS.map((tier, idx) => {
                const isClaimed = idx < profile.dailyStreak;
                const isCurrent = idx === nextDayIndex && dailyReady;
                return (
                  <div
                    key={tier.day}
                    className={`rounded-xs p-2 border flex flex-col items-center text-center ${
                      isCurrent
                        ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.2)]'
                        : isClaimed
                          ? 'bg-emerald-950/50 border-emerald-500/40'
                          : 'bg-slate-900/90 border-slate-700/80'
                    }`}
                  >
                    <span className="font-mono-hud text-[9px] uppercase tracking-wider text-slate-300">
                      {tier.label}
                    </span>
                    <div className="my-1.5 flex items-center gap-1 text-amber-300 font-mono-hud text-[11px] font-bold">
                      <Coins className="w-3 h-3" />
                      {tier.credits}
                    </div>
                    <div className="text-[10px] font-mono-hud text-cyan-300 flex items-center gap-1">
                      <Gem className="w-2.5 h-2.5" />+{tier.gems}
                    </div>
                    <div className="mt-1.5 text-[9px] font-mono-hud uppercase">
                      {isClaimed ? (
                        <span className="inline-flex items-center gap-0.5 text-emerald-400 font-bold">
                          <Check className="w-2.5 h-2.5" /> DONE
                        </span>
                      ) : isCurrent ? (
                        <span className="text-amber-300 font-bold">READY</span>
                      ) : (
                        <span className="text-slate-500">LOCKED</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ChallengesModalProps {
  open: boolean;
  profile: PilotProfile;
  onClaimChallenge: (challengeId: string) => void;
  onClose: () => void;
}

export const ChallengesModal: React.FC<ChallengesModalProps> = ({
  open,
  profile,
  onClaimChallenge,
  onClose,
}) => {
  if (!open) return null;

  const rank = getRankForXp(profile.xp);

  return (
    <div
      data-testid="challenges-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-5"
    >
      <div className="tactical-panel w-full max-w-2xl max-h-[92dvh] rounded-sm border border-sky-500/35 grid grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 bg-slate-950/90 border-b border-slate-700/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <Crosshair className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wider text-white truncate">
                COMBAT CHALLENGES
              </h2>
              <p className="text-[10px] font-mono-hud text-slate-400 uppercase tracking-wider truncate">
                {rank.title} · {profile.xp} XP · {profile.totalKills} KILLS · {profile.sortiesFlown} SORTIES
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close challenges"
            className="w-8 h-8 rounded-xs bg-slate-800 hover:bg-slate-700 border border-slate-600/80 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto tac-scroll p-3.5 sm:p-4 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2.5 content-start">
          {profile.challenges.map((ch) => {
            const pct = Math.min(100, Math.round((ch.progress / Math.max(1, ch.target)) * 100));
            const ready = !ch.claimed && ch.progress >= ch.target;
            return (
              <div
                key={ch.id}
                className={`rounded-xs p-3 border flex flex-col justify-between gap-2.5 ${
                  ready
                    ? 'bg-amber-950/35 border-amber-400/60'
                    : ch.claimed
                      ? 'bg-emerald-950/25 border-emerald-500/35'
                      : 'bg-slate-900/90 border-slate-700/80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-wide text-white">
                      {ch.title}
                    </span>
                    <span className="font-mono-hud text-[11px] font-bold text-sky-300">
                      {ch.progress}/{ch.target}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{ch.description}</p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        ch.claimed ? 'bg-emerald-400' : ready ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
                  <div className="flex items-center gap-2.5 font-mono-hud text-[10px]">
                    <span className="text-amber-300 inline-flex items-center gap-0.5">
                      <Coins className="w-3 h-3" />+{ch.rewardCredits}
                    </span>
                    <span className="text-cyan-300 inline-flex items-center gap-0.5">
                      <Gem className="w-3 h-3" />+{ch.rewardGems}
                    </span>
                    <span className="text-emerald-300 inline-flex items-center gap-0.5">
                      <Zap className="w-3 h-3" />+{ch.rewardXp}XP
                    </span>
                  </div>

                  {ch.claimed ? (
                    <span className="px-2.5 py-1 rounded-xs bg-emerald-500/20 border border-emerald-400/40 font-mono-hud text-[10px] font-bold text-emerald-300 uppercase">
                      CLAIMED
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimChallenge(ch.id)}
                      className={`px-3 py-1 rounded-xs font-display font-bold text-[11px] uppercase tracking-wider border transition cursor-pointer ${
                        ready
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200/70'
                          : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {ready ? 'CLAIM' : 'IN PROGRESS'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface MissionSetupDrawerProps {
  open: boolean;
  config: GameConfig;
  onUpdateConfig: (patch: Partial<GameConfig>) => void;
  onOpenDefenceConfig: () => void;
  onOpenAlliedSquadron: () => void;
  onLaunch: () => void;
  onClose: () => void;
}

export const MissionSetupDrawer: React.FC<MissionSetupDrawerProps> = ({
  open,
  config,
  onUpdateConfig,
  onOpenDefenceConfig,
  onOpenAlliedSquadron,
  onLaunch,
  onClose,
}) => {
  if (!open) return null;

  const isNaval = config.gameMode === 'naval';
  const totalSams = DEFENCE_SYSTEM_IDS.reduce(
    (sum, id) => sum + (config.militaryDefences[id] ?? 0),
    0
  );

  return (
    <div
      data-testid="mission-setup-drawer"
      className="fixed inset-0 z-40 flex justify-end bg-black/65"
    >
      <div className="tactical-panel w-full max-w-md sm:max-w-2xl h-full border-l border-amber-500/35 grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 bg-slate-950/95 border-b border-slate-700/70">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white truncate">
              SORTIE CONFIGURATION
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mission setup"
            className="w-8 h-8 rounded-xs bg-slate-800 hover:bg-slate-700 border border-slate-600/80 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Settings Body (2-Column Responsive Grid in Landscape) */}
        <div className="min-h-0 overflow-y-auto tac-scroll p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 content-start items-start">
          {/* Column 1: Theatre Mode, Map & Difficulty */}
          <div className="grid gap-3.5 content-start">
          {/* Combat Mode */}
          <div>
            <div className="text-[10px] font-mono-hud uppercase tracking-widest text-slate-400 mb-1.5">
              THEATRE MODE
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'air' as GameMode, label: 'Air Combat', icon: Crosshair },
                  { id: 'naval' as GameMode, label: 'Naval Strike', icon: Anchor },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = config.gameMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateConfig({ gameMode: m.id })}
                    className={`py-2 px-3 rounded-xs border font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Air Map Selection */}
          {!isNaval && (
            <div>
              <div className="text-[10px] font-mono-hud uppercase tracking-widest text-slate-400 mb-1.5">
                COMBAT MAP
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {AIR_MAPS.map((info) => {
                  const active = config.map === info.id;
                  return (
                    <button
                      key={info.id}
                      type="button"
                      onClick={() => onUpdateConfig({ map: info.id })}
                      className={`px-2.5 py-2 rounded-xs border text-left transition cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-slate-900/85 border-slate-700/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="font-display text-xs font-bold uppercase tracking-wide">{info.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">{info.subtitle}</div>
                    </button>
                  );
                })}
              </div>
              {config.map === 'base' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDefenceConfig();
                  }}
                  className="mt-2 w-full py-2 px-3 rounded-xs bg-rose-950/60 hover:bg-rose-900/60 border border-rose-500/45 text-rose-200 font-display text-xs font-bold uppercase tracking-wider flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-rose-400" />
                    Military Base SAM Grid
                  </span>
                  <span className="font-mono-hud text-[11px] text-rose-300">{totalSams} BATTERIES</span>
                </button>
              )}
            </div>
          )}

          {/* Difficulty */}
          <div>
            <div className="text-[10px] font-mono-hud uppercase tracking-widest text-slate-400 mb-1.5">
              {isNaval ? 'FLEET DIFFICULTY' : 'AI DIFFICULTY'}
            </div>
            {!isNaval ? (
              <div className="grid grid-cols-4 gap-1.5">
                {AIR_DIFFICULTIES.map((d) => {
                  const active = config.difficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onUpdateConfig({ difficulty: d.id })}
                      className={`py-1.5 rounded-xs border font-display text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-900/85 border-slate-700/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {NAVAL_DIFFICULTIES.map((d) => {
                  const active = config.navalDifficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onUpdateConfig({ navalDifficulty: d.id })}
                      className={`py-1.5 rounded-xs border font-display text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-900/85 border-slate-700/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          </div>

          {/* Column 2: Force Sliders & Environment / Weather */}
          <div className="grid gap-3.5 content-start">
          {/* Force Sliders */}
          <div className="rounded-xs bg-slate-900/90 border border-slate-700/80 p-3 space-y-2.5">
            {!isNaval ? (
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">Hostile Fighters</span>
                  <span className="font-mono-hud text-amber-300 font-bold">{config.enemyCount}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={25}
                  value={config.enemyCount}
                  onChange={(e) => onUpdateConfig({ enemyCount: Number(e.target.value) })}
                  className="tac-slider w-full"
                />
              </div>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300 font-medium">Enemy Carriers</span>
                    <span className="font-mono-hud text-amber-300 font-bold">{config.carrierCount}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    value={config.carrierCount}
                    onChange={(e) => onUpdateConfig({ carrierCount: Number(e.target.value) })}
                    className="tac-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300 font-medium">Escort Warships</span>
                    <span className="font-mono-hud text-sky-300 font-bold">{config.warshipCount}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={config.warshipCount}
                    onChange={(e) => onUpdateConfig({ warshipCount: Number(e.target.value) })}
                    className="tac-slider w-full"
                  />
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAlliedSquadron();
              }}
              className="w-full py-2 px-3 rounded-xs bg-emerald-950/55 hover:bg-emerald-900/55 border border-emerald-500/40 text-emerald-200 font-display text-xs font-bold uppercase tracking-wider flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                Allied Squadron Support
              </span>
              <span className="font-mono-hud text-[11px] text-emerald-300">{config.allyCount} WINGMEN</span>
            </button>
          </div>

          {/* Environment & Weather */}
          <EnvironmentWeatherPanel
            gameMode={config.gameMode}
            map={config.map}
            timeOfDay={config.timeOfDay}
            weather={config.weather}
            onChangeTimeOfDay={(timeOfDay) => onUpdateConfig({ timeOfDay })}
            onChangeWeather={(weather) => onUpdateConfig({ weather })}
          />
          </div>
        </div>

        {/* Footer Launch CTA */}
        <div className="p-3 bg-slate-950/95 border-t border-slate-700/70">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLaunch();
            }}
            className="w-full py-2.5 rounded-xs bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-display font-bold text-sm uppercase tracking-[0.14em] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            LAUNCH SORTIE NOW
          </button>
        </div>
      </div>
    </div>
  );
};
