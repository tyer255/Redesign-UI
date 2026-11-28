import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from './roomManager.ts';

test('creates private room with unique 4-digit code and assigns creator as leader', () => {
  const mgr = new RoomManager();
  const codes = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const { room, player } = mgr.createRoom(`Pilot${i}`, 'iaf', 'eagle');
    assert.match(room.code, /^\d{4}$/);
    assert.equal(room.leaderId, player.id);
    assert.equal(codes.has(room.code), false);
    codes.add(room.code);
  }
});

test('joinRoom validates invalid code, missing room, full room, and expired room', () => {
  const mgr = new RoomManager({ roomTtlMs: 1000 });
  const t0 = 10_000;

  // Invalid format
  const bad = mgr.joinRoom('12AB', 'Guest', 'arctic', 'falcon', t0);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.code, 'INVALID_CODE');

  // Missing room
  const missing = mgr.joinRoom('9999', 'Guest', 'arctic', 'falcon', t0);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, 'ROOM_NOT_FOUND');

  // Create + join valid 2nd pilot
  const { room } = mgr.createRoom('Alpha', 'iaf', 'eagle', t0);
  const joined = mgr.joinRoom(room.code, 'Bravo', 'stealth', 'viper', t0 + 100);
  assert.equal(joined.ok, true);

  // 3rd pilot rejected as ROOM_FULL
  const full = mgr.joinRoom(room.code, 'Charlie', 'desert', 'phoenix', t0 + 200);
  assert.equal(full.ok, false);
  if (!full.ok) assert.equal(full.code, 'ROOM_FULL');

  // Expired room rejected as ROOM_EXPIRED
  const { room: expRoom } = mgr.createRoom('OldHost', 'iaf', 'eagle', t0);
  const expJoin = mgr.joinRoom(expRoom.code, 'LateGuest', 'arctic', 'falcon', t0 + 5000);
  assert.equal(expJoin.ok, false);
  if (!expJoin.ok) assert.equal(expJoin.code, 'ROOM_EXPIRED');
});

test('enforces leader-only settings and atomic leadership transfer (never two leaders)', () => {
  const mgr = new RoomManager();
  const { room, player: host } = mgr.createRoom('Alpha', 'iaf', 'eagle');
  const joinRes = mgr.joinRoom(room.code, 'Bravo', 'desert', 'falcon');
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;
  const guest = joinRes.value.player;

  // Non-leader cannot change map or mode
  const denied = mgr.updateSettings(room.code, guest.id, { map: 'city', mode: 'coop' });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.code, 'NOT_LEADER');

  // Leader can update map and mode
  const allowed = mgr.updateSettings(room.code, host.id, { map: 'city', mode: 'coop' });
  assert.equal(allowed.ok, true);
  assert.equal(room.settings.map, 'city');
  assert.equal(room.settings.mode, 'coop');

  // Transfer leadership atomically
  const xfer = mgr.transferLeadership(room.code, host.id, guest.id);
  assert.equal(xfer.ok, true);
  assert.equal(room.leaderId, guest.id);

  // Previous leader immediately loses leader privileges
  const oldLeaderDenied = mgr.updateSettings(room.code, host.id, { map: 'naval' });
  assert.equal(oldLeaderDenied.ok, false);

  // New leader gains full control
  const newLeaderOk = mgr.updateSettings(room.code, guest.id, { map: 'naval' });
  assert.equal(newLeaderOk.ok, true);
  assert.equal(room.settings.map, 'naval');
});

test('start match verifies 2 players connected and ready, and runs authoritative 1v1 duel damage', () => {
  const mgr = new RoomManager();
  const { room, player: host } = mgr.createRoom('Host', 'iaf', 'eagle');

  // Cannot start alone
  const alone = mgr.beginCountdown(room.code, host.id);
  assert.equal(alone.ok, false);
  if (!alone.ok) assert.equal(alone.code, 'NOT_ENOUGH_PLAYERS');

  const joinRes = mgr.joinRoom(room.code, 'Friend', 'stealth', 'viper');
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;
  const guest = joinRes.value.player;

  // Unready guest blocks launch
  mgr.updateProfile(room.code, guest.id, { ready: false });
  const notReady = mgr.beginCountdown(room.code, host.id);
  assert.equal(notReady.ok, false);
  if (!notReady.ok) assert.equal(notReady.code, 'NOT_READY');

  // Ready guest allows launch
  mgr.updateProfile(room.code, guest.id, { ready: true, skin: 'arctic' });
  assert.equal(guest.skin, 'arctic');
  const cd = mgr.beginCountdown(room.code, host.id);
  assert.equal(cd.ok, true);

  const started = mgr.startMatchNow(room.code);
  assert.equal(started.ok, true);

  // Apply authoritative duel hits until kill
  const hit1 = mgr.applyHit(room.code, host.id, 'player', guest.id, 55, 'missile');
  assert.equal(hit1.applied, true);
  assert.equal(hit1.hp, 45);
  assert.equal(hit1.matchOver, undefined);

  const hit2 = mgr.applyHit(room.code, host.id, 'player', guest.id, 55, 'missile');
  assert.equal(hit2.applied, true);
  assert.equal(hit2.hp, 0);
  assert.equal(hit2.alive, false);
  assert.equal(hit2.matchOver?.winnerId, host.id);
});

test('co-op tracks shared enemy pool, individual kills, and shared victory', () => {
  const mgr = new RoomManager();
  const { room, player: p1 } = mgr.createRoom('Viper1', 'iaf', 'eagle');
  const joinRes = mgr.joinRoom(room.code, 'Viper2', 'desert', 'falcon');
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;
  const p2 = joinRes.value.player;

  mgr.updateSettings(room.code, p1.id, { mode: 'coop', coopEnemyCount: 2, coopDifficulty: 'slow' });
  const match = mgr.startMatchNow(room.code);
  assert.equal(match.ok, true);
  if (!match.ok) return;
  assert.equal(match.value.coopEnemies.length, 2);

  // P1 destroys enemy 1
  const e1Kill = mgr.applyHit(room.code, p1.id, 'enemy', '1', 55, 'missile');
  assert.equal(e1Kill.enemyDestroyed?.remaining, 1);
  assert.equal(e1Kill.matchOver, undefined);

  // P2 destroys enemy 2 -> shared victory with 1 kill each
  const e2Kill = mgr.applyHit(room.code, p2.id, 'enemy', '2', 55, 'missile');
  assert.equal(e2Kill.enemyDestroyed?.remaining, 0);
  assert.equal(e2Kill.matchOver?.outcome, 'victory');
  assert.equal(p1.kills, 1);
  assert.equal(p2.kills, 1);
});

test('leader disconnect automatically transfers leadership and empty room closes cleanly', () => {
  const mgr = new RoomManager();
  const { room, player: p1 } = mgr.createRoom('Leader1', 'iaf', 'eagle');
  const joinRes = mgr.joinRoom(room.code, 'Wingman2', 'arctic', 'trident');
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;
  const p2 = joinRes.value.player;

  const leave1 = mgr.removePlayer(room.code, p1.id);
  assert.equal(leave1.closed, false);
  assert.equal(room.leaderId, p2.id);
  assert.equal(leave1.newLeaderName, 'Wingman2');

  const leave2 = mgr.removePlayer(room.code, p2.id);
  assert.equal(leave2.closed, true);
  assert.equal(mgr.activeRoomCount, 0);
});

test('public matchmaking hosts and matches players into open public rooms', () => {
  const mgr = new RoomManager();
  const r1 = mgr.quickMatch('Ghost', 'iaf', 'eagle', undefined, { aircraft: 'f22', preferredMode: 'coop_naval' });
  assert.equal(r1.joinedExisting, false);
  assert.equal(r1.room.settings.privacy, 'public');
  assert.equal(r1.room.settings.mode, 'coop_naval');
  assert.equal(mgr.toPublicState(r1.room).maxPlayers, 4);

  const openList = mgr.listPublicRooms();
  assert.equal(openList.length, 1);
  assert.equal(openList[0].code, r1.room.code);
  assert.equal(openList[0].mode, 'coop_naval');

  const r2 = mgr.quickMatch('Hog', 'desert', 'phoenix', undefined, { aircraft: 'a10' });
  assert.equal(r2.joinedExisting, true);
  assert.equal(r2.room.code, r1.room.code);
  assert.equal(r2.room.players.length, 2);
});

test('team_air blocks friendly fire and awards victory when opposing team is eliminated', () => {
  const mgr = new RoomManager();
  const { room, player: p1 } = mgr.createRoom('Alpha1', 'iaf', 'eagle', undefined, {
    aircraft: 'f22',
    mode: 'team_air',
  });
  const j2 = mgr.joinRoom(room.code, 'Bravo1', 'stealth', 'viper', undefined, { aircraft: 'su57' });
  const j3 = mgr.joinRoom(room.code, 'Alpha2', 'arctic', 'falcon', undefined, { aircraft: 'f35' });
  assert.equal(j2.ok && j3.ok, true);
  if (!j2.ok || !j3.ok) return;
  const p2 = j2.value.player;
  const p3 = j3.value.player;

  // p1 (alpha) & p3 (alpha) vs p2 (bravo)
  assert.equal(p1.team, 'alpha');
  assert.equal(p2.team, 'bravo');
  assert.equal(p3.team, 'alpha');

  const started = mgr.startMatchNow(room.code);
  assert.equal(started.ok, true);

  // Friendly fire from Alpha1 -> Alpha2 must be ignored
  const ff = mgr.applyHit(room.code, p1.id, 'player', p3.id, 60, 'missile');
  assert.equal(ff.applied, false);

  // Hostile hits from Alpha1 -> Bravo1 eliminate Bravo1 (Su-57 maxHp 105, missile cap 65) and win for Alpha
  const hit1 = mgr.applyHit(room.code, p1.id, 'player', p2.id, 65, 'missile');
  assert.equal(hit1.applied, true);
  assert.equal(hit1.alive, true);
  const hit2 = mgr.applyHit(room.code, p1.id, 'player', p2.id, 65, 'missile');
  assert.equal(hit2.applied, true);
  assert.equal(hit2.alive, false);
  assert.equal(hit2.matchOver?.outcome, 'victory');
  assert.equal(hit2.matchOver?.winningTeam, 'alpha');
});

test('coop_naval tracks Carriers Sunk, Warships Sunk, and Carrier-Launched Jets Downed per player', () => {
  const mgr = new RoomManager();
  const { room, player: p1 } = mgr.createRoom('Strike1', 'desert', 'eagle', undefined, {
    aircraft: 'a10',
    mode: 'coop_naval',
  });
  const j2 = mgr.joinRoom(room.code, 'Strike2', 'stealth', 'trident', undefined, { aircraft: 'f35' });
  assert.equal(j2.ok, true);
  if (!j2.ok) return;
  const p2 = j2.value.player;

  mgr.updateSettings(room.code, p1.id, {
    mode: 'coop_naval',
    carrierCount: 1,
    warshipCount: 1,
    navalDifficulty: 'easy',
  });

  const started = mgr.startMatchNow(room.code);
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.value.coopShips.length, 2);

  const carrier = started.value.coopShips.find((s) => s.kind === 'carrier')!;
  const warship = started.value.coopShips.find((s) => s.kind === 'warship')!;

  // Spawn a carrier-launched jet and have p2 shoot it down (normal enemy HP = 70, missile cap = 65 -> 2 hits)
  const launched = mgr.registerCarrierJet(room.code, p1.id, 'JF-17', [carrier.spawnPos[0], 25, carrier.spawnPos[2]]);
  assert.ok(launched);
  mgr.applyHit(room.code, p2.id, 'enemy', String(launched!.id), 65, 'missile');
  const jetKill = mgr.applyHit(room.code, p2.id, 'enemy', String(launched!.id), 65, 'missile');
  assert.equal(jetKill.applied, true);
  assert.equal(jetKill.alive, false);
  assert.equal(p2.jetsDowned, 1);

  // P1 sinks the carrier (easy carrier HP = 320, ship missile cap = 85 -> 4 missiles)
  let cSink = mgr.applyHit(room.code, p1.id, 'ship', carrier.id, 85, 'missile');
  for (let i = 0; i < 3; i++) {
    cSink = mgr.applyHit(room.code, p1.id, 'ship', carrier.id, 85, 'missile');
  }
  assert.equal(cSink.applied, true);
  assert.equal(cSink.shipDestroyed?.shipKind, 'carrier');
  assert.equal(cSink.matchOver, undefined);
  assert.equal(p1.carriersSunk, 1);

  // P2 sinks the warship (easy warship HP = 145 -> 2 missiles) -> all fleet neutralized -> shared victory!
  mgr.applyHit(room.code, p2.id, 'ship', warship.id, 85, 'missile');
  const wSink = mgr.applyHit(room.code, p2.id, 'ship', warship.id, 85, 'missile');
  assert.equal(wSink.applied, true);
  assert.equal(wSink.shipDestroyed?.shipKind, 'warship');
  assert.equal(wSink.matchOver?.outcome, 'victory');
  assert.equal(p2.warshipsSunk, 1);
  assert.equal(p2.jetsDowned, 1);
});

