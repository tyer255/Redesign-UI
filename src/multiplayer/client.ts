import type { AircraftId, SkinKey } from '../game/types';
import type {
  AircraftPosePayload,
  ClientToServerMessage,
  CombatActionPayload,
  CoopEnemyPosePayload,
  CoopShipPosePayload,
  MultiplayerMode,
  PilotAvatarId,
  RoomPrivacy,
  RoomSettings,
  ServerToClientMessage,
  TeamId,
} from './protocol';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface MultiplayerClientHandlers {
  onStatusChange: (status: ConnectionStatus) => void;
  onMessage: (msg: ServerToClientMessage) => void;
  onPingUpdate: (rttMs: number) => void;
}

const SESSION_KEY = 'skydominion_mp_session';

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: ConnectionStatus = 'disconnected';
  private handlers: MultiplayerClientHandlers;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private reconnectAttempts = 0;
  private intentionalClose = false;
  private pendingQueue: ClientToServerMessage[] = [];

  public playerId: string | null = null;
  public roomCode: string | null = null;
  public sessionToken: string | null = null;

  constructor(handlers: MultiplayerClientHandlers) {
    this.handlers = handlers;
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.handlers.onStatusChange(next);
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  private saveSession(): void {
    if (this.roomCode && this.sessionToken) {
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: this.roomCode, token: this.sessionToken }));
      } catch {
        // Ignore storage quota issues
      }
    }
  }

  public clearSession(): void {
    this.roomCode = null;
    this.playerId = null;
    this.sessionToken = null;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore
    }
  }

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve, reject) => {
        const ws = this.ws!;
        const onOpen = () => {
          cleanup();
          resolve();
        };
        const onErr = () => {
          cleanup();
          reject(new Error('Connection failed. Unable to reach multiplayer server.'));
        };
        const cleanup = () => {
          ws.removeEventListener('open', onOpen);
          ws.removeEventListener('error', onErr);
        };
        ws.addEventListener('open', onOpen);
        ws.addEventListener('error', onErr);
      });
    }

    this.intentionalClose = false;
    this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // Ignore
          }
          reject(new Error('Connection timed out. Please try again.'));
        }
      }, 6500);

      ws.addEventListener('open', () => {
        window.clearTimeout(timeout);
        this.reconnectAttempts = 0;
        this.setStatus('connected');

        if (this.roomCode && this.sessionToken) {
          this.sendRaw({ type: 'room:reconnect', code: this.roomCode, sessionToken: this.sessionToken });
        }

        while (this.pendingQueue.length > 0) {
          const item = this.pendingQueue.shift()!;
          this.sendRaw(item);
        }

        this.startPingLoop();

        if (!settled) {
          settled = true;
          resolve();
        }
      });

      ws.addEventListener('message', (ev) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
        } catch {
          return;
        }

        if (msg.type === 'pong') {
          const rtt = Math.max(1, Math.round(Date.now() - msg.sentAt));
          this.handlers.onPingUpdate(rtt);
          return;
        }

        if (msg.type === 'room:joined') {
          this.playerId = msg.playerId;
          this.sessionToken = msg.sessionToken;
          this.roomCode = msg.room.code;
          this.saveSession();
        } else if (msg.type === 'room:closed') {
          this.clearSession();
        } else if (msg.type === 'room:error' && (msg.code === 'ROOM_EXPIRED' || msg.code === 'SESSION_INVALID')) {
          this.clearSession();
        }

        this.handlers.onMessage(msg);
      });

      ws.addEventListener('error', () => {
        window.clearTimeout(timeout);
        if (!settled) {
          settled = true;
          reject(new Error('Connection failed. Multiplayer server unreachable.'));
        }
      });

      ws.addEventListener('close', () => {
        window.clearTimeout(timeout);
        this.stopPingLoop();
        if (this.ws === ws) this.ws = null;

        if (!this.intentionalClose && this.roomCode && this.sessionToken) {
          this.scheduleReconnect();
        } else {
          this.setStatus('disconnected');
        }
      });
    });
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'ping', sentAt: Date.now() });
    }
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendRaw({ type: 'ping', sentAt: Date.now() });
      }
    }, 3000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectAttempts += 1;
    if (this.reconnectAttempts > 6) {
      this.clearSession();
      this.setStatus('disconnected');
      this.handlers.onMessage({
        type: 'room:error',
        code: 'SESSION_INVALID',
        message: 'Lost connection to multiplayer server.',
      });
      return;
    }
    this.setStatus('reconnecting');
    const delay = Math.min(4000, 600 * this.reconnectAttempts);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect().catch(() => {
        // close event will schedule next attempt
      });
    }, delay);
  }

  private sendRaw(msg: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (
      msg.type !== 'match:pose' &&
      msg.type !== 'match:coop_enemies' &&
      msg.type !== 'match:coop_ships' &&
      msg.type !== 'ping'
    ) {
      this.pendingQueue.push(msg);
    }
  }

  public async createRoom(
    name: string,
    skin: SkinKey,
    avatar: PilotAvatarId,
    options?: { aircraft?: AircraftId; privacy?: RoomPrivacy; mode?: MultiplayerMode }
  ): Promise<void> {
    this.clearSession();
    await this.connect();
    this.sendRaw({
      type: 'room:create',
      name,
      skin,
      avatar,
      aircraft: options?.aircraft,
      privacy: options?.privacy,
      mode: options?.mode,
    });
  }

  public async joinRoom(
    code: string,
    name: string,
    skin: SkinKey,
    avatar: PilotAvatarId,
    options?: { aircraft?: AircraftId }
  ): Promise<void> {
    this.clearSession();
    await this.connect();
    this.sendRaw({ type: 'room:join', code, name, skin, avatar, aircraft: options?.aircraft });
  }

  public async quickMatch(
    name: string,
    skin: SkinKey,
    avatar: PilotAvatarId,
    options?: { aircraft?: AircraftId; preferredMode?: MultiplayerMode }
  ): Promise<void> {
    this.clearSession();
    await this.connect();
    this.sendRaw({
      type: 'room:quick_match',
      name,
      skin,
      avatar,
      aircraft: options?.aircraft,
      preferredMode: options?.preferredMode,
    });
  }

  public async listPublicRooms(): Promise<void> {
    await this.connect();
    this.sendRaw({ type: 'room:list_public' });
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.roomCode) {
      this.sendRaw({ type: 'room:leave' });
    }
    this.clearSession();
    this.pendingQueue = [];
  }

  public updateProfile(
    patch: Partial<{
      name: string;
      aircraft: AircraftId;
      skin: SkinKey;
      avatar: PilotAvatarId;
      team: TeamId;
      ready: boolean;
    }>
  ): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'room:update_profile', patch });
  }

  public updateSettings(patch: Partial<RoomSettings>): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'room:update_settings', patch });
  }

  public transferLeader(targetPlayerId: string): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'room:transfer_leader', targetPlayerId });
  }

  public startMatch(): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'room:start_match' });
  }

  public returnToLobby(): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'room:return_lobby' });
  }

  public sendPose(pose: AircraftPosePayload): void {
    if (!this.roomCode || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:pose', pose } satisfies ClientToServerMessage));
  }

  public sendAction(action: CombatActionPayload): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'match:action', action });
  }

  public reportHit(
    targetKind: 'player' | 'enemy' | 'ship',
    targetId: string,
    damage: number,
    weapon: 'cannon' | 'missile' | 'crash'
  ): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'match:hit', targetKind, targetId, damage, weapon });
  }

  public reportSelfDamage(damage: number, cause: 'ai' | 'terrain' | 'ship'): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'match:self_damage', damage, cause });
  }

  public sendCoopEnemies(enemies: CoopEnemyPosePayload[]): void {
    if (!this.roomCode || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({ type: 'match:coop_enemies', enemies, t: Date.now() } satisfies ClientToServerMessage)
    );
  }

  public sendCoopShips(ships: CoopShipPosePayload[]): void {
    if (!this.roomCode || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:coop_ships', ships, t: Date.now() } satisfies ClientToServerMessage));
  }

  public spawnCarrierJet(jetType: string, spawnPos: [number, number, number]): void {
    if (!this.roomCode) return;
    this.sendRaw({ type: 'match:spawn_carrier_jet', jetType, spawnPos });
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.stopPingLoop();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.clearSession();
    this.pendingQueue = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }
}
