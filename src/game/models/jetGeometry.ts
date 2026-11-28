import * as THREE from 'three';
import {
  createAfterburnerFlameTexture,
  createJetContactShadowTexture,
  createShockDiamondTexture,
} from '../textures';
import type { JetMaterialSet } from './playableJets';

export type FuselageCrossSectionProfile =
  | 'round'
  | 'chine'
  | 'twin_tunnel'
  | 'flat_belly'
  | 'box_shoulder';

export interface FuselageStation {
  /** Longitudinal position along aircraft Z-axis (-Z = nose, +Z = tail) */
  z: number;
  /** Half-width in X */
  rx: number;
  /** Upper height above yCenter */
  ryTop: number;
  /** Lower depth below yCenter */
  ryBot: number;
  /** Centerline Y offset (allows realistic Flanker/Viper drooping nose) */
  yCenter?: number;
  /** Cross-section aerodynamic profile */
  profile?: FuselageCrossSectionProfile;
  /** Controls dorsal spine ridge fullness (0..1) */
  spineRidge?: number;
  /** Controls ventral twin-engine tunnel separation (0..1) */
  tunnelDepth?: number;
}

/**
 * Evaluates a point on a realistic aerospace fuselage cross-section at angle theta in [0, 2*PI).
 * theta = 0 is starboard (+X), PI/2 is dorsal (+Y), PI is port (-X), 3PI/2 is ventral (-Y).
 */
function sampleCrossSection(
  st: FuselageStation,
  theta: number
): [number, number] {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const absC = Math.abs(c);
  const absS = Math.abs(s);
  const signC = c >= 0 ? 1 : -1;
  const signS = s >= 0 ? 1 : -1;
  const yCenter = st.yCenter ?? 0;
  const profile = st.profile ?? 'round';

  let x = c * st.rx;
  let y = (s >= 0 ? s * st.ryTop : s * st.ryBot);

  if (profile === 'chine') {
    // 5th-gen stealth chined lifting-body cross-section (F-22, F-35, Su-57, J-20, KAAN):
    // Sharp radar-deflecting lateral chine knife-edge at theta = 0 and PI, faceted upper/lower slopes
    const expX = 0.82;
    const expY = s >= 0 ? 1.18 : 1.38;
    x = signC * Math.pow(absC, expX) * st.rx;
    const ry = s >= 0 ? st.ryTop : st.ryBot;
    y = signS * Math.pow(absS, expY) * ry;
    // Slight dorsal flat facet
    if (s > 0.72) {
      y *= 1.0 - (s - 0.72) * 0.14;
    }
  } else if (profile === 'twin_tunnel') {
    // Blended twin-engine lifting-body (Su-30, Su-35, MiG-35, Su-27):
    // Twin sculpted engine humps flanking a recessed centerline dorsal/ventral trough
    const expX = 0.88;
    x = signC * Math.pow(absC, expX) * st.rx;
    const ry = s >= 0 ? st.ryTop : st.ryBot;
    const hump = Math.sin(absC * Math.PI); // peaks at mid-outboard engine nacelle position
    const tunnel = st.tunnelDepth ?? 0.38;
    if (s >= 0) {
      // Smooth upper deck with optional dorsal avionics spine
      const spine = (st.spineRidge ?? 0.25) * Math.pow(Math.max(0, s), 3);
      y = Math.pow(absS, 0.82) * ry * (1.0 - tunnel * 0.22 * (1 - hump)) + spine * ry * 0.35;
    } else {
      // Twin engine nacelle troughs on underside with flat central weapons tunnel
      y = -Math.pow(absS, 0.78) * ry * (0.72 + hump * 0.36 - tunnel * 0.24 * (1 - hump));
    }
  } else if (profile === 'flat_belly') {
    // Classic supersonic single-engine/delta blended fuselage (F-16, Rafale, Typhoon, Gripen, Tejas, J-10)
    const ry = s >= 0 ? st.ryTop : st.ryBot;
    if (s >= 0) {
      const spine = (st.spineRidge ?? 0.18) * Math.pow(absS, 4);
      x = signC * Math.pow(absC, 0.92) * st.rx;
      y = Math.pow(absS, 0.92) * ry + spine * ry * 0.28;
    } else {
      // Flattened streamlined belly for intake/weapons fairing
      x = signC * Math.pow(absC, 0.72) * st.rx;
      y = -Math.pow(absS, 0.62) * ry;
    }
  } else if (profile === 'box_shoulder') {
    // Iconic F-15EX / F-15 broad shoulder superellipse hull (crisp rounded rectangular cross-section)
    const ry = s >= 0 ? st.ryTop : st.ryBot;
    const n = 0.56;
    x = signC * Math.pow(absC, n) * st.rx;
    y = signS * Math.pow(absS, n) * ry;
  } else {
    // Smooth elliptical ogive (radomes, A-10 armored nose, tailcones)
    if (s >= 0 && st.spineRidge) {
      y += st.spineRidge * Math.pow(s, 3) * st.ryTop * 0.25;
    }
  }

  return [x, yCenter + y];
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Subdivides coarse fuselage stations with smooth Hermite/cosine interpolation
 * so nose-to-tail curvature has zero hard longitudinal creases.
 */
function smoothSubdivideStations(stations: FuselageStation[], subSteps: number): FuselageStation[] {
  if (subSteps <= 1 || stations.length < 3) return stations;
  const out: FuselageStation[] = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    out.push(a);
    for (let s = 1; s < subSteps; s++) {
      const t = s / subSteps;
      // Smoothstep eases curvature nicely while avoiding Catmull-Rom overshoot near nose tips
      const st = t * t * (3 - 2 * t);
      out.push({
        z: lerpNum(a.z, b.z, t),
        rx: lerpNum(a.rx, b.rx, st),
        ryTop: lerpNum(a.ryTop, b.ryTop, st),
        ryBot: lerpNum(a.ryBot, b.ryBot, st),
        yCenter: lerpNum(a.yCenter ?? 0, b.yCenter ?? 0, st),
        profile: t < 0.5 ? a.profile : b.profile,
        spineRidge: lerpNum(a.spineRidge ?? 0, b.spineRidge ?? 0, st),
        tunnelDepth: lerpNum(a.tunnelDepth ?? 0, b.tunnelDepth ?? 0, st),
      });
    }
  }
  out.push(stations[stations.length - 1]);
  return out;
}

/**
 * Generates a smooth, continuous, multi-station lofted 3D fuselage BufferGeometry.
 * Eliminates boxy primitives and produces sleek real-world aerodynamic curvature
 * with clean distortion-free [0, 1] UVs so military liveries and national flags wrap crisply.
 */
export function createLoftedFuselage(
  rawStations: FuselageStation[],
  radialSegs = 32
): THREE.BufferGeometry {
  const stations = smoothSubdivideStations(rawStations, radialSegs >= 22 ? 2 : 1);
  const rings = stations.length;
  const cols = radialSegs + 1;
  const vertexCount = rings * cols;

  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  const zMin = stations[0].z;
  const zMax = stations[rings - 1].z;
  const zSpan = Math.max(0.001, zMax - zMin);

  let pIdx = 0;
  let uvIdx = 0;
  for (let r = 0; r < rings; r++) {
    const st = stations[r];
    const v = (st.z - zMin) / zSpan;
    for (let c = 0; c <= radialSegs; c++) {
      // Map u so u=0.5 sits cleanly along the dorsal spine (theta = PI/2),
      // ensuring symmetrical flag emblems & stripes center cleanly down the aircraft back!
      const frac = c / radialSegs;
      const theta = -Math.PI / 2 + frac * Math.PI * 2;
      const [x, y] = sampleCrossSection(st, theta);
      positions[pIdx++] = x;
      positions[pIdx++] = y;
      positions[pIdx++] = st.z;

      uvs[uvIdx++] = frac;
      uvs[uvIdx++] = 1.0 - v;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < rings - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      // Outward-facing counter-clockwise winding: (b - a) x (d - a) points radially outward
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export interface AirfoilSpanSection {
  /** Spanwise distance from centerline (X >= 0 for starboard wing, Y >= 0 for vertical tail) */
  span: number;
  /** Leading edge Z coordinate (more negative = further forward) */
  leadZ: number;
  /** Trailing edge Z coordinate (more positive = further aft) */
  trailZ: number;
  /** Maximum airfoil thickness at this span station */
  thickness: number;
  /** Vertical offset (for wing dihedral / anhedral / droop) */
  yOffset?: number;
  /** Camber fraction (0 = symmetric supersonic airfoil, 0.18 = A-10 high-lift cambered wing) */
  camber?: number;
}

/**
 * Evaluates a realistic streamlined supersonic/subsonic airfoil half-thickness & camber at chord t in [0, 1].
 * Peaks smoothly around 32% chord with a clean rounded/sharp aerodynamic nose and razor trailing edge.
 */
function evalAirfoilProfile(t: number, maxThickness: number, camber = 0): [number, number] {
  // NACA-inspired smooth aerodynamic thickness distribution
  const tc = Math.max(0, Math.min(1, t));
  const halfT =
    maxThickness *
    0.5 *
    (2.45 * Math.sqrt(tc) - 1.12 * tc - 1.38 * tc * tc + 0.1 * tc * tc * tc);
  const clampedHalfT = Math.max(0.004, halfT);
  const camY = camber * maxThickness * Math.sin(tc * Math.PI);
  return [camY + clampedHalfT, camY - clampedHalfT];
}

/**
 * Generates a genuine 3D aerodynamic airfoil wing, LERX strake, canard, or horizontal stabilator.
 * Supports multi-station planforms (compound deltas, clipped stealth diamonds, blended LERX, drooped A-10 tips),
 * true root-to-tip airfoil tapering, clean outward normals on both starboard and mirrored port halves,
 * and normalized [0, 1] planar UVs for distortion-free skin/flag rendering.
 */
export function createAirfoilWing(
  sections: AirfoilSpanSection[],
  options: { mirrorX?: boolean; chordSegs?: number; flipSign?: boolean } = {}
): THREE.BufferGeometry {
  const chordSegs = options.chordSegs ?? 10;
  const mirrorX = Boolean(options.mirrorX);
  const xSign = mirrorX ? -1 : 1;

  // Profile loop around airfoil: leading edge (0) -> upper surface -> trailing edge (1) -> lower surface -> leading edge
  const loopSteps = chordSegs * 2;
  const cols = loopSteps + 1;
  const rows = sections.length;

  let minSpan = Infinity;
  let maxSpan = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of sections) {
    minSpan = Math.min(minSpan, s.span);
    maxSpan = Math.max(maxSpan, s.span);
    minZ = Math.min(minZ, s.leadZ, s.trailZ);
    maxZ = Math.max(maxZ, s.leadZ, s.trailZ);
  }
  const spanRange = Math.max(0.001, maxSpan - minSpan);
  const zRange = Math.max(0.001, maxZ - minZ);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const sec = sections[r];
    const chord = Math.max(0.05, sec.trailZ - sec.leadZ);
    const yBase = sec.yOffset ?? 0;
    const camber = sec.camber ?? 0;

    for (let c = 0; c <= loopSteps; c++) {
      let t: number;
      let isUpper: boolean;
      if (c <= chordSegs) {
        // Cosine spacing gives smoother leading-edge curvature
        const f = c / chordSegs;
        t = 0.5 * (1 - Math.cos(f * Math.PI));
        isUpper = true;
      } else {
        const f = (c - chordSegs) / chordSegs;
        t = 0.5 * (1 + Math.cos(f * Math.PI));
        isUpper = false;
      }
      const [yUp, yDn] = evalAirfoilProfile(t, sec.thickness, camber);
      const y = yBase + (isUpper ? yUp : yDn);
      const z = sec.leadZ + t * chord;
      const x = xSign * sec.span;

      positions.push(x, y, z);
      const uNorm = (sec.span - minSpan) / spanRange;
      uvs.push(mirrorX ? 1.0 - uNorm : uNorm, 1.0 - (z - minZ) / zRange);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < loopSteps; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      if (mirrorX) {
        indices.push(a, d, b);
        indices.push(b, d, e);
      } else {
        indices.push(a, b, d);
        indices.push(b, e, d);
      }
    }
  }

  // Close the wingtip cleanly with a sculpted tip cap
  const tipRowStart = (rows - 1) * cols;
  const tipSec = sections[rows - 1];
  const tipCenterIdx = positions.length / 3;
  const tipCenterZ = (tipSec.leadZ + tipSec.trailZ) * 0.5;
  positions.push(xSign * tipSec.span, tipSec.yOffset ?? 0, tipCenterZ);
  uvs.push(mirrorX ? 0 : 1, 1.0 - (tipCenterZ - minZ) / zRange);
  for (let c = 0; c < loopSteps; c++) {
    const a = tipRowStart + c;
    const b = a + 1;
    if (mirrorX) {
      indices.push(tipCenterIdx, b, a);
    } else {
      indices.push(tipCenterIdx, a, b);
    }
  }

  // Close the wing root cleanly
  const rootSec = sections[0];
  const rootCenterIdx = positions.length / 3;
  const rootCenterZ = (rootSec.leadZ + rootSec.trailZ) * 0.5;
  positions.push(xSign * rootSec.span, rootSec.yOffset ?? 0, rootCenterZ);
  uvs.push(mirrorX ? 1 : 0, 1.0 - (rootCenterZ - minZ) / zRange);
  for (let c = 0; c < loopSteps; c++) {
    const a = c;
    const b = c + 1;
    if (mirrorX) {
      indices.push(rootCenterIdx, a, b);
    } else {
      indices.push(rootCenterIdx, b, a);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a genuine 3D symmetrical airfoil vertical stabilizer / tailfin / ventral strake.
 * Spans upward along +Y (or downward if negative span values are supplied), swept cleanly along +Z.
 */
export function createVerticalTailAirfoil(
  sections: AirfoilSpanSection[],
  chordSegs = 8
): THREE.BufferGeometry {
  // Reuse the airfoil wing generator on +X then rotate +90deg around Z so +X -> +Y and +Y -> -X
  const geo = createAirfoilWing(sections, { mirrorX: false, chordSegs });
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export interface CanopyConfig {
  /** Center Z of the canopy opening */
  z: number;
  /** Base Y where the canopy sill meets the upper fuselage */
  y: number;
  /** Total glass length front-to-back */
  length: number;
  /** Half-width at widest point */
  width: number;
  /** Peak dome height above base Y */
  height: number;
  /** Tandem two-seat (Su-30MKI, F-15EX) vs single-seat */
  tandem?: boolean;
  /** Frameless bubble stealth canopy (F-22, F-16, Rafale) vs framed windscreen/bow arches */
  frameless?: boolean;
  /** Light allocation skipped for AI jets */
  isAI?: boolean;
  isNight?: boolean;
}

/**
 * Builds a smooth teardrop sculpted fighter canopy with metallic canopy sill,
 * windscreen bow arch, HUD combiner, illuminated MFD console, and detailed ejection seat(s) & pilot(s).
 */
export function buildSculptedCanopy(
  root: THREE.Group,
  mats: JetMaterialSet,
  cfg: CanopyConfig
): THREE.PointLight | undefined {
  const halfLen = cfg.length * 0.5;
  const peakH = cfg.height * 1.12;
  const glassStations: FuselageStation[] = [
    { z: cfg.z - halfLen, rx: 0.04, ryTop: 0.03, ryBot: 0.02, yCenter: cfg.y - 0.06, profile: 'round' },
    { z: cfg.z - halfLen * 0.68, rx: cfg.width * 0.72, ryTop: peakH * 0.72, ryBot: 0.08, yCenter: cfg.y - 0.02, profile: 'round' },
    { z: cfg.z - halfLen * 0.24, rx: cfg.width * 0.98, ryTop: peakH * 1.0, ryBot: 0.12, yCenter: cfg.y, profile: 'round' },
    { z: cfg.z + halfLen * 0.22, rx: cfg.width * 0.95, ryTop: peakH * 0.95, ryBot: 0.12, yCenter: cfg.y, profile: 'round' },
    { z: cfg.z + halfLen * 0.66, rx: cfg.width * 0.64, ryTop: peakH * 0.56, ryBot: 0.08, yCenter: cfg.y - 0.02, profile: 'round' },
    { z: cfg.z + halfLen, rx: 0.16, ryTop: 0.14, ryBot: 0.04, yCenter: cfg.y - 0.05, profile: 'round' },
  ];

  // Outer optical glass canopy shell
  const glassGeo = createLoftedFuselage(glassStations, 28);
  const glass = new THREE.Mesh(glassGeo, mats.canopyMat);
  glass.renderOrder = 3;
  root.add(glass);

  // Dark metallic canopy sill skirt wrapping the glass-to-fuselage seam
  const sillStations: FuselageStation[] = glassStations.map((st, idx) => ({
    ...st,
    rx: st.rx + (idx === 0 || idx === glassStations.length - 1 ? 0.02 : 0.055),
    ryTop: Math.min(0.11, st.ryTop * 0.2),
    ryBot: 0.18,
    yCenter: (st.yCenter ?? cfg.y) - 0.02,
  }));
  const sill = new THREE.Mesh(createLoftedFuselage(sillStations, 18), mats.darkCarbonMat);
  root.add(sill);

  // Contour-fitted metallic canopy bow arch(es) hugging the exact glass profile at bz
  if (!cfg.frameless) {
    const sampleGlassAtZ = (zTarget: number): { rx: number; ryTop: number; yC: number } => {
      for (let i = 0; i < glassStations.length - 1; i++) {
        const a = glassStations[i];
        const b = glassStations[i + 1];
        if (zTarget >= a.z && zTarget <= b.z) {
          const t = (zTarget - a.z) / Math.max(0.001, b.z - a.z);
          const st = t * t * (3 - 2 * t);
          return {
            rx: lerpNum(a.rx, b.rx, st),
            ryTop: lerpNum(a.ryTop, b.ryTop, st),
            yC: lerpNum(a.yCenter ?? cfg.y, b.yCenter ?? cfg.y, st),
          };
        }
      }
      return { rx: cfg.width * 0.9, ryTop: peakH * 0.85, yC: cfg.y };
    };

    const bowPositions = cfg.tandem
      ? [cfg.z - halfLen * 0.42, cfg.z + halfLen * 0.06]
      : [cfg.z - halfLen * 0.42];
    for (const bz of bowPositions) {
      const sample = sampleGlassAtZ(bz);
      const bowR = Math.max(0.12, sample.rx + 0.008);
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(bowR, 0.022, 8, 22, Math.PI),
        mats.darkCarbonMat
      );
      bow.position.set(0, sample.yC, bz);
      bow.scale.set(1.0, (sample.ryTop + 0.008) / bowR, 1.0);
      root.add(bow);
    }
  }

  // Recessed cockpit interior tub
  const tub = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.width * 1.44, 0.34, cfg.length * 0.7),
    mats.darkCarbonMat
  );
  tub.position.set(0, cfg.y - 0.14, cfg.z);
  root.add(tub);

  // Glare shield & holographic HUD combiner
  const glareShield = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.width * 0.9, 0.15, 0.58),
    mats.darkCarbonMat
  );
  glareShield.position.set(0, cfg.y + 0.06, cfg.z - halfLen * 0.54);
  root.add(glareShield);

  const hudMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: cfg.isNight ? 0.62 : 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.22), hudMat);
  hud.position.set(0, cfg.y + 0.2, cfg.z - halfLen * 0.5);
  hud.rotation.x = -0.35;
  root.add(hud);

  const mfdGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(cfg.width * 0.82, 0.18),
    new THREE.MeshBasicMaterial({
      color: cfg.isNight ? 0x38f2b8 : 0x22c55e,
      transparent: true,
      opacity: cfg.isNight ? 0.92 : 0.42,
      side: THREE.DoubleSide,
    })
  );
  mfdGlow.position.set(0, cfg.y + 0.05, cfg.z - halfLen * 0.38);
  mfdGlow.rotation.x = -0.5;
  root.add(mfdGlow);

  // Detailed Ejection Seat(s) + Flight-Suited Pilot(s) tucked cleanly inside canopy glass headroom
  const seatZPositions = cfg.tandem
    ? [cfg.z - halfLen * 0.2, cfg.z + halfLen * 0.26]
    : [cfg.z - halfLen * 0.02];

  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.28, metalness: 0.25 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x090e16, roughness: 0.06, metalness: 0.94 });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, metalness: 0.05 });

  seatZPositions.forEach((sz, idx) => {
    const sy = cfg.y - 0.05 + (idx === 1 ? 0.05 : 0.0);
    // Ejection seat backrest + headrest cleanly inside bubble
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.12), mats.darkCarbonMat);
    seatBack.position.set(0, sy + 0.16, sz + 0.2);
    seatBack.rotation.x = -0.22;
    root.add(seatBack);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.12), mats.darkCarbonMat);
    headrest.position.set(0, sy + 0.39, sz + 0.24);
    root.add(headrest);

    // Pilot shoulders + helmet + dark sun visor
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.2), suitMat);
    shoulders.position.set(0, sy + 0.12, sz + 0.04);
    root.add(shoulders);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), helmetMat);
    helmet.position.set(0, sy + 0.3, sz + 0.04);
    root.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 10, 8, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.28, Math.PI * 0.36),
      visorMat
    );
    visor.position.set(0, sy + 0.3, sz - 0.02);
    visor.rotation.y = Math.PI;
    root.add(visor);
  });

  if (cfg.isAI) return undefined;

  const cockpitLight = new THREE.PointLight(0x34d399, cfg.isNight ? 1.85 : 0.25, 4.5);
  cockpitLight.position.set(0, cfg.y + 0.35, cfg.z - halfLen * 0.25);
  root.add(cockpitLight);
  return cockpitLight;
}

export type IntakeStyle =
  | 'wedge_underslung'
  | 'caret_stealth'
  | 'dsi_bump'
  | 'box_ramp'
  | 'chin_scoop'
  | 'chin_split'
  | 'cheek_kidney';

export interface IntakeConfig {
  style: IntakeStyle;
  /** Lateral X offset (0 for single chin intakes; >0 for twin symmetric intakes — builder adds both sides!) */
  x: number;
  y: number;
  /** Z position of the forward intake lip */
  frontZ: number;
  /** Length of the fairing duct running aft into the fuselage */
  length: number;
  width: number;
  height: number;
  /** Outward tilt angle in Z (for caret stealth intakes) */
  cantZ?: number;
}

/**
 * Builds sculpted supersonic jet engine air intakes with angled splitter lips,
 * recessed dark intake cavities, compression ramps/bumps, and smooth aft fairing tapers.
 */
export function buildSculptedIntakes(
  root: THREE.Group,
  mats: JetMaterialSet,
  cfg: IntakeConfig
): void {
  const isSingle = cfg.style === 'chin_scoop' || cfg.style === 'chin_split';
  const sides = isSingle ? [0] : [-1, 1];

  const darkCavityMat = new THREE.MeshStandardMaterial({
    color: 0x070a0f,
    roughness: 0.92,
    metalness: 0.2,
  });

  for (const side of sides) {
    const g = new THREE.Group();
    g.position.set(side * cfg.x, cfg.y, cfg.frontZ);

    const w = cfg.width;
    const h = cfg.height;
    const len = cfg.length;

    if (cfg.style === 'chin_scoop') {
      // Iconic F-16 smiling curved ventral chin scoop + boundary layer diverter
      const scoopStations: FuselageStation[] = [
        { z: 0.0, rx: w * 0.52, ryTop: h * 0.42, ryBot: h * 0.56, yCenter: 0, profile: 'flat_belly' },
        { z: len * 0.28, rx: w * 0.56, ryTop: h * 0.46, ryBot: h * 0.58, yCenter: 0.02, profile: 'flat_belly' },
        { z: len * 0.72, rx: w * 0.5, ryTop: h * 0.44, ryBot: h * 0.48, yCenter: 0.08, profile: 'round' },
        { z: len, rx: w * 0.34, ryTop: h * 0.3, ryBot: h * 0.3, yCenter: 0.16, profile: 'round' },
      ];
      const cowl = new THREE.Mesh(createLoftedFuselage(scoopStations, 18), mats.bellyMat);
      g.add(cowl);

      // Recessed dark smiling intake mouth
      const mouthGeo = createLoftedFuselage(
        [
          { z: -0.04, rx: w * 0.44, ryTop: h * 0.32, ryBot: h * 0.44, yCenter: -0.02, profile: 'flat_belly' },
          { z: 0.55, rx: w * 0.38, ryTop: h * 0.28, ryBot: h * 0.36, yCenter: -0.02, profile: 'round' },
        ],
        14
      );
      g.add(new THREE.Mesh(mouthGeo, darkCavityMat));

      // Boundary-layer diverter strut connecting scoop roof to fuselage belly
      const diverter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, h * 0.38, 0.75), mats.darkCarbonMat);
      diverter.position.set(0, h * 0.46, 0.35);
      g.add(diverter);
    } else if (cfg.style === 'chin_split') {
      // Iconic Eurofighter Typhoon twin-duct rectangular chin intake with central splitter vane
      const ductStations: FuselageStation[] = [
        { z: 0.0, rx: w * 0.52, ryTop: h * 0.45, ryBot: h * 0.52, yCenter: 0, profile: 'box_shoulder' },
        { z: len * 0.4, rx: w * 0.56, ryTop: h * 0.48, ryBot: h * 0.54, yCenter: 0.04, profile: 'box_shoulder' },
        { z: len, rx: w * 0.4, ryTop: h * 0.36, ryBot: h * 0.38, yCenter: 0.15, profile: 'round' },
      ];
      g.add(new THREE.Mesh(createLoftedFuselage(ductStations, 16), mats.bellyMat));

      // Twin dark intake mouths flanking central splitter plate
      [-w * 0.23, w * 0.23].forEach((mx) => {
        const mouth = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, h * 0.72, 0.24), darkCavityMat);
        mouth.position.set(mx, -0.02, 0.02);
        mouth.rotation.x = 0.22;
        g.add(mouth);
      });
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.08, h * 0.85, 0.9), mats.accentMat);
      splitter.position.set(0, 0, 0.28);
      g.add(splitter);
    } else {
      // Twin side/underslung intakes: lofted aerodynamic duct body fairing seamlessly aft
      const profile: FuselageCrossSectionProfile =
        cfg.style === 'caret_stealth' || cfg.style === 'box_ramp'
          ? 'box_shoulder'
          : cfg.style === 'cheek_kidney'
            ? 'round'
            : 'flat_belly';

      const ductStations: FuselageStation[] = [
        { z: 0.0, rx: w * 0.48, ryTop: h * 0.48, ryBot: h * 0.48, profile },
        { z: len * 0.22, rx: w * 0.54, ryTop: h * 0.52, ryBot: h * 0.52, profile },
        { z: len * 0.68, rx: w * 0.5, ryTop: h * 0.48, ryBot: h * 0.46, profile: 'round' },
        { z: len, rx: w * 0.24, ryTop: h * 0.24, ryBot: h * 0.24, profile: 'round' },
      ];
      const ductMat = cfg.style === 'wedge_underslung' ? mats.bellyMat : mats.bodyMat;
      const duct = new THREE.Mesh(createLoftedFuselage(ductStations, 14), ductMat);
      g.add(duct);

      // Forward swept supersonic upper cowl lip overhang
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.96, 0.08, 0.62),
        mats.accentMat
      );
      lip.position.set(0, h * 0.46, -0.18);
      lip.rotation.x = cfg.style === 'box_ramp' ? 0.2 : 0.14;
      g.add(lip);

      // Deep dark intake throat cavity
      const mouth = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.82, h * 0.76, 0.28),
        darkCavityMat
      );
      mouth.position.set(0, -0.02, 0.02);
      mouth.rotation.x = cfg.style === 'box_ramp' ? 0.26 : 0.18;
      g.add(mouth);

      // DSI compression bump bulge on inboard cheek (F-35, J-20, J-10, JF-17)
      if (cfg.style === 'dsi_bump') {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(h * 0.38, 12, 10), mats.bodyMat);
        bump.scale.set(0.65, 0.82, 1.85);
        bump.position.set(-side * w * 0.34, 0, -0.08);
        g.add(bump);
      }

      // Cant angle for caret stealth intakes (F-22, KAAN)
      if (cfg.cantZ) {
        g.rotation.z = side * cfg.cantZ;
      }
    }

    root.add(g);
  }
}

export type NozzleStyle = 'feathered' | 'stealth_serrated' | 'f22_2d_tvc' | 'turbofan_a10';

export interface NozzleConfig {
  style: NozzleStyle;
  /** Lateral X spread (0 for single engine, >0 for twin engines) */
  spreadX: number;
  y: number;
  /** Z position where the aft titanium shroud meets the nozzle pivot */
  z: number;
  outerRadius: number;
  plumeLength: number;
  afterburnerColor: number;
  afterburnerCore: number;
  hasAfterburner: boolean;
  isAI?: boolean;
}

/**
 * Builds a volumetric, soft-textured supersonic afterburner plume with glowing Mach shock diamonds.
 * Replaces harsh solid cones with smooth crossed radial plasma sheets + soft glowing core + Mach rings.
 */
export function createVolumetricAfterburnerPlume(
  outerColor: number,
  innerColor: number,
  radius: number,
  length: number,
  hasAfterburner: boolean,
  isAI = false
): THREE.Group {
  const abGroup = new THREE.Group();
  const flameTex = createAfterburnerFlameTexture();
  const shockTex = createShockDiamondTexture();

  // Outer volumetric plasma sheath: 3 crossed soft-textured longitudinal planes (looks round from ALL angles!)
  const outerMat = new THREE.MeshBasicMaterial({
    color: outerColor,
    map: flameTex,
    transparent: true,
    opacity: hasAfterburner ? 0.78 : 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const planeCount = isAI ? 2 : 3;
  const outerGeo = new THREE.PlaneGeometry(radius * 2.55, length);
  outerGeo.rotateX(-Math.PI / 2);
  outerGeo.translate(0, 0, length * 0.5);

  for (let i = 0; i < planeCount; i++) {
    const sheet = new THREE.Mesh(outerGeo, outerMat);
    sheet.rotation.z = (i / planeCount) * Math.PI;
    abGroup.add(sheet);
  }

  // Hot white-amber/cyan inner plasma core
  const innerMat = new THREE.MeshBasicMaterial({
    color: innerColor,
    map: flameTex,
    transparent: true,
    opacity: hasAfterburner ? 0.92 : 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerGeo = new THREE.PlaneGeometry(radius * 1.45, length * 0.72);
  innerGeo.rotateX(-Math.PI / 2);
  innerGeo.translate(0, 0, length * 0.36);

  for (let i = 0; i < 2; i++) {
    const coreSheet = new THREE.Mesh(innerGeo, innerMat);
    coreSheet.rotation.z = (i / 2) * Math.PI + Math.PI / 4;
    abGroup.add(coreSheet);
  }

  // Bright Mach Shock-Diamond glowing rings spaced along the exhaust jet
  if (hasAfterburner) {
    const diamondCount = isAI ? 2 : 4;
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xffefd0,
      map: shockTex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let d = 0; d < diamondCount; d++) {
      const s = radius * (1.25 - d * 0.22);
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(s, s), shockMat);
      disc.position.z = length * (0.14 + d * 0.19);
      abGroup.add(disc);
    }
  }

  return abGroup;
}

/**
 * Builds high-detail aerospace engine exhausts with heat-tinted bare titanium shrouds,
 * multi-petal overlapping "turkey-feather" nozzles (or serrated stealth / 2D F-22 TVC paddles),
 * glowing internal turbine burner rings, and volumetric soft-edged afterburners.
 */
export function buildEngineNozzles(
  root: THREE.Group,
  mats: JetMaterialSet,
  cfg: NozzleConfig
): { nozzles: THREE.Group[]; burners: THREE.Group[] } {
  const nozzles: THREE.Group[] = [];
  const burners: THREE.Group[] = [];
  const xs = cfg.spreadX > 0.01 ? [-cfg.spreadX, cfg.spreadX] : [0];

  const heatTintMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b5362,
    roughness: 0.24,
    metalness: 0.92,
    clearcoat: 0.32,
    envMapIntensity: 1.5,
  });

  const burnerGlowMat = new THREE.MeshBasicMaterial({
    color: cfg.hasAfterburner ? 0xff9a38 : 0x3b281c,
    side: THREE.DoubleSide,
  });

  for (const sx of xs) {
    // Bare titanium aft engine shroud collar fairing into fuselage
    if (cfg.style === 'f22_2d_tvc') {
      // Iconic F-22 rectangular stealth shroud + upper/lower articulated 2D TVC wedge paddles
      const shroud = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.outerRadius * 2.15, cfg.outerRadius * 1.18, 1.95),
        heatTintMat
      );
      shroud.position.set(sx, cfg.y, cfg.z - 0.85);
      root.add(shroud);

      // Metallic heat-shield cheek fairings beside the 2D nozzle
      [-1, 1].forEach((side) => {
        const cheek = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, cfg.outerRadius * 1.05, 1.35),
          mats.titaniumMat
        );
        cheek.position.set(sx + side * cfg.outerRadius * 1.04, cfg.y, cfg.z + 0.35);
        root.add(cheek);
      });

      const nozzleGroup = new THREE.Group();
      nozzleGroup.position.set(sx, cfg.y, cfg.z);

      const topWedge = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.outerRadius * 1.92, 0.14, 1.25),
        mats.darkCarbonMat
      );
      topWedge.position.set(0, cfg.outerRadius * 0.42, 0.48);
      topWedge.rotation.x = -0.14;
      nozzleGroup.add(topWedge);

      const botWedge = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.outerRadius * 1.92, 0.14, 1.25),
        mats.darkCarbonMat
      );
      botWedge.position.set(0, -cfg.outerRadius * 0.42, 0.48);
      botWedge.rotation.x = 0.14;
      nozzleGroup.add(botWedge);

      const glowSlit = new THREE.Mesh(
        new THREE.PlaneGeometry(cfg.outerRadius * 1.65, cfg.outerRadius * 0.56),
        burnerGlowMat
      );
      glowSlit.position.z = 0.55;
      nozzleGroup.add(glowSlit);

      const abGroup = createVolumetricAfterburnerPlume(
        cfg.afterburnerColor,
        cfg.afterburnerCore,
        cfg.outerRadius * 0.72,
        cfg.plumeLength,
        cfg.hasAfterburner,
        cfg.isAI
      );
      abGroup.scale.set(1.25, 0.68, 1.0);
      abGroup.position.z = 0.92;
      nozzleGroup.add(abGroup);

      root.add(nozzleGroup);
      nozzles.push(nozzleGroup);
      burners.push(abGroup);
      continue;
    }

    // Cylindrical/tapered bare titanium aft collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.outerRadius * 1.02, cfg.outerRadius * 1.12, 1.6, cfg.isAI ? 12 : 18),
      heatTintMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(sx, cfg.y, cfg.z - 0.65);
    root.add(collar);

    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(sx, cfg.y, cfg.z);

    // Tapered dark inner exhaust duct wall
    const innerLiner = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.outerRadius * 0.74, cfg.outerRadius * 0.88, 1.18, cfg.isAI ? 12 : 16, 1, true),
      mats.darkCarbonMat
    );
    innerLiner.rotation.x = Math.PI / 2;
    innerLiner.position.z = 0.52;
    nozzleGroup.add(innerLiner);

    // Individual radial convergent-divergent "turkey-feather" petals or sawtooth stealth chevrons!
    const petalCount = cfg.isAI ? 8 : cfg.style === 'stealth_serrated' ? 10 : 14;
    const petalLen = cfg.style === 'stealth_serrated' ? 1.24 : 1.15;
    const petalW = ((Math.PI * 2 * cfg.outerRadius) / petalCount) * 0.88;
    const petalGeo =
      cfg.style === 'stealth_serrated'
        ? new THREE.ConeGeometry(petalW * 0.68, petalLen, 3)
        : new THREE.BoxGeometry(petalW, 0.055, petalLen);

    for (let p = 0; p < petalCount; p++) {
      const ang = (p / petalCount) * Math.PI * 2;
      const petalHolder = new THREE.Group();
      petalHolder.rotation.z = ang;

      const petal = new THREE.Mesh(
        petalGeo,
        p % 2 === 0 ? mats.darkCarbonMat : mats.titaniumMat
      );
      if (cfg.style === 'stealth_serrated') {
        petal.rotation.x = Math.PI / 2;
        petal.scale.set(1.0, 1.0, 0.25);
      }
      petal.position.set(0, cfg.outerRadius * 0.88, petalLen * 0.45);
      petal.rotation.x += cfg.style === 'stealth_serrated' ? 0.14 : 0.16;
      petalHolder.add(petal);
      nozzleGroup.add(petalHolder);
    }

    // Glowing recessed afterburner flameholder ring + core disc
    const flameRing = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.outerRadius * 0.52, cfg.outerRadius * 0.07, 6, 14),
      burnerGlowMat
    );
    flameRing.position.z = 0.52;
    nozzleGroup.add(flameRing);

    const turbineGlow = new THREE.Mesh(
      new THREE.CircleGeometry(cfg.outerRadius * 0.66, 14),
      new THREE.MeshBasicMaterial({
        color: cfg.hasAfterburner ? 0xffb85c : 0x1e242c,
        transparent: true,
        opacity: cfg.hasAfterburner ? 0.72 : 0.95,
        side: THREE.DoubleSide,
      })
    );
    turbineGlow.position.z = 0.42;
    nozzleGroup.add(turbineGlow);

    const abGroup = createVolumetricAfterburnerPlume(
      cfg.afterburnerColor,
      cfg.afterburnerCore,
      cfg.outerRadius * 0.76,
      cfg.plumeLength,
      cfg.hasAfterburner,
      cfg.isAI
    );
    abGroup.position.z = 0.95;
    nozzleGroup.add(abGroup);

    root.add(nozzleGroup);
    nozzles.push(nozzleGroup);
    burners.push(abGroup);
  }

  return { nozzles, burners };
}

/**
 * Builds detailed underwing tapered aerodynamic pylons + realistic BVR/WVR missiles
 * with seeker dome, yellow warhead band, brown motor band, and cruciform mid & tail fins.
 */
export function addRealisticUnderwingMissile(
  root: THREE.Group,
  mats: JetMaterialSet,
  x: number,
  y: number,
  z: number,
  len = 2.65,
  radius = 0.088
): void {
  // Aerodynamic swept pylon fairing (not a blunt box!)
  const pylonGeo = createVerticalTailAirfoil(
    [
      { span: 0.0, leadZ: z - 0.68, trailZ: z + 0.72, thickness: 0.11 },
      { span: 0.44, leadZ: z - 0.48, trailZ: z + 0.58, thickness: 0.075 },
    ],
    4
  );
  const pylon = new THREE.Mesh(pylonGeo, mats.accentMat);
  pylon.position.set(x, y - 0.44, 0);
  root.add(pylon);

  const mGroup = new THREE.Group();
  mGroup.position.set(x, y - 0.48, z);

  // Missile body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mats.missileMat);
  body.rotation.x = Math.PI / 2;
  mGroup.add(body);

  // Dark/radome nose seeker ogive
  const seeker = new THREE.Mesh(new THREE.ConeGeometry(radius, 0.36, 10), mats.darkCarbonMat);
  seeker.rotation.x = -Math.PI / 2;
  seeker.position.z = -len * 0.5 - 0.18;
  mGroup.add(seeker);

  // Authentic yellow high-explosive warhead band + dark rocket motor band
  const warheadBand = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.03, radius * 1.03, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.1 })
  );
  warheadBand.rotation.x = Math.PI / 2;
  warheadBand.position.z = -len * 0.24;
  mGroup.add(warheadBand);

  const motorBand = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.03, radius * 1.03, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5, metalness: 0.1 })
  );
  motorBand.rotation.x = Math.PI / 2;
  motorBand.position.z = len * 0.16;
  mGroup.add(motorBand);

  // Cruciform mid-body & tail control fins
  const finPositions = [len * 0.02, len * 0.42];
  finPositions.forEach((fz, idx) => {
    const span = idx === 0 ? radius * 3.8 : radius * 4.5;
    const chord = idx === 0 ? 0.34 : 0.28;
    const finH = new THREE.Mesh(new THREE.BoxGeometry(span, 0.025, chord), mats.darkCarbonMat);
    finH.position.z = fz;
    const finV = new THREE.Mesh(new THREE.BoxGeometry(0.025, span, chord), mats.darkCarbonMat);
    finV.position.z = fz;
    mGroup.add(finH, finV);
  });

  root.add(mGroup);
}

/**
 * Adds a sleek wingtip launcher rail + AIM-9X/IRIS-T/MICA rail-mounted missile (or EW pod).
 */
export function addRealisticWingtipRail(
  root: THREE.Group,
  mats: JetMaterialSet,
  x: number,
  y: number,
  z: number,
  style: 'missile' | 'ew_pod' = 'missile'
): void {
  const side = x >= 0 ? 1 : -1;
  if (style === 'ew_pod') {
    const podGeo = createLoftedFuselage(
      [
        { z: z - 1.35, rx: 0.02, ryTop: 0.02, ryBot: 0.02 },
        { z: z - 0.9, rx: 0.12, ryTop: 0.12, ryBot: 0.12 },
        { z: z + 0.9, rx: 0.12, ryTop: 0.12, ryBot: 0.12 },
        { z: z + 1.35, rx: 0.03, ryTop: 0.03, ryBot: 0.03 },
      ],
      10
    );
    const pod = new THREE.Mesh(podGeo, mats.trimMat);
    pod.position.set(x + side * 0.08, y, 0);
    root.add(pod);
    return;
  }

  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.95), mats.darkCarbonMat);
  rail.position.set(x + side * 0.05, y, z);
  root.add(rail);

  const msl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 2.35, 10), mats.missileMat);
  msl.rotation.x = Math.PI / 2;
  msl.position.set(x + side * 0.14, y, z - 0.1);
  root.add(msl);

  const seeker = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.28, 10), mats.darkCarbonMat);
  seeker.rotation.x = -Math.PI / 2;
  seeker.position.set(x + side * 0.14, y, z - 1.42);
  root.add(seeker);

  const finA = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.28), mats.darkCarbonMat);
  finA.position.set(x + side * 0.14, y, z + 0.85);
  const finB = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.32, 0.28), mats.darkCarbonMat);
  finB.position.set(x + side * 0.14, y, z + 0.85);
  root.add(finA, finB);
}

/**
 * Builds articulated tricycle landing gear with chrome oleo pistons, torque scissors,
 * open bay doors with red maintenance trim, beveled rubber tires + brake hubs, nose taxi spotlight,
 * and a soft grounded contact shadow decal sitting flush at y = -2.02 (exact hangar turntable level!).
 */
export function buildDetailedLandingGear(
  mats: JetMaterialSet,
  noseZ: number,
  mainZ: number,
  mainSpreadX: number,
  groundClearance = 2.03
): THREE.Group {
  const gearGroup = new THREE.Group();
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.96,
  });
  const doorInnerMat = new THREE.MeshStandardMaterial({
    color: 0xd9e0e8,
    roughness: 0.55,
    metalness: 0.25,
  });
  const redEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.45,
    metalness: 0.15,
  });

  const noseWheelR = 0.28;
  const mainWheelR = 0.4;
  const strutTopY = -0.32;

  // 1. Nose Landing Gear: upper housing + chrome oleo piston + drag brace + torque link + twin wheels + bay door + taxi lamp
  const noseAxleY = -groundClearance + noseWheelR;
  const noseLen = Math.max(0.6, strutTopY - noseAxleY);

  const noseUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, noseLen * 0.62, 10), mats.strutMat);
  noseUpper.position.set(0, strutTopY - noseLen * 0.31, noseZ);
  gearGroup.add(noseUpper);

  const nosePiston = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, noseLen * 0.48, 10), chromeMat);
  nosePiston.position.set(0, noseAxleY + noseLen * 0.24, noseZ);
  gearGroup.add(nosePiston);

  const noseDrag = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, noseLen * 0.85, 6), mats.strutMat);
  noseDrag.position.set(0, strutTopY - noseLen * 0.38, noseZ + 0.36);
  noseDrag.rotation.x = 0.42;
  gearGroup.add(noseDrag);

  // Open nose gear bay door
  const noseDoor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.65, 1.35), doorInnerMat);
  noseDoor.position.set(0.36, strutTopY - 0.28, noseZ + 0.2);
  gearGroup.add(noseDoor);
  const noseTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 1.36), redEdgeMat);
  noseTrim.position.set(0.36, strutTopY - 0.6, noseZ + 0.2);
  gearGroup.add(noseTrim);

  // Twin nose tires + metallic hubs + axle
  const noseAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8), chromeMat);
  noseAxle.rotation.z = Math.PI / 2;
  noseAxle.position.set(0, noseAxleY, noseZ);
  gearGroup.add(noseAxle);

  [-0.14, 0.14].forEach((wx) => {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(noseWheelR, noseWheelR, 0.13, 16), mats.wheelMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, noseAxleY, noseZ);
    gearGroup.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(noseWheelR * 0.48, noseWheelR * 0.48, 0.145, 12), mats.strutMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, noseAxleY, noseZ);
    gearGroup.add(hub);
  });

  const taxiLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
  );
  taxiLamp.position.set(0, strutTopY - noseLen * 0.55, noseZ - 0.12);
  gearGroup.add(taxiLamp);

  // 2. Main Landing Gear Left & Right
  const mainAxleY = -groundClearance + mainWheelR;
  const mainLen = Math.max(0.6, strutTopY - mainAxleY);

  [-1, 1].forEach((side) => {
    const mx = side * mainSpreadX;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, mainLen * 0.62, 10), mats.strutMat);
    upper.position.set(mx, strutTopY - mainLen * 0.31, mainZ);
    gearGroup.add(upper);

    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, mainLen * 0.48, 10), chromeMat);
    piston.position.set(mx, mainAxleY + mainLen * 0.24, mainZ);
    gearGroup.add(piston);

    // Side diagonal actuator brace
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, mainLen * 0.92, 6), mats.strutMat);
    brace.position.set(mx - side * 0.36, strutTopY - mainLen * 0.4, mainZ - 0.16);
    brace.rotation.z = side * 0.42;
    gearGroup.add(brace);

    // Open main gear bay door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 1.45), doorInnerMat);
    door.position.set(mx + side * 0.38, strutTopY - 0.32, mainZ);
    door.rotation.z = -side * 0.12;
    gearGroup.add(door);

    const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 1.46), redEdgeMat);
    doorTrim.position.set(mx + side * 0.42, strutTopY - 0.7, mainZ);
    gearGroup.add(doorTrim);

    // Heavy main tire + brake rim hub
    const wheelX = mx + side * 0.16;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(mainWheelR, mainWheelR, 0.24, 18), mats.wheelMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wheelX, mainAxleY, mainZ);
    gearGroup.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(mainWheelR * 0.48, mainWheelR * 0.48, 0.26, 12), mats.strutMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wheelX, mainAxleY, mainZ);
    gearGroup.add(hub);
  });

  // 3. Soft Grounded Contact Shadow Plane resting flush on deck/apron right beneath tires
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(16.5, 22.0),
    new THREE.MeshBasicMaterial({
      map: createJetContactShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -groundClearance + 0.02, 0.5);
  gearGroup.add(shadowPlane);

  return gearGroup;
}
