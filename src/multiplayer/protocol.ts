import type {
  AirDifficulty,
  AircraftId,
  NavalDifficulty,
  SkinKey,
  TimeOfDay,
  WeatherMode,
} from '../game/types.ts';

export type MultiplayerMode = 'duel' | 'team_air' | 'ffa_air' | 'coop' | 'coop_naval';
export type MultiplayerMap = 'snow' | 'desert' | 'city' | 'base' | 'naval';
export type RoomStatus = 'waiting' | 'countdown' | 'in_match' | 'finished';
export type RoomPrivacy = 'private' | 'public';
export type TeamId = 'alpha' | 'bravo';

export type PilotAvatarId = 'eagle' | 'falcon' | 'viper' | 'phoenix' | 'trident' | 'shield';

export interface PilotAvatarDef {
  id: PilotAvatarId;
  label: string;
  accent: string;
}

export const PILOT_AVATARS: PilotAvatarDef[] = [
  { id: 'eagle', label: 'Apex Eagle', accent: '#f59e0b' },
  { id: 'falcon', label: 'Strike Falcon', accent: '#38bdf8' },
  { id: 'viper', label: 'Night Viper', accent: '#ef4444' },
  { id: 'phoenix', label: 'Solar Phoenix', accent: '#fb923c' },
  { id: 'trident', label: 'Fleet Trident', accent: '#22d3ee' },
  { id: 'shield', label: 'Aegis Wing', accent: '#34d399' },
];

export interface MapCatalogEntry {
  id: MultiplayerMap;
  name: string;
  subtitle: string;
  terrain: string;
  previewUrl: string;
}

export const MULTIPLAYER_MAPS: MapCatalogEntry[] = [
  {
    id: 'snow',
    name: 'Snow Mountain',
    subtitle: 'Alpine peaks, igloos, pine forests & frozen lakes',
    terrain: 'Alpine Peaks',
    previewUrl: '/src/assets/images/map_snow_1795193461975.jpg',
  },
  {
    id: 'desert',
    name: 'Desert Canyon',
    subtitle: 'Arid mesas, ancient ruins, villages & sandstone arches',
    terrain: 'Canyon Basin',
    previewUrl: '/src/assets/images/map_desert_1795193461550.jpg',
  },
  {
    id: 'city',
    name: 'Metro City',
    subtitle: 'Dense skyline with destructible skyscrapers',
    terrain: 'Urban Grid',
    previewUrl: '/src/assets/images/map_city_1795193462230.jpg',
  },
  {
    id: 'base',
    name: 'Military Base',
    subtitle: 'Active runways, hardened hangars & radar domes',
    terrain: 'Airfield Complex',
    previewUrl: '/src/assets/images/map_base_1795193460284.jpg',
  },
  {
    id: 'naval',
    name: 'Naval Ocean',
    subtitle: 'Open ocean carrier strike theater & fluid swells',
    terrain: 'Open Sea',
    previewUrl: '/src/assets/images/map_naval_1795193462398.jpg',
  },
];

export interface MultiplayerPlayer {
  id: string;
  name: string;
  aircraft: AircraftId;
  skin: SkinKey;
  avatar: PilotAvatarId;
  team: TeamId;
  ready: boolean;
  connected: boolean;
  pingMs: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  kills: number;
  carriersSunk: number;
  warshipsSunk: number;
  jetsDowned: number;
  damageDealt: number;
}

export interface RoomSettings {
  mode: MultiplayerMode;
  privacy: RoomPrivacy;
  map: MultiplayerMap;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  coopDifficulty: AirDifficulty;
  coopEnemyCount: number;
  navalDifficulty: NavalDifficulty;
  carrierCount: number;
  warshipCount: number;
}

export interface CoopEnemyDescriptor {
  id: number;
  type: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  spawnPos: [number, number, number];
}

export interface CoopShipDescriptor {
  id: string;
  kind: 'carrier' | 'warship';
  callsign: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  spawnPos: [number, number, number];
  heading: number;
}

export interface PublicRoomSummary {
  code: string;
  leaderName: string;
  mode: MultiplayerMode;
  map: MultiplayerMap;
  timeOfDay: TimeOfDay;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
}

export interface RoomPublicState {
  code: string;
  leaderId: string;
  status: RoomStatus;
  countdownSeconds: number;
  maxPlayers: number;
  settings: RoomSettings;
  players: MultiplayerPlayer[];
  coopEnemiesRemaining: number;
  coopEnemiesTotal: number;
  coopShipsRemaining: number;
  coopShipsTotal: number;
  createdAt: number;
  lastActivityAt: number;
}

export interface AircraftPosePayload {
  pos: [number, number, number];
  quat: [number, number, number, number];
  vel: [number, number, number];
  speed: number;
  pitchInput: number;
  rollInput: number;
  boosting: boolean;
  barrelRolling: boolean;
  hp: number;
  alive: boolean;
  t: number;
}

export interface CoopEnemyPosePayload {
  id: number;
  pos: [number, number, number];
  quat: [number, number, number, number];
  hp: number;
  alive: boolean;
}

export interface CoopShipPosePayload {
  id: string;
  pos: [number, number, number];
  hp: number;
  alive: boolean;
}

export type CombatActionPayload =
  | {
      kind: 'gun_burst';
      origin: [number, number, number];
      vel: [number, number, number];
    }
  | {
      kind: 'missile_launch';
      missileId: string;
      origin: [number, number, number];
      dir: [number, number, number];
      targetKind: 'player' | 'enemy' | 'ship' | 'none';
      targetId: string;
    }
  | {
      kind: 'flare_deploy';
      origin: [number, number, number];
      vel: [number, number, number];
    };

export interface MatchStartPayload {
  code: string;
  mode: MultiplayerMode;
  map: MultiplayerMap;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  coopDifficulty: AirDifficulty;
  navalDifficulty: NavalDifficulty;
  leaderId: string;
  spawns: Record<string, { pos: [number, number, number]; yaw: number }>;
  players: MultiplayerPlayer[];
  coopEnemies: CoopEnemyDescriptor[];
  coopShips: CoopShipDescriptor[];
  startedAt: number;
}

export interface MatchOverPayload {
  mode: MultiplayerMode;
  outcome: 'victory' | 'defeat' | 'draw';
  winnerId: string | null;
  winningTeam?: TeamId | null;
  reason: string;
  durationSec: number;
  players: MultiplayerPlayer[];
}

export type RoomErrorCode =
  | 'INVALID_CODE'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_EXPIRED'
  | 'NOT_LEADER'
  | 'NOT_ENOUGH_PLAYERS'
  | 'NOT_READY'
  | 'MATCH_IN_PROGRESS'
  | 'INVALID_TARGET'
  | 'SESSION_INVALID';

export type ClientToServerMessage =
  | {
      type: 'room:create';
      name: string;
      skin: SkinKey;
      avatar: PilotAvatarId;
      aircraft?: AircraftId;
      privacy?: RoomPrivacy;
      mode?: MultiplayerMode;
    }
  | {
      type: 'room:join';
      code: string;
      name: string;
      skin: SkinKey;
      avatar: PilotAvatarId;
      aircraft?: AircraftId;
    }
  | {
      type: 'room:quick_match';
      name: string;
      skin: SkinKey;
      avatar: PilotAvatarId;
      aircraft?: AircraftId;
      preferredMode?: MultiplayerMode;
    }
  | { type: 'room:list_public' }
  | { type: 'room:reconnect'; code: string; sessionToken: string }
  | { type: 'room:leave' }
  | {
      type: 'room:update_profile';
      patch: Partial<{
        name: string;
        aircraft: AircraftId;
        skin: SkinKey;
        avatar: PilotAvatarId;
        team: TeamId;
        ready: boolean;
      }>;
    }
  | { type: 'room:update_settings'; patch: Partial<RoomSettings> }
  | { type: 'room:transfer_leader'; targetPlayerId: string }
  | { type: 'room:start_match' }
  | { type: 'room:return_lobby' }
  | { type: 'match:pose'; pose: AircraftPosePayload }
  | { type: 'match:action'; action: CombatActionPayload }
  | {
      type: 'match:hit';
      targetKind: 'player' | 'enemy' | 'ship';
      targetId: string;
      damage: number;
      weapon: 'cannon' | 'missile' | 'crash';
    }
  | { type: 'match:self_damage'; damage: number; cause: 'ai' | 'terrain' | 'ship' }
  | { type: 'match:coop_enemies'; enemies: CoopEnemyPosePayload[]; t: number }
  | { type: 'match:coop_ships'; ships: CoopShipPosePayload[]; t: number }
  | { type: 'match:spawn_carrier_jet'; jetType: string; spawnPos: [number, number, number] }
  | { type: 'ping'; sentAt: number };

export type ServerToClientMessage =
  | { type: 'room:joined'; playerId: string; sessionToken: string; room: RoomPublicState }
  | { type: 'room:state'; room: RoomPublicState }
  | { type: 'room:public_list'; rooms: PublicRoomSummary[] }
  | { type: 'room:friend_arrived'; playerName: string; room: RoomPublicState }
  | { type: 'room:notice'; text: string; tone?: 'info' | 'warning' | 'success' }
  | { type: 'room:error'; code: RoomErrorCode; message: string }
  | { type: 'room:closed'; reason: string }
  | { type: 'match:countdown'; seconds: number; room: RoomPublicState }
  | { type: 'match:begin'; payload: MatchStartPayload }
  | { type: 'match:peer_pose'; playerId: string; pose: AircraftPosePayload; serverTime: number }
  | { type: 'match:peer_action'; playerId: string; action: CombatActionPayload }
  | {
      type: 'match:damage';
      targetKind: 'player' | 'enemy' | 'ship';
      targetId: string;
      attackerId: string;
      damage: number;
      hp: number;
      maxHp: number;
      alive: boolean;
      weapon: 'cannon' | 'missile' | 'crash' | 'ai' | 'terrain' | 'ship';
      players: MultiplayerPlayer[];
    }
  | {
      type: 'match:enemy_destroyed';
      enemyId: number;
      killerId: string;
      killerName: string;
      remaining: number;
      players: MultiplayerPlayer[];
    }
  | {
      type: 'match:ship_destroyed';
      shipId: string;
      shipKind: 'carrier' | 'warship';
      callsign: string;
      killerId: string;
      killerName: string;
      remainingShips: number;
      players: MultiplayerPlayer[];
    }
  | {
      type: 'match:carrier_jet_launched';
      enemy: CoopEnemyDescriptor;
    }
  | { type: 'match:coop_enemies'; enemies: CoopEnemyPosePayload[]; serverTime: number }
  | { type: 'match:coop_ships'; ships: CoopShipPosePayload[]; serverTime: number }
  | { type: 'match:over'; payload: MatchOverPayload }
  | { type: 'pong'; sentAt: number; serverTime: number };
