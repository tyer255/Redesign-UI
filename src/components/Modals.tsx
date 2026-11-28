import React from 'react';
import { Moon, Sun, Volume2, VolumeX, X } from 'lucide-react';
import {
  AIRCRAFT_CATALOG,
  WEATHER_PRESETS,
  getWeatherOptionsForTheater,
  type GameConfig,
  type HudTheme,
  type RunSummary,
} from '../game/types';

interface BriefingModalProps {
  open: boolean;
  onClose: () => void;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="briefing-title">
      <div className="tactical-panel rounded-xl sm:rounded max-w-2xl w-full max-h-[90dvh] grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-slate-800 px-4 sm:px-5 py-2.5 sm:py-3">
          <h2 id="briefing-title" className="font-display text-sm sm:text-base font-bold tracking-[0.12em] sm:tracking-[0.14em] text-amber-400 uppercase truncate">
            Flight Briefing &amp; Combat Doctrine
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close briefing"
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto tac-scroll p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300 leading-relaxed content-start">
          <p>
            <strong className="text-slate-100">Flight Stick (Non-Inverted):</strong> Drag UP to climb, DOWN to dive, LEFT/RIGHT to bank and turn. Keyboard: <span className="font-mono-hud text-amber-300">W/S</span> or <span className="font-mono-hud text-amber-300">Up/Down</span> pitch, <span className="font-mono-hud text-amber-300">A/D</span> or <span className="font-mono-hud text-amber-300">Left/Right</span> turn.
          </p>
          <p>
            <strong className="text-slate-100">16 Combat Aircraft &amp; National Flag Skins:</strong> Visit the <span className="font-mono-hud text-amber-300">Garage</span> to inspect and fly 16 global fighters including the Su-30MKI, Su-57 Felon, F-35, F-22 Raptor, Rafale, Typhoon, Tejas, J-20, KF-21, Gripen, Kaan, and A-10 — each with 4 tactical finishes plus a unique <strong className="text-amber-300">National Special Edition</strong> flag livery.
          </p>
          <p>
            <strong className="text-slate-100">Autocannon, Homing &amp; Strict-Lock Barrage Missiles:</strong> Hold <span className="font-mono-hud text-amber-300">Space</span> for cannon fire. Hold <span className="font-mono-hud text-amber-300">E</span> / <span className="font-mono-hud text-amber-300">F</span> for single homing missiles. Hold <span className="font-mono-hud text-sky-300">B</span> / <span className="font-mono-hud text-sky-300">G</span> to fire a <strong className="text-sky-300">5-missile Barrage Salvo</strong> (10s cooldown): Barrage missiles home ONLY with a confirmed target lock; without lock they fire straight forward unguided.
          </p>
          <p>
            <strong className="text-slate-100">Military Base &amp; Allied Squadrons (0–20):</strong> On <span className="font-mono-hud text-amber-300">Military Base</span>, victory requires destroying EVERY enemy jet AND EVERY active SAM battery. Configure up to 20 AI <strong className="text-emerald-300">Allied Wingmen</strong> (green HUD circles, friendly-fire safe) to battle hostile jets (red HUD circles) and enemy fleets alongside you.
          </p>
          <p>
            <strong className="text-slate-100">Countermeasures &amp; Maneuvers:</strong> Deploy Flares (<span className="font-mono-hud text-amber-300">Q</span>) on RWR Missile Lock, ignite Afterburners (<span className="font-mono-hud text-amber-300">Shift</span>), or execute a Barrel Roll (<span className="font-mono-hud text-amber-300">R</span>).
          </p>
          <p>
            <strong className="text-slate-100">Day/Night &amp; Weather:</strong> Toggle Moonlit Night Mode for starry skies, lit settlements, and aircraft lighting. Cycle theater weather (<span className="font-mono-hud text-amber-300">V</span>) including Active Snowfall on Snow Mountain and Sandstorms on Desert Canyon.
          </p>
          <p className="pt-2 border-t border-slate-800 text-sky-300/90">
            <strong>Naval Strike &amp; Co-op Multiplayer:</strong> Fly solo or team up with up to 4 pilots in Naval Strike Co-op, Team Air Combat, Free-For-All, or 1v1 Duel. Press <span className="font-mono-hud text-amber-300">Tab</span> in multiplayer to inspect live Carriers Sunk, Warships Sunk, and Jets Downed.
          </p>
        </div>

        <div className="sm:hidden px-4 py-3 pb-safe border-t border-slate-800 bg-slate-950/90 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-display text-xs font-bold tracking-[0.14em] uppercase cursor-pointer"
          >
            Close Briefing
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  open: boolean;
  config: GameConfig;
  onUpdateConfig: (patch: Partial<GameConfig>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, config, onUpdateConfig, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="tactical-panel rounded-xl sm:rounded max-w-xl w-full max-h-[90dvh] grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-slate-800 px-4 sm:px-5 py-2.5 sm:py-3">
          <h2 id="settings-title" className="font-display text-sm sm:text-base font-bold tracking-[0.14em] sm:tracking-[0.16em] text-slate-100 uppercase truncate">
            Avionics &amp; Flight Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto tac-scroll p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 content-start">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="settings-sens" className="text-[11px] font-mono-hud text-slate-300 uppercase">
                Flight Stick Sensitivity
              </label>
              <span className="font-mono-hud text-xs font-bold text-amber-400">{config.sensitivity.toFixed(1)}x</span>
            </div>
            <input
              id="settings-sens"
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={config.sensitivity}
              onChange={(e) => onUpdateConfig({ sensitivity: Number(e.target.value) })}
              className="w-full tac-slider"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2.5 border-t border-slate-800/80">
            <div>
              <div className="text-[11px] font-mono-hud text-slate-300 uppercase">HUD Phosphor Color</div>
              <div className="text-[10px] text-slate-500">Applies to reticle, radar &amp; flight telemetry</div>
            </div>
            <div className="grid grid-cols-3 sm:flex gap-1.5">
              {(['green', 'amber', 'cyan'] as HudTheme[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onUpdateConfig({ hudTheme: t })}
                  className={`min-h-[42px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg sm:rounded text-[11px] font-medium capitalize border transition-colors cursor-pointer ${
                    config.hudTheme === t
                      ? t === 'green'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : t === 'amber'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-800/80">
            <div className="min-w-0">
              <div className="text-[11px] font-mono-hud text-slate-300 uppercase">Missile Seeker Lock Assist</div>
              <div className="text-[10px] text-slate-500">Faster radar acquisition when locking targets</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ autoLock: !config.autoLock })}
              className={`min-h-[42px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg sm:rounded text-xs font-mono-hud font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                config.autoLock
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {config.autoLock ? 'AUTO' : 'MANUAL'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-800/80">
            <div className="min-w-0">
              <div className="text-[11px] font-mono-hud text-slate-300 uppercase">Engine &amp; Combat Audio</div>
              <div className="text-[10px] text-slate-500">Jet turbines, cannon, explosions &amp; RWR tones</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ soundEnabled: !config.soundEnabled })}
              className={`min-h-[42px] sm:min-h-[38px] px-3 py-1.5 rounded-lg sm:rounded text-xs font-mono-hud font-bold border flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                config.soundEnabled
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {config.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{config.soundEnabled ? 'ENABLED' : 'MUTED'}</span>
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-2.5 border-t border-slate-800 bg-slate-950/90 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[42px] py-2 rounded-lg sm:rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xs font-bold tracking-[0.14em] uppercase cursor-pointer"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  open: boolean;
  config: GameConfig;
  isMultiplayer?: boolean;
  onUpdateConfig: (patch: Partial<GameConfig>) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnHangar: () => void;
  onLeaveMultiplayer?: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  config,
  isMultiplayer = false,
  onUpdateConfig,
  onResume,
  onRestart,
  onReturnHangar,
  onLeaveMultiplayer,
}) => {
  if (!open) return null;
  const activeJet = AIRCRAFT_CATALOG[config.aircraft];
  const weatherOptions = getWeatherOptionsForTheater(config.gameMode, config.map);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div className="tactical-panel rounded-xl sm:rounded p-4 sm:p-6 pb-safe max-w-sm w-full max-h-[90dvh] overflow-y-auto tac-scroll space-y-4">
        <div className="text-center border-b border-slate-800 pb-3">
          <h2 id="pause-title" className="font-display text-xl font-bold tracking-[0.18em] text-slate-100 uppercase">
            Mission Paused
          </h2>
          <div className="font-mono-hud text-[10px] text-amber-400 mt-0.5 uppercase">
            {activeJet.name} · {config.timeOfDay === 'night' ? 'Night Ops' : 'Daylight'}
          </div>
        </div>

        <div className="space-y-3.5">
          <div>
            <div className="flex justify-between text-xs font-mono-hud mb-1.5">
              <label htmlFor="pause-sens" className="text-slate-400">FLIGHT SENSITIVITY</label>
              <span className="text-amber-400 font-bold">{config.sensitivity.toFixed(1)}x</span>
            </div>
            <input
              id="pause-sens"
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={config.sensitivity}
              onChange={(e) => onUpdateConfig({ sensitivity: Number(e.target.value) })}
              className="w-full tac-slider"
            />
          </div>

          {!isMultiplayer && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateConfig({ timeOfDay: 'day' })}
                className={`min-h-[42px] sm:min-h-0 py-1.5 px-2 rounded-lg sm:rounded text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer ${
                  config.timeOfDay === 'day'
                    ? 'bg-slate-800 border-amber-400 text-amber-300'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Day Mode</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateConfig({ timeOfDay: 'night' })}
                className={`min-h-[42px] sm:min-h-0 py-1.5 px-2 rounded-lg sm:rounded text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer ${
                  config.timeOfDay === 'night'
                    ? 'bg-indigo-950 border-sky-400 text-sky-200'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Night Mode</span>
              </button>
            </div>
          )}

          <div>
            <div className="text-[11px] font-mono-hud text-slate-400 mb-1.5">WEATHER CONDITION</div>
            <div className="grid grid-cols-2 gap-1.5">
              {weatherOptions.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onUpdateConfig({ weather: w })}
                  className={`min-h-[42px] sm:min-h-0 py-1.5 px-2 rounded-lg sm:rounded text-xs font-medium border cursor-pointer ${
                    config.weather === w
                      ? 'bg-slate-800 border-amber-400 text-amber-300'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {WEATHER_PRESETS[w].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[44px] py-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-sm font-bold tracking-[0.14em] uppercase cursor-pointer"
          >
            Resume Flight
          </button>
          {!isMultiplayer && (
            <button
              type="button"
              onClick={onRestart}
              className="w-full min-h-[44px] py-2.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-display text-sm font-semibold tracking-[0.12em] uppercase cursor-pointer"
            >
              Restart Mission
            </button>
          )}
          <button
            type="button"
            onClick={onReturnHangar}
            className="w-full min-h-[44px] py-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-display text-sm font-semibold tracking-[0.12em] uppercase cursor-pointer"
          >
            {isMultiplayer ? 'Return to Room Lobby' : 'Return to Hangar'}
          </button>
          {isMultiplayer && onLeaveMultiplayer && (
            <button
              type="button"
              onClick={onLeaveMultiplayer}
              className="w-full min-h-[44px] py-2.5 rounded bg-red-950/85 hover:bg-red-900 border border-red-500/60 text-red-100 font-display text-sm font-semibold tracking-[0.12em] uppercase cursor-pointer"
            >
              Leave Multiplayer Room
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface MissionEndModalProps {
  summary: RunSummary | null;
  onRestart: () => void;
  onReturnHangar: () => void;
}

export const MissionEndModal: React.FC<MissionEndModalProps> = ({ summary, onRestart, onReturnHangar }) => {
  if (!summary) return null;
  const mins = String(Math.floor(summary.missionTime / 60)).padStart(2, '0');
  const secs = String(Math.floor(summary.missionTime % 60)).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="end-title">
      <div className="tactical-panel rounded-xl sm:rounded p-3.5 sm:p-6 pb-safe max-w-md w-full max-h-[90dvh] overflow-y-auto tac-scroll space-y-4 sm:space-y-5 border-slate-700">
        <div className="text-center space-y-1.5">
          <div className={`font-mono-hud text-xs font-bold tracking-[0.2em] uppercase ${summary.victory ? 'text-emerald-400' : 'text-red-400'}`}>
            {summary.victory
              ? summary.gameMode === 'naval'
                ? 'Hostile Fleet Neutralized'
                : summary.map === 'base'
                  ? 'Total Airbase Destruction Confirmed'
                  : 'Air Superiority Achieved'
              : 'Aircraft Lost in Action'}
          </div>
          <h2 id="end-title" className="font-display text-2xl sm:text-3xl font-bold tracking-[0.14em] text-slate-50 uppercase">
            {summary.victory ? 'Mission Completed' : 'Mission Failed'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            {summary.victory
              ? summary.gameMode === 'naval'
                ? 'All hostile aircraft carriers and escort warships have been sunk.'
                : summary.map === 'base'
                  ? 'Every enemy fighter jet and active ground-based air defence system has been destroyed.'
                  : 'All hostile interceptor squadrons have been cleared from the airspace.'
              : summary.defeatedBySam
                ? `Your ${summary.aircraftName} was intercepted by ${summary.defeatedBySam} surface-to-air defence fire.`
                : `Your ${summary.aircraftName} sustained fatal combat damage. Scramble again to reclaim the skies.`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-slate-950/75 rounded p-4 border border-slate-800 font-mono-hud">
          <div>
            <div className="text-[10px] text-slate-500">FINAL SCORE</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              {(summary.missionScore ?? summary.kills * 500).toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500">ENEMY JETS DESTROYED</div>
            <div className="text-lg font-bold text-amber-400 mt-0.5">
              {summary.gameMode === 'air' ? `${summary.kills} / ${summary.totalEnemies}` : summary.kills}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500">
              {summary.gameMode === 'naval' ? 'SHIPS SUNK' : 'SORTIE TIME'}
            </div>
            <div className="text-lg font-bold text-sky-400 mt-0.5">
              {summary.gameMode === 'naval' ? `${summary.shipsSunk} / ${summary.totalShips}` : `${mins}:${secs}`}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500">AIRCRAFT / TIER</div>
            <div className="text-xs font-bold text-slate-100 mt-1 truncate">
              {summary.aircraftName} · {summary.difficultyLabel}
            </div>
          </div>
          {(summary.totalSams ?? 0) > 0 && (
            <div>
              <div className="text-[10px] text-slate-500">GROUND DEFENCES DESTROYED</div>
              <div className="text-sm font-bold text-orange-400 mt-0.5">
                {summary.samsDestroyed ?? 0} / {summary.totalSams}
              </div>
            </div>
          )}
          {(summary.alliesSpawned ?? 0) > 0 && (
            <div>
              <div className="text-[10px] text-slate-500">ALLIED SQUADRON</div>
              <div className="text-sm font-bold text-emerald-300 mt-0.5">
                {summary.alliesSurvived ?? 0} / {summary.alliesSpawned} SURVIVED
              </div>
            </div>
          )}
          {(summary.barrageKills ?? 0) > 0 && (
            <div>
              <div className="text-[10px] text-slate-500">BARRAGE 5x KILLS</div>
              <div className="text-sm font-bold text-sky-300 mt-0.5">
                {summary.barrageKills}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 min-h-[44px] py-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-sm font-bold tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer"
          >
            {summary.victory ? 'Restart Mission' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onReturnHangar}
            className="flex-1 min-h-[44px] py-3 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-display text-sm font-semibold tracking-[0.12em] uppercase whitespace-nowrap cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
