import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { RoomManager } from './src/multiplayer/roomManager.ts';
import type { ClientToServerMessage, ServerToClientMessage } from './src/multiplayer/protocol.ts';

interface SocketMeta {
  ws: WebSocket;
  roomCode: string | null;
  playerId: string | null;
  alive: boolean;
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  const roomManager = new RoomManager({
    roomTtlMs: 15 * 60 * 1000,
    disconnectGraceMs: 12 * 1000,
  });

  const socketsByPlayer = new Map<string, SocketMeta>();
  const countdownTimers = new Map<string, ReturnType<typeof setInterval>>();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: roomManager.activeRoomCount, uptimeSec: Math.round(process.uptime()) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  function send(ws: WebSocket | undefined, msg: ServerToClientMessage): void {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore broken pipe; close handler will clean up
    }
  }

  function broadcastRoom(code: string, msg: ServerToClientMessage, excludePlayerId?: string): void {
    const room = roomManager.getRoom(code);
    if (!room) return;
    const raw = JSON.stringify(msg);
    for (const p of room.players) {
      if (excludePlayerId && p.id === excludePlayerId) continue;
      const meta = socketsByPlayer.get(p.id);
      if (meta && meta.ws.readyState === WebSocket.OPEN) {
        try {
          meta.ws.send(raw);
        } catch {
          // Ignore send failure
        }
      }
    }
  }

  function clearCountdown(code: string): void {
    const timer = countdownTimers.get(code);
    if (timer) {
      clearInterval(timer);
      countdownTimers.delete(code);
    }
  }

  function handleExplicitLeave(meta: SocketMeta): void {
    if (!meta.roomCode || !meta.playerId) return;
    const code = meta.roomCode;
    const pid = meta.playerId;
    meta.roomCode = null;
    meta.playerId = null;
    socketsByPlayer.delete(pid);

    clearCountdown(code);
    const res = roomManager.removePlayer(code, pid);
    if (res.closed) return;
    if (res.room) {
      const pub = roomManager.toPublicState(res.room);
      broadcastRoom(code, { type: 'room:state', room: pub });
      if (res.removedName) {
        broadcastRoom(code, {
          type: 'room:notice',
          text: res.newLeaderName
            ? `${res.removedName} left the room. ${res.newLeaderName} is now Room Leader.`
            : `${res.removedName} left the room.`,
          tone: 'warning',
        });
      }
      if (res.matchOver) {
        broadcastRoom(code, { type: 'match:over', payload: res.matchOver });
      }
    }
  }

  wss.on('connection', (ws) => {
    const meta: SocketMeta = { ws, roomCode: null, playerId: null, alive: true };

    ws.on('pong', () => {
      meta.alive = true;
    });

    ws.on('message', (data) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(data)) as ClientToServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        const now = Date.now();
        if (meta.roomCode && meta.playerId) {
          const room = roomManager.getRoom(meta.roomCode);
          const p = room?.players.find((pl) => pl.id === meta.playerId);
          if (p) p.pingMs = Math.max(1, Math.min(999, Math.round((now - msg.sentAt) * 0.5) || 12));
        }
        send(ws, { type: 'pong', sentAt: msg.sentAt, serverTime: now });
        return;
      }

      if (msg.type === 'room:list_public') {
        send(ws, { type: 'room:public_list', rooms: roomManager.listPublicRooms() });
        return;
      }

      if (msg.type === 'room:create') {
        if (meta.roomCode) handleExplicitLeave(meta);
        const { room, player } = roomManager.createRoom(msg.name, msg.skin, msg.avatar, Date.now(), {
          aircraft: msg.aircraft,
          privacy: msg.privacy,
          mode: msg.mode,
        });
        meta.roomCode = room.code;
        meta.playerId = player.id;
        socketsByPlayer.set(player.id, meta);
        send(ws, {
          type: 'room:joined',
          playerId: player.id,
          sessionToken: player.sessionToken,
          room: roomManager.toPublicState(room),
        });
        return;
      }

      if (msg.type === 'room:join') {
        if (meta.roomCode) handleExplicitLeave(meta);
        const res = roomManager.joinRoom(msg.code, msg.name, msg.skin, msg.avatar, Date.now(), {
          aircraft: msg.aircraft,
        });
        if (!res.ok) {
          send(ws, { type: 'room:error', code: res.code, message: res.message });
          return;
        }
        const { room, player } = res.value;
        meta.roomCode = room.code;
        meta.playerId = player.id;
        socketsByPlayer.set(player.id, meta);
        const pub = roomManager.toPublicState(room);
        send(ws, {
          type: 'room:joined',
          playerId: player.id,
          sessionToken: player.sessionToken,
          room: pub,
        });
        broadcastRoom(room.code, {
          type: 'room:friend_arrived',
          playerName: player.name,
          room: pub,
        });
        return;
      }

      if (msg.type === 'room:quick_match') {
        if (meta.roomCode) handleExplicitLeave(meta);
        const { room, player, joinedExisting } = roomManager.quickMatch(
          msg.name,
          msg.skin,
          msg.avatar,
          Date.now(),
          { aircraft: msg.aircraft, preferredMode: msg.preferredMode }
        );
        meta.roomCode = room.code;
        meta.playerId = player.id;
        socketsByPlayer.set(player.id, meta);
        const pub = roomManager.toPublicState(room);
        send(ws, {
          type: 'room:joined',
          playerId: player.id,
          sessionToken: player.sessionToken,
          room: pub,
        });
        if (joinedExisting) {
          broadcastRoom(room.code, {
            type: 'room:friend_arrived',
            playerName: player.name,
            room: pub,
          });
        } else {
          send(ws, {
            type: 'room:notice',
            text: `Opened Public Room ${room.code} — awaiting pilots or share code to invite friends.`,
            tone: 'info',
          });
        }
        return;
      }

      if (msg.type === 'room:reconnect') {
        const res = roomManager.reconnectPlayer(msg.code, msg.sessionToken);
        if (!res.ok) {
          send(ws, { type: 'room:error', code: res.code, message: res.message });
          return;
        }
        const { room, player } = res.value;
        meta.roomCode = room.code;
        meta.playerId = player.id;
        socketsByPlayer.set(player.id, meta);
        const pub = roomManager.toPublicState(room);
        send(ws, {
          type: 'room:joined',
          playerId: player.id,
          sessionToken: player.sessionToken,
          room: pub,
        });
        broadcastRoom(room.code, { type: 'room:state', room: pub }, player.id);
        broadcastRoom(
          room.code,
          { type: 'room:notice', text: `${player.name} reconnected.`, tone: 'success' },
          player.id
        );
        return;
      }

      if (msg.type === 'room:leave') {
        handleExplicitLeave(meta);
        return;
      }

      if (!meta.roomCode || !meta.playerId) return;
      const code = meta.roomCode;
      const pid = meta.playerId;

      if (msg.type === 'room:update_profile') {
        const res = roomManager.updateProfile(code, pid, msg.patch);
        if (!res.ok) {
          send(ws, { type: 'room:error', code: res.code, message: res.message });
          return;
        }
        broadcastRoom(code, { type: 'room:state', room: roomManager.toPublicState(res.value) });
        return;
      }

      if (msg.type === 'room:update_settings') {
        const res = roomManager.updateSettings(code, pid, msg.patch);
        if (!res.ok) {
          send(ws, { type: 'room:error', code: res.code, message: res.message });
          return;
        }
        broadcastRoom(code, { type: 'room:state', room: roomManager.toPublicState(res.value) });
        return;
      }

      if (msg.type === 'room:transfer_leader') {
        const res = roomManager.transferLeadership(code, pid, msg.targetPlayerId);
        if (!res.ok) {
          send(ws, { type: 'room:error', code: res.code, message: res.message });
          return;
        }
        const { room, newLeader } = res.value;
        broadcastRoom(code, { type: 'room:state', room: roomManager.toPublicState(room) });
        broadcastRoom(code, {
          type: 'room:notice',
          text: `Leadership transferred to ${newLeader.name}.`,
          tone: 'info',
        });
        return;
      }

      if (msg.type === 'room:start_match') {
        const res = roomManager.beginCountdown(code, pid);
        if (!res.ok) {
          send(ws, { type: 'room:error', code: res.code, message: res.message });
          return;
        }
        const room = res.value;
        clearCountdown(code);
        broadcastRoom(code, {
          type: 'match:countdown',
          seconds: room.countdownSeconds,
          room: roomManager.toPublicState(room),
        });

        const interval = setInterval(() => {
          const current = roomManager.getRoom(code);
          if (!current || current.status !== 'countdown') {
            clearCountdown(code);
            return;
          }
          current.countdownSeconds -= 1;
          if (current.countdownSeconds > 0) {
            broadcastRoom(code, {
              type: 'match:countdown',
              seconds: current.countdownSeconds,
              room: roomManager.toPublicState(current),
            });
          } else {
            clearCountdown(code);
            const started = roomManager.startMatchNow(code);
            if (started.ok) {
              broadcastRoom(code, { type: 'match:begin', payload: started.value });
            }
          }
        }, 1000);
        countdownTimers.set(code, interval);
        return;
      }

      if (msg.type === 'room:return_lobby') {
        clearCountdown(code);
        const res = roomManager.returnToLobby(code);
        if (res.ok) {
          broadcastRoom(code, { type: 'room:state', room: roomManager.toPublicState(res.value) });
        }
        return;
      }

      if (msg.type === 'match:pose') {
        const room = roomManager.getRoom(code);
        if (!room || room.status !== 'in_match') return;
        room.lastActivityAt = Date.now();
        broadcastRoom(
          code,
          { type: 'match:peer_pose', playerId: pid, pose: msg.pose, serverTime: Date.now() },
          pid
        );
        return;
      }

      if (msg.type === 'match:action') {
        const room = roomManager.getRoom(code);
        if (!room || room.status !== 'in_match') return;
        broadcastRoom(code, { type: 'match:peer_action', playerId: pid, action: msg.action }, pid);
        return;
      }

      if (msg.type === 'match:coop_enemies') {
        const room = roomManager.getRoom(code);
        if (!room || room.status !== 'in_match') return;
        if (room.settings.mode !== 'coop' && room.settings.mode !== 'coop_naval') return;
        if (room.leaderId !== pid) return;
        broadcastRoom(code, { type: 'match:coop_enemies', enemies: msg.enemies, serverTime: Date.now() }, pid);
        return;
      }

      if (msg.type === 'match:coop_ships') {
        const room = roomManager.getRoom(code);
        if (!room || room.status !== 'in_match' || room.settings.mode !== 'coop_naval') return;
        if (room.leaderId !== pid) return;
        broadcastRoom(code, { type: 'match:coop_ships', ships: msg.ships, serverTime: Date.now() }, pid);
        return;
      }

      if (msg.type === 'match:spawn_carrier_jet') {
        const launched = roomManager.registerCarrierJet(code, pid, msg.jetType, msg.spawnPos);
        if (launched) {
          broadcastRoom(code, { type: 'match:carrier_jet_launched', enemy: launched });
        }
        return;
      }

      if (msg.type === 'match:hit') {
        const res = roomManager.applyHit(code, pid, msg.targetKind, msg.targetId, msg.damage, msg.weapon);
        if (!res.applied || !res.players) return;
        broadcastRoom(code, {
          type: 'match:damage',
          targetKind: msg.targetKind,
          targetId: msg.targetId,
          attackerId: pid,
          damage: msg.damage,
          hp: res.hp,
          maxHp: res.maxHp,
          alive: res.alive,
          weapon: msg.weapon,
          players: res.players,
        });
        if (res.enemyDestroyed) {
          broadcastRoom(code, {
            type: 'match:enemy_destroyed',
            enemyId: res.enemyDestroyed.enemyId,
            killerId: pid,
            killerName: res.enemyDestroyed.killerName,
            remaining: res.enemyDestroyed.remaining,
            players: res.players,
          });
        }
        if (res.shipDestroyed) {
          broadcastRoom(code, {
            type: 'match:ship_destroyed',
            shipId: res.shipDestroyed.shipId,
            shipKind: res.shipDestroyed.shipKind,
            callsign: res.shipDestroyed.callsign,
            killerId: pid,
            killerName: res.shipDestroyed.killerName,
            remainingShips: res.shipDestroyed.remainingShips,
            players: res.players,
          });
        }
        if (res.matchOver) {
          broadcastRoom(code, { type: 'match:over', payload: res.matchOver });
        }
        return;
      }

      if (msg.type === 'match:self_damage') {
        const res = roomManager.applySelfDamage(code, pid, msg.damage, msg.cause);
        if (!res.applied || !res.players) return;
        broadcastRoom(code, {
          type: 'match:damage',
          targetKind: 'player',
          targetId: pid,
          attackerId: pid,
          damage: msg.damage,
          hp: res.hp,
          maxHp: res.maxHp,
          alive: res.alive,
          weapon: msg.cause,
          players: res.players,
        });
        if (res.matchOver) {
          broadcastRoom(code, { type: 'match:over', payload: res.matchOver });
        }
      }
    });

    ws.on('close', () => {
      if (!meta.roomCode || !meta.playerId) return;
      const code = meta.roomCode;
      const pid = meta.playerId;
      if (socketsByPlayer.get(pid) === meta) {
        socketsByPlayer.delete(pid);
        const room = roomManager.markDisconnected(code, pid);
        if (room) {
          const p = room.players.find((pl) => pl.id === pid);
          broadcastRoom(code, { type: 'room:state', room: roomManager.toPublicState(room) });
          if (p) {
            broadcastRoom(code, {
              type: 'room:notice',
              text: `${p.name} connection interrupted — awaiting reconnect...`,
              tone: 'warning',
            });
          }
        }
      }
    });
  });

  setInterval(() => {
    for (const meta of socketsByPlayer.values()) {
      if (!meta.alive) {
        meta.ws.terminate();
        continue;
      }
      meta.alive = false;
      try {
        meta.ws.ping();
      } catch {
        // Ignore
      }
    }

    const { expiredRoomCodes, removedDisconnects } = roomManager.pruneExpiredRooms();
    for (const code of expiredRoomCodes) {
      clearCountdown(code);
    }
    for (const item of removedDisconnects) {
      if (item.closed) {
        clearCountdown(item.code);
        continue;
      }
      if (item.room) {
        broadcastRoom(item.code, { type: 'room:state', room: roomManager.toPublicState(item.room) });
        if (item.removedName) {
          broadcastRoom(item.code, {
            type: 'room:notice',
            text: item.newLeaderName
              ? `${item.removedName} disconnected. Leadership transferred to ${item.newLeaderName}.`
              : `${item.removedName} disconnected from the room.`,
            tone: 'warning',
          });
        }
        if (item.matchOver) {
          broadcastRoom(item.code, { type: 'match:over', payload: item.matchOver });
        }
      }
    }
  }, 4000);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Sky Dominion] Multiplayer server listening on http://0.0.0.0:${PORT} (WebSocket /ws)`);
  });
}

startServer().catch((err) => {
  console.error('[Sky Dominion] Fatal server startup error:', err);
  process.exit(1);
});
