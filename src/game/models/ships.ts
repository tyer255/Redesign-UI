import * as THREE from 'three';
import { createCarrierDeckTexture, createNavalHullTexture } from '../textures';

export interface ShipModelRig {
  root: THREE.Group;
  radarBar: THREE.Object3D;
  secRadar?: THREE.Object3D;
  turret?: THREE.Object3D;
}

/**
 * Builds a high-detail Guided-Missile Destroyer / Warship:
 * - Stealth-faceted steel hull with red anti-fouling boot-top and hull plating texture
 * - Flared raked bow wedge, armored bridge with glass wings, dual phased-array radar panels
 * - Rotating air-search radar mast, VLS missile launch deck, automated 127mm naval gun turret
 * - Twin CIWS defensive domes, angled exhaust stacks, helicopter hangar, and lit helipad
 */
export function createWarshipModel(maxAniso: number): ShipModelRig {
  const root = new THREE.Group();
  const hullTex = createNavalHullTexture(maxAniso);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hullTex.map,
    bumpMap: hullTex.bump,
    bumpScale: 0.08,
    roughness: 0.62,
    metalness: 0.34,
  });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x323b44, roughness: 0.82, metalness: 0.18 });
  const superMat = new THREE.MeshStandardMaterial({ color: 0x62707e, roughness: 0.54, metalness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b232c, roughness: 0.42, metalness: 0.66 });
  const redBootMat = new THREE.MeshStandardMaterial({ color: 0x7c1d1d, roughness: 0.68, metalness: 0.15 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1522, roughness: 0.12, metalness: 0.25, clearcoat: 1.0 });
  const radarFaceMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.55 });

  // Main Hull + Red Waterline Boot-top
  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(20, 11.5, 110), hullMat);
  mainHull.position.set(0, 5.5, 0);
  root.add(mainHull);

  const waterline = new THREE.Mesh(new THREE.BoxGeometry(20.6, 3.6, 111), redBootMat);
  waterline.position.set(0, 0.8, 0);
  root.add(waterline);

  // Raked Sharp Bow Wedge (facing -Z)
  const bowGeo = new THREE.ConeGeometry(14.3, 36, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateX(-Math.PI / 2);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.scale.set(1.0, 0.56, 1.0);
  bow.position.set(0, 5.8, -72.5);
  root.add(bow);

  // Main Weather Deck (offset +0.05 to avoid Z-fighting)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.8, 108), deckMat);
  deck.position.set(0, 11.4, 0);
  root.add(deck);

  // Forward Bridge Superstructure + Stealth Phased-Array Radar Panels
  const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(14.6, 13.5, 32), superMat);
  bridgeBase.position.set(0, 18.0, -11);
  root.add(bridgeBase);

  const bridgeTop = new THREE.Mesh(new THREE.BoxGeometry(11.4, 7.6, 18), superMat);
  bridgeTop.position.set(0, 27.6, -13);
  root.add(bridgeTop);

  // Bridge Windows & Navigation Wings
  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.3, 4.5), glassMat);
  bridgeWin.position.set(0, 28.6, -20.2);
  root.add(bridgeWin);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(18.5, 1.4, 4.2), superMat);
  wings.position.set(0, 26.8, -18.8);
  root.add(wings);

  // SPY-style Octagonal Phased Array Panels
  [-6.8, 6.8].forEach((sx) => {
    const arrayPanel = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 8), radarFaceMat);
    arrayPanel.rotation.z = Math.PI / 2;
    arrayPanel.position.set(sx, 22.0, -16);
    root.add(arrayPanel);
  });

  // Primary Mast + Rotating Air-Search Radar
  const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.65, 17, 8), darkMat);
  mastPole.position.set(0, 39.2, -11);
  root.add(mastPole);

  const radarBar = new THREE.Group();
  radarBar.position.set(0, 47.4, -11);
  const dish = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.8, 1.3), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  radarBar.add(dish);
  root.add(radarBar);

  // Twin Angled Stealth Funnels + Aft Helo Hangar + Helipad
  const stack1 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 11.5, 13), superMat);
  stack1.position.set(0, 17.2, 12);
  root.add(stack1);

  const stackCap = new THREE.Mesh(new THREE.BoxGeometry(8.9, 1.8, 13.1), darkMat);
  stackCap.position.set(0, 23.2, 12);
  root.add(stackCap);

  const hangar = new THREE.Mesh(new THREE.BoxGeometry(13.5, 8.5, 18), superMat);
  hangar.position.set(0, 15.8, 25);
  root.add(hangar);

  const helipadRing = new THREE.Mesh(
    new THREE.RingGeometry(5.6, 6.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  helipadRing.rotation.x = -Math.PI / 2;
  helipadRing.position.set(0, 11.9, 43);
  root.add(helipadRing);

  // Forward 127mm Naval Gun Turret + VLS Missile Cells
  const turret = new THREE.Group();
  turret.position.set(0, 12.2, -45);
  const turretHousing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 6.8), darkMat);
  turretHousing.position.y = 1.9;
  turret.add(turretHousing);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 11.5, 8), darkMat);
  barrel.rotation.x = Math.PI / 2 - 0.2;
  barrel.position.set(0, 3.2, -6.2);
  turret.add(barrel);
  root.add(turret);

  const vlsDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.5, 12.5), darkMat);
  vlsDeck.position.set(0, 12.2, -33.5);
  root.add(vlsDeck);

  // Forward & Aft CIWS Close-In Defense Turrets
  [-24, 24].forEach((cz) => {
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 3.4, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
    dome.position.set(0, cz < 0 ? 25.5 : 21.6, cz);
    root.add(dome);
  });

  // Masthead Navigation Lights
  const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  redLight.position.set(-9.2, 27.5, -18.8);
  root.add(redLight);
  const greenLight = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  greenLight.position.set(9.2, 27.5, -18.8);
  root.add(greenLight);

  return { root, radarBar, turret };
}

/**
 * Builds an ultra-detailed Fleet Aircraft Carrier:
 * - Massive plated steel hull with sponsons, deck-edge aircraft elevators & red boot-top
 * - High-resolution procedural angled flight deck (catapults, arresting cables, foul lines, hull number)
 * - Jet Blast Deflectors (JBDs), armored starboard island tower with primary & secondary rotating radars
 * - 4 defensive CIWS/SAM sponsons and deck perimeter lighting
 */
export function createCarrierModel(maxAniso: number): ShipModelRig {
  const root = new THREE.Group();
  const hullTex = createNavalHullTexture(maxAniso);
  const deckTex = createCarrierDeckTexture(maxAniso);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hullTex.map,
    bumpMap: hullTex.bump,
    bumpScale: 0.09,
    roughness: 0.64,
    metalness: 0.32,
  });
  const deckTopMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: deckTex,
    roughness: 0.84,
    metalness: 0.12,
  });
  const deckSideMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.65, metalness: 0.35 });
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x5c6978, roughness: 0.55, metalness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b232c, roughness: 0.4, metalness: 0.68 });
  const redBootMat = new THREE.MeshStandardMaterial({ color: 0x7c1d1d, roughness: 0.68, metalness: 0.14 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1420, roughness: 0.12, metalness: 0.25, clearcoat: 1.0 });

  // Lower Armored Hull + Red Boot-Top
  const hull = new THREE.Mesh(new THREE.BoxGeometry(44, 16.5, 228), hullMat);
  hull.position.set(0, 8.2, 0);
  root.add(hull);

  const waterline = new THREE.Mesh(new THREE.BoxGeometry(44.8, 4.2, 229), redBootMat);
  waterline.position.set(0, 1.2, 0);
  root.add(waterline);

  // Tapered Carrier Bow
  const bowGeo = new THREE.ConeGeometry(31, 46, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateX(-Math.PI / 2);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.scale.set(1.0, 0.38, 1.0);
  bow.position.set(0, 8.2, -135);
  root.add(bow);

  // Broad Flight Deck with Textured Top Face
  const deckMaterials = [deckSideMat, deckSideMat, deckTopMat, deckSideMat, deckSideMat, deckSideMat];
  const deck = new THREE.Mesh(new THREE.BoxGeometry(62, 2.8, 254), deckMaterials);
  deck.position.set(-2, 17.5, 0);
  root.add(deck);

  // Deck-Edge Aircraft Elevators (Port & Starboard Sponsons)
  [
    [32, -45],
    [32, 62],
    [-35, 38],
  ].forEach(([ex, ez]) => {
    const elev = new THREE.Mesh(new THREE.BoxGeometry(10, 1.6, 26), deckSideMat);
    elev.position.set(ex, 16.8, ez);
    root.add(elev);
  });

  // Raised Jet Blast Deflectors (JBDs) behind bow catapults
  [
    [-12, -26],
    [6, -22],
  ].forEach(([jx, jz]) => {
    const jbd = new THREE.Mesh(new THREE.BoxGeometry(8, 2.8, 1.2), darkMat);
    jbd.position.set(jx, 19.6, jz);
    jbd.rotation.x = -0.52;
    root.add(jbd);
  });

  // Starboard Armored Island Control Tower
  const islandBase = new THREE.Mesh(new THREE.BoxGeometry(13.5, 24, 46), islandMat);
  islandBase.position.set(22.5, 30.5, 14);
  root.add(islandBase);

  const islandUpper = new THREE.Mesh(new THREE.BoxGeometry(11.5, 11, 28), islandMat);
  islandUpper.position.set(22.5, 45.5, 10);
  root.add(islandUpper);

  // Primary Flight Control ("Pri-Fly") & Navigation Bridges
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(14.6, 4.2, 20), glassMat);
  bridge.position.set(22.5, 39.0, 6);
  root.add(bridge);

  const priFly = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.2, 12), glassMat);
  priFly.position.set(22.5, 46.5, 2);
  root.add(priFly);

  // Main Radar Mast + Rotating Long-Range Air Search Dish
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, 22, 10), darkMat);
  mast.position.set(22.5, 59, 12);
  root.add(mast);

  const radarBar = new THREE.Group();
  radarBar.position.set(22.5, 69.5, 12);
  const dish = new THREE.Mesh(new THREE.BoxGeometry(16.5, 2.6, 1.6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  radarBar.add(dish);
  root.add(radarBar);

  // Aft Secondary Fire-Control Radar Mast
  const secMast = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.4, 14, 8), darkMat);
  secMast.position.set(22.5, 49, 28);
  root.add(secMast);

  const secRadar = new THREE.Group();
  secRadar.position.set(22.5, 56.2, 28);
  const secDish = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.6, 1.2), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
  secRadar.add(secDish);
  root.add(secRadar);

  // 4 Defensive CIWS & Sea-Sparrow Sponsons
  [
    [-33, -92],
    [-33, 92],
    [30, -92],
    [30, 92],
  ].forEach(([tx, tz]) => {
    const sponson = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.8, 12), deckSideMat);
    sponson.position.set(tx, 15.8, tz);
    root.add(sponson);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 4.2, 10), darkMat);
    pod.position.set(tx, 19.6, tz);
    root.add(pod);
  });

  // Runway Edge Deck Beacons
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let z = -105; z <= 105; z += 42) {
    const bL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), beaconMat);
    bL.position.set(-32, 19.1, z);
    root.add(bL);
    const bR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), beaconMat);
    bR.position.set(28, 19.1, z);
    root.add(bR);
  }

  return { root, radarBar, secRadar };
}
