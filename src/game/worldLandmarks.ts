import * as THREE from 'three';
import { getTerrainHeight } from './rules';

// Deterministic pseudo-random helper so terrain landmarks match across multiplayer clients
function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Expands the Snow Mountain Map with rich, grounded winter 3D landmarks:
 * - Dense InstancedMesh snow-frosted pine forests across mountain slopes
 * - Traditional snow-covered alpine villages & timber cabins (with warm glowing windows at Night!)
 * - Ice-block igloo settlements with arched entrance tunnels
 * - Glossy frozen lakes nestled in low valleys
 * - Winding snow-covered roads & arched snow bridges
 * - Arctic watchtowers with aviation warning beacons
 */
export function buildSnowMapLandmarks(worldGroup: THREE.Group, isNight: boolean): void {
  const rand = seededRand(7331);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Shared calibrated PBR materials
  const snowRoofMat = new THREE.MeshStandardMaterial({ color: 0xebf4fc, roughness: 0.84, metalness: 0.04 });
  const iceBlockMat = new THREE.MeshStandardMaterial({ color: 0xd8ecf8, roughness: 0.36, metalness: 0.14 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.88, metalness: 0.05 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x62707d, roughness: 0.9, metalness: 0.06 });
  const snowRoadMat = new THREE.MeshStandardMaterial({ color: 0xb7cadb, roughness: 0.92, metalness: 0.02 });
  const frozenLakeMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x3b6588 : 0x8cc3e2,
    roughness: 0.14,
    metalness: 0.35,
  });
  const warmWindowMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xffc66b : 0xffe4a8,
  });
  const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // 1. Frozen Alpine Lakes nestled in low valleys
  const lakeSpots: Array<[number, number, number]> = [
    [-380, -320, 145],
    [460, 290, 130],
    [-640, 480, 115],
    [120, -780, 155],
  ];
  for (const [lx, lz, radius] of lakeSpots) {
    const h = getTerrainHeight(lx, lz, 'air', 'snow');
    const lake = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), frozenLakeMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(lx, h + 1.4, lz);
    worldGroup.add(lake);

    // Snow-banked shoreline rim
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius - 6, radius + 12, 24), snowRoofMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(lx, h + 1.1, lz);
    worldGroup.add(rim);
  }

  // 2. Winding Snow-Covered Roads + Arched Snow Bridges
  const roadWaypoints: Array<[number, number]> = [
    [-540, -140],
    [-320, -90],
    [-90, -180],
    [160, -110],
    [410, -240],
    [620, -40],
  ];
  for (let i = 0; i < roadWaypoints.length - 1; i++) {
    const [x1, z1] = roadWaypoints[i];
    const [x2, z2] = roadWaypoints[i + 1];
    const segs = 7;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const mx = x1 + (x2 - x1) * ((t0 + t1) * 0.5);
      const mz = z1 + (z2 - z1) * ((t0 + t1) * 0.5);
      const len = Math.hypot(x2 - x1, z2 - z1) / segs + 3;
      const yaw = Math.atan2(x2 - x1, z2 - z1);
      const mh = getTerrainHeight(mx, mz, 'air', 'snow');
      const roadSeg = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, len), snowRoadMat);
      roadSeg.position.set(mx, mh + 0.55, mz);
      roadSeg.rotation.y = yaw;
      worldGroup.add(roadSeg);
    }
  }

  // Arched Snow Bridges spanning valley crossings
  const bridgeSpots: Array<[number, number, number]> = [
    [-210, -135, 0.3],
    [285, -175, -0.45],
  ];
  for (const [bx, bz, rotY] of bridgeSpots) {
    const bh = getTerrainHeight(bx, bz, 'air', 'snow');
    const bridge = new THREE.Group();
    bridge.position.set(bx, bh + 2.5, bz);
    bridge.rotation.y = rotY;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 62), timberMat);
    deck.position.y = 6.5;
    bridge.add(deck);

    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(18.6, 1.1, 62.4), snowRoofMat);
    snowCap.position.y = 8.0;
    bridge.add(snowCap);

    [-8.4, 8.4].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.8, 62), timberMat);
      rail.position.set(rx, 9.2, 0);
      bridge.add(rail);
    });
    [-22, 0, 22].forEach((pz) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(15, 16, 5), stoneMat);
      pier.position.set(0, -1.5, pz);
      bridge.add(pier);
    });
    worldGroup.add(bridge);
  }

  // 3. Snow-Covered Alpine Villages (Traditional Cabins + Chimneys + Glowing Windows)
  const villageCenters: Array<[number, number]> = [
    [-280, -80],
    [210, -120],
    [540, 120],
    [-480, 320],
  ];
  for (const [vx, vz] of villageCenters) {
    // 6-8 composite alpine cabins clustered around each settlement
    for (let c = 0; c < 7; c++) {
      const ang = (c / 7) * Math.PI * 2 + rand() * 0.45;
      const dist = 24 + rand() * 72;
      const cx = vx + Math.cos(ang) * dist;
      const cz = vz + Math.sin(ang) * dist;
      const cy = getTerrainHeight(cx, cz, 'air', 'snow');
      const scale = 0.85 + rand() * 0.5;

      const cabin = new THREE.Group();
      cabin.position.set(cx, cy - 1.2, cz);
      cabin.rotation.y = rand() * Math.PI * 2;
      cabin.scale.setScalar(scale);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 9.5, 18), timberMat);
      wall.position.y = 4.75;
      cabin.add(wall);

      // Steeply pitched heavy snow-covered roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(13.6, 8.5, 4), snowRoofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 13.4;
      cabin.add(roof);

      // Stone chimney
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7.5, 2.4), stoneMat);
      chimney.position.set(3.8, 13.5, -3.5);
      cabin.add(chimney);

      // Warm lit cabin windows on both sides
      [-7.12, 7.12].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.2), warmWindowMat);
        win.position.set(wx, 5.2, 0);
        win.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2;
        cabin.add(win);
      });
      const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.2), warmWindowMat);
      frontWin.position.set(0, 5.2, 9.12);
      cabin.add(frontWin);

      worldGroup.add(cabin);
    }

    // Settlement watchtower with aviation warning beacon
    const tx = vx + 16;
    const tz = vz - 18;
    const ty = getTerrainHeight(tx, tz, 'air', 'snow');
    const tower = new THREE.Group();
    tower.position.set(tx, ty - 1, tz);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 28, 8), timberMat);
    shaft.position.y = 14;
    tower.add(shaft);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(9.5, 6.5, 9.5), stoneMat);
    cab.position.y = 29;
    tower.add(cab);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(8.5, 6, 4), snowRoofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 35;
    tower.add(cap);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), redBeaconMat);
    beacon.position.y = 39.2;
    tower.add(beacon);
    worldGroup.add(tower);
  }

  // 4. Igloo Clusters (Composite ice-domes + arched tunnels)
  const iglooCenters: Array<[number, number]> = [
    [-460, -240],
    [350, 390],
    [-160, 560],
  ];
  for (const [ix, iz] of iglooCenters) {
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + 0.3;
      const r = 18 + rand() * 44;
      const x = ix + Math.cos(ang) * r;
      const z = iz + Math.sin(ang) * r;
      const y = getTerrainHeight(x, z, 'air', 'snow');
      const sc = 0.85 + rand() * 0.45;

      const igloo = new THREE.Group();
      igloo.position.set(x, y - 0.8, z);
      igloo.rotation.y = rand() * Math.PI * 2;
      igloo.scale.setScalar(sc);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(9.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        iceBlockMat
      );
      igloo.add(dome);

      const tunnel = new THREE.Mesh(
        new THREE.CylinderGeometry(3.4, 3.8, 8.2, 10, 1, false, 0, Math.PI),
        iceBlockMat
      );
      tunnel.rotation.z = Math.PI / 2;
      tunnel.rotation.y = Math.PI / 2;
      tunnel.position.set(0, 0.2, 8.4);
      igloo.add(tunnel);

      const hearth = new THREE.Mesh(new THREE.CircleGeometry(2.5, 10), warmWindowMat);
      hearth.position.set(0, 2.2, 12.2);
      igloo.add(hearth);

      worldGroup.add(igloo);
    }
  }

  // 5. Dense InstancedMesh Snow-Frosted Pine Forests (360 trees, 3 draw calls total!)
  const treeCount = 340;
  const trunkGeo = new THREE.CylinderGeometry(0.95, 1.45, 9.5, 6);
  const lowerCanopyGeo = new THREE.ConeGeometry(7.2, 15.5, 7);
  const upperCanopyGeo = new THREE.ConeGeometry(5.2, 12.5, 7);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 });
  const frostTopMat = new THREE.MeshStandardMaterial({ color: 0xe6f1fa, roughness: 0.82, metalness: 0.04 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const lowers = new THREE.InstancedMesh(lowerCanopyGeo, pineMat, treeCount);
  const uppers = new THREE.InstancedMesh(upperCanopyGeo, frostTopMat, treeCount);

  let placed = 0;
  let attempts = 0;
  while (placed < treeCount && attempts < 1400) {
    attempts++;
    const tx = (rand() - 0.5) * 2800;
    const tz = (rand() - 0.5) * 2800;
    const ty = getTerrainHeight(tx, tz, 'air', 'snow');
    // Keep pine forests on realistic mid-lower slopes and off frozen lakes
    if (ty > 245) continue;
    let inLake = false;
    for (const [lx, lz, lr] of lakeSpots) {
      if (Math.hypot(tx - lx, tz - lz) < lr + 22) {
        inLake = true;
        break;
      }
    }
    if (inLake) continue;

    const s = 0.78 + rand() * 0.78;
    const ry = rand() * Math.PI * 2;

    dummy.position.set(tx, ty + 4.2 * s - 1.2, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, ty + 13.0 * s - 1.2, tz);
    dummy.updateMatrix();
    lowers.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, ty + 21.5 * s - 1.2, tz);
    dummy.updateMatrix();
    uppers.setMatrixAt(placed, dummy.matrix);

    color.setHSL(0.41 + (rand() - 0.5) * 0.04, 0.34, isNight ? 0.14 + rand() * 0.05 : 0.22 + rand() * 0.08);
    lowers.setColorAt(placed, color);
    placed++;
  }
  trunks.count = placed;
  lowers.count = placed;
  uppers.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  lowers.instanceMatrix.needsUpdate = true;
  uppers.instanceMatrix.needsUpdate = true;
  if (lowers.instanceColor) lowers.instanceColor.needsUpdate = true;

  worldGroup.add(trunks, lowers, uppers);

  // 6. Glacial Boulder & Ridge Outcrops (InstancedMesh)
  const rockCount = 95;
  const rockGeo = new THREE.DodecahedronGeometry(9.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.05 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const rx = (rand() - 0.5) * 2900;
    const rz = (rand() - 0.5) * 2900;
    const ry = getTerrainHeight(rx, rz, 'air', 'snow');
    dummy.position.set(rx, ry + 1.5, rz);
    dummy.rotation.set(rand() * 1.2, rand() * Math.PI * 2, rand() * 1.2);
    dummy.scale.set(0.8 + rand() * 1.8, 0.6 + rand() * 1.4, 0.8 + rand() * 1.6);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0x6f7f8f : 0x8ea0b2);
    rocks.setColorAt(i, color);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  worldGroup.add(rocks);
}

/**
 * Expands the Desert Canyon Map with rich, grounded arid 3D landmarks:
 * - Traditional desert villages & mud-brick courtyard houses (with warm lantern glow at Night!)
 * - Abandoned settlements & half-buried sand-covered ruins
 * - Ancient sandstone temple ruins, fluted colonnades & carved obelisks
 * - Dramatic sandstone rock arches & towering mesa hoodoos
 * - Winding desert caravan roads
 * - InstancedMesh dried desert trees & sparse scrub/cacti vegetation
 */
export function buildDesertMapLandmarks(worldGroup: THREE.Group, isNight: boolean): void {
  const rand = seededRand(9187);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const adobeMat = new THREE.MeshStandardMaterial({ color: 0xc99f6e, roughness: 0.92, metalness: 0.03 });
  const darkAdobeMat = new THREE.MeshStandardMaterial({ color: 0x9b7146, roughness: 0.94, metalness: 0.03 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xb67647, roughness: 0.88, metalness: 0.05 });
  const sandDriftMat = new THREE.MeshStandardMaterial({ color: 0xd8b17b, roughness: 0.95, metalness: 0.02 });
  const desertRoadMat = new THREE.MeshStandardMaterial({ color: 0x8d6741, roughness: 0.94, metalness: 0.02 });
  const deadwoodMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92, metalness: 0.02 });
  const lanternMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffbe5c : 0x3a2614 });

  // 1. Winding Desert Roads connecting villages and ancient ruins
  const roadPts: Array<[number, number]> = [
    [-580, 260],
    [-290, 140],
    [-40, -60],
    [220, -180],
    [490, -40],
    [680, 220],
  ];
  for (let i = 0; i < roadPts.length - 1; i++) {
    const [x1, z1] = roadPts[i];
    const [x2, z2] = roadPts[i + 1];
    const segs = 7;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const mx = x1 + (x2 - x1) * ((t0 + t1) * 0.5);
      const mz = z1 + (z2 - z1) * ((t0 + t1) * 0.5);
      const len = Math.hypot(x2 - x1, z2 - z1) / segs + 3;
      const yaw = Math.atan2(x2 - x1, z2 - z1);
      const mh = getTerrainHeight(mx, mz, 'air', 'desert');
      const seg = new THREE.Mesh(new THREE.BoxGeometry(15, 1.0, len), desertRoadMat);
      seg.position.set(mx, mh + 0.5, mz);
      seg.rotation.y = yaw;
      worldGroup.add(seg);
    }
  }

  // 2. Desert Villages & Traditional Mud-Brick Courtyard Houses
  const villageCenters: Array<[number, number]> = [
    [-260, 120],
    [240, -160],
    [540, 80],
    [-520, -340],
  ];
  for (const [vx, vz] of villageCenters) {
    for (let h = 0; h < 8; h++) {
      const ang = (h / 8) * Math.PI * 2 + rand() * 0.4;
      const r = 22 + rand() * 76;
      const hx = vx + Math.cos(ang) * r;
      const hz = vz + Math.sin(ang) * r;
      const hy = getTerrainHeight(hx, hz, 'air', 'desert');
      const sc = 0.8 + rand() * 0.55;

      const house = new THREE.Group();
      house.position.set(hx, hy - 1.5, hz);
      house.rotation.y = rand() * Math.PI * 2;
      house.scale.setScalar(sc);

      const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(15, 10.5, 13), adobeMat);
      mainBlock.position.y = 5.25;
      house.add(mainBlock);

      // Rooftop parapet trim + secondary upper mud-brick room
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.4, 13.6), darkAdobeMat);
      parapet.position.y = 10.8;
      house.add(parapet);

      if (h % 2 === 0) {
        const upperRoom = new THREE.Mesh(new THREE.BoxGeometry(7.8, 6.2, 7.2), adobeMat);
        upperRoom.position.set(-2.5, 13.8, -1.8);
        house.add(upperRoom);
      }

      // Warm night lantern window slits
      const win1 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.8), lanternMat);
      win1.position.set(0, 5.2, 6.62);
      house.add(win1);
      const win2 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), lanternMat);
      win2.position.set(7.62, 6.2, 0);
      win2.rotation.y = Math.PI / 2;
      house.add(win2);

      worldGroup.add(house);
    }
  }

  // 3. Abandoned Sand-Covered Settlements & Half-Buried Outposts
  const abandonedSpots: Array<[number, number]> = [
    [-120, -480],
    [420, 440],
    [-680, 110],
  ];
  for (const [ax, az] of abandonedSpots) {
    for (let b = 0; b < 5; b++) {
      const bx = ax + (rand() - 0.5) * 110;
      const bz = az + (rand() - 0.5) * 110;
      const by = getTerrainHeight(bx, bz, 'air', 'desert');
      const ruin = new THREE.Group();
      ruin.position.set(bx, by - 2.4, bz);
      ruin.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);

      const shell = new THREE.Mesh(new THREE.BoxGeometry(16, 8.5, 14), darkAdobeMat);
      shell.position.y = 3.2;
      ruin.add(shell);

      // Wind-blown sand drift banked halfway over the abandoned building
      const drift = new THREE.Mesh(new THREE.ConeGeometry(13.5, 7.2, 6), sandDriftMat);
      drift.position.set(4.5, 2.4, 3.5);
      drift.scale.set(1.3, 0.75, 1.1);
      ruin.add(drift);

      worldGroup.add(ruin);
    }
  }

  // 4. Ancient Sandstone Ruins (Colonnades, Broken Temple & Carved Obelisks)
  const ruinSites: Array<[number, number]> = [
    [-40, -140],
    [480, -460],
    [-420, 490],
  ];
  for (const [rx, rz] of ruinSites) {
    const ry = getTerrainHeight(rx, rz, 'air', 'desert');
    const temple = new THREE.Group();
    temple.position.set(rx, ry - 1.5, rz);
    temple.rotation.y = rand() * Math.PI;

    // Stepped stone plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(68, 4.5, 42), sandstoneMat);
    plinth.position.y = 2.25;
    temple.add(plinth);

    // Fluted sandstone temple columns (some broken at varied heights)
    for (let c = -2; c <= 2; c++) {
      [-15, 15].forEach((cz) => {
        const colH = 18 + ((Math.abs(c * 7 + cz) % 3) === 0 ? 12 : 20);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, colH, 10), sandstoneMat);
        col.position.set(c * 13, 4.5 + colH * 0.5, cz);
        temple.add(col);
      });
    }

    // Surviving stone architrave lintel spanning unbroken columns
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(34, 3.6, 6.2), darkAdobeMat);
    lintel.position.set(-13, 40.5, -15);
    temple.add(lintel);

    // Monumental ancient obelisk nearby
    const obeliskShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.6, 52, 4), sandstoneMat);
    obeliskShaft.position.set(46, 26, 0);
    obeliskShaft.rotation.y = Math.PI / 4;
    temple.add(obeliskShaft);

    const obeliskTip = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 4), darkAdobeMat);
    obeliskTip.position.set(46, 56.2, 0);
    obeliskTip.rotation.y = Math.PI / 4;
    temple.add(obeliskTip);

    worldGroup.add(temple);
  }

  // 5. Monumental Natural Sandstone Arches & Canyon Monoliths
  const archSpots: Array<[number, number, number]> = [
    [-340, -180, 0.4],
    [320, 210, -0.55],
    [60, 560, 0.9],
  ];
  for (const [ax, az, rotY] of archSpots) {
    const ay = getTerrainHeight(ax, az, 'air', 'desert');
    const archGroup = new THREE.Group();
    archGroup.position.set(ax, ay - 6, az);
    archGroup.rotation.y = rotY;

    const archMesh = new THREE.Mesh(
      new THREE.TorusGeometry(48, 11.5, 8, 16, Math.PI),
      sandstoneMat
    );
    archMesh.scale.set(1.15, 1.0, 0.9);
    archGroup.add(archMesh);

    // Grounding sandstone buttresses
    [-54, 54].forEach((px) => {
      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(18, 0), sandstoneMat);
      base.position.set(px, 6, 0);
      base.scale.set(1.1, 1.35, 1.1);
      archGroup.add(base);
    });
    worldGroup.add(archGroup);
  }

  // 6. InstancedMesh Sandstone Rocky Formations / Hoodoos
  const rockCount = 120;
  const rockGeo = new THREE.DodecahedronGeometry(11, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.04 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const rx = (rand() - 0.5) * 2800;
    const rz = (rand() - 0.5) * 2800;
    const ry = getTerrainHeight(rx, rz, 'air', 'desert');
    dummy.position.set(rx, ry + 2.5, rz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(0.9 + rand() * 1.9, 0.9 + rand() * 2.4, 0.9 + rand() * 1.7);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 3 === 0 ? 0xb47346 : i % 3 === 1 ? 0xc78d58 : 0x9c5e38);
    rocks.setColorAt(i, color);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  worldGroup.add(rocks);

  // 7. InstancedMesh Dried Desert Trees & Sparse Scrub/Cacti Vegetation
  const treeCount = 190;
  const trunkGeo = new THREE.CylinderGeometry(0.55, 1.1, 11.5, 6);
  const branchGeo = new THREE.CylinderGeometry(0.32, 0.62, 7.5, 5);
  const scrubGeo = new THREE.DodecahedronGeometry(3.2, 0);
  const scrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });

  const deadTrunks = new THREE.InstancedMesh(trunkGeo, deadwoodMat, treeCount);
  const deadBranches = new THREE.InstancedMesh(branchGeo, deadwoodMat, treeCount);
  const scrubs = new THREE.InstancedMesh(scrubGeo, scrubMat, treeCount);

  for (let i = 0; i < treeCount; i++) {
    const tx = (rand() - 0.5) * 2600;
    const tz = (rand() - 0.5) * 2600;
    const ty = getTerrainHeight(tx, tz, 'air', 'desert');
    const s = 0.75 + rand() * 0.85;
    const ry = rand() * Math.PI * 2;

    dummy.position.set(tx, ty + 4.8 * s - 1.0, tz);
    dummy.rotation.set((rand() - 0.5) * 0.25, ry, (rand() - 0.5) * 0.25);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    deadTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx + Math.cos(ry) * 2.1 * s, ty + 9.2 * s - 1.0, tz + Math.sin(ry) * 2.1 * s);
    dummy.rotation.set(0.65, ry, 0.45);
    dummy.updateMatrix();
    deadBranches.setMatrixAt(i, dummy.matrix);

    // Sparse olive-tan desert scrub near tree base
    const sx = tx + (rand() - 0.5) * 24;
    const sz = tz + (rand() - 0.5) * 24;
    const sy = getTerrainHeight(sx, sz, 'air', 'desert');
    dummy.position.set(sx, sy + 1.2, sz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(1.1 + rand() * 0.9, 0.55 + rand() * 0.45, 1.1 + rand() * 0.9);
    dummy.updateMatrix();
    scrubs.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0x6b7444 : 0x827c4f);
    scrubs.setColorAt(i, color);
  }
  deadTrunks.instanceMatrix.needsUpdate = true;
  deadBranches.instanceMatrix.needsUpdate = true;
  scrubs.instanceMatrix.needsUpdate = true;
  if (scrubs.instanceColor) scrubs.instanceColor.needsUpdate = true;
  worldGroup.add(deadTrunks, deadBranches, scrubs);
}
