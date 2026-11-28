import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlightSimEngine } from './game/engine';
import {
  getSkinPalette,
  loadSavedConfig,
  saveConfig,
  type AircraftId,
  type AppPhase,
  type CameraMode,
  type CinemaUIState,
  type GameConfig,
  type HudRefs,
  type RunSummary,
  type SkinKey,
  type WeatherMode,
} from './game/types';
import { HangarOverlay } from './components/HangarOverlay';
import { JetSelectionOverlay } from './components/JetSelectionOverlay';
import { CombatHUD, type MultiplayerHudInfo } from './components/CombatHUD';
import { BriefingModal, MissionEndModal, PauseModal, SettingsModal } from './components/Modals';
import { MilitaryDefenceConfigModal } from './components/MilitaryDefenceConfigModal';
import { AlliedSquadronModal } from './components/AlliedSquadronModal';
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import {
  ChallengesModal,
  MissionSetupDrawer,
  RewardsModal,
} from './components/GameProgressionModals';
import { useLandscapeManager } from './components/useLandscapeManager';
import { usePWAInstall } from './components/usePWAInstall';
import {
  MultiplayerCountdownOverlay,
  MultiplayerEndModal,
  MultiplayerOverlay,
  type MultiplayerSubView,
} from './components/MultiplayerOverlay';
import { computeSafeHistoryAction } from './game/orientation';
import {
  claimChallengeReward,
  claimDailyReward,
  claimSupplyCrate,
  loadPilotProfile,
  recordMissionCompletion,
  savePilotProfile,
  type PilotProfile,
} from './game/progression';
import { MultiplayerClient, type ConnectionStatus } from './multiplayer/client';
import type {
  MatchOverPayload,
  MatchStartPayload,
  MultiplayerMode,
  MultiplayerPlayer,
  PilotAvatarId,
  PublicRoomSummary,
  RoomPrivacy,
  RoomPublicState,
  RoomSettings,
  ServerToClientMessage,
  TeamId,
} from './multiplayer/protocol';

type TitleView = 'hub' | 'jet_select' | 'multiplayer';

function createEmptyHudRefs(): HudRefs {
  return {
    hpBar: null,
    hpGhostBar: null,
    hpText: null,
    boostBar: null,
    boostText: null,
    speedVal: null,
    machVal: null,
    altVal: null,
    gForceVal: null,
    hdgVal: null,
    enemiesLeftVal: null,
    killsVal: null,
    carriersLeftVal: null,
    warshipsLeftVal: null,
    navalJetsVal: null,
    samsLeftVal: null,
    alliesLeftVal: null,
    objPanel: null,
    objEnemiesVal: null,
    objSamsVal: null,
    objTotalVal: null,
    objStatusVal: null,
    flareCount: null,
    missileWarning: null,
    missileDistText: null,
    samWarning: null,
    samWarningText: null,
    barrageBtn: null,
    barrageStatusText: null,
    barrageCooldownFill: null,
    radarCanvas: null,
    rainCanvas: null,
    markersLayer: null,
    lockReticle: null,
    lockRing: null,
    lockLabel: null,
    horizonGroup: null,
    damageVignette: null,
    cockpitFrame: null,
    peerHpBar: null,
    peerHpText: null,
    peerNameVal: null,
    peerKillsVal: null,
  };
}

function defaultCallsign(): string {
  const num = Math.floor(10 + Math.random() * 89);
  return `Viper-${num}`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FlightSimEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const hudRefsObj = useRef<HudRefs>(createEmptyHudRefs());
  const toastTimerRef = useRef<number | null>(null);
  const arrivalTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [config, setConfig] = useState<GameConfig>(() => loadSavedConfig());
  const configRef = useRef<GameConfig>(config);
  configRef.current = config;
  const [phase, setPhase] = useState<AppPhase>('title');
  const [titleView, setTitleView] = useState<TitleView>('hub');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [defenceConfigOpen, setDefenceConfigOpen] = useState(false);
  const [alliedConfigOpen, setAlliedConfigOpen] = useState(false);
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [missionSetupOpen, setMissionSetupOpen] = useState(false);
  const [profile, setProfile] = useState<PilotProfile>(() => loadPilotProfile());
  const [toast, setToast] = useState<string | null>(null);
  const [cinema, setCinema] = useState<CinemaUIState>({ active: false, badge: '', subtitle: '' });
  const [summary, setSummary] = useState<RunSummary | null>(null);

  const handleEngineResize = useCallback(() => {
    engineRef.current?.resize();
  }, []);

  const landscape = useLandscapeManager(handleEngineResize);
  const pwa = usePWAInstall();

  // Multiplayer UI & Live Network State
  const [mpSubView, setMpSubView] = useState<MultiplayerSubView>('menu');
  const [mpInitialJoinCode, setMpInitialJoinCode] = useState<string>('');
  const [mpConnStatus, setMpConnStatus] = useState<ConnectionStatus>('disconnected');
  const [mpPingMs, setMpPingMs] = useState(12);
  const [mpPlayerName, setMpPlayerName] = useState<string>(() => defaultCallsign());
  const [mpAvatar, setMpAvatar] = useState<PilotAvatarId>('eagle');
  const [mpMyId, setMpMyId] = useState<string | null>(null);
  const [mpRoom, setMpRoom] = useState<RoomPublicState | null>(null);
  const [mpPublicRooms, setMpPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpArrivalBanner, setMpArrivalBanner] = useState<string | null>(null);
  const [mpNotice, setMpNotice] = useState<{ text: string; tone?: 'info' | 'warning' | 'success' } | null>(null);
  const [mpBusy, setMpBusy] = useState<'create' | 'join' | 'quick' | null>(null);
  const [mpCountdown, setMpCountdown] = useState<number | null>(null);
  const [mpMatchActive, setMpMatchActive] = useState(false);
  const [mpMatchStart, setMpMatchStart] = useState<MatchStartPayload | null>(null);
  const [mpMatchPlayers, setMpMatchPlayers] = useState<MultiplayerPlayer[]>([]);
  const [mpMatchResult, setMpMatchResult] = useState<MatchOverPayload | null>(null);

  const mpMyIdRef = useRef<string | null>(null);
  useEffect(() => {
    mpMyIdRef.current = mpMyId;
  }, [mpMyId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const showArrivalBanner = useCallback((text: string) => {
    setMpArrivalBanner(text);
    if (arrivalTimerRef.current !== null) window.clearTimeout(arrivalTimerRef.current);
    arrivalTimerRef.current = window.setTimeout(() => setMpArrivalBanner(null), 5000);
  }, []);

  const showNoticeBanner = useCallback((text: string, tone: 'info' | 'warning' | 'success' = 'info') => {
    setMpNotice({ text, tone });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setMpNotice(null), 4500);
  }, []);

  // Sync HUD theme class on body
  useEffect(() => {
    document.body.classList.remove('hud-theme-green', 'hud-theme-amber', 'hud-theme-cyan');
    document.body.classList.add(`hud-theme-${config.hudTheme}`);
  }, [config.hudTheme]);

  // Sync cinematic letterbox class on body
  useEffect(() => {
    document.body.classList.toggle('cinema-active', cinema.active);
  }, [cinema.active]);

  // Suppress Enter/Space solo launch when in portrait, sub-views, or any open modal
  useEffect(() => {
    engineRef.current?.setSuppressTitleHotkeys(
      landscape.isPortrait ||
        titleView !== 'hub' ||
        briefingOpen ||
        settingsOpen ||
        defenceConfigOpen ||
        alliedConfigOpen ||
        rewardsOpen ||
        challengesOpen ||
        missionSetupOpen
    );
  }, [
    landscape.isPortrait,
    titleView,
    briefingOpen,
    settingsOpen,
    defenceConfigOpen,
    alliedConfigOpen,
    rewardsOpen,
    challengesOpen,
    missionSetupOpen,
  ]);

  // Auto-pause active solo gameplay if device rotates into portrait mid-flight so player never crashes blindly
  useEffect(() => {
    if (landscape.isPortrait && phase === 'playing' && !mpMatchActive) {
      engineRef.current?.pause();
    }
  }, [landscape.isPortrait, phase, mpMatchActive]);

  // Toggle 3D showcase framing cleanly between centered Home ('hub'), 3D Garage ('jet_select'), and Multiplayer Lobby
  useEffect(() => {
    if (phase !== 'title') return;
    engineRef.current?.setHangarShowcaseMode(
      titleView === 'jet_select' ? 'jet_select' : titleView === 'multiplayer' ? 'multiplayer' : 'hub'
    );
  }, [phase, titleView]);

  // Sync live twin-jet 3D hangar preview whenever multiplayer room roster/aircraft/skins/map/weather/timeOfDay updates
  useEffect(() => {
    if (phase !== 'title' || !engineRef.current) return;
    if (titleView === 'multiplayer' && mpRoom) {
      const me = mpRoom.players.find((p) => p.id === mpMyId);
      const peer = mpRoom.players.find((p) => p.id !== mpMyId);
      engineRef.current.setMultiplayerHangarPreview(
        me?.skin ?? config.skin,
        peer?.skin ?? null,
        mpRoom.settings.map,
        mpRoom.settings.weather,
        me?.aircraft ?? config.aircraft,
        peer?.aircraft ?? 'su30',
        mpRoom.settings.timeOfDay
      );
    } else if (titleView !== 'multiplayer') {
      engineRef.current.setMultiplayerHangarPreview(
        config.skin,
        null,
        undefined,
        undefined,
        config.aircraft,
        'su30',
        config.timeOfDay
      );
    }
  }, [phase, titleView, mpRoom, mpMyId, config.skin, config.aircraft, config.timeOfDay]);

  // Handle incoming real-time WebSocket messages from server.ts
  const handleServerMessage = useCallback(
    (msg: ServerToClientMessage) => {
      const engine = engineRef.current;

      switch (msg.type) {
        case 'room:joined': {
          setMpBusy(null);
          setMpError(null);
          setMpMyId(msg.playerId);
          mpMyIdRef.current = msg.playerId;
          setMpRoom(msg.room);
          setMpSubView('lobby');
          setTitleView('multiplayer');
          break;
        }
        case 'room:state': {
          setMpRoom(msg.room);
          if (msg.room.status === 'waiting') {
            setMpCountdown(null);
          }
          if (engine) {
            engine.updateMultiplayerLeader(msg.room.leaderId);
          }
          break;
        }
        case 'room:public_list': {
          setMpPublicRooms(msg.rooms);
          break;
        }
        case 'room:friend_arrived': {
          setMpRoom(msg.room);
          showArrivalBanner('YOUR FRIEND HAS ARRIVED!');
          showToast('YOUR FRIEND HAS ARRIVED!');
          break;
        }
        case 'room:notice': {
          showNoticeBanner(msg.text, msg.tone ?? 'info');
          showToast(msg.text);
          break;
        }
        case 'room:error': {
          setMpBusy(null);
          setMpError(msg.message);
          break;
        }
        case 'room:closed': {
          setMpBusy(null);
          setMpCountdown(null);
          setMpMatchActive(false);
          setMpMatchStart(null);
          setMpMatchPlayers([]);
          setMpMatchResult(null);
          setMpRoom(null);
          setMpMyId(null);
          setMpSubView('menu');
          setMpError(msg.reason);
          engine?.exitMultiplayerMatch();
          break;
        }
        case 'match:countdown': {
          setMpRoom(msg.room);
          setMpCountdown(msg.seconds);
          break;
        }
        case 'match:begin': {
          setMpCountdown(null);
          setMpMatchResult(null);
          setMpMatchStart(msg.payload);
          setMpMatchPlayers(msg.payload.players);
          setMpMatchActive(true);
          setSummary(null);
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          const myId = mpMyIdRef.current ?? mpClientRef.current?.playerId ?? '';
          engine?.startMultiplayerMatch(msg.payload, myId);
          break;
        }
        case 'match:peer_pose': {
          engine?.applyRemotePeerPose(msg.playerId, msg.pose);
          break;
        }
        case 'match:peer_action': {
          engine?.applyRemotePeerAction(msg.playerId, msg.action);
          break;
        }
        case 'match:damage': {
          setMpMatchPlayers(msg.players);
          engine?.applyRemoteDamage(msg.targetKind, msg.targetId, msg.hp, msg.alive, msg.players);
          break;
        }
        case 'match:enemy_destroyed': {
          setMpMatchPlayers(msg.players);
          engine?.applyCoopEnemyDestroyed(msg.enemyId, msg.killerName, msg.players);
          break;
        }
        case 'match:ship_destroyed': {
          setMpMatchPlayers(msg.players);
          engine?.applyCoopShipDestroyed(msg.shipId, msg.shipKind, msg.callsign, msg.killerName, msg.players);
          break;
        }
        case 'match:carrier_jet_launched': {
          engine?.applyCarrierJetLaunched(msg.enemy);
          break;
        }
        case 'match:coop_enemies': {
          engine?.applyCoopEnemiesSnapshot(msg.enemies);
          break;
        }
        case 'match:coop_ships': {
          engine?.applyCoopShipsSnapshot(msg.ships);
          break;
        }
        case 'match:over': {
          setMpMatchPlayers(msg.payload.players);
          setMpMatchResult(msg.payload);
          engine?.applyMultiplayerMatchOver(msg.payload);
          break;
        }
        default:
          break;
      }
    },
    [showArrivalBanner, showNoticeBanner, showToast]
  );

  // Mount Three.js FlightSimEngine + MultiplayerClient once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const saved = loadSavedConfig();
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    const weatherParam = params.get('weather');
    const timeParam = params.get('time');
    const mapParam = params.get('map');
    const alliesParam = params.get('allies');
    const joinParam = params.get('join');
    const autostart = params.get('autostart') === '1';

    const initialPatch: Partial<GameConfig> = { ...saved };
    if (modeParam === 'naval' || modeParam === 'air') initialPatch.gameMode = modeParam;
    if (mapParam === 'snow' || mapParam === 'desert' || mapParam === 'city' || mapParam === 'base') {
      initialPatch.map = mapParam;
    }
    if (alliesParam !== null && /^\d+$/.test(alliesParam)) {
      initialPatch.allyCount = Math.max(0, Math.min(20, Number(alliesParam)));
    }
    if (timeParam === 'day' || timeParam === 'night') initialPatch.timeOfDay = timeParam;
    if (
      weatherParam === 'clear' ||
      weatherParam === 'overcast' ||
      weatherParam === 'storm' ||
      weatherParam === 'dusk' ||
      weatherParam === 'light_snow' ||
      weatherParam === 'heavy_snow' ||
      weatherParam === 'light_wind' ||
      weatherParam === 'sandstorm'
    ) {
      initialPatch.weather = weatherParam;
    }

    setConfig((prev) => ({ ...prev, ...initialPatch }));

    if (joinParam && /^\d{4}$/.test(joinParam)) {
      setMpInitialJoinCode(joinParam);
      setTitleView('multiplayer');
      setMpSubView('join');
    }

    document.body.dataset.state = autostart ? 'playing' : 'title';
    const engine = new FlightSimEngine(
      mount,
      () => hudRefsObj.current,
      {
        onPhaseChange: (next) => setPhase(next),
        onCameraChange: (mode) => setCameraMode(mode),
        onWeatherChange: (weather: WeatherMode) =>
          setConfig((prev) => {
            const next = { ...prev, weather };
            saveConfig(next);
            return next;
          }),
        onToast: showToast,
        onCinemaChange: (c) => setCinema(c),
        onMissionEnd: (s) => {
          setSummary(s);
          setProfile((prev) => {
            const res = recordMissionCompletion(prev, s);
            savePilotProfile(res.profile);
            return res.profile;
          });
        },
      },
      initialPatch,
      autostart
    );
    engineRef.current = engine;

    const client = new MultiplayerClient({
      onStatusChange: (status) => setMpConnStatus(status),
      onMessage: (msg) => handleServerMessage(msg),
      onPingUpdate: (rtt) => setMpPingMs(rtt),
    });
    mpClientRef.current = client;

    engine.setMultiplayerHooks({
      onSendPose: (pose) => client.sendPose(pose),
      onSendAction: (action) => client.sendAction(action),
      onReportHit: (targetKind, targetId, damage, weapon) =>
        client.reportHit(targetKind, targetId, damage, weapon),
      onReportSelfDamage: (damage, cause) => client.reportSelfDamage(damage, cause),
      onSendCoopEnemies: (enemies) => client.sendCoopEnemies(enemies),
      onSendCoopShips: (ships) => client.sendCoopShips(ships),
      onSpawnCarrierJet: (jetType, pos) => client.spawnCarrierJet(jetType, pos),
    });

    // Read-only test telemetry & deterministic verification hooks for browser automation (no UI impact)
    (window as unknown as Record<string, unknown>).__SKY_DOMINION_MP_SNAPSHOT__ = () =>
      engine.getMultiplayerSnapshotForTests();
    (window as unknown as Record<string, unknown>).__SKY_DOMINION_TEST_TRIGGER__ = (
      event:
        | 'sam_kill_player'
        | 'sam_kill_ally'
        | 'enemy_kill_player'
        | 'warship_kill_player'
        | 'carrier_kill_player'
        | 'fire_ally_missile'
    ) => engine.triggerVerificationEventForTests(event);

    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (arrivalTimerRef.current !== null) window.clearTimeout(arrivalTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      client.disconnect();
      mpClientRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast, handleServerMessage]);

  const handleUpdateConfig = useCallback((patch: Partial<GameConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      configRef.current = next;
      saveConfig(next);
      engineRef.current?.setConfig(patch);
      return next;
    });
  }, []);

  const handleSelectAircraft = useCallback((aircraft: AircraftId) => {
    setConfig((prev) => {
      const patch: Partial<GameConfig> = { aircraft };
      const next = { ...prev, ...patch };
      configRef.current = next;
      saveConfig(next);
      engineRef.current?.setConfig(patch);
      return next;
    });
  }, []);

  const handleLaunchSolo = useCallback(() => {
    // Request Fullscreen + Landscape Orientation Lock directly from user gesture (gracefully handles rejections)
    void landscape.requestBattleImmersive().finally(() => {
      window.requestAnimationFrame(() => engineRef.current?.resize());
    });
    setMpMatchActive(false);
    setMpMatchResult(null);
    setSummary(null);
    setBriefingOpen(false);
    setSettingsOpen(false);
    setDefenceConfigOpen(false);
    setAlliedConfigOpen(false);
    setRewardsOpen(false);
    setChallengesOpen(false);
    setMissionSetupOpen(false);
    setTitleView('hub');
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    engineRef.current?.startMission();
  }, [landscape]);

  const handleReturnHangar = useCallback(() => {
    setSummary(null);
    setTitleView('hub');
    if (mpMatchActive && mpRoom) {
      setMpMatchActive(false);
      setMpMatchResult(null);
      setTitleView('multiplayer');
      setMpSubView('lobby');
      mpClientRef.current?.returnToLobby();
      engineRef.current?.exitMultiplayerMatch();
      window.requestAnimationFrame(() => engineRef.current?.resize());
      return;
    }
    engineRef.current?.returnToHangar();
    window.requestAnimationFrame(() => engineRef.current?.resize());
  }, [mpMatchActive, mpRoom]);

  const handleClaimDaily = useCallback(() => {
    setProfile((prev) => {
      const { profile: next, claimedTier } = claimDailyReward(prev, Date.now());
      if (claimedTier) {
        savePilotProfile(next);
        showToast(`DAY ${claimedTier.day} CLAIMED: +${claimedTier.credits} CR, +${claimedTier.gems} GEMS`);
      }
      return next;
    });
  }, [showToast]);

  const handleClaimCrate = useCallback(() => {
    setProfile((prev) => {
      const { profile: next, reward } = claimSupplyCrate(prev, Date.now());
      if (reward) {
        savePilotProfile(next);
        showToast(`SUPPLY CRATE: +${reward.credits} CR, +${reward.gems} GEMS`);
      }
      return next;
    });
  }, [showToast]);

  const handleClaimChallenge = useCallback(
    (challengeId: string) => {
      setProfile((prev) => {
        const { profile: next, claimed } = claimChallengeReward(prev, challengeId);
        if (claimed) {
          savePilotProfile(next);
          showToast(`${claimed.title.toUpperCase()} CLAIMED: +${claimed.rewardCredits} CR`);
        }
        return next;
      });
    },
    [showToast]
  );

  const handleChangeLocalProfile = useCallback(
    (patch: Partial<{ name: string; aircraft: AircraftId; skin: SkinKey; avatar: PilotAvatarId; team: TeamId }>) => {
      if (patch.name !== undefined) setMpPlayerName(patch.name);
      if (patch.avatar !== undefined) setMpAvatar(patch.avatar);
      if (patch.aircraft !== undefined || patch.skin !== undefined) {
        const nextImmediate: GameConfig = {
          ...configRef.current,
          ...(patch.aircraft !== undefined ? { aircraft: patch.aircraft } : {}),
          ...(patch.skin !== undefined ? { skin: patch.skin } : {}),
        };
        configRef.current = nextImmediate;
        setConfig(nextImmediate);
        saveConfig(nextImmediate);
        engineRef.current?.setConfig({
          ...(patch.aircraft !== undefined ? { aircraft: patch.aircraft } : {}),
          ...(patch.skin !== undefined ? { skin: patch.skin } : {}),
        });
      }
      if (mpRoom) {
        mpClientRef.current?.updateProfile(patch);
      }
    },
    [mpRoom]
  );

  const handleRefreshPublicRooms = useCallback(async () => {
    try {
      await mpClientRef.current?.listPublicRooms();
    } catch {
      // Ignore transient network errors during background list refresh
    }
  }, []);

  const handleOpenMultiplayer = useCallback(() => {
    setMpError(null);
    setTitleView('multiplayer');
    void handleRefreshPublicRooms();
  }, [handleRefreshPublicRooms]);

  const handleCreateRoom = useCallback(
    async (privacy: RoomPrivacy) => {
      setMpError(null);
      setMpBusy('create');
      const cur = configRef.current;
      try {
        await mpClientRef.current?.createRoom(
          mpPlayerName.trim() || 'Pilot',
          cur.skin,
          mpAvatar,
          { aircraft: cur.aircraft, privacy }
        );
      } catch (err) {
        setMpBusy(null);
        setMpError(err instanceof Error ? err.message : 'Connection failed. Please try again.');
      }
    },
    [mpPlayerName, mpAvatar]
  );

  const handleJoinRoom = useCallback(
    async (code: string) => {
      const cleaned = code.trim();
      if (!/^\d{4}$/.test(cleaned)) {
        setMpError('Invalid room code. Please enter a valid 4-digit room code.');
        return;
      }
      setMpError(null);
      setMpBusy('join');
      const cur = configRef.current;
      try {
        await mpClientRef.current?.joinRoom(
          cleaned,
          mpPlayerName.trim() || 'Pilot',
          cur.skin,
          mpAvatar,
          { aircraft: cur.aircraft }
        );
      } catch (err) {
        setMpBusy(null);
        setMpError(err instanceof Error ? err.message : 'Connection failed. Unable to join room.');
      }
    },
    [mpPlayerName, mpAvatar]
  );

  const handleQuickMatch = useCallback(
    async (preferredMode?: MultiplayerMode) => {
      setMpError(null);
      setMpBusy('quick');
      const cur = configRef.current;
      try {
        await mpClientRef.current?.quickMatch(
          mpPlayerName.trim() || 'Pilot',
          cur.skin,
          mpAvatar,
          { aircraft: cur.aircraft, preferredMode }
        );
      } catch (err) {
        setMpBusy(null);
        setMpError(err instanceof Error ? err.message : 'Public matchmaking failed. Please try again.');
      }
    },
    [mpPlayerName, mpAvatar]
  );

  const handleLeaveRoom = useCallback(() => {
    mpClientRef.current?.leaveRoom();
    setMpRoom(null);
    setMpMyId(null);
    setMpCountdown(null);
    setMpMatchActive(false);
    setMpMatchStart(null);
    setMpMatchPlayers([]);
    setMpMatchResult(null);
    setMpArrivalBanner(null);
    setMpError(null);
    setMpSubView('menu');
    engineRef.current?.exitMultiplayerMatch();
  }, []);

  const handleToggleReady = useCallback(() => {
    const me = mpRoom?.players.find((p) => p.id === mpMyId);
    if (!me) return;
    mpClientRef.current?.updateProfile({ ready: !me.ready });
  }, [mpRoom, mpMyId]);

  const handleUpdateSettings = useCallback((patch: Partial<RoomSettings>) => {
    mpClientRef.current?.updateSettings(patch);
  }, []);

  const handleTransferLeader = useCallback((targetPlayerId: string) => {
    mpClientRef.current?.transferLeader(targetPlayerId);
  }, []);

  const handleStartMpMatch = useCallback(() => {
    setMpError(null);
    void landscape.requestBattleImmersive();
    mpClientRef.current?.startMatch();
  }, [landscape]);

  const handleReturnToMpLobby = useCallback(() => {
    setMpMatchResult(null);
    setMpMatchActive(false);
    setTitleView('multiplayer');
    setMpSubView('lobby');
    mpClientRef.current?.returnToLobby();
    engineRef.current?.exitMultiplayerMatch();
  }, []);

  const mpHud: MultiplayerHudInfo | null = useMemo(() => {
    if (!mpMatchActive || !mpMatchStart) return null;
    const roster = mpMatchPlayers.length > 0 ? mpMatchPlayers : mpMatchStart.players;
    const peer = roster.find((p) => p.id !== mpMyId);
    return {
      mode: mpMatchStart.mode,
      peerName: peer?.name ?? 'Wingman',
      peerSkinName: peer ? getSkinPalette(peer.aircraft ?? 'su30', peer.skin).name : 'Standard',
      pingMs: mpPingMs,
      players: roster,
      myPlayerId: mpMyId,
    };
  }, [mpMatchActive, mpMatchStart, mpMatchPlayers, mpMyId, mpPingMs]);

  const hasOpenModal =
    briefingOpen ||
    settingsOpen ||
    defenceConfigOpen ||
    alliedConfigOpen ||
    rewardsOpen ||
    challengesOpen ||
    missionSetupOpen;

  // Keep a live ref for safe browser Back (popstate) handling without re-pushing history loops
  const backStateRef = useRef({
    phase,
    titleView,
    hasOpenModal,
    hasActiveMpRoom: Boolean(mpRoom),
  });
  backStateRef.current = {
    phase,
    titleView,
    hasOpenModal,
    hasActiveMpRoom: Boolean(mpRoom),
  };

  // Push a history guard entry whenever entering battle, sub-screens, or modals so browser Back stays safely in-app
  const isDeepState = phase !== 'title' || titleView !== 'hub' || hasOpenModal;
  useEffect(() => {
    if (!isDeepState) return;
    if (window.history.state?.skyGuard !== true) {
      window.history.pushState({ skyGuard: true }, '', window.location.href);
    }
  }, [isDeepState]);

  useEffect(() => {
    const onPopState = () => {
      const action = computeSafeHistoryAction(backStateRef.current);
      if (action === 'noop') return;
      if (action === 'pause_battle') {
        engineRef.current?.pause();
        window.history.pushState({ skyGuard: true }, '', window.location.href);
        return;
      }
      if (action === 'return_home') {
        handleReturnHangar();
        return;
      }
      if (action === 'close_modal') {
        setBriefingOpen(false);
        setSettingsOpen(false);
        setDefenceConfigOpen(false);
        setAlliedConfigOpen(false);
        setRewardsOpen(false);
        setChallengesOpen(false);
        setMissionSetupOpen(false);
        return;
      }
      if (action === 'leave_mp_room') {
        handleLeaveRoom();
        setTitleView('hub');
        return;
      }
      if (action === 'return_hub') {
        setTitleView('hub');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleReturnHangar, handleLeaveRoom]);

  const showGameUi = !landscape.isPortrait;

  return (
    <main
      data-orientation={landscape.orientationLabel}
      data-fullscreen={landscape.isFullscreen ? 'true' : 'false'}
      className="relative w-full h-full overflow-hidden bg-[#090d14]"
    >
      {/* Isolated WebGL Canvas Container (never torn down by orientation or React HUD updates) */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* Strict Portrait Gate: Replace normal game UI with Rotate Your Device overlay in portrait */}
      {landscape.isPortrait && (
        <RotateDeviceOverlay
          onAttemptLandscapeLock={landscape.requestBattleImmersive}
          lockHint={landscape.lockHint}
        />
      )}

      {/* Landscape Gaming Main Menu (Hidden in Portrait) */}
      {showGameUi && phase === 'title' && titleView === 'hub' && (
        <HangarOverlay
          config={config}
          profile={profile}
          isFullscreen={landscape.isFullscreen}
          canInstallPwa={pwa.canInstall}
          onUpdateConfig={handleUpdateConfig}
          onLaunch={handleLaunchSolo}
          onOpenJetSelection={() => setTitleView('jet_select')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenBriefing={() => setBriefingOpen(true)}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenRewards={() => setRewardsOpen(true)}
          onOpenChallenges={() => setChallengesOpen(true)}
          onOpenMissionSetup={() => setMissionSetupOpen(true)}
          onOpenAlliedSquadron={() => setAlliedConfigOpen(true)}
          onToggleFullscreen={() => void landscape.toggleFullscreen()}
          onInstallPwa={() => void pwa.installApp()}
        />
      )}

      {/* Dedicated Full-Screen Aircraft Selection & Skin Customization Turntable */}
      {showGameUi && phase === 'title' && titleView === 'jet_select' && (
        <JetSelectionOverlay
          config={config}
          onSelectAircraft={handleSelectAircraft}
          onSelectSkin={(skin) => handleUpdateConfig({ skin })}
          onToggleTimeOfDay={(timeOfDay) => handleUpdateConfig({ timeOfDay })}
          onBackToHub={() => setTitleView('hub')}
          onLaunchMission={handleLaunchSolo}
        />
      )}

      {/* Real-Time Multiplayer Menu / Join / Shared Lobby Overlay */}
      {showGameUi && phase === 'title' && titleView === 'multiplayer' && (
        <MultiplayerOverlay
          subView={mpSubView}
          initialJoinCode={mpInitialJoinCode}
          connectionStatus={mpConnStatus}
          pingMs={mpPingMs}
          playerName={mpPlayerName}
          playerAircraft={config.aircraft}
          playerSkin={config.skin}
          playerAvatar={mpAvatar}
          myPlayerId={mpMyId}
          room={mpRoom}
          publicRooms={mpPublicRooms}
          errorMsg={mpError}
          arrivalBanner={mpArrivalBanner}
          noticeBanner={mpNotice}
          busyAction={mpBusy}
          onBackToSolo={() => {
            setMpError(null);
            setTitleView('hub');
          }}
          onChangeSubView={setMpSubView}
          onChangeLocalProfile={handleChangeLocalProfile}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onQuickMatch={handleQuickMatch}
          onRefreshPublicRooms={handleRefreshPublicRooms}
          onLeaveRoom={handleLeaveRoom}
          onToggleReady={handleToggleReady}
          onUpdateSettings={handleUpdateSettings}
          onTransferLeader={handleTransferLeader}
          onStartMatch={handleStartMpMatch}
          onDismissError={() => setMpError(null)}
        />
      )}

      {/* Synchronized 3-2-1 Multiplayer Launch Countdown */}
      {showGameUi && <MultiplayerCountdownOverlay seconds={mpCountdown} room={mpRoom} />}

      {/* Active Flight Combat HUD + Cockpit Canopy + Cinematic Letterbox */}
      <CombatHUD
        visible={showGameUi && phase === 'playing'}
        config={config}
        cameraMode={cameraMode}
        weather={config.weather}
        cinema={cinema}
        toast={toast}
        mpHud={mpHud}
        hudRefsObj={hudRefsObj}
        onToggleCamera={() => engineRef.current?.toggleCamera()}
        onCycleTarget={() => engineRef.current?.cycleTarget()}
        onCycleWeather={() => engineRef.current?.cycleWeather()}
        onPause={() => engineRef.current?.pause()}
        onDeployFlares={() => engineRef.current?.deployFlares()}
        onBarrelRoll={() => engineRef.current?.triggerBarrelRoll()}
        onSkipCinema={() => engineRef.current?.skipCinematic()}
        onJoystickMove={(nx, ny) => engineRef.current?.setVirtualJoystick(nx, ny)}
        onHoldAction={(action, active) => engineRef.current?.setHoldAction(action, active)}
      />

      {/* Landscape Modals & Drawers */}
      {showGameUi && (
        <>
          <RewardsModal
            open={rewardsOpen}
            profile={profile}
            onClaimDaily={handleClaimDaily}
            onClaimCrate={handleClaimCrate}
            onClose={() => setRewardsOpen(false)}
          />

          <ChallengesModal
            open={challengesOpen}
            profile={profile}
            onClaimChallenge={handleClaimChallenge}
            onClose={() => setChallengesOpen(false)}
          />

          <MissionSetupDrawer
            open={missionSetupOpen}
            config={config}
            onUpdateConfig={handleUpdateConfig}
            onOpenDefenceConfig={() => setDefenceConfigOpen(true)}
            onOpenAlliedSquadron={() => setAlliedConfigOpen(true)}
            onLaunch={handleLaunchSolo}
            onClose={() => setMissionSetupOpen(false)}
          />

          <BriefingModal open={briefingOpen} onClose={() => setBriefingOpen(false)} />

          <SettingsModal
            open={settingsOpen}
            config={config}
            onUpdateConfig={handleUpdateConfig}
            onClose={() => setSettingsOpen(false)}
          />

          <MilitaryDefenceConfigModal
            open={defenceConfigOpen}
            config={config.militaryDefences}
            onChange={(militaryDefences) => handleUpdateConfig({ militaryDefences })}
            onConfirm={() => setDefenceConfigOpen(false)}
            onLaunchSortie={handleLaunchSolo}
          />

          <AlliedSquadronModal
            open={alliedConfigOpen}
            allyCount={config.allyCount}
            gameMode={config.gameMode}
            map={config.map}
            onChangeAllyCount={(allyCount) => handleUpdateConfig({ allyCount })}
            onConfirm={() => setAlliedConfigOpen(false)}
          />

          <PauseModal
            open={phase === 'paused'}
            config={config}
            isMultiplayer={mpMatchActive}
            onUpdateConfig={handleUpdateConfig}
            onResume={() => engineRef.current?.resume()}
            onRestart={handleLaunchSolo}
            onReturnHangar={handleReturnHangar}
            onLeaveMultiplayer={handleLeaveRoom}
          />

          {/* Solo Mission End Modal */}
          {!mpMatchActive && (
            <MissionEndModal
              summary={phase === 'victory' || phase === 'gameover' ? summary : null}
              onRestart={handleLaunchSolo}
              onReturnHangar={handleReturnHangar}
            />
          )}

          {/* Multiplayer Match End Modal */}
          <MultiplayerEndModal
            result={mpMatchResult}
            myPlayerId={mpMyId}
            onReturnLobby={handleReturnToMpLobby}
            onLeaveRoom={handleLeaveRoom}
          />
        </>
      )}
    </main>
  );
}
