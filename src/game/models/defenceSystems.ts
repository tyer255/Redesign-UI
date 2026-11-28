import * as THREE from 'three';
import type { DefenceSystemId } from '../types';

export interface DefenceSystemRig {
  root: THREE.Group;
  turretGroup: THREE.Group;
  radarDish: THREE.Object3D;
  launchOffsets: THREE.Vector3[];
  beaconMesh: THREE.Mesh;
}

/**
 * Builds distinct, recognizable multi-part composite 3D models for all 8
 * real-world ground-based air defence installations (S-400, Akash, Patriot,
 * THAAD, Iron Dome, HQ-9, S-300, NASAMS). Seated flush on y = 0 with a
 * reinforced concrete tactical pad, sandbag berm, launcher vehicle/pod,
 * radar unit, and glowing tactical status beacon.
 */
export function createDefenceSystemModel(id: DefenceSystemId, isNight: boolean): DefenceSystemRig {
  const root = new THREE.Group();
  const turretGroup = new THREE.Group();
  let radarDish: THREE.Object3D = new THREE.Group();
  const launchOffsets: THREE.Vector3[] = [];

  // Shared materials
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x5c636a, roughness: 0.9, metalness: 0.05 });
  const bermMat = new THREE.MeshStandardMaterial({ color: 0x7c7159, roughness: 0.95, metalness: 0.02 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.4, metalness: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.92, metalness: 0.05 });
  const missileWhite = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.35, metalness: 0.25 });
  const radarFaceMat = new THREE.MeshStandardMaterial({
    color: 0x9ca9b5,
    roughness: 0.42,
    metalness: 0.45,
    emissive: isNight ? 0x132838 : 0x000000,
  });

  // Reinforced concrete pad + perimeter protective blast barriers
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(20, 21.5, 0.9, 16), concreteMat);
  pad.position.y = 0.45;
  root.add(pad);

  const ringMark = new THREE.Mesh(
    new THREE.RingGeometry(16.2, 17.4, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  ringMark.rotation.x = -Math.PI / 2;
  ringMark.position.y = 0.94;
  root.add(ringMark);

  // 4 curved sandbag/concrete blast walls around the pad
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.4, 1.8), bermMat);
    wall.position.set(Math.cos(a) * 18.2, 1.6, Math.sin(a) * 18.2);
    wall.rotation.y = -a + Math.PI / 2;
    root.add(wall);
  }

  // Helper to build a heavy 8x8 military TEL truck chassis
  const addTruckChassis = (color: number, len = 18, width = 5.4) => {
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.22 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(width, 2.2, len), paint);
    hull.position.set(0, 2.6, 0);
    root.add(hull);

    // Armored forward cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 2.9, 4.4), paint);
    cab.position.set(0, 4.7, -len * 0.5 + 2.3);
    root.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.8, 1.05, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x162636, roughness: 0.15, metalness: 0.5 })
    );
    windshield.position.set(0, 5.1, -len * 0.5 + 0.08);
    root.add(windshield);

    // 8 heavy off-road wheels
    const wheelGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.95, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const wz = -len * 0.36 + i * (len * 0.24);
      [-width * 0.52, width * 0.52].forEach((wx) => {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 1.95, wz);
        root.add(w);
      });
    }
    // Hydraulic stabilizers
    [-width * 0.72, width * 0.72].forEach((sx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 1.0), darkMetal);
      leg.position.set(sx, 1.7, len * 0.36);
      root.add(leg);
    });
    return paint;
  };

  // Accompanying radar tower pedestal on side of pad
  const addRadarUnit = (x: number, z: number, color: number, mastH = 8.5, dishStyle: 'phased' | 'dish' | 'dome' = 'phased') => {
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.25 });
    const shelter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 6.2), paint);
    shelter.position.set(x, 2.4, z);
    root.add(shelter);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, mastH, 8), darkMetal);
    mast.position.set(x, 3.8 + mastH * 0.5, z);
    root.add(mast);

    const head = new THREE.Group();
    head.position.set(x, 3.8 + mastH, z);
    if (dishStyle === 'phased') {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.4, 0.85), paint);
      panel.rotation.x = -0.22;
      head.add(panel);
      const face = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.9, 0.16), radarFaceMat);
      face.position.set(0, 0, -0.45);
      face.rotation.x = -0.22;
      head.add(face);
    } else if (dishStyle === 'dome') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.5, 14, 10), missileWhite);
      head.add(dome);
    } else {
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.8, 0.9, 14), radarFaceMat);
      dish.rotation.x = Math.PI / 2 - 0.25;
      head.add(dish);
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.9, 6), darkMetal);
      horn.rotation.x = Math.PI / 2 - 0.25;
      horn.position.set(0, 0.3, -1.0);
      head.add(horn);
    }
    root.add(head);
    return head;
  };

  if (id === 's400' || id === 's300' || id === 'hq9') {
    const paintHex = id === 's400' ? 0x45523b : id === 's300' ? 0x3b4836 : 0x566248;
    const paint = addTruckChassis(paintHex, 19.5, 5.6);
    turretGroup.position.set(0, 3.8, 4.8);
    root.add(turretGroup);

    // 4 massive vertical launch canisters
    const tubeGeo = new THREE.CylinderGeometry(0.96, 1.02, 13.8, 12);
    const capGeo = new THREE.CylinderGeometry(1.06, 1.06, 0.6, 12);
    const tubeMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.52, metalness: 0.35 });
    const offsets = [
      [-1.35, -1.15],
      [1.35, -1.15],
      [-1.35, 1.15],
      [1.35, 1.15],
    ];
    offsets.forEach(([ox, oz]) => {
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.set(ox, 6.9, oz);
      turretGroup.add(tube);
      const cap = new THREE.Mesh(capGeo, darkMetal);
      cap.position.set(ox, 13.9, oz);
      turretGroup.add(cap);
      launchOffsets.push(new THREE.Vector3(ox, 18.2, 4.8 + oz));
    });
    // Cross-brace frame
    const brace = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 3.8), paint);
    brace.position.set(0, 4.6, 0);
    turretGroup.add(brace);

    radarDish = addRadarUnit(10.5, -2.5, paintHex, id === 's400' ? 11.0 : 9.2, id === 'hq9' ? 'dish' : 'phased');
  } else if (id === 'patriot') {
    const tanHex = 0xa9926c;
    const paint = addTruckChassis(tanHex, 16.5, 5.2);
    turretGroup.position.set(0, 4.2, 2.2);
    root.add(turretGroup);

    // Quad angled rectangular PAC-3 canisters elevated at 38 degrees
    const rack = new THREE.Group();
    rack.rotation.x = 0.66;
    const canGeo = new THREE.BoxGeometry(1.85, 1.65, 11.4);
    const coords = [
      [-1.05, 1.0],
      [1.05, 1.0],
      [-1.05, -0.8],
      [1.05, -0.8],
    ];
    coords.forEach(([cx, cy]) => {
      const can = new THREE.Mesh(canGeo, paint);
      can.position.set(cx, cy + 2.0, -1.2);
      rack.add(can);
      const muzzle = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 0.25), darkMetal);
      muzzle.position.set(cx, cy + 2.0, -6.95);
      rack.add(muzzle);
      launchOffsets.push(new THREE.Vector3(cx, 10.4 + cy * 0.6, -2.6));
    });
    turretGroup.add(rack);

    radarDish = addRadarUnit(-10.2, 1.5, tanHex, 7.6, 'phased');
  } else if (id === 'thaad') {
    const tanHex = 0x9c8867;
    addTruckChassis(tanHex, 19.0, 5.4);
    turretGroup.position.set(0, 4.1, 3.2);
    root.add(turretGroup);

    // 8 elevated dark cylindrical interceptor canisters in 2x4 bank
    const bank = new THREE.Group();
    bank.rotation.x = 0.72;
    const canGeo = new THREE.CylinderGeometry(0.56, 0.58, 12.2, 10);
    canGeo.rotateX(Math.PI / 2);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = -1.95 + col * 1.3;
        const cy = 1.4 + row * 1.35;
        const tube = new THREE.Mesh(canGeo, darkMetal);
        tube.position.set(cx, cy, -1.8);
        bank.add(tube);
        launchOffsets.push(new THREE.Vector3(cx, 11.2 + row * 0.9, -2.5));
      }
    }
    turretGroup.add(bank);
    radarDish = addRadarUnit(10.8, 2.0, tanHex, 8.2, 'phased');
  } else if (id === 'akash') {
    const oliveHex = 0x526142;
    const paint = addTruckChassis(oliveHex, 15.6, 5.2);
    turretGroup.position.set(0, 4.4, 2.4);
    root.add(turretGroup);

    // Rotating turret pedestal with 3 exposed white ramjet missiles on launch rails
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 1.8, 10), paint);
    turretGroup.add(pedestal);

    const railGroup = new THREE.Group();
    railGroup.position.y = 1.6;
    railGroup.rotation.x = 0.56;
    [-1.45, 0, 1.45].forEach((mx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 9.2), darkMetal);
      rail.position.set(mx, 0, -0.8);
      railGroup.add(rail);

      const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 7.6, 10), missileWhite);
      mBody.rotation.x = Math.PI / 2;
      mBody.position.set(mx, 0.52, -1.1);
      railGroup.add(mBody);

      const mNose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 10), darkMetal);
      mNose.rotation.x = -Math.PI / 2;
      mNose.position.set(mx, 0.52, -5.65);
      railGroup.add(mNose);
      launchOffsets.push(new THREE.Vector3(mx, 9.6, -2.4));
    });
    turretGroup.add(railGroup);

    radarDish = addRadarUnit(-9.8, -1.8, oliveHex, 8.8, 'phased');
  } else if (id === 'irondome') {
    const greyOlive = 0x677063;
    const paint = new THREE.MeshStandardMaterial({ color: greyOlive, roughness: 0.62, metalness: 0.28 });

    // Grounded steel launcher trailer frame + legs
    const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.6, 10.4), darkMetal);
    baseFrame.position.set(0, 1.7, 0);
    root.add(baseFrame);

    turretGroup.position.set(0, 2.6, 0);
    root.add(turretGroup);

    // Iconic 20-cell (4x5) tilted Tamir interceptor box pod
    const podGroup = new THREE.Group();
    podGroup.rotation.x = 0.78;
    const outerBox = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.2, 6.2), paint);
    outerBox.position.set(0, 3.2, -0.5);
    podGroup.add(outerBox);

    // 20 dark cell apertures on top/front face
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const cx = -2.2 + c * 1.1;
        const cy = 1.5 + r * 1.1;
        const cell = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.25), darkMetal);
        cell.position.set(cx, cy, -3.65);
        podGroup.add(cell);
      }
    }
    turretGroup.add(podGroup);
    launchOffsets.push(
      new THREE.Vector3(-1.4, 8.6, -2.0),
      new THREE.Vector3(1.4, 8.6, -2.0),
      new THREE.Vector3(0, 9.4, -2.4)
    );

    radarDish = addRadarUnit(10.0, 2.2, greyOlive, 7.2, 'dome');
  } else {
    // NASAMS: NATO olive 6-cell AMRAAM canister cradle + Sentinel radar
    const natoOlive = 0x4b5842;
    const paint = new THREE.MeshStandardMaterial({ color: natoOlive, roughness: 0.6, metalness: 0.26 });

    const baseSkid = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.4, 11.2), darkMetal);
    baseSkid.position.set(0, 1.6, 0);
    root.add(baseSkid);

    turretGroup.position.set(0, 2.8, 0);
    root.add(turretGroup);

    const cradle = new THREE.Group();
    cradle.rotation.x = 0.54;
    const tubeGeo = new THREE.BoxGeometry(1.18, 1.18, 8.8);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const cx = -1.38 + c * 1.38;
        const cy = 1.5 + r * 1.35;
        const box = new THREE.Mesh(tubeGeo, paint);
        box.position.set(cx, cy, -0.8);
        cradle.add(box);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.2), darkMetal);
        cap.position.set(cx, cy, -5.25);
        cradle.add(cap);
        launchOffsets.push(new THREE.Vector3(cx, 8.2 + r * 1.0, -3.4));
      }
    }
    turretGroup.add(cradle);
    radarDish = addRadarUnit(-10.0, 1.5, natoOlive, 8.0, 'phased');
  }

  // Active status strobe beacon on radar mast top
  const beaconMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  beaconMesh.position.set(0, 15.5, 0);
  root.add(beaconMesh);

  return {
    root,
    turretGroup,
    radarDish,
    launchOffsets,
    beaconMesh,
  };
}
