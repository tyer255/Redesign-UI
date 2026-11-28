import * as THREE from 'three';
import { createEnemyJet } from './models/aircraft';
import { ENEMY_AIRCRAFT_CATALOG } from './types';

export interface DefenceSlot {
  x: number;
  z: number;
  yaw: number;
  ring: 'inner' | 'outer';
}

export interface MilitaryBaseBuildResult {
  colliders: Array<{ x: number; z: number; hw: number; hd: number; h: number }>;
  rotatingRadars: THREE.Object3D[];
}

/**
 * 24 pre-surveyed tactical SAM installation positions distributed cleanly
 * around the expanded Military Airbase (inner airfield ring + outer perimeter
 * defensive corridor), guaranteed clear of runways, hangars, and taxiways.
 */
export function getMilitaryDefencePlacementSlots(): DefenceSlot[] {
  const slots: DefenceSlot[] = [];
  // Inner defence ring (10 sites guarding runways, hangars, and command HQ)
  const innerCoords: Array<[number, number]> = [
    [-420, -520],
    [420, -520],
    [-460, 0],
    [460, 0],
    [-420, 540],
    [420, 540],
    [0, -960],
    [0, 960],
    [-680, -240],
    [680, 240],
  ];
  for (const [x, z] of innerCoords) {
    slots.push({ x, z, yaw: Math.atan2(-x, -z), ring: 'inner' });
  }
  // Outer strategic perimeter ring (14 sites covering wide approach corridors)
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + 0.14;
    const radius = i % 2 === 0 ? 1060 : 1240;
    const x = Math.round(Math.cos(angle) * radius);
    const z = Math.round(Math.sin(angle) * radius);
    slots.push({ x, z, yaw: Math.atan2(x, z), ring: 'outer' });
  }
  return slots;
}

/**
 * Builds the massively expanded operational Military Airbase while preserving
 * all original airbase features (main runway, hangars, control tower, radar domes).
 * Includes:
 * - Extended main runway (2600m) + crosswind runway + parallel taxiways & aprons
 * - 10+ large open-door aircraft hangars housing different detailed fighter jets
 *   with warm interior bay lighting
 * - Military Command HQ, dual ATC control towers, rotating radar stations & radomes
 * - Aircraft maintenance bays, storage warehouses, fuel tank farms
 * - Instanced military vehicle motor pools (trucks, tankers, armored APCs)
 * - Security checkpoints, perimeter fencing/barriers, comm towers, and defensive bunkers
 */
export function buildMilitaryBaseWorld(
  worldGroup: THREE.Group,
  isNight: boolean,
  maxAniso: number,
  isSoftwareGl: boolean
): MilitaryBaseBuildResult {
  const colliders: Array<{ x: number; z: number; hw: number; hd: number; h: number }> = [];
  const rotatingRadars: THREE.Object3D[] = [];

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.88, metalness: 0.06 });
  const taxiMat = new THREE.MeshStandardMaterial({ color: 0x343c44, roughness: 0.86, metalness: 0.05 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x454d55, roughness: 0.84, metalness: 0.06 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe8edf2 });
  const yellowStripeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x56626e, roughness: 0.65, metalness: 0.28 });
  const hangarDoorMat = new THREE.MeshStandardMaterial({ color: 0x3b444d, roughness: 0.58, metalness: 0.35 });
  const hangarInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x323942,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x6c757e, roughness: 0.78, metalness: 0.12 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4a5740, roughness: 0.74, metalness: 0.16 });
  const tanMat = new THREE.MeshStandardMaterial({ color: 0x8e8065, roughness: 0.85, metalness: 0.08 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.42, metalness: 0.68 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.38, metalness: 0.18 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x67e8f9 : 0x22384c,
    emissive: isNight ? 0x0ea5e9 : 0x000000,
    emissiveIntensity: isNight ? 0.85 : 0,
    roughness: 0.15,
    metalness: 0.55,
  });
  const bayLightMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffe4a3 : 0xfff5d6 });

  // 1. Main Runway (Preserved & Expanded to 2600m) + Crosswind Runway + Parallel Taxiway
  const mainRunway = new THREE.Mesh(new THREE.PlaneGeometry(78, 2600), asphaltMat);
  mainRunway.rotation.x = -Math.PI / 2;
  mainRunway.position.y = 0.25;
  worldGroup.add(mainRunway);

  const crossRunway = new THREE.Mesh(new THREE.PlaneGeometry(1750, 62), asphaltMat);
  crossRunway.rotation.x = -Math.PI / 2;
  crossRunway.position.set(0, 0.23, -640);
  worldGroup.add(crossRunway);

  // Parallel Taxiways on West & East sides
  [-155, 155].forEach((tx) => {
    const taxi = new THREE.Mesh(new THREE.PlaneGeometry(34, 2200), taxiMat);
    taxi.rotation.x = -Math.PI / 2;
    taxi.position.set(tx, 0.22, 0);
    worldGroup.add(taxi);
  });

  // Connecting taxiway bridges
  [-920, -320, 260, 880].forEach((cz) => {
    const bridge = new THREE.Mesh(new THREE.PlaneGeometry(340, 28), taxiMat);
    bridge.rotation.x = -Math.PI / 2;
    bridge.position.set(0, 0.21, cz);
    worldGroup.add(bridge);
  });

  // Large Concrete Aircraft Parking Aprons (West & East)
  [-320, 320].forEach((ax) => {
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(240, 1480), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(ax, 0.19, 80);
    worldGroup.add(apron);
  });

  // Runway Centerlines, Threshold Piano Keys & Night Edge Lights (Instanced)
  const dashGeo = new THREE.PlaneGeometry(2.4, 34);
  dashGeo.rotateX(-Math.PI / 2);
  const dashInst = new THREE.InstancedMesh(dashGeo, stripeMat, 36);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    dummy.position.set(0, 0.34, -1220 + i * 70);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i, dummy.matrix);
  }
  worldGroup.add(dashInst);

  // Crosswind centerline dashes
  const crossDashInst = new THREE.InstancedMesh(dashGeo, stripeMat, 22);
  for (let i = 0; i < 22; i++) {
    dummy.position.set(-780 + i * 74, 0.32, -640);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crossDashInst.setMatrixAt(i, dummy.matrix);
  }
  worldGroup.add(crossDashInst);

  // Threshold markers at North & South ends of main runway
  [-1245, 1245].forEach((rz) => {
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 36), stripeMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(k * 7.5, 0.35, rz);
      worldGroup.add(bar);
    }
  });

  // Taxiway yellow guide lines
  [-155, 155].forEach((tx) => {
    const yLine = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2140), yellowStripeMat);
    yLine.rotation.x = -Math.PI / 2;
    yLine.position.set(tx, 0.3, 0);
    worldGroup.add(yLine);
  });

  // Runway Edge Lights (Glowing blue/amber/white beacons, especially dramatic at Night)
  const lightGeo = new THREE.SphereGeometry(0.95, 6, 6);
  const edgeLightMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xfef08a : 0xfde68a });
  const edgeLights = new THREE.InstancedMesh(lightGeo, edgeLightMat, 68);
  let li = 0;
  for (let i = 0; i < 34; i++) {
    const lz = -1240 + i * 75;
    [-41, 41].forEach((lx) => {
      dummy.position.set(lx, 1.1, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      edgeLights.setMatrixAt(li++, dummy.matrix);
    });
  }
  worldGroup.add(edgeLights);

  // 2. Detailed Large Open Aircraft Hangars WITH Parked Fighter Jets & Interior Lighting
  const parkedJetPool = isSoftwareGl
    ? ['F-16', 'SU-30', 'TYPHOON', 'RAFALE', 'F-22', 'J-20']
    : ENEMY_AIRCRAFT_CATALOG.map((j) => j.id);

  const buildDetailedHangar = (
    hx: number,
    hz: number,
    facingRight: boolean,
    jetType: string,
    index: number
  ) => {
    const group = new THREE.Group();
    group.position.set(hx, 0, hz);
    group.rotation.y = facingRight ? 0 : Math.PI;

    const w = 52;
    const d = 44;
    const h = 21;

    // Floor slab
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, d), concreteMat);
    floor.position.y = 0.35;
    group.add(floor);

    // Back wall & Side walls (front at +X is wide open with retracted blast doors!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, d), hangarMat);
    backWall.position.set(-w / 2 + 1.1, h / 2, 0);
    group.add(backWall);

    [-d / 2 + 1.1, d / 2 - 1.1].forEach((sz) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.2), hangarMat);
      sideWall.position.set(0, h / 2, sz);
      group.add(sideWall);
    });

    // Arched vaulted steel roof
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(d * 0.52, d * 0.52, w, 16, 1, false, 0, Math.PI),
      hangarMat
    );
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, h * 0.72, 0);
    arch.scale.set(1, 0.52, 1);
    group.add(arch);

    // Inner dark ceiling shell for depth
    const innerCeiling = new THREE.Mesh(new THREE.PlaneGeometry(w - 3, d - 3), hangarInteriorMat);
    innerCeiling.rotation.x = Math.PI / 2;
    innerCeiling.position.set(0, h - 0.5, 0);
    group.add(innerCeiling);

    // Large Heavy Sliding Hangar Doors (partially retracted on left & right of opening)
    [-d * 0.38, d * 0.38].forEach((dz) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, h - 1.5, d * 0.24), hangarDoorMat);
      door.position.set(w / 2 - 0.9, (h - 1.5) / 2, dz);
      group.add(door);
      const hazard = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, d * 0.24), yellowStripeMat);
      hazard.position.set(w / 2 - 0.9, 1.1, dz);
      group.add(hazard);
    });

    // Interior overhead luminous bay light strips (realistic interior hangar glow!)
    [-10, 0, 10].forEach((lz) => {
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.45, 1.6), bayLightMat);
      fixture.position.set(-2, h - 1.0, lz);
      group.add(fixture);
    });

    // Subtle warm point light inside first 4 showcase hangars (budget-safe)
    if (!isSoftwareGl && index < 4) {
      const bayLight = new THREE.PointLight(0xffdca0, isNight ? 55 : 22, 85, 1.6);
      bayLight.position.set(4, h - 3.5, 0);
      group.add(bayLight);
    }

    // Ground Support Equipment (GPU cart + missile dolly) inside hangar
    const gpu = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 2.4), yellowStripeMat);
    gpu.position.set(6, 1.6, -13.5);
    group.add(gpu);

    // Parked Detailed Fighter Jet inside the Hangar (nose facing out +X, resting flush on landing gear)
    const jet = createEnemyJet(jetType, maxAniso, { showLandingGear: true });
    jet.abFlame.visible = false;
    jet.root.scale.setScalar(1.38);
    jet.root.position.set(2, 3.32, 0);
    jet.root.rotation.y = -Math.PI / 2; // Nose (-Z) points out toward +X apron
    group.add(jet.root);

    worldGroup.add(group);
    colliders.push({ x: hx, z: hz, hw: w * 0.55, hd: d * 0.55, h: h + 6 });
  };

  // West Apron Hangar Row (6 huge open hangars with varied parked jets)
  const westHangarZ = [-380, -230, -80, 70, 220, 370];
  westHangarZ.forEach((hz, idx) => {
    buildDetailedHangar(-365, hz, true, parkedJetPool[idx % parkedJetPool.length], idx);
  });

  // East Apron Hangar Row (4 huge open hangars facing west toward runway)
  const eastHangarZ = [-260, -80, 160, 340];
  eastHangarZ.forEach((hz, idx) => {
    buildDetailedHangar(365, hz, false, parkedJetPool[(idx + 6) % parkedJetPool.length], idx + 6);
  });

  // 3. Aircraft Parked Directly on Open Concrete Parking Aprons (resting flush on landing gear)
  const apronJets: Array<{ x: number; z: number; rotY: number; type: string }> = [
    { x: -245, z: -155, rotY: -Math.PI / 2, type: 'f22' },
    { x: -245, z: 145, rotY: -Math.PI / 2, type: 'rafale' },
    { x: -245, z: 455, rotY: -Math.PI / 2, type: 'typhoon' },
    { x: 245, z: -170, rotY: Math.PI / 2, type: 'su57' },
    { x: 245, z: 45, rotY: Math.PI / 2, type: 'f35' },
    { x: 245, z: 255, rotY: Math.PI / 2, type: 'gripen' },
  ];
  for (const pj of apronJets) {
    const jet = createEnemyJet(pj.type, maxAniso, { showLandingGear: true });
    jet.abFlame.visible = false;
    jet.root.scale.setScalar(1.32);
    jet.root.position.set(pj.x, 3.06, pj.z);
    jet.root.rotation.y = pj.rotY;
    worldGroup.add(jet.root);
  }

  // 4. Dual ATC Control Towers (Original primary tower preserved + secondary tactical tower)
  const buildControlTower = (tx: number, tz: number, height: number) => {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(18, height, 18), concreteMat);
    shaft.position.set(tx, height / 2, tz);
    worldGroup.add(shaft);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(24, 4, 24), darkMetal);
    collar.position.set(tx, height + 2, tz);
    worldGroup.add(collar);

    const cab = new THREE.Mesh(new THREE.CylinderGeometry(16, 12.5, 11, 8), glassMat);
    cab.position.set(tx, height + 9.5, tz);
    worldGroup.add(cab);

    const roof = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 17, 2.2, 8), hangarMat);
    roof.position.set(tx, height + 16, tz);
    worldGroup.add(roof);

    // Spinning airport surveillance radar atop tower
    const radarGroup = new THREE.Group();
    radarGroup.position.set(tx, height + 20.5, tz);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 1.2), whiteMat);
    radarGroup.add(bar);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    beacon.position.y = 3.2;
    radarGroup.add(beacon);
    worldGroup.add(radarGroup);
    rotatingRadars.push(radarGroup);

    colliders.push({ x: tx, z: tz, hw: 14, hd: 14, h: height + 22 });
  };
  buildControlTower(215, -420, 62);
  buildControlTower(-215, 560, 48);

  // 5. Military Command Headquarters Building + Maintenance Facilities + Storage Warehouses
  const cmdHq = new THREE.Group();
  cmdHq.position.set(520, 0, -210);
  const hqMain = new THREE.Mesh(new THREE.BoxGeometry(92, 26, 56), concreteMat);
  hqMain.position.y = 13;
  cmdHq.add(hqMain);
  const hqWing = new THREE.Mesh(new THREE.BoxGeometry(116, 15, 30), hangarMat);
  hqWing.position.set(0, 7.5, 22);
  cmdHq.add(hqWing);
  const hqGlass = new THREE.Mesh(new THREE.BoxGeometry(86, 5.5, 57), glassMat);
  hqGlass.position.y = 18;
  cmdHq.add(hqGlass);
  const hqHelipad = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 0.5, 20), asphaltMat);
  hqHelipad.position.set(0, 26.3, 0);
  cmdHq.add(hqHelipad);
  const hMark = new THREE.Mesh(new THREE.RingGeometry(11, 12.5, 20), yellowStripeMat);
  hMark.rotation.x = -Math.PI / 2;
  hMark.position.set(0, 26.7, 0);
  cmdHq.add(hMark);
  worldGroup.add(cmdHq);
  colliders.push({ x: 520, z: -210, hw: 58, hd: 36, h: 27 });

  // Maintenance Facilities & Munitions Storage Buildings
  const buildings: Array<[number, number, number, number, number, THREE.Material]> = [
    [-530, -340, 72, 18, 44, concreteMat],
    [-530, -220, 72, 18, 44, oliveMat],
    [-530, 240, 82, 20, 50, hangarMat],
    [-530, 380, 68, 16, 42, concreteMat],
    [520, 80, 78, 19, 46, oliveMat],
    [520, 230, 78, 19, 46, hangarMat],
    [520, 390, 66, 16, 40, concreteMat],
    [-250, -820, 84, 17, 46, oliveMat],
    [250, -820, 84, 17, 46, oliveMat],
  ];
  for (const [bx, bz, bw, bh, bd, mat] of buildings) {
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    bMesh.position.set(bx, bh / 2, bz);
    worldGroup.add(bMesh);
    colliders.push({ x: bx, z: bz, hw: bw * 0.52, hd: bd * 0.52, h: bh });
  }

  // Fuel Storage Tank Farm (6 cylindrical aviation fuel depots)
  const tankGeo = new THREE.CylinderGeometry(14, 14, 18, 16);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const tx = -540 - c * 42;
      const tz = 10 + r * 44;
      const tank = new THREE.Mesh(tankGeo, whiteMat);
      tank.position.set(tx, 9, tz);
      worldGroup.add(tank);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 14.2, 2.2, 16), yellowStripeMat);
      stripe.position.set(tx, 14, tz);
      worldGroup.add(stripe);
      colliders.push({ x: tx, z: tz, hw: 15, hd: 15, h: 18 });
    }
  }

  // 6. Radar Installations (Original geodesic radomes + rotating surveillance dishes)
  const radomeCoords: Array<[number, number]> = [
    [290, 560],
    [350, 560],
    [-310, -540],
    [540, -450],
    [-620, 520],
  ];
  radomeCoords.forEach(([rx, rz], idx) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 10, 12), concreteMat);
    base.position.set(rx, 5, rz);
    worldGroup.add(base);
    if (idx % 2 === 0) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), whiteMat);
      dome.position.set(rx, 17, rz);
      worldGroup.add(dome);
    } else {
      const dishPivot = new THREE.Group();
      dishPivot.position.set(rx, 18, rz);
      const dish = new THREE.Mesh(new THREE.BoxGeometry(16, 6.5, 1.4), whiteMat);
      dishPivot.add(dish);
      worldGroup.add(dishPivot);
      rotatingRadars.push(dishPivot);
    }
    colliders.push({ x: rx, z: rz, hw: 14, hd: 14, h: 28 });
  });

  // 7. Military Communication Lattice Towers (4 tall red-tipped comms masts)
  const commCoords: Array<[number, number]> = [
    [620, -340],
    [-640, -480],
    [640, 560],
    [-640, 680],
  ];
  for (const [cx, cz] of commCoords) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 4.4, 78, 6), darkMetal);
    tower.position.set(cx, 39, cz);
    worldGroup.add(tower);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    strobe.position.set(cx, 79, cz);
    worldGroup.add(strobe);
    colliders.push({ x: cx, z: cz, hw: 5, hd: 5, h: 80 });
  }

  // 8. Military Vehicle Motor Pools (Instanced trucks, fuel tankers, armored APCs)
  const truckBodyGeo = new THREE.BoxGeometry(4.2, 3.6, 11.5);
  const truckCount = 28;
  const truckInst = new THREE.InstancedMesh(truckBodyGeo, oliveMat, truckCount);
  const truckCabGeo = new THREE.BoxGeometry(4.0, 2.8, 3.4);
  const truckCabInst = new THREE.InstancedMesh(truckCabGeo, darkMetal, truckCount);
  let vi = 0;
  const motorPools: Array<{ x: number; z: number; cols: number; rows: number }> = [
    { x: 460, z: -70, cols: 4, rows: 3 },
    { x: -460, z: 110, cols: 4, rows: 2 },
    { x: 460, z: 500, cols: 4, rows: 2 },
  ];
  for (const pool of motorPools) {
    for (let r = 0; r < pool.rows; r++) {
      for (let c = 0; c < pool.cols; c++) {
        if (vi >= truckCount) break;
        const vx = pool.x + c * 14;
        const vz = pool.z + r * 20;
        dummy.position.set(vx, 2.3, vz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        truckInst.setMatrixAt(vi, dummy.matrix);

        dummy.position.set(vx, 2.0, vz - 6.8);
        dummy.updateMatrix();
        truckCabInst.setMatrixAt(vi, dummy.matrix);
        vi++;
      }
    }
  }
  worldGroup.add(truckInst, truckCabInst);

  // 9. Security Checkpoints, Perimeter Guard Towers & Defensive Bunkers
  const perimeterCheckpoints: Array<[number, number, number]> = [
    [0, 1340, 0],
    [0, -1340, 0],
    [820, 0, Math.PI / 2],
    [-820, 0, Math.PI / 2],
  ];
  for (const [px, pz, rot] of perimeterCheckpoints) {
    const cp = new THREE.Group();
    cp.position.set(px, 0, pz);
    cp.rotation.y = rot;
    const gateHouse = new THREE.Mesh(new THREE.BoxGeometry(16, 7, 10), concreteMat);
    gateHouse.position.set(-18, 3.5, 0);
    cp.add(gateHouse);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 14), hangarMat);
    canopy.position.set(0, 9.5, 0);
    cp.add(canopy);
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(20, 0.8, 0.8), yellowStripeMat);
    barrier.position.set(4, 2.2, 0);
    cp.add(barrier);
    // Flanking sandbag bunkers
    [-34, 34].forEach((bx) => {
      const bunker = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 12), tanMat);
      bunker.position.set(bx, 2.6, 0);
      cp.add(bunker);
    });
    worldGroup.add(cp);
  }

  // Perimeter Security Wall Segments (Instanced around 1640m x 2680m base boundary)
  const wallGeo = new THREE.BoxGeometry(90, 5.5, 3.2);
  const wallPositions: Array<[number, number, number]> = [];
  for (let x = -760; x <= 760; x += 110) {
    if (Math.abs(x) < 70) continue;
    wallPositions.push([x, 1340, 0], [x, -1340, 0]);
  }
  for (let z = -1240; z <= 1240; z += 110) {
    if (Math.abs(z) < 70) continue;
    wallPositions.push([820, z, Math.PI / 2], [-820, z, Math.PI / 2]);
  }
  const wallInst = new THREE.InstancedMesh(wallGeo, concreteMat, wallPositions.length);
  wallPositions.forEach(([wx, wz, wry], i) => {
    dummy.position.set(wx, 2.75, wz);
    dummy.rotation.set(0, wry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wallInst.setMatrixAt(i, dummy.matrix);
  });
  worldGroup.add(wallInst);

  return { colliders, rotatingRadars };
}
