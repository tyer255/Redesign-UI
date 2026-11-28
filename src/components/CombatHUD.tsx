import React, { useEffect, useRef, useState } from 'react';
import {
  CloudRain,
  Crosshair,
  Eye,
  Flame,
  Pause,
  RotateCw,
  ShieldAlert,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  AIRCRAFT_CATALOG,
  WEATHER_PRESETS,
  type CameraMode,
  type CinemaUIState,
  type GameConfig,
  type HudRefs,
  type WeatherMode,
} from '../game/types';
import type { MultiplayerMode, MultiplayerPlayer } from '../multiplayer/protocol';

export interface MultiplayerHudInfo {
  mode: MultiplayerMode;
  peerName: string;
  peerSkinName: string;
  pingMs: number;
  players: MultiplayerPlayer[];
  myPlayerId: string | null;
}

interface CombatHUDProps {
  visible: boolean;
  config: GameConfig;
  cameraMode: CameraMode;
  weather: WeatherMode;
  cinema: CinemaUIState;
  toast: string | null;
  mpHud?: MultiplayerHudInfo | null;
  hudRefsObj: React.MutableRefObject<HudRefs>;
  onToggleCamera: () => void;
  onCycleTarget: () => void;
  onCycleWeather: () => void;
  onPause: () => void;
  onDeployFlares: () => void;
  onBarrelRoll: () => void;
  onSkipCinema: () => void;
  onJoystickMove: (nx: number, ny: number) => void;
  onHoldAction: (action: 'gun' | 'missile' | 'boost' | 'barrage', active: boolean) => void;
}

export const CombatHUD: React.FC<CombatHUDProps> = ({
  visible,
  config,
  cameraMode,
  weather,
  cinema,
  toast,
  mpHud,
  hudRefsObj,
  onToggleCamera,
  onCycleTarget,
  onCycleWeather,
  onPause,
  onDeployFlares,
  onBarrelRoll,
  onSkipCinema,
  onJoystickMove,
  onHoldAction,
}) => {
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);

  // Tab key toggles live Multiplayer Scoreboard
  useEffect(() => {
    if (!visible || !mpHud) {
      setScoreboardOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        setScoreboardOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, mpHud]);

  const activeJet = AIRCRAFT_CATALOG[config.aircraft] ?? AIRCRAFT_CATALOG.su30;

  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    const knob = joyKnobRef.current;
    if (!base || !knob) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    knob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    // Strictly non-inverted: dragging UP (dy < 0) => +ny => climb
    onJoystickMove(dx / maxR, -(dy / maxR));
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate3d(0, 0, 0)';
    onJoystickMove(0, 0);
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.preventDefault();
    resetJoystick();
  };

  const holdProps = (action: 'gun' | 'missile' | 'boost' | 'barrage') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onHoldAction(action, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onHoldAction(action, false);
    },
    onPointerCancel: () => onHoldAction(action, false),
  });

  const isMpNaval = mpHud?.mode === 'coop_naval';
  const isMpPvp = mpHud && (mpHud.mode === 'duel' || mpHud.mode === 'team_air' || mpHud.mode === 'ffa_air');

  return (
    <>
      {/* Cinematic Letterbox Bars */}
      <div className="cinema-bar top-0 pt-safe flex items-center justify-between gap-2 px-3 sm:px-8 overflow-hidden">
        {cinema.active && (
          <>
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 font-display text-[11px] sm:text-sm font-bold tracking-[0.14em] sm:tracking-[0.2em] text-amber-400 uppercase">
              <span className="w-2 h-2 bg-red-500 inline-block shrink-0" aria-hidden="true" />
              <span className="truncate">{cinema.badge}</span>
            </div>
            <button
              type="button"
              onClick={onSkipCinema}
              className="pointer-events-auto shrink-0 min-h-[34px] px-3 sm:px-3.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-600 text-[11px] sm:text-xs font-mono-hud text-slate-200 tracking-wider cursor-pointer transition-colors"
            >
              SKIP
            </button>
          </>
        )}
      </div>
      <div className="cinema-bar bottom-0 pb-safe flex items-center justify-center overflow-hidden px-3 sm:px-6">
        {cinema.active && (
          <div className="font-display text-[11px] sm:text-sm font-semibold tracking-[0.12em] sm:tracking-[0.16em] text-slate-100 uppercase text-center truncate max-w-full">
            {cinema.subtitle}
          </div>
        )}
      </div>

      {/* Cockpit Structural Canopy Frame + Dynamic Rain Droplet Glass Canvas */}
      <div
        ref={(el) => {
          hudRefsObj.current.cockpitFrame = el;
        }}
        className={`fixed inset-0 pointer-events-none z-10 ${visible && cameraMode === 'cockpit' ? 'block' : 'hidden'}`}
      >
        <canvas
          ref={(el) => {
            hudRefsObj.current.rainCanvas = el;
          }}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
        <svg className="w-full h-full" viewBox="0 0 1200 700" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 0,700 L 72,115 Q 600,-18 1128,115 L 1200,700" fill="none" stroke="#141a22" strokeWidth="22" />
          <path d="M 0,700 L 72,115 Q 600,-18 1128,115 L 1200,700" fill="none" stroke="#475569" strokeWidth="2.5" opacity="0.7" />
          <polygon
            points="475,555 505,180 695,180 725,555"
            fill="rgba(52, 211, 153, 0.03)"
            stroke="var(--hud-border)"
            strokeWidth="1.6"
          />
          <path d="M 0,700 L 0,618 Q 600,535 1200,618 L 1200,700 Z" fill="#0b0f16" stroke="#334155" strokeWidth="2.5" />
        </svg>

        {/* Crisp Non-Stretched Cockpit MFD Avionics Readout */}
        <div className="fixed bottom-3 lg:bottom-[5.5%] left-1/2 -translate-x-1/2 w-[178px] lg:w-[232px] rounded bg-[#070d16]/95 border border-slate-700/90 px-2.5 py-1 lg:py-1.5 font-mono-hud shadow-lg">
          <div className="hud-text text-[8.5px] lg:text-[10px] font-bold tracking-[0.1em] border-b border-slate-800 pb-0.5 truncate">
            {activeJet.handling.radarLabel}
          </div>
          <div className="flex items-center justify-between gap-2 text-[8px] lg:text-[9px] mt-0.5 lg:mt-1">
            <span className="text-slate-400">
              MASTER ARM <strong className="text-amber-400">LIVE</strong>
            </span>
            <span className="text-emerald-400 font-bold">TWS ACT</span>
          </div>
          <div className="text-[7.5px] lg:text-[8.5px] text-slate-500 mt-0.5 truncate">
            {activeJet.handling.ordnanceLabel}
          </div>
        </div>
      </div>

      {/* Peripheral Hit / Critical Hull Damage Vignette */}
      <div
        ref={(el) => {
          hudRefsObj.current.damageVignette = el;
        }}
        className="fixed inset-0 pointer-events-none z-15 transition-opacity duration-75"
        style={{
          opacity: 0,
          background: 'radial-gradient(circle at 50% 50%, transparent 56%, rgba(220, 38, 38, 0.55) 100%)',
        }}
      />

      {/* Active Combat HUD */}
      <div className={`fixed inset-0 z-20 pointer-events-none ${visible ? 'block' : 'hidden'}`}>
        {/* Top Row: Compact Perimeter Clusters */}
        <div className="pt-safe pl-safe pr-safe">
          <div className="flex items-start justify-between p-1.5 lg:p-4 gap-1.5 lg:gap-2">
            {/* Top-Left: Hull Integrity, Afterburner & Flight Telemetry */}
            <div className="hud-box rounded px-2 lg:px-3 py-1.5 lg:py-2 w-[144px] lg:w-60 space-y-1 lg:space-y-2 shrink-0">
            <div>
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono-hud tracking-wider">
                <span className="hud-text font-semibold truncate">
                  {activeJet.designation}
                  <span className="hidden lg:inline"> HULL</span>
                </span>
                <span
                  ref={(el) => {
                    hudRefsObj.current.hpText = el;
                  }}
                  className="text-slate-100 font-bold shrink-0"
                >
                  100%
                </span>
              </div>
              <div className="relative w-full h-2 bg-slate-950 border border-slate-700/80 mt-1 overflow-hidden">
                <div
                  ref={(el) => {
                    hudRefsObj.current.hpGhostBar = el;
                  }}
                  className="absolute inset-0 bg-amber-300/60 origin-left"
                  style={{ transform: 'scaleX(1)' }}
                />
                <div
                  ref={(el) => {
                    hudRefsObj.current.hpBar = el;
                  }}
                  className="absolute inset-0 bg-emerald-400 origin-left"
                  style={{ transform: 'scaleX(1)' }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono-hud tracking-wider">
                <span className="text-sky-400 truncate">
                  <span className="sm:hidden">BOOST</span>
                  <span className="hidden sm:inline">
                    {activeJet.handling.hasAfterburner ? 'AFTERBURNER' : 'TURBO BOOST'}
                  </span>
                </span>
                <span
                  ref={(el) => {
                    hudRefsObj.current.boostText = el;
                  }}
                  className="text-slate-300 shrink-0"
                >
                  100%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-950 border border-slate-800 mt-1 overflow-hidden">
                <div
                  ref={(el) => {
                    hudRefsObj.current.boostBar = el;
                  }}
                  className="h-full bg-sky-400 origin-left"
                  style={{ transform: 'scaleX(1)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-800/80 font-mono-hud text-[10px]">
              <div className="min-w-0">
                <div className="text-slate-500 text-[8.5px] sm:text-[9px]">
                  IAS<span className="sm:hidden"> KT</span>
                </div>
                <div className="hud-text font-bold text-[11px] sm:text-xs leading-tight">
                  <span
                    ref={(el) => {
                      hudRefsObj.current.speedVal = el;
                    }}
                  >
                    540
                  </span>
                  <span className="hidden sm:inline text-[9px] text-slate-400 ml-0.5">KT</span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-slate-500 text-[8.5px] sm:text-[9px]">
                  ALT<span className="sm:hidden"> FT</span>
                </div>
                <div className="hud-text font-bold text-[11px] sm:text-xs leading-tight">
                  <span
                    ref={(el) => {
                      hudRefsObj.current.altVal = el;
                    }}
                  >
                    1360
                  </span>
                  <span className="hidden sm:inline text-[9px] text-slate-400 ml-0.5">FT</span>
                </div>
              </div>
              <div className="text-right min-w-0">
                <div className="text-slate-500 text-[8.5px] sm:text-[9px] truncate">
                  <span
                    ref={(el) => {
                      hudRefsObj.current.machVal = el;
                    }}
                  >
                    M 0.82
                  </span>
                </div>
                <div className="text-amber-300 font-bold text-[11px] sm:text-xs leading-tight">
                  <span
                    ref={(el) => {
                      hudRefsObj.current.gForceVal = el;
                    }}
                  >
                    1.0G
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Top-Center: Heading Tape, Mission Counters & Compact Utility Controls */}
          <div className="flex flex-col items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
            <div className="hud-box rounded px-2 sm:px-3.5 py-1 sm:py-1.5 flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-4 gap-y-0.5 font-mono-hud text-[9.5px] sm:text-xs max-w-full">
              <div className="hidden sm:block">
                <span className="text-slate-400 mr-1">HDG</span>
                <span
                  ref={(el) => {
                    hudRefsObj.current.hdgVal = el;
                  }}
                  className="hud-text font-bold"
                >
                  000°
                </span>
              </div>

              {mpHud ? (
                isMpNaval ? (
                  <>
                    <div className="hidden sm:block h-3 w-px bg-slate-700" aria-hidden="true" />
                    <div className="text-sky-400 font-bold">NAVAL CO-OP</div>
                    <div>
                      <span className="text-slate-400 mr-1">CVN</span>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.carriersLeftVal = el;
                        }}
                        className="text-amber-400 font-bold"
                      >
                        0
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 mr-1">DDG</span>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.warshipsLeftVal = el;
                        }}
                        className="text-sky-400 font-bold"
                      >
                        0
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 mr-1">AIR</span>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.navalJetsVal = el;
                        }}
                        className="text-red-400 font-bold"
                      >
                        0
                      </span>
                    </div>
                    <div className="hidden sm:block text-[10px] text-emerald-400">{mpHud.pingMs}ms</div>
                  </>
                ) : isMpPvp ? (
                  <>
                    <div className="hidden sm:block h-3 w-px bg-slate-700" aria-hidden="true" />
                    <div className="text-red-400 font-bold tracking-wider">
                      {mpHud.mode === 'duel' ? '1V1 DUEL' : mpHud.mode === 'team_air' ? 'TEAM AIR' : 'FFA'}
                    </div>
                    <div className="h-3 w-px bg-slate-700" aria-hidden="true" />
                    <div className="flex items-center gap-2">
                      <span
                        ref={(el) => {
                          hudRefsObj.current.peerNameVal = el;
                        }}
                        className="text-red-300 font-bold max-w-[90px] truncate"
                      >
                        {(mpHud.peerName || 'WINGMAN').toUpperCase()}
                      </span>
                      <div className="w-16 sm:w-20 h-2 bg-slate-950 border border-red-500/60 overflow-hidden">
                        <div
                          ref={(el) => {
                            hudRefsObj.current.peerHpBar = el;
                          }}
                          className="h-full bg-red-500 origin-left"
                          style={{ transform: 'scaleX(1)' }}
                        />
                      </div>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.peerHpText = el;
                        }}
                        className="text-red-200 font-bold"
                      >
                        100%
                      </span>
                    </div>
                    <div className="hidden sm:block text-[10px] text-emerald-400">{mpHud.pingMs}ms</div>
                  </>
                ) : (
                  <>
                    <div className="hidden sm:block h-3 w-px bg-slate-700" aria-hidden="true" />
                    <div>
                      <span className="text-slate-400 mr-1">HOSTILES</span>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.enemiesLeftVal = el;
                        }}
                        className="text-red-400 font-bold"
                      >
                        0
                      </span>
                    </div>
                    <div className="h-3 w-px bg-slate-700" aria-hidden="true" />
                    <div>
                      <span className="text-slate-400 mr-1">YOU</span>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.killsVal = el;
                        }}
                        className="text-amber-400 font-bold"
                      >
                        0
                      </span>
                    </div>
                    <div className="h-3 w-px bg-slate-700" aria-hidden="true" />
                    <div className="flex items-center gap-1.5">
                      <span
                        ref={(el) => {
                          hudRefsObj.current.peerNameVal = el;
                        }}
                        className="text-sky-300 font-bold max-w-[70px] truncate"
                      >
                        {(mpHud.peerName || 'WINGMAN').toUpperCase()}
                      </span>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.peerKillsVal = el;
                        }}
                        className="text-sky-200 font-bold"
                      >
                        0
                      </span>
                      <div className="hidden sm:block w-12 h-1.5 bg-slate-950 border border-sky-500/60 overflow-hidden">
                        <div
                          ref={(el) => {
                            hudRefsObj.current.peerHpBar = el;
                          }}
                          className="h-full bg-sky-400 origin-left"
                          style={{ transform: 'scaleX(1)' }}
                        />
                      </div>
                      <span
                        ref={(el) => {
                          hudRefsObj.current.peerHpText = el;
                        }}
                        className="hidden sm:inline text-[10px] text-sky-300"
                      >
                        100%
                      </span>
                    </div>
                  </>
                )
              ) : config.gameMode === 'air' ? (
                <>
                  <div className="hidden sm:block h-3 w-px bg-slate-700" aria-hidden="true" />
                  <div>
                    <span className="text-slate-400 mr-1">HOSTILES</span>
                    <span
                      ref={(el) => {
                        hudRefsObj.current.enemiesLeftVal = el;
                      }}
                      className="text-red-400 font-bold"
                    >
                      {config.enemyCount}
                    </span>
                  </div>
                  <div className="h-3 w-px bg-slate-700" aria-hidden="true" />
                  <div>
                    <span className="text-slate-400 mr-1">KILLS</span>
                    <span
                      ref={(el) => {
                        hudRefsObj.current.killsVal = el;
                      }}
                      className="text-amber-400 font-bold"
                    >
                      0
                    </span>
                  </div>
                  {config.map === 'base' && (
                    <>
                      <div className="h-3 w-px bg-slate-700" aria-hidden="true" />
                      <div>
                        <span className="text-slate-400 mr-1">SAM</span>
                        <span
                          ref={(el) => {
                            hudRefsObj.current.samsLeftVal = el;
                          }}
                          data-testid="hud-sams-left"
                          className="text-orange-400 font-bold"
                        >
                          0
                        </span>
                      </div>
                    </>
                  )}
                  {config.allyCount > 0 && (
                    <>
                      <div className="h-3 w-px bg-slate-700" aria-hidden="true" />
                      <div>
                        <span className="text-slate-400 mr-1">ALLIES</span>
                        <span
                          ref={(el) => {
                            hudRefsObj.current.alliesLeftVal = el;
                          }}
                          data-testid="hud-allies-left"
                          className="text-emerald-400 font-bold"
                        >
                          {config.allyCount}
                        </span>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="hidden sm:block h-3 w-px bg-slate-700" aria-hidden="true" />
                  <div>
                    <span className="text-slate-400 mr-1">CVN</span>
                    <span
                      ref={(el) => {
                        hudRefsObj.current.carriersLeftVal = el;
                      }}
                      className="text-amber-400 font-bold"
                    >
                      {config.carrierCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 mr-1">DDG</span>
                    <span
                      ref={(el) => {
                        hudRefsObj.current.warshipsLeftVal = el;
                      }}
                      className="text-sky-400 font-bold"
                    >
                      {config.warshipCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 mr-1">AIR</span>
                    <span
                      ref={(el) => {
                        hudRefsObj.current.navalJetsVal = el;
                      }}
                      className="text-red-400 font-bold"
                    >
                      0
                    </span>
                  </div>
                  {config.allyCount > 0 && (
                    <>
                      <div className="h-3 w-px bg-slate-700" aria-hidden="true" />
                      <div>
                        <span className="text-slate-400 mr-1">ALLIES</span>
                        <span
                          ref={(el) => {
                            hudRefsObj.current.alliesLeftVal = el;
                          }}
                          data-testid="hud-allies-left"
                          className="text-emerald-400 font-bold"
                        >
                          {config.allyCount}
                        </span>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>

            {/* Utility Strip */}
            <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleCamera();
                }}
                className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hud-box hover:bg-slate-800/90 active:bg-slate-800 rounded px-2 sm:px-2.5 py-1 text-[9.5px] sm:text-[10px] font-mono-hud text-slate-200 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-slate-400" aria-hidden="true" />
                <span className="sm:hidden">{cameraMode === 'chase' ? 'CAM' : 'CKP'}</span>
                <span className="hidden sm:inline">{cameraMode === 'chase' ? 'CHASE [C]' : 'COCKPIT [C]'}</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleTarget();
                }}
                className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hud-box hover:bg-slate-800/90 active:bg-slate-800 rounded px-2 sm:px-2.5 py-1 text-[9.5px] sm:text-[10px] font-mono-hud text-slate-200 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Crosshair className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-slate-400" aria-hidden="true" />
                <span className="sm:hidden">TGT</span>
                <span className="hidden sm:inline">TGT [T]</span>
              </button>

              {mpHud ? (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-scoreboard-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setScoreboardOpen((prev) => !prev);
                  }}
                  className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hud-box hover:bg-slate-800/90 active:bg-slate-800 rounded px-2 sm:px-2.5 py-1 text-[9.5px] sm:text-[10px] font-mono-hud text-amber-300 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-amber-400" aria-hidden="true" />
                  <span className="sm:hidden">SCR</span>
                  <span className="hidden sm:inline">SCORE [TAB]</span>
                </button>
              ) : (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleWeather();
                  }}
                  className="hidden sm:flex hud-box hover:bg-slate-800/90 rounded px-2.5 py-1 text-[10px] font-mono-hud text-slate-200 items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CloudRain className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  <span>{(WEATHER_PRESETS[weather]?.label ?? 'Clear').toUpperCase()} [V]</span>
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Mission"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hud-box hover:bg-slate-800/90 active:bg-slate-800 rounded px-2 sm:px-2.5 py-1 text-[9.5px] sm:text-[10px] font-mono-hud text-slate-200 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Pause className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-slate-400" aria-hidden="true" />
                <span className="hidden sm:inline">PAUSE</span>
              </button>
            </div>
          </div>

          {/* Top-Right: Tactical Radar Scope */}
          <div className="hud-box rounded-full p-0.5 lg:p-1 shrink-0">
            <canvas
              ref={(el) => {
                hudRefsObj.current.radarCanvas = el;
              }}
              width={116}
              height={116}
              className="w-15 h-15 lg:w-28 lg:h-28 rounded-full block"
            />
          </div>
          </div>
        </div>

        {/* Military Base Complete Destruction Mission Objectives Panel */}
        {!mpHud && config.gameMode === 'air' && config.map === 'base' && (
          <div
            ref={(el) => {
              hudRefsObj.current.objPanel = el;
            }}
            data-testid="military-objectives-panel"
            className="fixed left-1.5 lg:left-4 top-[5.8rem] lg:top-38 z-22 w-[144px] lg:w-60 hud-box rounded px-2 lg:px-2.5 py-1 lg:py-2 font-mono-hud text-[8.5px] lg:text-[10px] space-y-0.5 lg:space-y-1 pointer-events-none"
          >
            <div className="flex items-center justify-between gap-1.5 border-b border-slate-800 pb-0.5 lg:pb-1">
              <span className="text-amber-400 font-bold tracking-[0.08em] lg:tracking-[0.12em] text-[8px] lg:text-[9.5px] whitespace-nowrap">
                OBJECTIVES
              </span>
              <span
                ref={(el) => {
                  hudRefsObj.current.objStatusVal = el;
                }}
                data-testid="obj-status-val"
                className="text-amber-300 font-bold text-[7.5px] lg:text-[9px] whitespace-nowrap"
              >
                IN PROGRESS
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>ENEMY JETS LEFT</span>
              <span
                ref={(el) => {
                  hudRefsObj.current.objEnemiesVal = el;
                }}
                data-testid="obj-enemies-val"
                className="text-red-400 font-bold"
              >
                {config.enemyCount}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span>GROUND DEFENCES</span>
              <span
                ref={(el) => {
                  hudRefsObj.current.objSamsVal = el;
                }}
                data-testid="obj-sams-val"
                className="text-orange-400 font-bold"
              >
                0
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-800/80 pt-1 text-slate-100 font-bold">
              <span>TOTAL REMAINING</span>
              <span
                ref={(el) => {
                  hudRefsObj.current.objTotalVal = el;
                }}
                data-testid="obj-total-val"
                className="text-amber-300"
              >
                {config.enemyCount}
              </span>
            </div>
          </div>
        )}

        {/* Live Tab-Toggleable Multiplayer Scoreboard Overlay */}
        {mpHud && scoreboardOpen && (
          <div
            data-testid="live-mp-scoreboard"
            className="fixed top-20 sm:top-26 left-1/2 -translate-x-1/2 z-35 pointer-events-auto w-[94vw] max-w-xl"
          >
            <div className="tactical-panel rounded-lg sm:rounded p-3 sm:p-3.5 border-sky-400/60 space-y-2">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                <span className="font-display text-xs font-bold tracking-[0.12em] sm:tracking-[0.14em] text-amber-400 uppercase flex items-center gap-1.5 truncate">
                  <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Live Combat Scoreboard</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="hidden sm:inline font-mono-hud text-[10px] text-slate-400">
                    TAB OR SCORE TO HIDE
                  </span>
                  <button
                    type="button"
                    onClick={() => setScoreboardOpen(false)}
                    aria-label="Close scoreboard"
                    className="w-9 h-9 sm:w-7 sm:h-7 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono-hud text-[11px]">
                  <thead className="text-slate-400 text-[9.5px] uppercase border-b border-slate-800">
                    <tr>
                      <th className="py-1.5 pr-2">Pilot</th>
                      <th className="py-1.5 px-2">Jet</th>
                      {isMpNaval && <th className="py-1.5 px-2 text-center text-amber-400">CVN</th>}
                      {isMpNaval && <th className="py-1.5 px-2 text-center text-sky-400">DDG</th>}
                      <th className="py-1.5 px-2 text-center text-emerald-400">Jets</th>
                      <th className="py-1.5 pl-2 text-right">Dmg</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {mpHud.players.map((p) => {
                      const jet = AIRCRAFT_CATALOG[p.aircraft ?? 'su30'] ?? AIRCRAFT_CATALOG.su30;
                      const isSelf = p.id === mpHud.myPlayerId;
                      return (
                        <tr key={p.id} className={isSelf ? 'text-amber-200 font-bold' : 'text-slate-200'}>
                          <td className="py-1.5 pr-2 truncate max-w-[115px] whitespace-nowrap">
                            {p.name} {isSelf ? '(YOU)' : ''}
                          </td>
                          <td className="py-1.5 px-2 text-slate-400 whitespace-nowrap">{jet.designation}</td>
                          {isMpNaval && <td className="py-1.5 px-2 text-center text-amber-400">{p.carriersSunk}</td>}
                          {isMpNaval && <td className="py-1.5 px-2 text-center text-sky-400">{p.warshipsSunk}</td>}
                          <td className="py-1.5 px-2 text-center text-emerald-300">{p.jetsDowned ?? p.kills}</td>
                          <td className="py-1.5 pl-2 text-right whitespace-nowrap">{Math.round(p.damageDealt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Unified Non-Overlapping Alert Stack (RWR Missile, SAM Radar, Event Toast) */}
        <div className="fixed top-[5.25rem] sm:top-28 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 w-[92vw] max-w-md pointer-events-none">
          {/* RWR Incoming Missile Alert */}
          <div
            ref={(el) => {
              hudRefsObj.current.missileWarning = el;
            }}
            className="hidden max-w-full"
          >
            <div className="warn-blink px-3 sm:px-4 py-1 sm:py-1.5 rounded bg-red-950/92 border border-red-500 text-center">
              <div className="font-display text-[11px] sm:text-xs font-bold tracking-[0.14em] sm:tracking-[0.16em] text-red-200 flex items-center justify-center gap-1.5 sm:gap-2">
                <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 shrink-0" aria-hidden="true" />
                <span>RWR MISSILE LOCK WARNING</span>
              </div>
              <div
                ref={(el) => {
                  hudRefsObj.current.missileDistText = el;
                }}
                className="font-mono-hud text-[9.5px] sm:text-[10px] text-amber-300 mt-0.5"
              >
                INCOMING — DEPLOY FLARES
              </div>
            </div>
          </div>

          {/* Ground-Based Air Defence (SAM) Radar Detection Banner */}
          <div
            ref={(el) => {
              hudRefsObj.current.samWarning = el;
            }}
            data-testid="hud-sam-warning"
            className="hidden max-w-full"
          >
            <div className="px-3 sm:px-3.5 py-1 rounded bg-amber-950/92 border border-amber-400/80 text-center flex items-center justify-center gap-1.5 sm:gap-2">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <div
                ref={(el) => {
                  hudRefsObj.current.samWarningText = el;
                }}
                className="font-mono-hud text-[9.5px] sm:text-[11px] font-bold tracking-wider text-amber-200 truncate"
              >
                SAM RADAR DETECTED
              </div>
            </div>
          </div>

          {/* Event Toast */}
          {toast && (
            <div className="max-w-full px-3 sm:px-4 py-1 sm:py-1.5 rounded bg-[#090d14]/90 border border-amber-400/60 font-mono-hud text-[10px] sm:text-[11px] text-amber-300 tracking-wider text-center">
              {toast}
            </div>
          )}
        </div>

        {/* Center Bore Sight + Dynamic Pitch/Roll Artificial Horizon */}
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <svg
            className="w-40 h-40 lg:w-60 lg:h-60 opacity-90"
            style={{ filter: 'drop-shadow(0 0 2px rgba(0, 0, 0, 0.85))' }}
            viewBox="0 0 240 240"
            aria-hidden="true"
          >
            <defs>
              <clipPath id="hud-horizon-clip">
                <circle cx="120" cy="120" r="90" />
              </clipPath>
            </defs>
            <g clipPath="url(#hud-horizon-clip)">
              <g
                ref={(el) => {
                  hudRefsObj.current.horizonGroup = el;
                }}
              >
                <line x1="48" y1="120" x2="96" y2="120" stroke="var(--hud-primary)" strokeWidth="1.2" opacity="0.65" />
                <line x1="144" y1="120" x2="192" y2="120" stroke="var(--hud-primary)" strokeWidth="1.2" opacity="0.65" />
                <path d="M 86 92 H 104 V 98 M 154 92 H 136 V 98" fill="none" stroke="var(--hud-primary)" strokeWidth="1" opacity="0.5" />
                <path d="M 86 148 H 104 V 142 M 154 148 H 136 V 142" fill="none" stroke="var(--hud-primary)" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
              </g>
            </g>
            <circle cx="120" cy="120" r="18" fill="none" stroke="var(--hud-primary)" strokeWidth="1.2" strokeDasharray="5 5" />
            <line x1="120" y1="94" x2="120" y2="106" stroke="var(--hud-primary)" strokeWidth="1.4" />
            <line x1="120" y1="134" x2="120" y2="146" stroke="var(--hud-primary)" strokeWidth="1.4" />
            <line x1="94" y1="120" x2="106" y2="120" stroke="var(--hud-primary)" strokeWidth="1.4" />
            <line x1="134" y1="120" x2="146" y2="120" stroke="var(--hud-primary)" strokeWidth="1.4" />
            <circle cx="120" cy="120" r="2" fill="var(--hud-primary)" />
          </svg>
        </div>

        {/* Dynamic Screen-Space Target Brackets & Floating Ship Health Bars */}
        <div
          ref={(el) => {
            hudRefsObj.current.markersLayer = el;
          }}
          className="fixed inset-0 pointer-events-none overflow-hidden"
        />

        {/* Active Homing Seeker Lock Reticle */}
        <div
          ref={(el) => {
            hudRefsObj.current.lockReticle = el;
          }}
          className="hidden fixed top-0 left-0 pointer-events-none"
        >
          <div
            ref={(el) => {
              hudRefsObj.current.lockRing = el;
            }}
            className="w-18 h-18 border-2 border-amber-400 rounded-full flex items-center justify-center relative"
          >
            <div className="w-10 h-10 border border-dashed border-amber-300/80 rounded-full" />
            <span
              ref={(el) => {
                hudRefsObj.current.lockLabel = el;
              }}
              className="absolute -bottom-5 font-mono-hud text-[10px] font-bold tracking-wider text-amber-300 whitespace-nowrap bg-black/75 px-1.5"
            >
              ACQUIRING
            </span>
          </div>
        </div>

        {/* Bottom Flight Controls: Non-Inverted Virtual Stick (Left) & Weapon Triggers (Right) */}
        <div className="fixed bottom-2 lg:bottom-5 left-2 lg:left-5 right-2 lg:right-5 pb-safe pl-safe pr-safe flex items-end justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto shrink-0">
            <div
              ref={joyBaseRef}
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              aria-label="Flight Stick Control"
              className="relative w-24 h-24 lg:w-34 lg:h-34 rounded-full bg-[#090d14]/78 border border-slate-600/75 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            >
              <span className="absolute top-1.5 text-[8px] lg:text-[9px] font-mono-hud text-slate-400">CLIMB</span>
              <span className="absolute bottom-1.5 text-[8px] lg:text-[9px] font-mono-hud text-slate-400">DIVE</span>
              <span className="absolute left-2 text-[8px] lg:text-[9px] font-mono-hud text-slate-400">L</span>
              <span className="absolute right-2 text-[8px] lg:text-[9px] font-mono-hud text-slate-400">R</span>
              <div className="w-11 h-11 lg:w-14 lg:h-14 rounded-full border border-dashed border-slate-600/60 pointer-events-none" />
              <div
                ref={joyKnobRef}
                className="absolute w-9 h-9 lg:w-12 lg:h-12 rounded-full bg-slate-800 border-2 border-amber-400/90 pointer-events-none flex items-center justify-center shadow-md"
              >
                <div className="w-2.5 h-2.5 lg:w-3 lg:h-3 rounded-full bg-amber-400/70" />
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col items-end gap-1.5 lg:gap-2 shrink-0">
            <div className="flex items-center gap-1.5 lg:gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBarrelRoll();
                }}
                className="w-13 h-10 lg:w-14 lg:h-14 rounded-lg lg:rounded-md bg-[#0b0f16]/88 hover:bg-slate-800 active:scale-95 border border-slate-600/80 text-slate-200 flex flex-col items-center justify-center transition-transform cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
                <span className="font-mono-hud text-[8.5px] lg:text-[9px] font-bold mt-0.5">ROLL</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDeployFlares();
                }}
                className="w-14 h-10 lg:w-16 lg:h-14 rounded-lg lg:rounded-md bg-[#0b0f16]/88 hover:bg-amber-950/80 active:scale-95 border border-amber-500/70 text-amber-200 flex flex-col items-center justify-center transition-transform cursor-pointer"
              >
                <span className="font-mono-hud text-[9px] lg:text-[10px] font-bold">FLARE</span>
                <span
                  ref={(el) => {
                    hudRefsObj.current.flareCount = el;
                  }}
                  className="font-mono-hud text-[11px] lg:text-xs font-bold text-amber-400 leading-none"
                >
                  6
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                {...holdProps('boost')}
                className="w-14 h-10 lg:w-16 lg:h-14 rounded-lg lg:rounded-md bg-[#0b0f16]/88 hover:bg-sky-950/80 active:scale-95 border border-sky-500/70 text-sky-200 flex flex-col items-center justify-center transition-transform cursor-pointer touch-none"
              >
                <Flame className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                <span className="font-mono-hud text-[8.5px] lg:text-[9px] font-bold mt-0.5">BOOST</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 lg:gap-2">
              <button
                type="button"
                tabIndex={-1}
                {...holdProps('gun')}
                className="w-16 h-12 lg:w-20 lg:h-18 rounded-lg lg:rounded-md bg-amber-600/92 hover:bg-amber-500 active:scale-95 border border-amber-300/80 text-slate-950 flex flex-col items-center justify-center transition-transform cursor-pointer touch-none px-1"
              >
                <span className="font-display text-[10px] lg:text-xs font-bold tracking-wider leading-tight text-center truncate max-w-full">
                  {activeJet.handling.cannonLabel}
                </span>
                <span className="font-mono-hud text-[8px] lg:text-[9px] font-semibold opacity-80 mt-0.5">
                  <span className="lg:hidden">HOLD</span>
                  <span className="hidden lg:inline">HOLD [SPC]</span>
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                {...holdProps('missile')}
                className="w-17 h-12 lg:w-22 lg:h-18 rounded-lg lg:rounded-md bg-red-700/92 hover:bg-red-600 active:scale-95 border border-red-300/80 text-white flex flex-col items-center justify-center transition-transform cursor-pointer touch-none px-1"
              >
                <span className="font-display text-[10.5px] lg:text-xs font-bold tracking-wider">MISSILE</span>
                <span className="font-mono-hud text-[8px] lg:text-[9px] opacity-85 mt-0.5">
                  <span className="lg:hidden">LOCK</span>
                  <span className="hidden lg:inline">HOLD [E]</span>
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-barrage-btn"
                ref={(el) => {
                  hudRefsObj.current.barrageBtn = el;
                }}
                {...holdProps('barrage')}
                className="relative overflow-hidden w-19 h-12 lg:w-24 lg:h-18 rounded-lg lg:rounded-md bg-sky-900/95 hover:bg-sky-800 active:scale-95 border border-sky-300/85 text-white flex flex-col items-center justify-center transition-transform cursor-pointer touch-none px-1"
              >
                <span className="flex items-center gap-0.5 font-display text-[9.5px] lg:text-[11px] font-bold tracking-wider text-sky-100 leading-none">
                  <Zap className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>BARRAGE</span>
                </span>
                <span className="font-mono-hud text-[8px] text-amber-300 font-bold mt-0.5 leading-none">
                  5x SALVO
                </span>
                <span
                  ref={(el) => {
                    hudRefsObj.current.barrageStatusText = el;
                  }}
                  data-testid="hud-barrage-status"
                  className="font-mono-hud text-[8px] lg:text-[9px] text-sky-200 font-semibold mt-0.5 leading-none truncate max-w-full"
                >
                  READY [B]
                </span>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-950/90">
                  <div
                    ref={(el) => {
                      hudRefsObj.current.barrageCooldownFill = el;
                    }}
                    className="h-full bg-sky-400 origin-left"
                    style={{ transform: 'scaleX(1)' }}
                  />
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
