import React, { useEffect, useState } from 'react';
import {
  Anchor,
  BookOpen,
  Coins,
  Crosshair,
  Download,
  Gem,
  Gift,
  Maximize2,
  Minimize2,
  Package,
  Settings,
  Shield,
  SlidersHorizontal,
  Star,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  AIRCRAFT_CATALOG,
  type AirMap,
  type GameConfig,
} from '../game/types';

const AIR_MAP_LABELS: Record<AirMap, string> = {
  snow: 'Snow Mountain',
  desert: 'Desert Canyon',
  city: 'Metro Skyline',
  base: 'Military Base',
};
import {
  canClaimDailyReward,
  canClaimSupplyCrate,
  countClaimableChallenges,
  formatCountdownHhMmSs,
  getAircraftStarRating,
  getRankForXp,
  getSupplyCrateRemainingMs,
  type PilotProfile,
} from '../game/progression';

interface HangarOverlayProps {
  config: GameConfig;
  profile: PilotProfile;
  isFullscreen: boolean;
  canInstallPwa: boolean;
  onUpdateConfig: (patch: Partial<GameConfig>) => void;
  onLaunch: () => void;
  onOpenJetSelection: () => void;
  onOpenSettings: () => void;
  onOpenBriefing: () => void;
  onOpenMultiplayer: () => void;
  onOpenRewards: () => void;
  onOpenChallenges: () => void;
  onOpenMissionSetup: () => void;
  onOpenAlliedSquadron: () => void;
  onToggleFullscreen: () => void;
  onInstallPwa: () => void;
}

export const HangarOverlay: React.FC<HangarOverlayProps> = ({
  config,
  profile,
  isFullscreen,
  canInstallPwa,
  onUpdateConfig,
  onLaunch,
  onOpenJetSelection,
  onOpenSettings,
  onOpenBriefing,
  onOpenMultiplayer,
  onOpenRewards,
  onOpenChallenges,
  onOpenMissionSetup,
  onOpenAlliedSquadron,
  onToggleFullscreen,
  onInstallPwa,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const selectedJet = AIRCRAFT_CATALOG[config.aircraft] ?? AIRCRAFT_CATALOG.su30;
  const rank = getRankForXp(profile.xp);
  const stars = getAircraftStarRating(config.aircraft);
  const dailyReady = canClaimDailyReward(profile, nowMs);
  const crateReady = canClaimSupplyCrate(profile, nowMs);
  const crateRemainingMs = getSupplyCrateRemainingMs(profile, nowMs);
  const claimableChallenges = countClaimableChallenges(profile);
  const rewardsBadgeCount = (dailyReady ? 1 : 0) + (crateReady ? 1 : 0);

  const isNaval = config.gameMode === 'naval';
  const activeTheatreLabel = isNaval
    ? `NAVAL · ${config.carrierCount}CV ${config.warshipCount}DDG`
    : `AIR · ${AIR_MAP_LABELS[config.map].toUpperCase()}`;
  const activeDiffLabel = isNaval ? config.navalDifficulty : config.difficulty;

  const currentDayOfMonth = new Date(nowMs).getDate();

  return (
    <div
      data-testid="landscape-home-screen"
      className="landscape-screen-grid fixed inset-0 z-10 pointer-events-none overflow-hidden"
    >
      {/* Subtle Top & Bottom Cinematic Edge Framing (keeps center 3D jet 100% crisp) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-24 bg-gradient-to-b from-[#060a12]/80 via-[#060a12]/25 to-transparent -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#05080f]/90 via-[#05080f]/35 to-transparent -z-10"
      />

      {/* =====================================================================
          ROW 1: TOP GAMING HUD BAR (3-Column Responsive CSS Grid)
         ===================================================================== */}
      <header className="pointer-events-auto hud-top-bar w-full pt-safe pl-safe pr-safe">
        <div className="hub-top-grid h-11 sm:h-12 px-1 sm:px-2">
          {/* Grid Col 1: Squadron Crest + Active Mission Selector Chip */}
          <div className="flex items-center gap-2 min-w-0 justify-self-start">
            <button
              type="button"
              data-testid="open-mission-setup-chip"
              onClick={onOpenMissionSetup}
              title="Configure Theatre, Map, Enemies & Weather"
              className="group flex items-center gap-2 px-2.5 py-1 rounded-xs bg-slate-900/95 hover:bg-slate-800 border border-amber-400/45 hover:border-amber-300 transition cursor-pointer shrink-0"
            >
              <span className="w-5 h-5 rounded-full bg-amber-400/15 border border-amber-400/60 flex items-center justify-center shrink-0">
                {isNaval ? (
                  <Anchor className="w-3 h-3 text-sky-300" />
                ) : (
                  <Crosshair className="w-3 h-3 text-amber-300" />
                )}
              </span>
              <div className="text-left leading-none">
                <div className="font-display text-[10px] sm:text-[11px] font-bold tracking-[0.12em] uppercase text-white truncate max-w-[130px] sm:max-w-[180px]">
                  {activeTheatreLabel}
                </div>
                <div className="font-mono-hud text-[8px] sm:text-[9px] text-amber-300/90 uppercase tracking-wider mt-0.5">
                  {activeDiffLabel} · {config.timeOfDay}
                </div>
              </div>
              <SlidersHorizontal className="w-3 h-3 text-slate-400 group-hover:text-amber-300 shrink-0" />
            </button>
          </div>

          {/* Grid Col 2: 3 Aviation Game Resource Meters (Credits, Gems, Energy) */}
          <div className="flex items-center justify-self-center gap-1.5 sm:gap-3">
            {/* Gold Credits */}
            <button
              type="button"
              onClick={onOpenRewards}
              title="Pilot Credits — Click to open Rewards"
              className="flex items-center gap-1.5 h-7 sm:h-8 px-2 sm:px-3 rounded-xs bg-slate-950/95 border border-amber-500/40 hover:border-amber-400 transition cursor-pointer"
            >
              <span className="w-4 h-4 rounded-full bg-amber-400/20 border border-amber-400 flex items-center justify-center">
                <Coins className="w-2.5 h-2.5 text-amber-300" />
              </span>
              <span
                data-testid="hud-credits-val"
                className="font-mono-hud text-[11px] sm:text-xs font-bold text-amber-200 tabular-nums"
              >
                {(Number.isFinite(profile.credits) ? profile.credits : 0).toLocaleString()}
              </span>
            </button>

            {/* Cyan Gems */}
            <button
              type="button"
              onClick={onOpenRewards}
              title="Tactical Gems — Click to open Rewards"
              className="flex items-center gap-1.5 h-7 sm:h-8 px-2 sm:px-3 rounded-xs bg-slate-950/95 border border-cyan-500/40 hover:border-cyan-400 transition cursor-pointer"
            >
              <span className="w-4 h-4 rounded-full bg-cyan-400/20 border border-cyan-400 flex items-center justify-center">
                <Gem className="w-2.5 h-2.5 text-cyan-300" />
              </span>
              <span
                data-testid="hud-gems-val"
                className="font-mono-hud text-[11px] sm:text-xs font-bold text-cyan-200 tabular-nums"
              >
                {profile.gems}
              </span>
            </button>

            {/* Sortie Fuel / Energy */}
            <button
              type="button"
              onClick={onOpenRewards}
              title="Sortie Energy"
              className="hidden sm:flex items-center gap-1.5 h-7 sm:h-8 px-2.5 rounded-xs bg-slate-950/95 border border-emerald-500/40 hover:border-emerald-400 transition cursor-pointer"
            >
              <span className="w-4 h-4 rounded-full bg-emerald-400/20 border border-emerald-400 flex items-center justify-center">
                <Zap className="w-2.5 h-2.5 text-emerald-300" />
              </span>
              <span className="font-mono-hud text-[11px] sm:text-xs font-bold text-emerald-200 tabular-nums">
                {profile.energy}/{profile.maxEnergy}
              </span>
            </button>
          </div>

          {/* Grid Col 3: Compact Utility Cluster (Install PWA, Fullscreen, Audio, Briefing) */}
          <div className="flex items-center justify-self-end gap-1.5 shrink-0">
            {canInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                title="Install Sky Dominion App"
                className="h-7 sm:h-8 px-2.5 rounded-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-[10px] uppercase tracking-wider flex items-center gap-1 border border-emerald-200/70 transition cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span className="hidden md:inline">INSTALL</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-xs bg-slate-900/95 hover:bg-slate-800 border border-slate-600/80 flex items-center justify-center text-sky-300 hover:text-white transition cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig({ soundEnabled: !config.soundEnabled })}
              title={config.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
              aria-label={config.soundEnabled ? 'Mute audio' : 'Unmute audio'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-xs bg-slate-900/95 hover:bg-slate-800 border border-slate-600/80 flex items-center justify-center text-slate-200 hover:text-white transition cursor-pointer"
            >
              {config.soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-rose-400" />}
            </button>
            <button
              type="button"
              onClick={onOpenBriefing}
              title="Flight Controls & Briefing"
              aria-label="Flight briefing"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-xs bg-slate-900/95 hover:bg-slate-800 border border-slate-600/80 flex items-center justify-center text-amber-300 hover:text-white transition cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          ROW 2: MIDDLE STAGE (3-Column Responsive CSS Grid: Left Rail | Open 3D Stage | Right Rail)
         ===================================================================== */}
      <div className="hub-stage-grid relative min-h-0 pl-safe pr-safe py-1 lg:py-3">
        {/* GRID COL 1: Pilot Rank Shield, Equipped Aircraft & Stars, 2 Quick-Action Game Tiles */}
        <div className="hub-side-rail-grid justify-items-start z-10 min-w-0">
          {/* Pilot Rank + Aircraft Identity Plate */}
          <div className="pointer-events-auto flex flex-col gap-1 px-2.5 py-1.5 rounded-xs bg-slate-950/82 border-l-2 border-amber-400/85 border-y border-r border-slate-700/60 shadow-[0_6px_20px_rgba(0,0,0,0.55)]">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 lg:w-9 lg:h-9 rounded-xs bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 p-[1.5px] shadow-[0_4px_12px_rgba(0,0,0,0.65)] shrink-0">
                <div className="w-full h-full bg-gradient-to-b from-slate-800 to-slate-950 rounded-[1px] flex items-center justify-center">
                  <Shield className="w-4 h-4 lg:w-5 lg:h-5 text-sky-300" />
                </div>
              </div>
              <div className="leading-tight min-w-0">
                <div className="font-display text-[10.5px] lg:text-xs font-bold tracking-[0.12em] uppercase text-white truncate">
                  {rank.title}
                </div>
                <div className="font-mono-hud text-[8.5px] lg:text-[10px] text-sky-300 uppercase tracking-wider truncate">
                  {profile.callsign} · {Number.isFinite(profile.xp) ? profile.xp : 0} XP
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenJetSelection}
              className="group text-left pl-0.5 pt-0.5 border-t border-slate-800/80 cursor-pointer"
              title="Open Hangar to switch aircraft or skins"
            >
              <div className="font-display text-xs lg:text-base font-bold tracking-wider uppercase text-slate-100 group-hover:text-amber-300 transition truncate">
                {selectedJet.name}
              </div>
              <div className="flex items-center gap-0.5 mt-0.5">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <Star
                    key={idx}
                    className={`w-2.5 h-2.5 lg:w-3.5 lg:h-3.5 ${
                      idx <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
            </button>
          </div>

          {/* Left Quick-Action Game Tiles (2-Column Grid on mobile landscape, 1-Column stack on desktop) */}
          <div className="pointer-events-auto grid grid-cols-2 lg:grid-cols-1 gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenRewards}
              title="Daily Login Rewards"
              className="game-chamfer-card game-tile-btn relative w-11 h-11 lg:w-13 lg:h-13 flex flex-col items-center justify-center transition cursor-pointer active:translate-y-0.5"
            >
              <div className="w-6 h-6 lg:w-8 lg:h-8 rounded-xs bg-slate-100 text-slate-950 overflow-hidden flex flex-col items-center justify-between border border-slate-300 shadow-sm">
                <div className="w-full bg-rose-600 text-[5.5px] lg:text-[6px] font-bold uppercase text-white text-center leading-tight py-[1px]">
                  DAILY
                </div>
                <span className="font-display text-[11px] lg:text-sm font-bold leading-none pb-0.5">
                  {currentDayOfMonth}
                </span>
              </div>
              {dailyReady && (
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 border-2 border-slate-950 shadow-[0_0_8px_rgba(244,63,94,0.9)]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAlliedSquadron}
              title={`Allied Squadron (${config.allyCount} wingmen)`}
              className="game-chamfer-card game-tile-btn relative w-11 h-11 lg:w-13 lg:h-13 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer active:translate-y-0.5"
            >
              <Users className="w-4 h-4 lg:w-5 lg:h-5 text-emerald-300" />
              <span className="font-display italic text-[8px] lg:text-[8.5px] font-bold text-emerald-200 uppercase leading-none tracking-wider">
                {config.allyCount} ALLY
              </span>
            </button>
          </div>
        </div>

        {/* GRID COL 2: OPEN 3D FIGHTER JET STAGE (Dedicated non-overlapping middle track) */}
        <div className="pointer-events-none relative min-w-0 flex items-end justify-start pb-2">
          <div className="hidden lg:block px-3 py-1 rounded-xs bg-slate-950/68 border-l-2 border-sky-400/75">
            <div className="aviation-metal-text font-display italic font-bold text-3xl xl:text-4xl tracking-[0.14em] uppercase leading-none">
              {selectedJet.designation}
            </div>
            <div className="font-mono-hud text-[10px] tracking-[0.22em] text-sky-300 uppercase mt-0.5">
              SKY DOMINION · DRAG TO INSPECT
            </div>
          </div>
        </div>

        {/* GRID COL 3: Timed Supply Drop Chest + Bottom Action Tile Grid (SORTIE & CONFIG) */}
        <div className="hub-side-rail-grid pointer-events-auto justify-items-end z-10">
          {/* Timed Supply Crate */}
          <button
            type="button"
            onClick={onOpenRewards}
            title="Tactical Supply Drop"
            className="relative flex flex-col items-end lg:items-center gap-1 cursor-pointer group active:translate-y-0.5 transition"
          >
            <div className="game-chamfer-card game-tile-btn relative w-11 h-11 lg:w-13 lg:h-13 flex items-center justify-center transition">
              {crateReady ? (
                <Gift className="w-5 h-5 lg:w-6 lg:h-6 text-amber-300" />
              ) : (
                <Package className="w-5 h-5 lg:w-6 lg:h-6 text-sky-300" />
              )}
              {crateReady && (
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-950 animate-pulse" />
              )}
            </div>
            <span className="game-chamfer-sm px-1.5 py-0.5 bg-slate-950/95 border border-amber-400/55 font-display italic text-[8.5px] lg:text-[10px] font-bold text-amber-200 tabular-nums tracking-wider whitespace-nowrap">
              {crateReady ? 'CLAIM FREE' : formatCountdownHhMmSs(crateRemainingMs)}
            </span>
          </button>

          {/* Bottom-Right Cluster: 2-Column Grid on mobile landscape so SORTIE never collides with CLAIM FREE */}
          <div className="grid grid-cols-2 lg:grid-cols-1 justify-items-end gap-2">
            <button
              type="button"
              data-testid="open-mission-setup-btn"
              onClick={onOpenMissionSetup}
              title="Mission Setup (Air/Naval, Maps, Weather, Enemies)"
              className="game-chamfer-card game-tile-btn w-11 h-11 lg:w-13 lg:h-13 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer active:translate-y-0.5"
            >
              <SlidersHorizontal className="w-4 h-4 lg:w-5 lg:h-5 text-amber-300" />
              <span className="font-display italic text-[8px] lg:text-[8.5px] font-bold text-amber-200 uppercase leading-none tracking-wider">
                SORTIE
              </span>
            </button>

            <button
              type="button"
              data-testid="open-settings-btn"
              onClick={onOpenSettings}
              title="Game Settings"
              aria-label="Open settings"
              className="game-chamfer-card game-tile-btn w-11 h-11 lg:w-13 lg:h-13 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer active:translate-y-0.5"
            >
              <Settings className="w-4 h-4 lg:w-5 lg:h-5 text-sky-300" />
              <span className="font-display italic text-[8px] lg:text-[8.5px] font-bold text-sky-200 uppercase leading-none tracking-wider">
                CONFIG
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          BOTTOM ANGLED TRAPEZOID GAMING NAVIGATION BAR (Reference-Matched)
         ===================================================================== */}
      <nav
        aria-label="Main game navigation"
        className="pointer-events-auto w-full pb-safe pl-safe pr-safe shrink-0"
      >
        <div className="max-w-5xl mx-auto px-1.5 lg:px-3 pt-1">
          <div className="grid grid-cols-5 items-end gap-0.5 sm:gap-1">
            {/* 1. MULTIPLAYER */}
            <button
              type="button"
              data-testid="open-multiplayer-btn"
              onClick={onOpenMultiplayer}
              className="nav-trap-left group relative h-11 lg:h-14 bg-gradient-to-b from-[#164e63] via-[#0f3447] to-[#081d2b] hover:from-[#1b6078] hover:to-[#0c293c] border-t-2 border-cyan-300/75 flex flex-col items-center justify-center gap-0.5 px-2 transition active:translate-y-0.5 cursor-pointer shadow-[0_-4px_18px_rgba(0,0,0,0.55)]"
            >
              <Users className="w-4 h-4 lg:w-5 lg:h-5 text-cyan-200 group-hover:scale-110 transition-transform" />
              <span className="font-display italic font-bold text-[9.5px] lg:text-xs tracking-[0.1em] uppercase text-white leading-none whitespace-nowrap">
                MULTIPLAYER
              </span>
            </button>

            {/* 2. REWARDS */}
            <div className="relative">
              <button
                type="button"
                data-testid="open-rewards-btn"
                onClick={onOpenRewards}
                className="nav-trap-mid-left group w-full h-11 lg:h-14 bg-gradient-to-b from-[#164e63] via-[#0f3447] to-[#081d2b] hover:from-[#1b6078] hover:to-[#0c293c] border-t-2 border-cyan-300/75 flex flex-col items-center justify-center gap-0.5 px-2 transition active:translate-y-0.5 cursor-pointer shadow-[0_-4px_18px_rgba(0,0,0,0.55)]"
              >
                <Trophy className="w-4 h-4 lg:w-5 lg:h-5 text-amber-300 group-hover:scale-110 transition-transform" />
                <span className="font-display italic font-bold text-[9.5px] lg:text-xs tracking-[0.1em] uppercase text-white leading-none whitespace-nowrap">
                  REWARDS
                </span>
              </button>
              {rewardsBadgeCount > 0 && (
                <span className="pointer-events-none absolute -top-1.5 right-2.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-slate-950 shadow-[0_0_8px_rgba(244,63,94,0.9)]" />
              )}
            </div>

            {/* 3. BATTLE (Prominent Raised Golden Center Hero CTA) */}
            <button
              type="button"
              data-start="true"
              data-testid="launch-battle-btn"
              onClick={onLaunch}
              className="nav-trap-center group relative h-13 lg:h-16 -mt-2 bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] hover:from-[#fef08a] hover:via-[#fbbf24] hover:to-[#d97706] border-t-2 border-amber-100 flex flex-col items-center justify-center gap-0.5 px-3 transition active:translate-y-0.5 cursor-pointer shadow-[0_-6px_28px_rgba(245,158,11,0.45)]"
            >
              {/* Fighter Jet Emblem SVG */}
              <svg
                viewBox="0 0 64 40"
                className="w-6 h-4 lg:w-9 lg:h-6 text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.45)] group-hover:-translate-y-0.5 transition-transform"
                aria-hidden="true"
              >
                <polygon
                  points="32,2 37,14 60,24 60,28 38,24 36,33 45,37 45,39 32,36 19,39 19,37 28,33 26,24 4,28 4,24 27,14"
                  fill="currentColor"
                />
              </svg>
              <span className="font-display italic font-bold text-sm lg:text-lg tracking-[0.14em] uppercase text-slate-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.45)] leading-none whitespace-nowrap">
                BATTLE
              </span>
            </button>

            {/* 4. HANGAR (Opens 3D Aircraft Garage & Skins) */}
            <button
              type="button"
              data-testid="open-jet-select-btn"
              onClick={onOpenJetSelection}
              className="nav-trap-mid-right group relative h-11 lg:h-14 bg-gradient-to-b from-[#164e63] via-[#0f3447] to-[#081d2b] hover:from-[#1b6078] hover:to-[#0c293c] border-t-2 border-cyan-300/75 flex flex-col items-center justify-center gap-0.5 px-2 transition active:translate-y-0.5 cursor-pointer shadow-[0_-4px_18px_rgba(0,0,0,0.55)]"
            >
              <Wrench className="w-4 h-4 lg:w-5 lg:h-5 text-sky-200 group-hover:scale-110 transition-transform" />
              <span className="font-display italic font-bold text-[9.5px] lg:text-xs tracking-[0.1em] uppercase text-white leading-none whitespace-nowrap">
                HANGAR
              </span>
            </button>

            {/* 5. CHALLENGES */}
            <div className="relative">
              <button
                type="button"
                data-testid="open-challenges-btn"
                onClick={onOpenChallenges}
                className="nav-trap-right group w-full h-11 lg:h-14 bg-gradient-to-b from-[#164e63] via-[#0f3447] to-[#081d2b] hover:from-[#1b6078] hover:to-[#0c293c] border-t-2 border-cyan-300/75 flex flex-col items-center justify-center gap-0.5 px-2 transition active:translate-y-0.5 cursor-pointer shadow-[0_-4px_18px_rgba(0,0,0,0.55)]"
              >
                <Crosshair className="w-4 h-4 lg:w-5 lg:h-5 text-sky-200 group-hover:scale-110 transition-transform" />
                <span className="font-display italic font-bold text-[9.5px] lg:text-xs tracking-[0.1em] uppercase text-white leading-none whitespace-nowrap">
                  CHALLENGES
                </span>
              </button>
              {claimableChallenges > 0 && (
                <span className="pointer-events-none absolute -top-1.5 right-3 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-slate-950 shadow-[0_0_8px_rgba(244,63,94,0.9)]" />
              )}
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
};
