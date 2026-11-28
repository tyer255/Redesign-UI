import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  Check,
  CheckCircle2,
  Cloud,
  CloudRain,
  Copy,
  Crosshair,
  Crown,
  Globe,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Plane,
  PlusSquare,
  Radio,
  RefreshCw,
  RotateCcw,
  Shield,
  Snowflake,
  Sun,
  Sunset,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  Wind,
  Zap,
} from 'lucide-react';
import {
  AIRCRAFT_CATALOG,
  AIRCRAFT_IDS,
  DIFFICULTY_PARAMS,
  NAVAL_DIFF_PARAMS,
  SKIN_KEYS,
  WEATHER_PRESETS,
  getSkinPalette,
  getWeatherOptionsForTheater,
  type AirDifficulty,
  type AirMap,
  type AircraftId,
  type NavalDifficulty,
  type SkinKey,
  type WeatherMode,
} from '../game/types';
import {
  MULTIPLAYER_MAPS,
  PILOT_AVATARS,
  type MatchOverPayload,
  type MultiplayerMap,
  type MultiplayerMode,
  type PilotAvatarId,
  type PublicRoomSummary,
  type RoomPrivacy,
  type RoomPublicState,
  type RoomSettings,
  type TeamId,
} from '../multiplayer/protocol';
import type { ConnectionStatus } from '../multiplayer/client';
import { PilotAvatar } from './PilotAvatar';
import { useViewportLayout } from './useViewportLayout';

export type MultiplayerSubView = 'menu' | 'join' | 'lobby';

interface MultiplayerOverlayProps {
  subView: MultiplayerSubView;
  initialJoinCode?: string;
  connectionStatus: ConnectionStatus;
  pingMs: number;
  playerName: string;
  playerAircraft: AircraftId;
  playerSkin: SkinKey;
  playerAvatar: PilotAvatarId;
  myPlayerId: string | null;
  room: RoomPublicState | null;
  publicRooms: PublicRoomSummary[];
  errorMsg: string | null;
  arrivalBanner: string | null;
  noticeBanner: { text: string; tone?: 'info' | 'warning' | 'success' } | null;
  busyAction: 'create' | 'join' | 'quick' | null;
  onBackToSolo: () => void;
  onChangeSubView: (next: MultiplayerSubView) => void;
  onChangeLocalProfile: (
    patch: Partial<{ name: string; aircraft: AircraftId; skin: SkinKey; avatar: PilotAvatarId; team: TeamId }>
  ) => void;
  onCreateRoom: (privacy: RoomPrivacy) => void;
  onJoinRoom: (code: string) => void;
  onQuickMatch: (preferredMode?: MultiplayerMode) => void;
  onRefreshPublicRooms: () => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onTransferLeader: (targetPlayerId: string) => void;
  onStartMatch: () => void;
  onDismissError: () => void;
}

const MODE_META: Array<{
  id: MultiplayerMode;
  label: string;
  shortDesc: string;
  maxLabel: string;
  accent: string;
}> = [
  {
    id: 'coop_naval',
    label: 'Naval Strike Co-op',
    shortDesc: 'Sink hostile carriers, warships & jets together',
    maxLabel: '2-4P Co-op',
    accent: 'border-sky-400 bg-sky-950/60',
  },
  {
    id: 'team_air',
    label: 'Team Air Combat',
    shortDesc: 'Alpha vs Bravo squadron dogfight',
    maxLabel: '2-4P Teams',
    accent: 'border-emerald-400 bg-emerald-950/55',
  },
  {
    id: 'ffa_air',
    label: 'Free-For-All',
    shortDesc: 'Every fighter for themselves',
    maxLabel: '2-4P FFA',
    accent: 'border-amber-400 bg-amber-950/55',
  },
  {
    id: 'duel',
    label: '1 vs 1 Duel',
    shortDesc: 'Head-to-head ace combat showdown',
    maxLabel: '2P Duel',
    accent: 'border-red-400 bg-red-950/55',
  },
  {
    id: 'coop',
    label: 'Air Co-op Wing',
    shortDesc: 'Defend skies vs hostile AI jets',
    maxLabel: '2-4P Co-op',
    accent: 'border-indigo-400 bg-indigo-950/55',
  },
];

function getModeLabel(mode: MultiplayerMode): string {
  return MODE_META.find((m) => m.id === mode)?.label ?? 'Multiplayer';
}

function WeatherSmallIcon({ w }: { w: WeatherMode }) {
  switch (w) {
    case 'light_snow':
    case 'heavy_snow':
      return <Snowflake className="w-3 h-3 shrink-0 text-sky-300" aria-hidden="true" />;
    case 'light_wind':
    case 'sandstorm':
      return <Wind className="w-3 h-3 shrink-0 text-amber-300" aria-hidden="true" />;
    case 'storm':
      return <CloudRain className="w-3 h-3 shrink-0 text-sky-400" aria-hidden="true" />;
    case 'overcast':
      return <Cloud className="w-3 h-3 shrink-0 text-slate-300" aria-hidden="true" />;
    case 'dusk':
      return <Sunset className="w-3 h-3 shrink-0 text-orange-400" aria-hidden="true" />;
    default:
      return <Sun className="w-3 h-3 shrink-0 text-amber-300" aria-hidden="true" />;
  }
}

async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const tmp = document.createElement('textarea');
    tmp.value = text;
    tmp.style.position = 'fixed';
    tmp.style.opacity = '0';
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand('copy');
    document.body.removeChild(tmp);
  } catch {
    // Fallback silent ignore
  }
}

export const MultiplayerOverlay: React.FC<MultiplayerOverlayProps> = ({
  subView,
  initialJoinCode = '',
  connectionStatus,
  pingMs,
  playerName,
  playerAircraft,
  playerSkin,
  playerAvatar,
  myPlayerId,
  room,
  publicRooms,
  errorMsg,
  arrivalBanner,
  noticeBanner,
  busyAction,
  onBackToSolo,
  onChangeSubView,
  onChangeLocalProfile,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onRefreshPublicRooms,
  onLeaveRoom,
  onToggleReady,
  onUpdateSettings,
  onTransferLeader,
  onStartMatch,
  onDismissError,
}) => {
  const layoutMode = useViewportLayout();
  const isDesktop = layoutMode === 'desktop';
  const isLandscapeMobile = layoutMode === 'mobile_landscape';

  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [preferredQuickMode, setPreferredQuickMode] = useState<MultiplayerMode>('coop_naval');
  const [confirmTransferId, setConfirmTransferId] = useState<string | null>(null);
  const [mobileLobbyTab, setMobileLobbyTab] = useState<'squadron' | 'mission'>('squadron');

  useEffect(() => {
    if (initialJoinCode) setJoinCode(initialJoinCode);
  }, [initialJoinCode]);

  const me = room?.players.find((p) => p.id === myPlayerId) ?? null;
  const peer = room?.players.find((p) => p.id !== myPlayerId) ?? null;
  const isLeader = Boolean(room && myPlayerId && room.leaderId === myPlayerId);
  const leaderPlayer = room?.players.find((p) => p.id === room.leaderId) ?? null;
  const maxPlayers = room?.maxPlayers ?? 4;

  const canStartMatch = Boolean(
    room &&
      isLeader &&
      room.status === 'waiting' &&
      room.players.length >= 2 &&
      room.players.every((p) => p.connected && p.ready)
  );

  const startHint = !room
    ? ''
    : room.players.length < 2
      ? 'Waiting for at least 1 more pilot to join using your 4-digit code or Public Matchmaking'
      : !room.players.every((p) => p.connected)
        ? 'Waiting for disconnected pilot to reconnect'
        : !room.players.every((p) => p.ready)
          ? 'All pilots must mark Ready before launch'
          : 'All aircraft cleared for synchronized launch';

  const handleCopyCode = async () => {
    if (!room) return;
    await copyText(room.code);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyInviteLink = async () => {
    if (!room) return;
    const url = `${window.location.origin}${window.location.pathname}?join=${room.code}`;
    await copyText(url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleCodeInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setJoinCode(digits);
    if (errorMsg) onDismissError();
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinRoom(joinCode);
  };

  const confirmTargetPlayer = confirmTransferId
    ? room?.players.find((p) => p.id === confirmTransferId) ?? null
    : null;

  const activeAircraftId = me?.aircraft ?? playerAircraft;
  const activeSkinKey = me?.skin ?? playerSkin;

  const roomWeatherOptions: WeatherMode[] = room
    ? room.settings.mode === 'coop_naval' || room.settings.map === 'naval'
      ? getWeatherOptionsForTheater('naval', 'snow')
      : getWeatherOptionsForTheater('air', room.settings.map as AirMap)
    : ['clear', 'overcast', 'storm', 'dusk'];

  const handleLeaderSelectMode = (nextMode: MultiplayerMode) => {
    if (!room || !isLeader) return;
    const patch: Partial<RoomSettings> = { mode: nextMode };
    if (nextMode === 'coop_naval') {
      patch.map = 'naval';
      const valid = getWeatherOptionsForTheater('naval', 'snow');
      if (!valid.includes(room.settings.weather)) patch.weather = valid[0];
    }
    onUpdateSettings(patch);
  };

  const handleLeaderSelectMap = (nextMap: MultiplayerMap) => {
    if (!room || !isLeader) return;
    const valid =
      nextMap === 'naval'
        ? getWeatherOptionsForTheater('naval', 'snow')
        : getWeatherOptionsForTheater('air', nextMap as AirMap);
    const patch: Partial<RoomSettings> = { map: nextMap };
    if (!valid.includes(room.settings.weather)) patch.weather = valid[0];
    onUpdateSettings(patch);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-2.5 sm:p-5 pt-safe pl-safe pr-safe pointer-events-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 sm:gap-4 pointer-events-auto shrink-0">
        <div className="flex items-center gap-2 sm:gap-3.5 bg-[#0b0f16]/90 border border-slate-700/70 px-2.5 sm:px-4 py-2 rounded-lg sm:rounded min-w-0">
          <Users className="w-5 h-5 sm:w-6 sm:h-6 text-sky-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="font-display text-xs sm:text-xl font-bold tracking-[0.1em] sm:tracking-[0.12em] text-slate-50 leading-none truncate">
              <span className="hidden sm:inline">SKY DOMINION </span>
              <span className="text-sky-400">MULTIPLAYER</span>
            </h1>
            <p className="hidden sm:block text-[11px] text-slate-400 tracking-wide mt-1">
              Real-Time Online Combat · Naval Strike Co-op, Team Air Combat, FFA &amp; 1v1 Duel
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {room && (
            <div className="bg-[#0b0f16]/90 border border-slate-700/70 px-2 sm:px-3 py-1.5 rounded-lg sm:rounded flex items-center gap-1.5 font-mono-hud text-[10.5px] sm:text-[11px]">
              {connectionStatus === 'connected' ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              )}
              <span className={connectionStatus === 'connected' ? 'text-emerald-300' : 'text-amber-300'}>
                {connectionStatus === 'connected' ? `${pingMs}ms` : (connectionStatus ?? 'disconnected').toUpperCase()}
              </span>
            </div>
          )}

          {room ? (
            <button
              type="button"
              onClick={onLeaveRoom}
              data-testid="mp-leave-room"
              className="min-h-[42px] sm:min-h-[38px] bg-red-950/85 hover:bg-red-900/90 border border-red-500/60 text-red-100 px-3 py-1.5 sm:py-2 rounded-lg sm:rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Leave</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onBackToSolo}
              data-testid="mp-back-solo"
              className="min-h-[42px] sm:min-h-[38px] bg-[#0b0f16]/90 hover:bg-slate-800 border border-slate-700/70 text-slate-200 px-3 py-1.5 sm:py-2 rounded-lg sm:rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Solo Hangar</span>
            </button>
          )}
        </div>
      </div>

      {/* Prominent Arrival / System Notification Banner */}
      {(arrivalBanner || noticeBanner) && (
        <div className="pointer-events-none flex justify-center mt-1.5 shrink-0">
          {arrivalBanner ? (
            <div
              role="status"
              data-testid="mp-arrival-banner"
              className="bg-emerald-950/95 border-2 border-emerald-400 px-4 sm:px-5 py-2 sm:py-2.5 rounded shadow-lg flex items-center gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="font-display text-xs sm:text-sm font-bold tracking-[0.14em] sm:tracking-[0.16em] text-emerald-200 uppercase">
                {arrivalBanner}
              </span>
            </div>
          ) : (
            noticeBanner && (
              <div
                role="status"
                data-testid="mp-notice-banner"
                className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded border font-mono-hud text-xs tracking-wide ${
                  noticeBanner.tone === 'warning'
                    ? 'bg-amber-950/95 border-amber-400/80 text-amber-200'
                    : noticeBanner.tone === 'success'
                      ? 'bg-emerald-950/95 border-emerald-400/80 text-emerald-200'
                      : 'bg-[#0b0f16]/95 border-sky-400/70 text-sky-200'
                }`}
              >
                {noticeBanner.text}
              </div>
            )
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex min-h-0 ${
          isDesktop
            ? 'items-center justify-start my-2.5'
            : isLandscapeMobile
              ? 'items-stretch justify-start my-1.5'
              : 'items-end justify-center mt-1.5 pb-safe'
        }`}
      >
        {/* VIEW 1: MULTIPLAYER MAIN MENU (PUBLIC MATCHMAKING / CREATE ROOM / JOIN ROOM) */}
        {subView === 'menu' && !room && (
          <section
            aria-label="Multiplayer Main Menu"
            className={`tactical-panel overflow-y-auto tac-scroll pointer-events-auto p-3.5 sm:p-4 space-y-3 ${
              isDesktop
                ? 'rounded w-full max-w-[465px] max-h-full'
                : isLandscapeMobile
                  ? 'rounded-xl w-[54%] min-w-[300px] max-w-[440px] h-full pb-safe'
                  : 'rounded-xl w-full max-h-[78dvh]'
            }`}
          >
            <div>
              <div className="text-[10px] font-mono-hud font-semibold tracking-[0.16em] text-sky-400 uppercase">
                Online Flight Operations
              </div>
              <h2 className="font-display text-lg font-bold tracking-[0.1em] text-slate-50 uppercase mt-0.5">
                Multiplayer Command
              </h2>
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-testid="mp-error-alert"
                className="bg-red-950/90 border border-red-500/80 rounded px-3 py-2 flex items-start gap-2 text-xs text-red-200"
              >
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Pilot Identity + Aircraft & Skin Quick Selector */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="mp-callsign"
                    className="block text-[10px] font-semibold tracking-wider text-slate-400 uppercase mb-1"
                  >
                    Pilot Callsign
                  </label>
                  <input
                    id="mp-callsign"
                    data-testid="mp-callsign-input"
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => onChangeLocalProfile({ name: e.target.value })}
                    placeholder="Enter callsign..."
                    className="w-full bg-slate-950/90 border border-slate-700 focus:border-sky-400 focus:outline-none rounded px-2.5 py-1.5 text-sm text-slate-100 font-medium"
                  />
                </div>

                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase mb-1">
                    Squadron Emblem
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {PILOT_AVATARS.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => onChangeLocalProfile({ avatar: av.id })}
                        aria-label={av.label}
                        className={`p-0.5 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                          playerAvatar === av.id
                            ? 'bg-slate-800 border-amber-400'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <PilotAvatar avatar={av.id} size="sm" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Aircraft Selector (16 Playable Fighters — horizontal strip on mobile, grid on desktop) */}
              <div>
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase mb-1">
                  <span>Equipped Fighter ({AIRCRAFT_IDS.length})</span>
                  <span className="font-mono-hud text-amber-300 truncate">{AIRCRAFT_CATALOG[playerAircraft]?.name}</span>
                </div>
                <div className="flex overflow-x-auto tac-scroll-x gap-1.5 pb-1 sm:grid sm:grid-cols-4 sm:gap-1 sm:max-h-[116px] sm:overflow-y-auto sm:tac-scroll sm:pb-0 pr-0.5">
                  {AIRCRAFT_IDS.map((aid) => {
                    const jet = AIRCRAFT_CATALOG[aid];
                    const active = playerAircraft === aid;
                    return (
                      <button
                        key={aid}
                        type="button"
                        data-testid={`mp-menu-jet-${aid}`}
                        onClick={() => onChangeLocalProfile({ aircraft: aid })}
                        className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1.5 rounded text-left border transition-colors cursor-pointer shrink-0 sm:shrink ${
                          active
                            ? 'bg-slate-800 border-amber-400 text-white'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="font-display text-[10.5px] sm:text-[10px] font-bold tracking-wider whitespace-nowrap sm:truncate">
                          {jet.designation}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5 Skins (Horizontal strip on mobile to avoid orphan 5th item; 5-col grid on desktop) */}
              <div className="flex overflow-x-auto tac-scroll-x gap-1.5 pb-0.5 sm:grid sm:grid-cols-5 sm:gap-1 sm:pb-0">
                {SKIN_KEYS.map((key) => {
                  const s = getSkinPalette(playerAircraft, key);
                  const active = playerSkin === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChangeLocalProfile({ skin: key })}
                      className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded text-left border flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 sm:shrink whitespace-nowrap ${
                        active
                          ? 'bg-slate-800 border-amber-400/80 text-white'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0 border"
                        style={{ backgroundColor: s.swatchPrimary, borderColor: s.swatchAccent }}
                        aria-hidden="true"
                      />
                      <span className="text-[10.5px] sm:text-[10px] font-medium truncate">{s.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Public Matchmaking Block */}
            <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[10px] font-mono-hud font-bold tracking-[0.12em] text-emerald-400 uppercase flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Public Match</span>
                </span>
                <div className="flex gap-1">
                  {(['coop_naval', 'team_air', 'ffa_air', 'duel'] as MultiplayerMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPreferredQuickMode(m)}
                      className={`min-h-[34px] sm:min-h-[28px] px-2.5 sm:px-1.5 py-0.5 rounded text-[10px] sm:text-[9px] font-mono-hud border cursor-pointer whitespace-nowrap ${
                        preferredQuickMode === m
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {m === 'coop_naval' ? 'NAVAL' : m === 'team_air' ? 'TEAM' : m === 'ffa_air' ? 'FFA' : '1V1'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                data-testid="mp-quick-match-btn"
                disabled={busyAction !== null}
                onClick={() => onQuickMatch(preferredQuickMode)}
                className="w-full min-h-[44px] py-2.5 px-3 sm:px-4 rounded bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-display text-xs sm:text-sm font-bold tracking-[0.1em] sm:tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {busyAction === 'quick' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="sm:hidden">
                  QUICK MATCH · {preferredQuickMode === 'coop_naval' ? 'NAVAL' : preferredQuickMode === 'team_air' ? 'TEAM' : preferredQuickMode === 'ffa_air' ? 'FFA' : '1V1'}
                </span>
                <span className="hidden sm:inline">QUICK MATCH ({getModeLabel(preferredQuickMode)})</span>
              </button>
            </div>

            {/* Primary CREATE ROOM / JOIN ROOM Actions */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                data-testid="mp-create-room-btn"
                disabled={busyAction !== null}
                onClick={() => onCreateRoom('private')}
                className="min-h-[44px] py-2.5 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-display text-xs sm:text-sm font-bold tracking-[0.1em] sm:tracking-[0.14em] uppercase flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {busyAction === 'create' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <PlusSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>CREATE ROOM</span>
              </button>

              <button
                type="button"
                data-testid="mp-open-join-btn"
                disabled={busyAction !== null}
                onClick={() => {
                  onDismissError();
                  onChangeSubView('join');
                }}
                className="min-h-[44px] py-2.5 px-3 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-60 border border-sky-400/70 text-sky-100 font-display text-xs sm:text-sm font-bold tracking-[0.1em] sm:tracking-[0.14em] uppercase flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span>JOIN ROOM</span>
              </button>
            </div>

            {/* Active Public Rooms Browser */}
            <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono-hud text-slate-400 uppercase tracking-wider">
                  Open Public Lobbies ({publicRooms.length})
                </span>
                <button
                  type="button"
                  onClick={onRefreshPublicRooms}
                  className="min-h-[34px] sm:min-h-0 px-2 py-1 text-[10px] font-mono-hud text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Refresh</span>
                </button>
              </div>
              {publicRooms.length === 0 ? (
                <div className="text-[11px] text-slate-500 bg-slate-950/60 border border-slate-800/80 rounded px-3 py-2 text-center">
                  No open public lobbies right now — click Quick Match to host one automatically.
                </div>
              ) : (
                <div className="space-y-1 max-h-28 overflow-y-auto tac-scroll">
                  {publicRooms.map((pr) => (
                    <div
                      key={pr.code}
                      className="flex items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-hud text-[11px] text-slate-100 font-bold truncate">
                          #{pr.code} · {getModeLabel(pr.mode)}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          Host: {pr.leaderName} · {pr.playerCount}/{pr.maxPlayers} Pilots · {pr.timeOfDay.toUpperCase()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinRoom(pr.code)}
                        className="min-h-[36px] sm:min-h-0 px-3 sm:px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-[10px] font-bold tracking-wider uppercase shrink-0 cursor-pointer"
                      >
                        JOIN
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* VIEW 2: JOIN ROOM BY 4-DIGIT CODE */}
        {subView === 'join' && !room && (
          <section
            aria-label="Join Private Room"
            className="tactical-panel rounded-xl sm:rounded w-full max-w-[400px] my-auto mx-auto lg:mx-0 pointer-events-auto p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="text-[10px] font-mono-hud text-sky-400 tracking-[0.16em] uppercase">
                  Room Access
                </div>
                <h2 className="font-display text-lg font-bold tracking-[0.12em] text-slate-50 uppercase">
                  Join Room
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  onDismissError();
                  onChangeSubView('menu');
                }}
                className="min-h-[40px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-lg sm:rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            </div>

            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="mp-room-code-input"
                  className="block text-[11px] font-semibold tracking-wider text-slate-300 uppercase mb-2"
                >
                  Enter or Paste 4-Digit Room Code
                </label>
                <input
                  id="mp-room-code-input"
                  data-testid="mp-room-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => handleCodeInput(e.target.value)}
                  onPaste={(e) => {
                    e.preventDefault();
                    handleCodeInput(e.clipboardData.getData('text'));
                  }}
                  placeholder="4827"
                  className="w-full bg-slate-950 border-2 border-slate-700 focus:border-sky-400 focus:outline-none rounded-lg sm:rounded py-3.5 px-4 text-center font-mono-hud text-3xl font-bold tracking-[0.45em] text-amber-400 placeholder:text-slate-700"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  data-testid="mp-error-alert"
                  className="bg-red-950/90 border border-red-500/80 rounded px-3 py-2.5 flex items-start gap-2 text-xs text-red-200"
                >
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                data-testid="mp-join-submit-btn"
                disabled={busyAction !== null}
                className="w-full min-h-[46px] py-3 rounded-xl sm:rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-display text-sm font-bold tracking-[0.16em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {busyAction === 'join' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Radio className="w-4 h-4" aria-hidden="true" />
                )}
                <span>JOIN</span>
              </button>
            </form>
          </section>
        )}

        {/* VIEW 3: SHARED REAL-TIME MULTIPLAYER LOBBY */}
        {room && (
          <section
            aria-label="Shared Multiplayer Lobby"
            data-testid="mp-shared-lobby"
            className={`tactical-panel pointer-events-auto ${
              isDesktop
                ? 'rounded w-full max-w-[600px] max-h-full overflow-y-auto tac-scroll p-3.5 space-y-2.5'
                : isLandscapeMobile
                  ? 'rounded-xl w-[56%] min-w-[310px] max-w-[475px] h-full flex flex-col overflow-hidden'
                  : 'rounded-xl w-full max-h-[82dvh] flex flex-col overflow-hidden'
            }`}
          >
            {/* Room Code + Invite Link + Privacy + Leader Header */}
            <div className={isDesktop ? '' : 'shrink-0 px-3 pt-2.5 pb-2 border-b border-slate-800/90 space-y-2 bg-slate-950/50'}>
              <div className="bg-slate-950/85 border border-slate-700/80 rounded-lg sm:rounded p-2 sm:p-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono-hud text-slate-400 uppercase tracking-[0.14em] sm:tracking-[0.16em]">
                      {room.settings.privacy === 'public' ? 'Public Room Code' : 'Private Room Code'}
                    </span>
                    {isLeader && (
                      <button
                        type="button"
                        data-testid="mp-toggle-privacy-btn"
                        onClick={() =>
                          onUpdateSettings({
                            privacy: room.settings.privacy === 'public' ? 'private' : 'public',
                          })
                        }
                        className="min-h-[28px] sm:min-h-0 text-[9.5px] font-mono-hud px-2 sm:px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 flex items-center gap-1 cursor-pointer"
                      >
                        {room.settings.privacy === 'public' ? (
                          <Globe className="w-2.5 h-2.5" aria-hidden="true" />
                        ) : (
                          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                        )}
                        <span>{room.settings.privacy === 'public' ? 'PUBLIC' : 'PRIVATE'}</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-0.5">
                    <span
                      data-testid="mp-room-code-display"
                      className="font-mono-hud text-2xl sm:text-3xl font-bold tracking-[0.24em] sm:tracking-[0.26em] text-amber-400"
                    >
                      {room.code}
                    </span>
                    <button
                      type="button"
                      data-testid="mp-copy-code-btn"
                      onClick={handleCopyCode}
                      className="min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10.5px] font-mono-hud text-slate-100 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                          <span className="text-emerald-300">COPIED</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-slate-300" aria-hidden="true" />
                          <span>CODE</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      data-testid="mp-copy-invite-btn"
                      onClick={handleCopyInviteLink}
                      className="min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-sky-500/50 text-[10.5px] font-mono-hud text-sky-200 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                          <span className="text-emerald-300">LINK COPIED</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="w-3 h-3 text-sky-400" aria-hidden="true" />
                          <span>INVITE</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-right font-mono-hud text-[10.5px] sm:text-[11px] space-y-0.5">
                  <div className="text-amber-300 flex items-center justify-end gap-1">
                    <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate max-w-[120px] sm:max-w-none">Leader: {leaderPlayer?.name ?? 'Host'}</span>
                  </div>
                  <div className={room.players.length >= 2 ? 'text-emerald-400' : 'text-sky-300'}>
                    {room.players.length >= 2
                      ? `Pilots (${room.players.length} / ${maxPlayers})`
                      : 'Waiting for Friend...'}
                  </div>
                </div>
              </div>

              {/* Mobile 2-Tab Lobby Switcher */}
              {!isDesktop && (
                <div className="grid grid-cols-2 gap-1.5 bg-slate-950/85 p-1 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setMobileLobbyTab('squadron')}
                    className={`min-h-[38px] px-2.5 rounded-md font-display text-[11px] font-bold tracking-[0.08em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      mobileLobbyTab === 'squadron'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 active:bg-slate-800'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Squadron ({room.players.length}/{maxPlayers})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileLobbyTab('mission')}
                    className={`min-h-[38px] px-2.5 rounded-md font-display text-[11px] font-bold tracking-[0.08em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      mobileLobbyTab === 'mission'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 active:bg-slate-800'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Mission &amp; Map</span>
                  </button>
                </div>
              )}
            </div>

            {/* Lobby Scroll Body */}
            <div className={isDesktop ? 'space-y-2.5' : 'flex-1 min-h-0 overflow-y-auto tac-scroll p-3 space-y-2.5'}>
              {errorMsg && (
                <div
                  role="alert"
                  data-testid="mp-error-alert"
                  className="bg-red-950/90 border border-red-500/80 rounded px-3 py-2 flex items-center gap-2 text-xs text-red-200"
                >
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* TAB 1 (or Always on Desktop): Synchronized Pilot Roster + Fighter & Skin */}
              {(isDesktop || mobileLobbyTab === 'squadron') && (
                <>
                  {/* Synchronized Pilot Roster */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {room.players.map((p) => {
                      const isThisLeader = p.id === room.leaderId;
                      const isSelf = p.id === myPlayerId;
                      const jetSpec = AIRCRAFT_CATALOG[p.aircraft ?? 'su30'] ?? AIRCRAFT_CATALOG.su30;
                      const skinDef = getSkinPalette(p.aircraft ?? 'su30', p.skin);
                      return (
                        <div
                          key={p.id}
                          data-testid={isSelf ? 'mp-player-card-self' : 'mp-player-card-peer'}
                          className={`rounded-lg sm:rounded border p-2 space-y-1.5 ${
                            isThisLeader
                              ? 'bg-slate-900/90 border-amber-400/70'
                              : 'bg-slate-900/75 border-slate-700/80'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <PilotAvatar avatar={p.avatar} size="sm" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-50 truncate">{p.name}</span>
                                {isSelf && (
                                  <span className="text-[9px] font-mono-hud px-1 py-0.5 rounded bg-slate-800 text-slate-300">
                                    YOU
                                  </span>
                                )}
                                {room.settings.mode === 'team_air' && (
                                  <span
                                    className={`text-[9px] font-mono-hud font-bold px-1.5 py-0.5 rounded border ${
                                      p.team === 'alpha'
                                        ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                                        : 'bg-red-500/20 border-red-400 text-red-300'
                                    }`}
                                  >
                                    {p.team.toUpperCase()}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                {isThisLeader ? (
                                  <span
                                    data-testid="mp-leader-badge"
                                    className="inline-flex items-center gap-1 text-[9.5px] font-mono-hud font-bold text-amber-300"
                                  >
                                    <Crown className="w-3 h-3" aria-hidden="true" />
                                    ROOM LEADER
                                  </span>
                                ) : (
                                  <span className="text-[9.5px] font-mono-hud text-slate-400">WINGMAN</span>
                                )}
                                <span className="text-[9.5px] font-mono-hud text-slate-500">·</span>
                                <span className="text-[9.5px] font-mono-hud text-amber-200 font-semibold truncate">
                                  {jetSpec.designation}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/90 text-[10px] font-mono-hud">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-xs border shrink-0"
                                style={{ backgroundColor: skinDef.swatchPrimary, borderColor: skinDef.swatchAccent }}
                                aria-hidden="true"
                              />
                              <span className="text-slate-200 truncate" data-testid={isSelf ? 'mp-self-skin' : 'mp-peer-skin'}>
                                {skinDef.name}
                              </span>
                            </div>
                            <span className={p.connected ? 'text-emerald-400 shrink-0' : 'text-amber-400 shrink-0'}>
                              {p.connected ? (p.pingMs > 0 ? `${p.pingMs}ms` : 'ONLINE') : 'RECONNECTING'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span
                              className={`text-[9.5px] font-mono-hud font-bold px-1.5 py-0.5 rounded border ${
                                p.ready
                                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                                  : 'bg-slate-950 border-slate-700 text-slate-400'
                              }`}
                            >
                              {p.ready ? 'READY' : 'NOT READY'}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {isSelf && room.settings.mode === 'team_air' && (
                                <button
                                  type="button"
                                  data-testid="mp-switch-team-btn"
                                  onClick={() =>
                                    onChangeLocalProfile({ team: p.team === 'alpha' ? 'bravo' : 'alpha' })
                                  }
                                  className="min-h-[34px] sm:min-h-0 text-[10px] sm:text-[9.5px] font-mono-hud px-2.5 sm:px-1.5 py-1 sm:py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-200 cursor-pointer whitespace-nowrap"
                                >
                                  Switch Team
                                </button>
                              )}

                              {isSelf && isDesktop && (
                                <button
                                  type="button"
                                  data-testid="mp-toggle-ready-btn"
                                  onClick={onToggleReady}
                                  className="text-[9.5px] font-mono-hud px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer whitespace-nowrap"
                                >
                                  {p.ready ? 'Stand Down' : 'Ready'}
                                </button>
                              )}

                              {!isSelf && isLeader && p.connected && (
                                <button
                                  type="button"
                                  data-testid="mp-transfer-leader-btn"
                                  onClick={() => setConfirmTransferId(p.id)}
                                  className="min-h-[34px] sm:min-h-0 text-[10px] sm:text-[9.5px] font-mono-hud px-2.5 sm:px-1.5 py-1 sm:py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 text-amber-300 cursor-pointer whitespace-nowrap"
                                >
                                  Make Leader
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {room.players.length < 2 && (
                      <div
                        data-testid="mp-waiting-slot"
                        className="rounded-lg sm:rounded border border-dashed border-slate-700 bg-slate-950/55 p-3 flex flex-col items-center justify-center text-center min-h-[104px] space-y-1"
                      >
                        <Loader2 className="w-4 h-4 text-sky-400 animate-spin" aria-hidden="true" />
                        <div className="font-display text-xs font-bold tracking-wider text-slate-200 uppercase">
                          Waiting for Friend...
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Share code <span className="font-mono-hud text-amber-400 font-bold">{room.code}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live Aircraft & Skin Customizer (Both Players Can Change Live in Lobby!) */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase flex items-center gap-1">
                        <Plane className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                        <span>Your Fighter &amp; Skin</span>
                      </span>
                      <span className="text-[10px] font-mono-hud text-amber-300 truncate">
                        {AIRCRAFT_CATALOG[activeAircraftId]?.name}
                      </span>
                    </div>

                    <div className="flex overflow-x-auto tac-scroll-x gap-1.5 pb-1 sm:grid sm:grid-cols-4 sm:gap-1 sm:max-h-[104px] sm:overflow-y-auto sm:tac-scroll sm:pb-0 pr-0.5">
                      {AIRCRAFT_IDS.map((aid) => {
                        const jet = AIRCRAFT_CATALOG[aid];
                        const active = activeAircraftId === aid;
                        return (
                          <button
                            key={aid}
                            type="button"
                            data-testid={`mp-lobby-jet-${aid}`}
                            onClick={() => onChangeLocalProfile({ aircraft: aid })}
                            className={`min-h-[38px] sm:min-h-0 px-3 sm:px-1.5 py-1.5 sm:py-1 rounded-lg sm:rounded text-center border font-display text-[10.5px] sm:text-[9.5px] font-bold tracking-wider transition-colors cursor-pointer shrink-0 sm:shrink whitespace-nowrap sm:truncate ${
                              active
                                ? 'bg-slate-800 border-amber-400 text-amber-200'
                                : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {jet.designation.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex overflow-x-auto tac-scroll-x gap-1.5 pb-0.5 sm:grid sm:grid-cols-5 sm:gap-1 sm:pb-0">
                      {SKIN_KEYS.map((key) => {
                        const s = getSkinPalette(activeAircraftId, key);
                        const active = activeSkinKey === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            data-testid={`mp-skin-btn-${key}`}
                            onClick={() => onChangeLocalProfile({ skin: key })}
                            className={`min-h-[38px] sm:min-h-0 px-2.5 sm:px-2 py-1.5 sm:py-1 rounded-lg sm:rounded text-left border flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 sm:shrink whitespace-nowrap ${
                              active
                                ? 'bg-slate-800 border-amber-400 text-white'
                                : 'bg-slate-900/50 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0 border"
                              style={{ backgroundColor: s.swatchPrimary, borderColor: s.swatchAccent }}
                              aria-hidden="true"
                            />
                            <span className="text-[10.5px] sm:text-[10px] font-medium truncate">{s.name.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 2 (or Always on Desktop): Game Mode + Map & Atmosphere */}
              {(isDesktop || mobileLobbyTab === 'mission') && (
                <>
                  {/* Game Mode Selection (All 5 Modes Including Naval Strike Co-op & Team Air Combat) */}
                  <div className={isDesktop ? 'pt-2 border-t border-slate-800/80 space-y-1.5' : 'space-y-1.5'}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Multiplayer Game Mode
                      </span>
                      {!isLeader && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono-hud text-slate-400">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Leader Controlled
                        </span>
                      )}
                    </div>

                    <div className="flex overflow-x-auto tac-scroll-x gap-1.5 pb-1 sm:grid sm:grid-cols-5 sm:gap-1.5 sm:pb-0">
                      {MODE_META.map((m) => {
                        const selected = room.settings.mode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            data-testid={`mp-mode-${m.id}`}
                            disabled={!isLeader}
                            onClick={() => handleLeaderSelectMode(m.id)}
                            className={`w-32 sm:w-auto min-h-[48px] sm:min-h-0 shrink-0 sm:shrink p-2 rounded-lg sm:rounded border text-left transition-colors ${
                              selected ? `${m.accent} text-white` : 'bg-slate-900/60 border-slate-800 text-slate-300'
                            } ${isLeader ? 'cursor-pointer hover:border-slate-500' : 'cursor-default opacity-90'}`}
                          >
                            <div className="flex items-center gap-1 font-display text-[10.5px] font-bold tracking-wider leading-tight">
                              {m.id === 'coop_naval' ? (
                                <Anchor className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />
                              ) : m.id === 'duel' ? (
                                <Swords className="w-3 h-3 text-red-400 shrink-0" aria-hidden="true" />
                              ) : (
                                <Shield className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                              )}
                              <span className="truncate">
                                {m.id === 'team_air' ? 'Team Air' : m.label.replace(' Co-op', '')}
                              </span>
                            </div>
                            <div className="text-[9px] font-mono-hud text-slate-400 mt-0.5">{m.maxLabel}</div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Mode-Specific Parameters (Naval Strike Co-op Fleet vs Air Co-op Squadron) */}
                    {room.settings.mode === 'coop_naval' && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-2 bg-slate-950/65 border border-sky-500/35 rounded-lg sm:rounded p-2.5 sm:p-2">
                        <div>
                          <div className="flex justify-between text-[9.5px] font-mono-hud mb-1">
                            <span className="text-slate-400">CARRIERS</span>
                            <span className="text-amber-400 font-bold">{room.settings.carrierCount}</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={3}
                            disabled={!isLeader}
                            value={room.settings.carrierCount}
                            onChange={(e) => onUpdateSettings({ carrierCount: Number(e.target.value) })}
                            className="w-full tac-slider disabled:opacity-60"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[9.5px] font-mono-hud mb-1">
                            <span className="text-slate-400">WARSHIPS</span>
                            <span className="text-sky-400 font-bold">{room.settings.warshipCount}</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={6}
                            disabled={!isLeader}
                            value={room.settings.warshipCount}
                            onChange={(e) => onUpdateSettings({ warshipCount: Number(e.target.value) })}
                            className="w-full tac-slider disabled:opacity-60"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                          <div className="text-[9.5px] font-mono-hud text-slate-400 mb-1">FLEET TIER</div>
                          <div className="grid grid-cols-3 gap-1">
                            {(['easy', 'medium', 'hard'] as NavalDifficulty[]).map((nd) => (
                              <button
                                key={nd}
                                type="button"
                                disabled={!isLeader}
                                onClick={() => onUpdateSettings({ navalDifficulty: nd })}
                                className={`min-h-[38px] sm:min-h-0 py-1 sm:py-0.5 rounded text-[10.5px] sm:text-[9px] font-semibold border ${
                                  room.settings.navalDifficulty === nd
                                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                                    : 'bg-slate-900 border-slate-800 text-slate-400'
                                } ${isLeader ? 'cursor-pointer' : 'cursor-default'}`}
                              >
                                {nd === 'easy' ? 'Easy' : nd === 'medium' ? 'Med' : 'Hard'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {room.settings.mode === 'coop' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2 bg-slate-950/60 border border-slate-800 rounded-lg sm:rounded p-2.5 sm:p-2">
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-mono-hud mb-1">
                            <span className="text-slate-400">HOSTILES</span>
                            <span className="text-sky-300 font-bold">{room.settings.coopEnemyCount} Jets</span>
                          </div>
                          <input
                            type="range"
                            min={2}
                            max={10}
                            disabled={!isLeader}
                            value={room.settings.coopEnemyCount}
                            onChange={(e) => onUpdateSettings({ coopEnemyCount: Number(e.target.value) })}
                            className="w-full tac-slider disabled:opacity-60"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] font-mono-hud text-slate-400 mb-1">AI SKILL</div>
                          <div className="grid grid-cols-4 gap-1">
                            {(['slow', 'normal', 'fast', 'ace'] as AirDifficulty[]).map((d) => (
                              <button
                                key={d}
                                type="button"
                                disabled={!isLeader}
                                onClick={() => onUpdateSettings({ coopDifficulty: d })}
                                className={`min-h-[38px] sm:min-h-0 py-1 sm:py-0.5 rounded text-[10px] sm:text-[9.5px] font-medium border ${
                                  room.settings.coopDifficulty === d
                                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                    : 'bg-slate-900 border-slate-800 text-slate-400'
                                } ${isLeader ? 'cursor-pointer' : 'cursor-default'}`}
                              >
                                {DIFFICULTY_PARAMS[d].label.slice(0, 3)}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Map, Day/Night & Weather Selection */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                        Theater Map &amp; Atmosphere
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="mp-time-day"
                          disabled={!isLeader}
                          onClick={() => onUpdateSettings({ timeOfDay: 'day' })}
                          className={`min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-0.5 rounded text-[9.5px] font-mono-hud border flex items-center gap-1 ${
                            room.settings.timeOfDay === 'day'
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          } ${isLeader ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <Sun className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>DAY</span>
                        </button>
                        <button
                          type="button"
                          data-testid="mp-time-night"
                          disabled={!isLeader}
                          onClick={() => onUpdateSettings({ timeOfDay: 'night' })}
                          className={`min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-0.5 rounded text-[9.5px] font-mono-hud border flex items-center gap-1 ${
                            room.settings.timeOfDay === 'night'
                              ? 'bg-indigo-950 border-sky-400 text-sky-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          } ${isLeader ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <Moon className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>NIGHT</span>
                        </button>
                        <span
                          data-testid="mp-selected-map-label"
                          className="font-mono-hud text-[10.5px] font-bold text-amber-300 ml-1"
                        >
                          {MULTIPLAYER_MAPS.find((m) => m.id === room.settings.map)?.name}
                        </span>
                      </div>
                    </div>

                    <div className="flex overflow-x-auto tac-scroll-x gap-2 pb-1 sm:grid sm:grid-cols-5 sm:gap-1.5 sm:pb-0">
                      {MULTIPLAYER_MAPS.map((m) => {
                        const selected = room.settings.map === m.id;
                        const lockedToNaval = room.settings.mode === 'coop_naval' && m.id !== 'naval';
                        return (
                          <button
                            key={m.id}
                            type="button"
                            data-testid={`mp-map-${m.id}`}
                            disabled={!isLeader || lockedToNaval}
                            onClick={() => handleLeaderSelectMap(m.id)}
                            className={`w-28 sm:w-auto shrink-0 sm:shrink group rounded-lg sm:rounded overflow-hidden border text-left transition-all ${
                              selected
                                ? 'border-amber-400 ring-1 ring-amber-400/60 bg-slate-800'
                                : 'border-slate-800 bg-slate-900/70'
                            } ${
                              isLeader && !lockedToNaval
                                ? 'cursor-pointer hover:border-slate-600'
                                : 'cursor-default opacity-55'
                            }`}
                          >
                            <div className="relative h-12 w-full overflow-hidden bg-slate-950">
                              <img src={m.previewUrl} alt={m.name} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                            </div>
                            <div className="px-1.5 py-1">
                              <div className="text-[9.5px] font-semibold text-slate-100 leading-tight truncate">
                                {m.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {roomWeatherOptions.map((w) => (
                        <button
                          key={w}
                          type="button"
                          disabled={!isLeader}
                          onClick={() => onUpdateSettings({ weather: w })}
                          className={`min-h-[40px] sm:min-h-0 px-2 sm:px-1.5 py-1 rounded-lg sm:rounded text-[10.5px] sm:text-[9.5px] font-medium border flex items-center justify-center gap-1 ${
                            room.settings.weather === w
                              ? 'bg-slate-800 border-amber-400 text-white'
                              : 'bg-slate-900/60 border-slate-800 text-slate-400'
                          } ${isLeader ? 'cursor-pointer' : 'cursor-default'}`}
                        >
                          <WeatherSmallIcon w={w} />
                          <span className="truncate">{WEATHER_PRESETS[w]?.label.split(' ')[0] ?? w}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Pinned Start Match & Ready Controls */}
            <div
              className={
                isDesktop
                  ? 'pt-2 border-t border-slate-800/80 space-y-1'
                  : 'shrink-0 px-3 py-2.5 pb-safe border-t border-slate-800/90 bg-slate-950/95 space-y-1.5'
              }
            >
              {isDesktop ? (
                isLeader ? (
                  <>
                    <button
                      type="button"
                      data-testid="mp-start-match-btn"
                      disabled={!canStartMatch}
                      onClick={onStartMatch}
                      className="w-full py-2.5 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display text-sm font-bold tracking-[0.16em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Crosshair className="w-4 h-4" aria-hidden="true" />
                      <span>START MATCH</span>
                    </button>
                    <p className="text-[10.5px] text-center text-slate-400">{startHint}</p>
                  </>
                ) : (
                  <div
                    data-testid="mp-waiting-leader-start"
                    className="w-full py-2 px-3 rounded bg-slate-950/85 border border-slate-700/80 text-center font-mono-hud text-xs text-sky-300"
                  >
                    WAITING FOR ROOM LEADER ({(leaderPlayer?.name || 'Host').toUpperCase()}) TO START MATCH
                  </div>
                )
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    {me && (
                      <button
                        type="button"
                        data-testid="mp-toggle-ready-btn"
                        onClick={onToggleReady}
                        className={`min-h-[44px] px-3.5 rounded-xl font-display text-xs font-bold tracking-[0.1em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
                          isLeader ? 'shrink-0' : 'flex-1'
                        } ${
                          me.ready
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-slate-800 border-slate-600 text-slate-100'
                        }`}
                      >
                        {me.ready ? 'Stand Down' : 'Ready Up'}
                      </button>
                    )}

                    {isLeader ? (
                      <button
                        type="button"
                        data-testid="mp-start-match-btn"
                        disabled={!canStartMatch}
                        onClick={onStartMatch}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-amber-500 active:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display text-xs font-bold tracking-[0.12em] uppercase flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>START MATCH</span>
                      </button>
                    ) : (
                      <div
                        data-testid="mp-waiting-leader-start"
                        className="flex-1 min-h-[44px] px-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-center text-center font-mono-hud text-[10px] leading-tight text-sky-300"
                      >
                        WAITING FOR {(leaderPlayer?.name || 'HOST').toUpperCase()}
                      </div>
                    )}
                  </div>
                  {isLeader && (
                    <p className="text-[10px] text-center text-slate-400 truncate">{startHint}</p>
                  )}
                </>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Hint Bar */}
      <div className="flex items-center justify-between gap-3 pointer-events-none">
        <p className="hidden md:block text-xs text-slate-300/85 bg-[#0b0f16]/80 px-3 py-1.5 rounded border border-slate-800/70">
          {peer
            ? `Live Squadron Preview: Your ${AIRCRAFT_CATALOG[activeAircraftId]?.designation} & ${peer.name || 'Wingman'}'s ${AIRCRAFT_CATALOG[peer.aircraft ?? 'su30']?.designation}`
            : `Drag viewport to inspect your ${AIRCRAFT_CATALOG[activeAircraftId]?.name} · Real-Time WebSocket Multiplayer`}
        </p>
      </div>

      {/* Leader Transfer Confirmation Modal */}
      {confirmTargetPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transfer-leader-title"
        >
          <div className="tactical-panel rounded max-w-sm w-full p-5 space-y-4 border-amber-400/60">
            <div className="flex items-center gap-2.5 text-amber-400">
              <Crown className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h3 id="transfer-leader-title" className="font-display text-base font-bold tracking-[0.12em] uppercase">
                Transfer Leadership
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Transfer Room Leader control to <strong className="text-white">{confirmTargetPlayer.name}</strong>? They will gain map, mode, and launch authority immediately.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmTransferId(null)}
                className="flex-1 min-h-[44px] py-2 rounded-lg sm:rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="mp-confirm-transfer-btn"
                onClick={() => {
                  onTransferLeader(confirmTargetPlayer.id);
                  setConfirmTransferId(null);
                }}
                className="flex-1 min-h-[44px] py-2 rounded-lg sm:rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xs font-bold tracking-wider uppercase cursor-pointer"
              >
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// SYNCHRONIZED 3-2-1 MATCH LAUNCH COUNTDOWN OVERLAY
// =========================================================================
export const MultiplayerCountdownOverlay: React.FC<{
  seconds: number | null;
  room: RoomPublicState | null;
}> = ({ seconds, room }) => {
  if (seconds === null || !room) return null;
  const mapEntry = MULTIPLAYER_MAPS.find((m) => m.id === room.settings.map);
  return (
    <div
      data-testid="mp-countdown-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="tactical-panel rounded p-8 max-w-md w-full text-center space-y-3 border-amber-400/70">
        <div className="font-mono-hud text-xs tracking-[0.24em] text-sky-400 uppercase">
          {getModeLabel(room.settings.mode)} · {mapEntry?.name ?? 'Theater'} · {room.settings.timeOfDay.toUpperCase()}
        </div>
        <div className="font-display text-7xl font-bold text-amber-400 leading-none">{seconds}</div>
        <div className="font-display text-sm font-bold tracking-[0.2em] text-slate-100 uppercase">
          SCRAMBLE LAUNCHING
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// MULTIPLAYER MATCH RESULTS & FULL SCOREBOARD MODAL
// (Tracks Carriers Sunk, Warships Sunk, Fighter Jets Destroyed & Damage)
// =========================================================================
export const MultiplayerEndModal: React.FC<{
  result: MatchOverPayload | null;
  myPlayerId: string | null;
  onReturnLobby: () => void;
  onLeaveRoom: () => void;
}> = ({ result, myPlayerId, onReturnLobby, onLeaveRoom }) => {
  if (!result) return null;

  const isNaval = result.mode === 'coop_naval';
  const me = result.players.find((p) => p.id === myPlayerId);
  const didWin =
    result.mode === 'coop' || result.mode === 'coop_naval'
      ? result.outcome === 'victory'
      : result.mode === 'team_air'
        ? Boolean(me && result.winningTeam && me.team === result.winningTeam)
        : result.winnerId === myPlayerId;

  const mins = String(Math.floor(result.durationSec / 60)).padStart(2, '0');
  const secs = String(Math.floor(result.durationSec % 60)).padStart(2, '0');

  const sortedPlayers = [...result.players].sort((a, b) => {
    const scoreA = a.carriersSunk * 5 + a.warshipsSunk * 3 + a.jetsDowned * 2 + a.kills;
    const scoreB = b.carriersSunk * 5 + b.warshipsSunk * 3 + b.jetsDowned * 2 + b.kills;
    return scoreB - scoreA || b.damageDealt - a.damageDealt;
  });

  return (
    <div
      data-testid="mp-match-end-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="tactical-panel rounded-xl sm:rounded p-4 sm:p-6 pb-safe max-w-2xl w-full max-h-[90dvh] overflow-y-auto tac-scroll space-y-4 border-slate-700">
        <div className="text-center space-y-1">
          <div className="flex justify-center">
            <Trophy className={`w-8 h-8 ${didWin ? 'text-amber-400' : 'text-slate-500'}`} aria-hidden="true" />
          </div>
          <div
            className={`font-mono-hud text-xs font-bold tracking-[0.2em] uppercase ${
              didWin ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {getModeLabel(result.mode)} · {mins}:{secs}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.14em] text-slate-50 uppercase">
            {didWin ? 'MISSION VICTORY' : 'MISSION DEFEAT'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">{result.reason}</p>
        </div>

        {/* Detailed Multi-Pilot Scoreboard */}
        <div className="bg-slate-950/85 border border-slate-800 rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono-hud text-[11px]">
              <thead className="bg-slate-900/90 text-slate-400 text-[10px] uppercase border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2">Pilot</th>
                  <th className="px-2 py-2">Aircraft</th>
                  {isNaval && <th className="px-2 py-2 text-center text-amber-400">Carriers</th>}
                  {isNaval && <th className="px-2 py-2 text-center text-sky-400">Warships</th>}
                  <th className="px-2 py-2 text-center text-emerald-400">Jets</th>
                  <th className="px-3 py-2 text-right">Damage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {sortedPlayers.map((p) => {
                  const jet = AIRCRAFT_CATALOG[p.aircraft ?? 'su30'] ?? AIRCRAFT_CATALOG.su30;
                  const isSelf = p.id === myPlayerId;
                  return (
                    <tr key={p.id} className={isSelf ? 'bg-amber-500/10' : ''}>
                      <td className="px-3 py-2 font-semibold text-slate-100 whitespace-nowrap">
                        {p.name}{' '}
                        {isSelf && <span className="text-[9px] text-amber-400 ml-1">(YOU)</span>}
                      </td>
                      <td className="px-2 py-2 text-slate-300 whitespace-nowrap">{jet.designation}</td>
                      {isNaval && (
                        <td className="px-2 py-2 text-center font-bold text-amber-400">{p.carriersSunk}</td>
                      )}
                      {isNaval && (
                        <td className="px-2 py-2 text-center font-bold text-sky-400">{p.warshipsSunk}</td>
                      )}
                      <td className="px-2 py-2 text-center font-bold text-emerald-300">
                        {p.jetsDowned ?? p.kills}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-200">{Math.round(p.damageDealt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-testid="mp-return-lobby-btn"
            onClick={onReturnLobby}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl sm:rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-sm font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Return to Lobby</span>
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl sm:rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-display text-sm font-semibold tracking-[0.12em] uppercase cursor-pointer"
          >
            Leave Room
          </button>
        </div>
      </div>
    </div>
  );
};
