import crypto from 'node:crypto';
import {
  AIRCRAFT_CATALOG,
  type AirDifficulty,
  type AircraftId,
  type NavalDifficulty,
  type SkinKey,
} from '../game/types.ts';
import type {
  CoopEnemyDescriptor,
  CoopShipDescriptor,
  MatchOverPayload,
  MatchStartPayload,
  MultiplayerMode,
  MultiplayerPlayer,
  PilotAvatarId,
  PublicRoomSummary,
  RoomErrorCode,
  RoomPrivacy,
  RoomPublicState,
  RoomSettings,
  RoomStatus,
  TeamId,
} from './protocol.ts';

export interface InternalPlayer extends MultiplayerPlayer {
  sessionToken: string;
  disconnectedAt: number | null;
}

export interface InternalRoom {
  code: string;
  leaderId: string;
  status: RoomStatus;
  countdownSeconds: number;
  settings: RoomSettings;
  players: InternalPlayer[];
  coopEnemies: CoopEnemyDescriptor[];
  coopShips: CoopShipDescriptor[];
  nextEnemyId: number;
  createdAt: number;
  lastActivityAt: number;
  matchStartedAt: number | null;
}

export type RoomResult<T> = { ok: true; value: T } | { ok: false; code: RoomErrorCode; message: string };

const COOP_HP_BY_DIFF: Record<AirDifficulty, number> = {
  slow: 55,
  normal: 70,
  fast: 85,
  ace: 110,
};

const SHIP_HP_BY_NAVAL_DIFF: Record<NavalDifficulty, { carrier: number; warship: number }> = {
  easy: { carrier: 320, warship: 145 },
  medium: { carrier: 400, warship: 185 },
  hard: { carrier: 500, warship: 230 },
};

const VALID_MODES = new Set<MultiplayerMode>(['duel', 'team_air', 'ffa_air', 'coop', 'coop_naval']);

function sanitizeCallsign(raw: string, fallback: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function getMaxPlayersForMode(mode: MultiplayerMode): number {
  return mode === 'duel' ? 2 : 4;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private expiredCodes = new Map<string, number>();
  private readonly roomTtlMs: number;
  private readonly disconnectGraceMs: number;

  constructor(options?: { roomTtlMs?: number; disconnectGraceMs?: number }) {
    this.roomTtlMs = options?.roomTtlMs ?? 15 * 60 * 1000;
    this.disconnectGraceMs = options?.disconnectGraceMs ?? 15 * 1000;
  }

  public get activeRoomCount(): number {
    return this.rooms.size;
  }

  public getRoom(code: string): InternalRoom | undefined {
    return this.rooms.get(code);
  }

  public toPublicState(room: InternalRoom): RoomPublicState {
    const aliveCoop = room.coopEnemies.filter((e) => e.alive).length;
    const aliveShips = room.coopShips.filter((s) => s.alive).length;
    return {
      code: room.code,
      leaderId: room.leaderId,
      status: room.status,
      countdownSeconds: room.countdownSeconds,
      maxPlayers: getMaxPlayersForMode(room.settings.mode),
      settings: { ...room.settings },
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        aircraft: p.aircraft,
        skin: p.skin,
        avatar: p.avatar,
        team: p.team,
        ready: p.ready,
        connected: p.connected,
        pingMs: p.pingMs,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        kills: p.kills,
        carriersSunk: p.carriersSunk,
        warshipsSunk: p.warshipsSunk,
        jetsDowned: p.jetsDowned,
        damageDealt: p.damageDealt,
      })),
      coopEnemiesRemaining: aliveCoop,
      coopEnemiesTotal: room.coopEnemies.length,
      coopShipsRemaining: aliveShips,
      coopShipsTotal: room.coopShips.length,
      createdAt: room.createdAt,
      lastActivityAt: room.lastActivityAt,
    };
  }

  public listPublicRooms(now = Date.now()): PublicRoomSummary[] {
    this.pruneExpiredRooms(now);
    const list: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.settings.privacy !== 'public') continue;
      if (room.status !== 'waiting') continue;
      const maxPlayers = getMaxPlayersForMode(room.settings.mode);
      if (room.players.length >= maxPlayers) continue;
      const leader = room.players.find((p) => p.id === room.leaderId) ?? room.players[0];
      list.push({
        code: room.code,
        leaderName: leader?.name ?? 'Pilot',
        mode: room.settings.mode,
        map: room.settings.map,
        timeOfDay: room.settings.timeOfDay,
        playerCount: room.players.length,
        maxPlayers,
        status: room.status,
      });
    }
    return list;
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      const code = String(crypto.randomInt(1000, 10000));
      if (!this.rooms.has(code)) return code;
    }
    for (let c = 1000; c <= 9999; c++) {
      const s = String(c);
      if (!this.rooms.has(s)) return s;
    }
    throw new Error('No available 4-digit room codes');
  }

  private pickBalancedTeam(room: InternalRoom): TeamId {
    const alphaCount = room.players.filter((p) => p.team === 'alpha').length;
    const bravoCount = room.players.filter((p) => p.team === 'bravo').length;
    return alphaCount <= bravoCount ? 'alpha' : 'bravo';
  }

  public createRoom(
    name: string,
    skin: SkinKey,
    avatar: PilotAvatarId,
    now = Date.now(),
    options?: { aircraft?: AircraftId; privacy?: RoomPrivacy; mode?: MultiplayerMode }
  ): { room: InternalRoom; player: InternalPlayer } {
    this.pruneExpiredRooms(now);
    const code = this.generateUniqueCode();
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const aircraft: AircraftId = options?.aircraft && AIRCRAFT_CATALOG[options.aircraft] ? options.aircraft : 'su30';
    const mode: MultiplayerMode = options?.mode && VALID_MODES.has(options.mode) ? options.mode : 'duel';
    const privacy: RoomPrivacy = options?.privacy === 'public' ? 'public' : 'private';
    const baseHp = AIRCRAFT_CATALOG[aircraft].handling.maxHp;

    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      name: sanitizeCallsign(name, 'Pilot 1'),
      aircraft,
      skin,
      avatar,
      team: 'alpha',
      ready: true,
      connected: true,
      pingMs: 0,
      hp: baseHp,
      maxHp: baseHp,
      alive: true,
      kills: 0,
      carriersSunk: 0,
      warshipsSunk: 0,
      jetsDowned: 0,
      damageDealt: 0,
      disconnectedAt: null,
    };

    const room: InternalRoom = {
      code,
      leaderId: playerId,
      status: 'waiting',
      countdownSeconds: 0,
      settings: {
        mode,
        privacy,
        map: mode === 'coop_naval' ? 'naval' : 'snow',
        timeOfDay: 'day',
        weather: 'clear',
        coopDifficulty: 'normal',
        coopEnemyCount: 6,
        navalDifficulty: 'medium',
        carrierCount: 2,
        warshipCount: 4,
      },
      players: [player],
      coopEnemies: [],
      coopShips: [],
      nextEnemyId: 1,
      createdAt: now,
      lastActivityAt: now,
      matchStartedAt: null,
    };

    this.rooms.set(code, room);
    this.expiredCodes.delete(code);
    return { room, player };
  }

  public joinRoom(
    rawCode: string,
    name: string,
    skin: SkinKey,
    avatar: PilotAvatarId,
    now = Date.now(),
    options?: { aircraft?: AircraftId }
  ): RoomResult<{ room: InternalRoom; player: InternalPlayer }> {
    this.pruneExpiredRooms(now);
    const code = String(rawCode || '').trim();
    if (!/^\d{4}$/.test(code)) {
      return { ok: false, code: 'INVALID_CODE', message: 'Enter a valid 4-digit numeric room code.' };
    }

    const room = this.rooms.get(code);
    if (!room) {
      if (this.expiredCodes.has(code)) {
        return { ok: false, code: 'ROOM_EXPIRED', message: 'That room has expired or closed.' };
      }
      return { ok: false, code: 'ROOM_NOT_FOUND', message: `Room ${code} does not exist.` };
    }

    if (now - room.lastActivityAt > this.roomTtlMs) {
      this.rooms.delete(code);
      this.expiredCodes.set(code, now);
      return { ok: false, code: 'ROOM_EXPIRED', message: 'That room has expired due to inactivity.' };
    }

    const maxPlayers = getMaxPlayersForMode(room.settings.mode);
    if (room.players.length >= maxPlayers) {
      return {
        ok: false,
        code: 'ROOM_FULL',
        message: `Room ${code} is already full (${maxPlayers}/${maxPlayers} pilots).`,
      };
    }

    if (room.status === 'in_match' || room.status === 'countdown') {
      return { ok: false, code: 'MATCH_IN_PROGRESS', message: 'Match is already in progress in this room.' };
    }

    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const aircraft: AircraftId = options?.aircraft && AIRCRAFT_CATALOG[options.aircraft] ? options.aircraft : 'su30';
    const baseHp = AIRCRAFT_CATALOG[aircraft].handling.maxHp;

    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      name: sanitizeCallsign(name, `Pilot ${room.players.length + 1}`),
      aircraft,
      skin,
      avatar,
      team: this.pickBalancedTeam(room),
      ready: true,
      connected: true,
      pingMs: 0,
      hp: baseHp,
      maxHp: baseHp,
      alive: true,
      kills: 0,
      carriersSunk: 0,
      warshipsSunk: 0,
      jetsDowned: 0,
      damageDealt: 0,
      disconnectedAt: null,
    };

    room.players.push(player);
    room.lastActivityAt = now;
    return { ok: true, value: { room, player } };
  }

  public quickMatch(
    name: string,
    skin: SkinKey,
    avatar: PilotAvatarId,
    now = Date.now(),
    options?: { aircraft?: AircraftId; preferredMode?: MultiplayerMode }
  ): { room: InternalRoom; player: InternalPlayer; joinedExisting: boolean } {
    this.pruneExpiredRooms(now);
    const preferred = options?.preferredMode;

    // 1. Try matching preferred mode first, then any open public room
    const candidates = Array.from(this.rooms.values()).filter(
      (r) =>
        r.settings.privacy === 'public' &&
        r.status === 'waiting' &&
        r.players.length < getMaxPlayersForMode(r.settings.mode)
    );
    const matchRoom =
      (preferred ? candidates.find((r) => r.settings.mode === preferred) : undefined) ?? candidates[0];

    if (matchRoom) {
      const joined = this.joinRoom(matchRoom.code, name, skin, avatar, now, { aircraft: options?.aircraft });
      if (joined.ok) {
        return { room: joined.value.room, player: joined.value.player, joinedExisting: true };
      }
    }

    const created = this.createRoom(name, skin, avatar, now, {
      aircraft: options?.aircraft,
      privacy: 'public',
      mode: preferred ?? 'coop_naval',
    });
    return { room: created.room, player: created.player, joinedExisting: false };
  }

  public reconnectPlayer(
    code: string,
    sessionToken: string,
    now = Date.now()
  ): RoomResult<{ room: InternalRoom; player: InternalPlayer }> {
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, code: 'ROOM_EXPIRED', message: 'Room session is no longer active.' };
    }
    const player = room.players.find((p) => p.sessionToken === sessionToken);
    if (!player) {
      return { ok: false, code: 'SESSION_INVALID', message: 'Reconnect token is invalid.' };
    }
    player.connected = true;
    player.disconnectedAt = null;
    room.lastActivityAt = now;
    return { ok: true, value: { room, player } };
  }

  public updateProfile(
    code: string,
    playerId: string,
    patch: Partial<{
      name: string;
      aircraft: AircraftId;
      skin: SkinKey;
      avatar: PilotAvatarId;
      team: TeamId;
      ready: boolean;
    }>,
    now = Date.now()
  ): RoomResult<InternalRoom> {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found.' };
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, code: 'SESSION_INVALID', message: 'Player not in room.' };

    if (typeof patch.name === 'string') {
      player.name = sanitizeCallsign(patch.name, player.name);
    }
    if (patch.aircraft && AIRCRAFT_CATALOG[patch.aircraft]) {
      player.aircraft = patch.aircraft;
      if (room.status === 'waiting') {
        const maxHp = AIRCRAFT_CATALOG[patch.aircraft].handling.maxHp;
        player.hp = maxHp;
        player.maxHp = maxHp;
      }
    }
    if (patch.skin) player.skin = patch.skin;
    if (patch.avatar) player.avatar = patch.avatar;
    if ((patch.team === 'alpha' || patch.team === 'bravo') && room.status === 'waiting') {
      player.team = patch.team;
    }
    if (typeof patch.ready === 'boolean' && room.status === 'waiting') {
      player.ready = patch.ready;
    }
    room.lastActivityAt = now;
    return { ok: true, value: room };
  }

  public updateSettings(
    code: string,
    actorId: string,
    patch: Partial<RoomSettings>,
    now = Date.now()
  ): RoomResult<InternalRoom> {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found.' };
    if (room.leaderId !== actorId) {
      return { ok: false, code: 'NOT_LEADER', message: 'Only the Room Leader can modify room settings.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, code: 'MATCH_IN_PROGRESS', message: 'Cannot change settings once launch has begun.' };
    }

    if (patch.mode && VALID_MODES.has(patch.mode)) {
      // Do not shrink room below currently seated pilot count
      if (room.players.length <= getMaxPlayersForMode(patch.mode)) {
        room.settings.mode = patch.mode;
        if (patch.mode === 'coop_naval') {
          room.settings.map = 'naval';
        }
      }
    }
    if (patch.privacy === 'private' || patch.privacy === 'public') {
      room.settings.privacy = patch.privacy;
    }
    if (patch.map) {
      room.settings.map = room.settings.mode === 'coop_naval' ? 'naval' : patch.map;
    }
    if (patch.timeOfDay === 'day' || patch.timeOfDay === 'night') {
      room.settings.timeOfDay = patch.timeOfDay;
    }
    if (patch.weather) room.settings.weather = patch.weather;
    if (patch.coopDifficulty) room.settings.coopDifficulty = patch.coopDifficulty;
    if (typeof patch.coopEnemyCount === 'number') {
      room.settings.coopEnemyCount = Math.max(2, Math.min(10, Math.round(patch.coopEnemyCount)));
    }
    if (patch.navalDifficulty) room.settings.navalDifficulty = patch.navalDifficulty;
    if (typeof patch.carrierCount === 'number') {
      room.settings.carrierCount = Math.max(1, Math.min(3, Math.round(patch.carrierCount)));
    }
    if (typeof patch.warshipCount === 'number') {
      room.settings.warshipCount = Math.max(1, Math.min(6, Math.round(patch.warshipCount)));
    }

    room.lastActivityAt = now;
    return { ok: true, value: room };
  }

  public transferLeadership(
    code: string,
    actorId: string,
    targetPlayerId: string,
    now = Date.now()
  ): RoomResult<{ room: InternalRoom; newLeader: InternalPlayer; previousLeader: InternalPlayer }> {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found.' };
    if (room.leaderId !== actorId) {
      return { ok: false, code: 'NOT_LEADER', message: 'Only the Room Leader can transfer leadership.' };
    }
    const previousLeader = room.players.find((p) => p.id === actorId);
    const newLeader = room.players.find((p) => p.id === targetPlayerId && p.id !== actorId && p.connected);
    if (!previousLeader || !newLeader) {
      return { ok: false, code: 'INVALID_TARGET', message: 'Target pilot is not available for leadership transfer.' };
    }

    room.leaderId = newLeader.id;
    room.lastActivityAt = now;
    return { ok: true, value: { room, newLeader, previousLeader } };
  }

  public beginCountdown(code: string, actorId: string, now = Date.now()): RoomResult<InternalRoom> {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found.' };
    if (room.leaderId !== actorId) {
      return { ok: false, code: 'NOT_LEADER', message: 'Only the Room Leader can start the match.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, code: 'MATCH_IN_PROGRESS', message: 'Match launch is already underway.' };
    }
    const connectedPlayers = room.players.filter((p) => p.connected);
    if (connectedPlayers.length < 2) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'At least 2 pilots must be connected before launch.' };
    }
    if (connectedPlayers.some((p) => !p.ready)) {
      return { ok: false, code: 'NOT_READY', message: 'All pilots must be Ready before starting the match.' };
    }

    // Ensure Team Air Combat has at least 1 pilot per team (auto-balance if all picked same side)
    if (room.settings.mode === 'team_air') {
      const alphas = connectedPlayers.filter((p) => p.team === 'alpha');
      const bravos = connectedPlayers.filter((p) => p.team === 'bravo');
      if (alphas.length === 0 || bravos.length === 0) {
        connectedPlayers.forEach((p, i) => {
          p.team = i % 2 === 0 ? 'alpha' : 'bravo';
        });
      }
    }

    room.status = 'countdown';
    room.countdownSeconds = 3;
    room.lastActivityAt = now;
    return { ok: true, value: room };
  }

  public startMatchNow(code: string, now = Date.now()): RoomResult<MatchStartPayload> {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found.' };

    room.status = 'in_match';
    room.countdownSeconds = 0;
    room.matchStartedAt = now;
    room.lastActivityAt = now;
    room.coopEnemies = [];
    room.coopShips = [];
    room.nextEnemyId = 1;

    for (const p of room.players) {
      const maxHp = AIRCRAFT_CATALOG[p.aircraft]?.handling.maxHp ?? 100;
      p.hp = maxHp;
      p.maxHp = maxHp;
      p.alive = true;
      p.kills = 0;
      p.carriersSunk = 0;
      p.warshipsSunk = 0;
      p.jetsDowned = 0;
      p.damageDealt = 0;
    }

    const spawns: Record<string, { pos: [number, number, number]; yaw: number }> = {};

    if (room.settings.mode === 'duel') {
      const p0 = room.players[0];
      const p1 = room.players[1];
      if (p0) spawns[p0.id] = { pos: [0, 340, 525], yaw: 0 };
      if (p1) spawns[p1.id] = { pos: [0, 340, -525], yaw: Math.PI };
    } else if (room.settings.mode === 'team_air') {
      const alphas = room.players.filter((p) => p.team === 'alpha');
      const bravos = room.players.filter((p) => p.team === 'bravo');
      alphas.forEach((p, idx) => {
        const offset = (idx - (alphas.length - 1) / 2) * 90;
        spawns[p.id] = { pos: [offset, 340, 580], yaw: 0 };
      });
      bravos.forEach((p, idx) => {
        const offset = (idx - (bravos.length - 1) / 2) * 90;
        spawns[p.id] = { pos: [offset, 340, -580], yaw: Math.PI };
      });
    } else if (room.settings.mode === 'ffa_air') {
      const n = Math.max(1, room.players.length);
      const radius = 620;
      room.players.forEach((p, idx) => {
        const angle = (idx / n) * Math.PI * 2;
        const x = Math.sin(angle) * radius;
        const z = Math.cos(angle) * radius;
        spawns[p.id] = { pos: [x, 340 + (idx % 2) * 30, z], yaw: angle };
      });
    } else if (room.settings.mode === 'coop') {
      const n = room.players.length;
      room.players.forEach((p, idx) => {
        const offset = (idx - (n - 1) / 2) * 75;
        spawns[p.id] = { pos: [offset, 330, 540], yaw: 0 };
      });

      const count = room.settings.coopEnemyCount;
      const enemyHp = COOP_HP_BY_DIFF[room.settings.coopDifficulty];
      for (let i = 0; i < count; i++) {
        const angle = (i - (count - 1) / 2) * 0.24;
        const dist = 760 + (i % 3) * 110;
        const ex = Math.sin(angle) * dist;
        const ez = 540 - Math.cos(angle) * dist;
        const ey = 320 + ((i % 3) - 1) * 35;
        room.coopEnemies.push({
          id: room.nextEnemyId++,
          type: i % 2 === 0 ? 'JF-17' : 'F-16',
          hp: enemyHp,
          maxHp: enemyHp,
          alive: true,
          spawnPos: [ex, ey, ez],
        });
      }
    } else if (room.settings.mode === 'coop_naval') {
      room.settings.map = 'naval';
      const n = room.players.length;
      room.players.forEach((p, idx) => {
        const offset = (idx - (n - 1) / 2) * 90;
        spawns[p.id] = { pos: [offset, 340, 920], yaw: 0 };
      });

      const shipHp = SHIP_HP_BY_NAVAL_DIFF[room.settings.navalDifficulty];
      const carriers = room.settings.carrierCount;
      const warships = room.settings.warshipCount;

      for (let i = 0; i < carriers; i++) {
        const offset = (i - (carriers - 1) / 2) * 460;
        room.coopShips.push({
          id: `cv_${i + 1}`,
          kind: 'carrier',
          callsign: `CVN-${71 + i}`,
          hp: shipHp.carrier,
          maxHp: shipHp.carrier,
          alive: true,
          spawnPos: [offset, 0, -680 - i * 160],
          heading: Math.PI * 0.5,
        });
      }

      for (let i = 0; i < warships; i++) {
        const angle = ((i + 0.5) / warships - 0.5) * 1.45;
        const wx = Math.sin(angle) * 780;
        const wz = -220 - Math.cos(angle) * 320;
        room.coopShips.push({
          id: `ddg_${i + 1}`,
          kind: 'warship',
          callsign: `DDG-${101 + i}`,
          hp: shipHp.warship,
          maxHp: shipHp.warship,
          alive: true,
          spawnPos: [wx, 0, wz],
          heading: Math.PI * 0.5 + angle * 0.25,
        });
      }

      // Initial CAP fighter jets defending the enemy task force
      const initialCap = Math.min(4, Math.max(2, carriers + 1));
      const enemyHp = COOP_HP_BY_DIFF[room.settings.coopDifficulty];
      for (let i = 0; i < initialCap; i++) {
        const offset = (i - (initialCap - 1) / 2) * 260;
        room.coopEnemies.push({
          id: room.nextEnemyId++,
          type: i % 2 === 0 ? 'JF-17' : 'F-16',
          hp: enemyHp,
          maxHp: enemyHp,
          alive: true,
          spawnPos: [offset, 340 + (i % 2) * 40, -420],
        });
      }
    }

    const publicState = this.toPublicState(room);
    return {
      ok: true,
      value: {
        code: room.code,
        mode: room.settings.mode,
        map: room.settings.map,
        timeOfDay: room.settings.timeOfDay,
        weather: room.settings.weather,
        coopDifficulty: room.settings.coopDifficulty,
        navalDifficulty: room.settings.navalDifficulty,
        leaderId: room.leaderId,
        spawns,
        players: publicState.players,
        coopEnemies: room.coopEnemies.map((e) => ({ ...e })),
        coopShips: room.coopShips.map((s) => ({ ...s })),
        startedAt: now,
      },
    };
  }

  public registerCarrierJet(
    code: string,
    actorId: string,
    jetType: string,
    spawnPos: [number, number, number],
    now = Date.now()
  ): CoopEnemyDescriptor | null {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'in_match' || room.settings.mode !== 'coop_naval') return null;
    if (room.leaderId !== actorId) return null;
    if (room.coopEnemies.filter((e) => e.alive).length >= 8) return null;

    const enemyHp = COOP_HP_BY_DIFF[room.settings.coopDifficulty];
    const enemy: CoopEnemyDescriptor = {
      id: room.nextEnemyId++,
      type: jetType,
      hp: enemyHp,
      maxHp: enemyHp,
      alive: true,
      spawnPos,
    };
    room.coopEnemies.push(enemy);
    room.lastActivityAt = now;
    return enemy;
  }

  public applyHit(
    code: string,
    attackerId: string,
    targetKind: 'player' | 'enemy' | 'ship',
    targetId: string,
    rawDamage: number,
    weapon: 'cannon' | 'missile' | 'crash',
    now = Date.now()
  ): {
    applied: boolean;
    hp: number;
    maxHp: number;
    alive: boolean;
    enemyDestroyed?: { enemyId: number; killerName: string; remaining: number };
    shipDestroyed?: { shipId: string; shipKind: 'carrier' | 'warship'; callsign: string; killerName: string; remainingShips: number };
    matchOver?: MatchOverPayload;
    players?: MultiplayerPlayer[];
  } {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'in_match') return { applied: false, hp: 0, maxHp: 100, alive: false };
    const attacker = room.players.find((p) => p.id === attackerId);
    if (!attacker) return { applied: false, hp: 0, maxHp: 100, alive: false };

    const maxCap =
      targetKind === 'ship'
        ? weapon === 'missile'
          ? 85
          : 28
        : weapon === 'missile'
          ? 65
          : weapon === 'crash'
            ? 100
            : 26;
    const damage = Math.max(1, Math.min(maxCap, Math.round(rawDamage)));
    room.lastActivityAt = now;

    if (targetKind === 'player') {
      const mode = room.settings.mode;
      if (mode !== 'duel' && mode !== 'team_air' && mode !== 'ffa_air') {
        return { applied: false, hp: 100, maxHp: 100, alive: true };
      }
      const victim = room.players.find((p) => p.id === targetId && p.id !== attackerId);
      if (!victim || !victim.alive) return { applied: false, hp: 0, maxHp: 100, alive: false };

      // Protect allies in Team Air Combat
      if (mode === 'team_air' && victim.team === attacker.team) {
        return { applied: false, hp: victim.hp, maxHp: victim.maxHp, alive: true };
      }

      victim.hp = Math.max(0, victim.hp - damage);
      attacker.damageDealt += damage;

      if (victim.hp <= 0) {
        victim.alive = false;
        attacker.kills += 1;
        attacker.jetsDowned += 1;
        const durationSec = room.matchStartedAt ? Math.max(1, Math.round((now - room.matchStartedAt) / 1000)) : 1;

        if (mode === 'duel') {
          room.status = 'finished';
          const pub = this.toPublicState(room);
          return {
            applied: true,
            hp: 0,
            maxHp: victim.maxHp,
            alive: false,
            players: pub.players,
            matchOver: {
              mode: 'duel',
              outcome: 'victory',
              winnerId: attacker.id,
              reason: `${attacker.name} shot down ${victim.name}`,
              durationSec,
              players: pub.players,
            },
          };
        }

        if (mode === 'team_air') {
          const victimTeamAlive = room.players.some((p) => p.team === victim.team && p.alive && p.connected);
          if (!victimTeamAlive) {
            room.status = 'finished';
            const pub = this.toPublicState(room);
            return {
              applied: true,
              hp: 0,
              maxHp: victim.maxHp,
              alive: false,
              players: pub.players,
              matchOver: {
                mode: 'team_air',
                outcome: 'victory',
                winnerId: attacker.id,
                winningTeam: attacker.team,
                reason: `Team ${attacker.team.toUpperCase()} secured air superiority!`,
                durationSec,
                players: pub.players,
              },
            };
          }
        }

        if (mode === 'ffa_air') {
          const alivePilots = room.players.filter((p) => p.alive && p.connected);
          if (alivePilots.length <= 1) {
            room.status = 'finished';
            const pub = this.toPublicState(room);
            const survivor = alivePilots[0] ?? attacker;
            return {
              applied: true,
              hp: 0,
              maxHp: victim.maxHp,
              alive: false,
              players: pub.players,
              matchOver: {
                mode: 'ffa_air',
                outcome: 'victory',
                winnerId: survivor.id,
                reason: `${survivor.name} is the last pilot standing!`,
                durationSec,
                players: pub.players,
              },
            };
          }
        }

        return {
          applied: true,
          hp: 0,
          maxHp: victim.maxHp,
          alive: false,
          players: this.toPublicState(room).players,
        };
      }

      return {
        applied: true,
        hp: victim.hp,
        maxHp: victim.maxHp,
        alive: true,
        players: this.toPublicState(room).players,
      };
    }

    if (targetKind === 'ship') {
      if (room.settings.mode !== 'coop_naval') return { applied: false, hp: 0, maxHp: 100, alive: false };
      const ship = room.coopShips.find((s) => s.id === targetId);
      if (!ship || !ship.alive) return { applied: false, hp: 0, maxHp: 100, alive: false };

      ship.hp = Math.max(0, ship.hp - damage);
      attacker.damageDealt += damage;

      if (ship.hp <= 0) {
        ship.alive = false;
        attacker.kills += 1;
        if (ship.kind === 'carrier') attacker.carriersSunk += 1;
        else attacker.warshipsSunk += 1;

        const remainingShips = room.coopShips.filter((s) => s.alive).length;
        const pub = this.toPublicState(room);
        let matchOver: MatchOverPayload | undefined;
        if (remainingShips === 0) {
          room.status = 'finished';
          const durationSec = room.matchStartedAt ? Math.max(1, Math.round((now - room.matchStartedAt) / 1000)) : 1;
          matchOver = {
            mode: 'coop_naval',
            outcome: 'victory',
            winnerId: null,
            reason: 'Enemy carrier battle group neutralized by allied strike flight.',
            durationSec,
            players: pub.players,
          };
        }
        return {
          applied: true,
          hp: 0,
          maxHp: ship.maxHp,
          alive: false,
          shipDestroyed: {
            shipId: ship.id,
            shipKind: ship.kind,
            callsign: ship.callsign,
            killerName: attacker.name,
            remainingShips,
          },
          matchOver,
          players: pub.players,
        };
      }

      return {
        applied: true,
        hp: ship.hp,
        maxHp: ship.maxHp,
        alive: true,
        players: this.toPublicState(room).players,
      };
    }

    // Shared AI enemy hit ('coop' or 'coop_naval')
    if (room.settings.mode !== 'coop' && room.settings.mode !== 'coop_naval') {
      return { applied: false, hp: 0, maxHp: 100, alive: false };
    }
    const enemyNum = Number(targetId);
    const enemy = room.coopEnemies.find((e) => e.id === enemyNum);
    if (!enemy || !enemy.alive) return { applied: false, hp: 0, maxHp: 100, alive: false };

    enemy.hp = Math.max(0, enemy.hp - damage);
    attacker.damageDealt += damage;

    if (enemy.hp <= 0) {
      enemy.alive = false;
      attacker.kills += 1;
      attacker.jetsDowned += 1;
      const remaining = room.coopEnemies.filter((e) => e.alive).length;
      const pub = this.toPublicState(room);
      let matchOver: MatchOverPayload | undefined;
      if (room.settings.mode === 'coop' && remaining === 0) {
        room.status = 'finished';
        const durationSec = room.matchStartedAt ? Math.max(1, Math.round((now - room.matchStartedAt) / 1000)) : 1;
        matchOver = {
          mode: 'coop',
          outcome: 'victory',
          winnerId: null,
          reason: 'All hostile squadrons neutralized by allied flight.',
          durationSec,
          players: pub.players,
        };
      }
      return {
        applied: true,
        hp: 0,
        maxHp: enemy.maxHp,
        alive: false,
        enemyDestroyed: { enemyId: enemy.id, killerName: attacker.name, remaining },
        matchOver,
        players: pub.players,
      };
    }

    return {
      applied: true,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      alive: true,
      players: this.toPublicState(room).players,
    };
  }

  public applySelfDamage(
    code: string,
    playerId: string,
    rawDamage: number,
    cause: 'ai' | 'terrain' | 'ship',
    now = Date.now()
  ): {
    applied: boolean;
    hp: number;
    maxHp: number;
    alive: boolean;
    matchOver?: MatchOverPayload;
    players?: MultiplayerPlayer[];
  } {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'in_match') return { applied: false, hp: 0, maxHp: 100, alive: false };
    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.alive) return { applied: false, hp: 0, maxHp: 100, alive: false };

    const damage = Math.max(1, Math.min(100, Math.round(rawDamage)));
    player.hp = Math.max(0, player.hp - damage);
    room.lastActivityAt = now;

    if (player.hp <= 0) {
      player.alive = false;
      const durationSec = room.matchStartedAt ? Math.max(1, Math.round((now - room.matchStartedAt) / 1000)) : 1;
      const mode = room.settings.mode;

      if (mode === 'duel') {
        const other = room.players.find((p) => p.id !== playerId);
        if (other) other.kills += 1;
        room.status = 'finished';
        const pub = this.toPublicState(room);
        return {
          applied: true,
          hp: 0,
          maxHp: player.maxHp,
          alive: false,
          players: pub.players,
          matchOver: {
            mode: 'duel',
            outcome: 'victory',
            winnerId: other ? other.id : null,
            reason: `${player.name} crashed (${cause})`,
            durationSec,
            players: pub.players,
          },
        };
      }

      if (mode === 'team_air') {
        const teamAlive = room.players.some((p) => p.team === player.team && p.alive && p.connected);
        if (!teamAlive) {
          const otherTeam: TeamId = player.team === 'alpha' ? 'bravo' : 'alpha';
          const topWinner = room.players.find((p) => p.team === otherTeam);
          room.status = 'finished';
          const pub = this.toPublicState(room);
          return {
            applied: true,
            hp: 0,
            maxHp: player.maxHp,
            alive: false,
            players: pub.players,
            matchOver: {
              mode: 'team_air',
              outcome: 'victory',
              winnerId: topWinner?.id ?? null,
              winningTeam: otherTeam,
              reason: `Team ${otherTeam.toUpperCase()} wins after ${player.name} crashed (${cause})`,
              durationSec,
              players: pub.players,
            },
          };
        }
      } else if (mode === 'ffa_air') {
        const alivePilots = room.players.filter((p) => p.alive && p.connected);
        if (alivePilots.length <= 1) {
          const survivor = alivePilots[0] ?? null;
          room.status = 'finished';
          const pub = this.toPublicState(room);
          return {
            applied: true,
            hp: 0,
            maxHp: player.maxHp,
            alive: false,
            players: pub.players,
            matchOver: {
              mode: 'ffa_air',
              outcome: survivor ? 'victory' : 'draw',
              winnerId: survivor?.id ?? null,
              reason: survivor ? `${survivor.name} survived the free-for-all!` : 'All fighters lost.',
              durationSec,
              players: pub.players,
            },
          };
        }
      } else {
        // Co-op or Co-op Naval: defeat only when ALL connected pilots are down
        const anyAlive = room.players.some((p) => p.alive && p.connected);
        if (!anyAlive) {
          room.status = 'finished';
          const pub = this.toPublicState(room);
          return {
            applied: true,
            hp: 0,
            maxHp: player.maxHp,
            alive: false,
            players: pub.players,
            matchOver: {
              mode,
              outcome: 'defeat',
              winnerId: null,
              reason: 'All allied fighters were lost in combat.',
              durationSec,
              players: pub.players,
            },
          };
        }
      }
    }

    return {
      applied: true,
      hp: player.hp,
      maxHp: player.maxHp,
      alive: player.alive,
      players: this.toPublicState(room).players,
    };
  }

  public returnToLobby(code: string, now = Date.now()): RoomResult<InternalRoom> {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found.' };
    room.status = 'waiting';
    room.countdownSeconds = 0;
    room.matchStartedAt = null;
    room.coopEnemies = [];
    room.coopShips = [];
    for (const p of room.players) {
      const maxHp = AIRCRAFT_CATALOG[p.aircraft]?.handling.maxHp ?? 100;
      p.hp = maxHp;
      p.maxHp = maxHp;
      p.alive = true;
      p.ready = true;
    }
    room.lastActivityAt = now;
    return { ok: true, value: room };
  }

  public markDisconnected(code: string, playerId: string, now = Date.now()): InternalRoom | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;
    player.connected = false;
    player.disconnectedAt = now;
    return room;
  }

  public removePlayer(
    code: string,
    playerId: string,
    now = Date.now()
  ): {
    closed: boolean;
    room?: InternalRoom;
    removedName?: string;
    newLeaderName?: string;
    matchOver?: MatchOverPayload;
  } {
    const room = this.rooms.get(code);
    if (!room) return { closed: true };
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return { closed: false, room };

    const [removed] = room.players.splice(idx, 1);

    if (room.players.length === 0) {
      this.rooms.delete(code);
      this.expiredCodes.set(code, now);
      return { closed: true, removedName: removed.name };
    }

    let newLeaderName: string | undefined;
    if (room.leaderId === removed.id) {
      room.leaderId = room.players[0].id;
      newLeaderName = room.players[0].name;
    }

    if (room.status === 'countdown') {
      room.status = 'waiting';
      room.countdownSeconds = 0;
    }

    let matchOver: MatchOverPayload | undefined;
    if (room.status === 'in_match') {
      const durationSec = room.matchStartedAt ? Math.max(1, Math.round((now - room.matchStartedAt) / 1000)) : 1;
      if (room.settings.mode === 'duel' || (room.settings.mode === 'ffa_air' && room.players.length === 1)) {
        const winner = room.players[0];
        winner.kills += 1;
        room.status = 'finished';
        matchOver = {
          mode: room.settings.mode,
          outcome: 'victory',
          winnerId: winner.id,
          reason: `${removed.name} left the airspace — victory by forfeit.`,
          durationSec,
          players: this.toPublicState(room).players,
        };
      } else if (room.settings.mode === 'team_air') {
        const remainingTeamAlive = room.players.some((p) => p.team === removed.team && p.alive);
        if (!remainingTeamAlive) {
          const otherTeam: TeamId = removed.team === 'alpha' ? 'bravo' : 'alpha';
          const winner = room.players.find((p) => p.team === otherTeam);
          room.status = 'finished';
          matchOver = {
            mode: 'team_air',
            outcome: 'victory',
            winnerId: winner?.id ?? null,
            winningTeam: otherTeam,
            reason: `Team ${otherTeam.toUpperCase()} wins by forfeit.`,
            durationSec,
            players: this.toPublicState(room).players,
          };
        }
      }
    }

    room.lastActivityAt = now;
    return { closed: false, room, removedName: removed.name, newLeaderName, matchOver };
  }

  public pruneExpiredRooms(now = Date.now()): {
    expiredRoomCodes: string[];
    removedDisconnects: Array<{
      code: string;
      room?: InternalRoom;
      closed: boolean;
      removedName?: string;
      newLeaderName?: string;
      matchOver?: MatchOverPayload;
    }>;
  } {
    const expiredRoomCodes: string[] = [];
    const removedDisconnects: Array<{
      code: string;
      room?: InternalRoom;
      closed: boolean;
      removedName?: string;
      newLeaderName?: string;
      matchOver?: MatchOverPayload;
    }> = [];

    for (const [code, room] of Array.from(this.rooms.entries())) {
      for (const p of [...room.players]) {
        if (!p.connected && p.disconnectedAt !== null && now - p.disconnectedAt >= this.disconnectGraceMs) {
          const res = this.removePlayer(code, p.id, now);
          removedDisconnects.push({ code, ...res });
        }
      }

      if (!this.rooms.has(code)) continue;

      if (now - room.lastActivityAt > this.roomTtlMs) {
        this.rooms.delete(code);
        this.expiredCodes.set(code, now);
        expiredRoomCodes.push(code);
      }
    }

    for (const [code, ts] of this.expiredCodes.entries()) {
      if (now - ts > 60 * 60 * 1000) this.expiredCodes.delete(code);
    }

    return { expiredRoomCodes, removedDisconnects };
  }
}
