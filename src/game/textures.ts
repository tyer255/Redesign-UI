import * as THREE from 'three';
import { getSkinPalette, type AircraftId, type SkinKey } from './types';

export interface AircraftTextureSet {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

const aircraftCache = new Map<string, AircraftTextureSet>();

function hexToCss(hex: number): string {
  return '#' + hex.toString(16).padStart(6, '0');
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/**
 * Generates high-resolution aircraft fuselage panel lines, rivet grids,
 * access hatches, exhaust weathering, and livery camouflage maps for all 6 jets x 4 skins.
 */
export function getAircraftTextures(
  skinKey: SkinKey,
  maxAniso: number,
  aircraftId: AircraftId = 'su30'
): AircraftTextureSet {
  const cacheKey = `${aircraftId}_${skinKey}`;
  const cached = aircraftCache.get(cacheKey);
  if (cached) return cached;

  const palette = getSkinPalette(aircraftId, skinKey);
  const texSize = 1024;
  const size = 512; // Logical livery coordinate space (scaled 2x for razor-sharp 1024px vector output)

  const [albedoC, actx] = createCanvas(texSize, texSize);
  const [bumpC, bctx] = createCanvas(texSize, texSize);
  const [roughC, rctx] = createCanvas(texSize, texSize);

  actx.save();
  actx.scale(2, 2);

  // Base metallic fuselage coat
  actx.fillStyle = hexToCss(palette.body);
  actx.fillRect(0, 0, size, size);

  // Subtle brushed aerospace aluminum sheen & micro-noise
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * size;
    const alpha = 0.018 + (i % 5) * 0.004;
    actx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    actx.fillRect(0, y, size, 2);
  }

  // Livery camouflage patterns
  if (palette.pattern === 'digital') {
    const blocks = [
      [40, 30, 120, 70], [220, 60, 140, 90], [90, 180, 150, 80],
      [310, 210, 130, 110], [50, 340, 160, 85], [260, 370, 150, 95],
      [380, 40, 95, 80], [180, 290, 90, 65],
    ];
    actx.fillStyle = hexToCss(palette.accent);
    for (const [x, y, w, h] of blocks) actx.fillRect(x, y, w, h);
    actx.fillStyle = 'rgba(248, 252, 255, 0.55)';
    for (const [x, y, w, h] of blocks) actx.fillRect((x + 85) % size, (y + 42) % size, w * 0.55, h * 0.45);
  } else if (palette.pattern === 'splinter') {
    // Angular geometric aviation splinter camo (Su-57 / F-22 / J-20 signature)
    actx.fillStyle = hexToCss(palette.accent);
    const tris: Array<[number, number, number, number, number, number]> = [
      [0, 0, 220, 40, 95, 195],
      [260, 20, 512, 0, 390, 210],
      [110, 210, 320, 180, 230, 385],
      [350, 260, 512, 310, 410, 500],
      [0, 310, 165, 360, 60, 512],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of tris) {
      actx.beginPath();
      actx.moveTo(x1, y1);
      actx.lineTo(x2, y2);
      actx.lineTo(x3, y3);
      actx.closePath();
      actx.fill();
    }
    actx.fillStyle = 'rgba(255,255,255,0.065)';
    actx.fillRect(0, 128, 512, 64);
  } else if (palette.pattern === 'specops') {
    // Special Operations angular stealth striping + accent flash bands
    actx.fillStyle = hexToCss(palette.accent);
    actx.beginPath();
    actx.moveTo(0, 90);
    actx.lineTo(512, 210);
    actx.lineTo(512, 340);
    actx.lineTo(0, 220);
    actx.closePath();
    actx.fill();
    actx.fillStyle = hexToCss(palette.trim);
    actx.globalAlpha = 0.22;
    actx.fillRect(0, 220, 512, 16);
    actx.fillRect(0, 410, 512, 10);
    actx.globalAlpha = 1.0;
  } else if (palette.pattern === 'desert') {
    actx.fillStyle = hexToCss(palette.accent);
    const patches = [
      [80, 90, 95, 55], [280, 120, 110, 65], [160, 280, 125, 70],
      [390, 340, 105, 60], [60, 420, 115, 55],
    ];
    for (const [x, y, rx, ry] of patches) {
      actx.beginPath();
      actx.ellipse(x, y, rx, ry, 0.35, 0, Math.PI * 2);
      actx.fill();
    }
  } else if (palette.pattern === 'stealth') {
    // Low-observable RAM faceted edge panels
    actx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < size; y += 64) {
      actx.beginPath();
      actx.moveTo(0, y);
      actx.lineTo(size * 0.5, y + 26);
      actx.lineTo(size, y);
      actx.lineTo(size, y + 18);
      actx.lineTo(size * 0.5, y + 44);
      actx.lineTo(0, y + 18);
      actx.closePath();
      actx.fill();
    }
  } else if (palette.pattern === 'flag_india') {
    // Su-30MKI India Special Edition: Bold Saffron, Pure White, India Green + Navy 24-Spoke Ashoka Chakra
    actx.fillStyle = '#ff9933';
    actx.fillRect(0, 0, size, 170);
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 170, size, 172);
    actx.fillStyle = '#138808';
    actx.fillRect(0, 342, size, 170);

    // Sleek angled metallic speed bands
    actx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    actx.beginPath();
    actx.moveTo(0, 162); actx.lineTo(size, 170); actx.lineTo(size, 176); actx.lineTo(0, 168);
    actx.closePath();
    actx.fill();
    actx.beginPath();
    actx.moveTo(0, 338); actx.lineTo(size, 346); actx.lineTo(size, 352); actx.lineTo(0, 344);
    actx.closePath();
    actx.fill();

    // Twin Navy Ashoka Chakra wheels (one centered on fuselage spine, one on wing repeat)
    const drawChakra = (cx: number, cy: number, r: number) => {
      actx.save();
      actx.strokeStyle = '#1d3b8a';
      actx.fillStyle = '#1d3b8a';
      actx.lineWidth = 4.5;
      actx.beginPath();
      actx.arc(cx, cy, r, 0, Math.PI * 2);
      actx.stroke();
      actx.beginPath();
      actx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
      actx.fill();
      actx.lineWidth = 2;
      for (let s = 0; s < 24; s++) {
        const ang = (s / 24) * Math.PI * 2;
        actx.beginPath();
        actx.moveTo(cx + Math.cos(ang) * r * 0.18, cy + Math.sin(ang) * r * 0.18);
        actx.lineTo(cx + Math.cos(ang) * r * 0.94, cy + Math.sin(ang) * r * 0.94);
        actx.stroke();
      }
      actx.restore();
    };
    drawChakra(144, 256, 56);
    drawChakra(376, 256, 56);
  } else if (palette.pattern === 'flag_russia') {
    // Su-57 Felon Russia Special Edition: Crisp White, Deep Cobalt Blue & Crimson Red sweeping supersonic chevrons
    actx.fillStyle = '#f1f5f9';
    actx.fillRect(0, 0, size, 172);
    actx.fillStyle = '#0039a6';
    actx.fillRect(0, 172, size, 170);
    actx.fillStyle = '#d52b1e';
    actx.fillRect(0, 342, size, 170);

    // High-speed angular splinter chevrons echoing Su-57 stealth geometry
    actx.fillStyle = 'rgba(241, 245, 249, 0.28)';
    actx.beginPath();
    actx.moveTo(0, 210); actx.lineTo(256, 155); actx.lineTo(512, 210);
    actx.lineTo(512, 245); actx.lineTo(256, 190); actx.lineTo(0, 245);
    actx.closePath();
    actx.fill();

    actx.fillStyle = 'rgba(0, 57, 166, 0.35)';
    actx.beginPath();
    actx.moveTo(0, 350); actx.lineTo(256, 305); actx.lineTo(512, 350);
    actx.lineTo(512, 385); actx.lineTo(256, 340); actx.lineTo(0, 385);
    actx.closePath();
    actx.fill();

    // Stylized aviation star insignia
    const drawStar = (cx: number, cy: number, outerR: number, innerR: number, fill: string, stroke?: string) => {
      actx.save();
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) actx.moveTo(x, y);
        else actx.lineTo(x, y);
      }
      actx.closePath();
      actx.fillStyle = fill;
      actx.fill();
      if (stroke) {
        actx.strokeStyle = stroke;
        actx.lineWidth = 3;
        actx.stroke();
      }
      actx.restore();
    };
    drawStar(128, 92, 34, 14, '#d52b1e', '#0039a6');
    drawStar(384, 92, 34, 14, '#d52b1e', '#0039a6');
  } else if (palette.pattern === 'flag_usa_f35') {
    // F-35 Lightning II USA Special Edition: Deep Navy Starfield Canton + Dynamic Crimson & White Stripes
    const stripeCount = 13;
    const stripeH = size / stripeCount;
    for (let s = 0; s < stripeCount; s++) {
      actx.fillStyle = s % 2 === 0 ? '#b91c1c' : '#f8fafc';
      actx.fillRect(0, s * stripeH, size, stripeH + 1);
    }
    // Navy blue starfield canton
    actx.fillStyle = '#172554';
    actx.fillRect(0, 0, 232, stripeH * 7);
    // Crisp 5-point white stars
    const drawStar = (cx: number, cy: number, r: number) => {
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fill();
    };
    actx.fillStyle = '#f8fafc';
    for (let row = 0; row < 5; row++) {
      const cols = row % 2 === 0 ? 5 : 4;
      const offsetX = row % 2 === 0 ? 24 : 46;
      for (let col = 0; col < cols; col++) {
        drawStar(offsetX + col * 44, 24 + row * 50, 11);
      }
    }
    // Sleek stealth sheen overlay
    actx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    actx.beginPath();
    actx.moveTo(232, 0); actx.lineTo(286, 0); actx.lineTo(232, size); actx.lineTo(192, size);
    actx.closePath();
    actx.fill();
  } else if (palette.pattern === 'flag_usa_f22') {
    // F-22 Raptor Heritage Edition: Distinct Stealth-Faceted USA Chevron Stripes & Bold Navy Star Wing Pattern
    actx.fillStyle = '#0f274d';
    actx.fillRect(0, 0, size, size);

    // Sweeping diagonal crimson & silver-white heritage stripes (distinct from F-35 horizontal layout)
    for (let i = -3; i < 9; i++) {
      const yBase = i * 68;
      actx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#e2e8f0';
      actx.beginPath();
      actx.moveTo(200, yBase);
      actx.lineTo(size, yBase + 95);
      actx.lineTo(size, yBase + 130);
      actx.lineTo(200, yBase + 35);
      actx.closePath();
      actx.fill();
    }

    // Angular Raptor stealth navy forward chevron field
    actx.fillStyle = '#0f274d';
    actx.beginPath();
    actx.moveTo(0, 0);
    actx.lineTo(265, 0);
    actx.lineTo(185, 256);
    actx.lineTo(265, size);
    actx.lineTo(0, size);
    actx.closePath();
    actx.fill();

    // Silver-white star chevron constellation
    const drawStar = (cx: number, cy: number, r: number) => {
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fill();
    };
    actx.fillStyle = '#f8fafc';
    const pts: Array<[number, number, number]> = [
      [84, 72, 22], [166, 72, 16],
      [52, 152, 16], [126, 152, 24],
      [84, 256, 28], [150, 256, 16],
      [52, 360, 16], [126, 360, 24],
      [84, 440, 22], [166, 440, 16],
    ];
    for (const [sx, sy, sr] of pts) drawStar(sx, sy, sr);
  } else if (palette.pattern === 'flag_china') {
    // J-20 Mighty Dragon China Special Edition: Deep Crimson Red & Golden-Yellow 5-Star Constellation + Stealth Gold Trim
    actx.fillStyle = '#c81e1e';
    actx.fillRect(0, 0, size, size);

    // Subtle dark crimson faceted stealth bands
    actx.fillStyle = '#991b1b';
    actx.beginPath();
    actx.moveTo(0, 290); actx.lineTo(256, 220); actx.lineTo(512, 290);
    actx.lineTo(512, 512); actx.lineTo(0, 512);
    actx.closePath();
    actx.fill();

    // Golden-yellow supersonic accent stripe
    actx.fillStyle = '#ffde00';
    actx.fillRect(0, 392, size, 12);
    actx.fillRect(0, 414, size, 5);

    const drawStar = (cx: number, cy: number, r: number, rot = 0) => {
      actx.save();
      actx.translate(cx, cy);
      actx.rotate(rot);
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.4;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else actx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fillStyle = '#ffde00';
      actx.fill();
      actx.restore();
    };
    // Iconic 1 large star + 4 arcing smaller stars
    drawStar(124, 152, 56, 0);
    drawStar(222, 82, 20, 0.35);
    drawStar(256, 130, 20, 0.6);
    drawStar(254, 192, 20, 0.15);
    drawStar(220, 240, 20, 0.45);
    // Secondary star emblem for wing symmetry
    drawStar(406, 162, 34, 0);
  } else if (palette.pattern === 'flag_usa_a10') {
    // A-10 Thunderbolt II USA Tribute Edition: Distinct Warbird Invasion-Style Crimson/White Wing Stripes + Blue Star Roundel
    actx.fillStyle = '#e2e8f0';
    actx.fillRect(0, 0, size, size);

    // Bold tactical navy fuselage band
    actx.fillStyle = '#1e3a8a';
    actx.fillRect(0, 0, size, 158);
    // Bold crimson & white Warthog tribute stripes across mid/aft sections
    const bands = [
      [158, 48, '#b91c1c'],
      [206, 44, '#f8fafc'],
      [250, 48, '#b91c1c'],
      [298, 44, '#f8fafc'],
      [342, 48, '#b91c1c'],
      [390, 122, '#1e293b'],
    ] as const;
    for (const [by, bh, col] of bands) {
      actx.fillStyle = col;
      actx.fillRect(0, by, size, bh);
    }

    // Classic USAF-inspired star-and-bar roundel on blue deck
    const drawRoundel = (cx: number, cy: number) => {
      actx.fillStyle = '#f8fafc';
      actx.fillRect(cx - 88, cy - 16, 176, 32);
      actx.fillStyle = '#dc2626';
      actx.fillRect(cx - 84, cy - 5, 168, 10);
      actx.fillStyle = '#172554';
      actx.beginPath();
      actx.arc(cx, cy, 34, 0, Math.PI * 2);
      actx.fill();
      actx.strokeStyle = '#f8fafc';
      actx.lineWidth = 3;
      actx.stroke();
      actx.fillStyle = '#f8fafc';
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 26 : 10.5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fill();
    };
    drawRoundel(148, 80);
    drawRoundel(380, 80);
  } else if (palette.pattern === 'flag_russia_mig35') {
    // MiG-35 Russia Special Edition: Sweeping Swifts-inspired White, Cobalt & Crimson Aero Wedges + Bordered Stars
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 0, size, size);
    actx.fillStyle = '#0039a6';
    actx.beginPath();
    actx.moveTo(0, 148); actx.lineTo(256, 212); actx.lineTo(512, 148);
    actx.lineTo(512, 342); actx.lineTo(256, 404); actx.lineTo(0, 342);
    actx.closePath();
    actx.fill();
    actx.fillStyle = '#d52b1e';
    actx.beginPath();
    actx.moveTo(0, 342); actx.lineTo(256, 404); actx.lineTo(512, 342);
    actx.lineTo(512, 512); actx.lineTo(0, 512);
    actx.closePath();
    actx.fill();
    // Sharp white velocity pin-stripes
    actx.strokeStyle = '#ffffff';
    actx.lineWidth = 6;
    actx.beginPath();
    actx.moveTo(0, 338); actx.lineTo(256, 400); actx.lineTo(512, 338);
    actx.stroke();
    const drawMigStar = (cx: number, cy: number, r: number) => {
      actx.save();
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fillStyle = '#d52b1e';
      actx.fill();
      actx.strokeStyle = '#ffffff';
      actx.lineWidth = 4;
      actx.stroke();
      actx.restore();
    };
    drawMigStar(128, 256, 36);
    drawMigStar(384, 256, 36);
  } else if (palette.pattern === 'flag_france_rafale') {
    // Dassault Rafale France Special Edition: French Tricolore Swept Delta Flashes + Armée de l'Air Cocarde Roundels
    actx.fillStyle = '#002395';
    actx.fillRect(0, 0, 174, size);
    actx.fillStyle = '#f8fafc';
    actx.fillRect(174, 0, 164, size);
    actx.fillStyle = '#ed2939';
    actx.fillRect(338, 0, 174, size);
    // Aerodynamic swept delta speed chevrons across the tricolore
    actx.fillStyle = 'rgba(248, 250, 252, 0.22)';
    actx.beginPath();
    actx.moveTo(0, 90); actx.lineTo(512, 185); actx.lineTo(512, 225); actx.lineTo(0, 130);
    actx.closePath();
    actx.fill();
    actx.fillStyle = 'rgba(0, 35, 149, 0.24)';
    actx.beginPath();
    actx.moveTo(0, 355); actx.lineTo(512, 265); actx.lineTo(512, 305); actx.lineTo(0, 395);
    actx.closePath();
    actx.fill();
    // Classic French Air Force Cocarde Roundels
    const drawCocarde = (cx: number, cy: number, r: number) => {
      actx.fillStyle = '#ed2939';
      actx.beginPath(); actx.arc(cx, cy, r, 0, Math.PI * 2); actx.fill();
      actx.fillStyle = '#f8fafc';
      actx.beginPath(); actx.arc(cx, cy, r * 0.68, 0, Math.PI * 2); actx.fill();
      actx.fillStyle = '#002395';
      actx.beginPath(); actx.arc(cx, cy, r * 0.36, 0, Math.PI * 2); actx.fill();
    };
    drawCocarde(256, 150, 44);
    drawCocarde(256, 372, 44);
  } else if (palette.pattern === 'flag_india_tejas') {
    // HAL Tejas India Special Edition: Sweeping Delta Saffron-White-Green Tricolor + Twin 24-Spoke Ashoka Chakras
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 0, size, size);
    // Angled delta saffron sweep
    actx.fillStyle = '#ff9933';
    actx.beginPath();
    actx.moveTo(0, 0); actx.lineTo(size, 0); actx.lineTo(size, 150); actx.lineTo(256, 200); actx.lineTo(0, 150);
    actx.closePath();
    actx.fill();
    // Angled delta India green sweep
    actx.fillStyle = '#138808';
    actx.beginPath();
    actx.moveTo(0, 362); actx.lineTo(256, 312); actx.lineTo(size, 362); actx.lineTo(size, size); actx.lineTo(0, size);
    actx.closePath();
    actx.fill();
    // Navy pinstripe borders
    actx.strokeStyle = '#1d3b8a';
    actx.lineWidth = 4;
    actx.beginPath();
    actx.moveTo(0, 154); actx.lineTo(256, 204); actx.lineTo(size, 154);
    actx.moveTo(0, 358); actx.lineTo(256, 308); actx.lineTo(size, 358);
    actx.stroke();
    const drawTejasChakra = (cx: number, cy: number, r: number) => {
      actx.save();
      actx.strokeStyle = '#1d3b8a';
      actx.fillStyle = '#1d3b8a';
      actx.lineWidth = 4;
      actx.beginPath(); actx.arc(cx, cy, r, 0, Math.PI * 2); actx.stroke();
      actx.beginPath(); actx.arc(cx, cy, r * 0.18, 0, Math.PI * 2); actx.fill();
      actx.lineWidth = 1.8;
      for (let s = 0; s < 24; s++) {
        const ang = (s / 24) * Math.PI * 2;
        actx.beginPath();
        actx.moveTo(cx + Math.cos(ang) * r * 0.18, cy + Math.sin(ang) * r * 0.18);
        actx.lineTo(cx + Math.cos(ang) * r * 0.94, cy + Math.sin(ang) * r * 0.94);
        actx.stroke();
      }
      actx.restore();
    };
    drawTejasChakra(132, 256, 48);
    drawTejasChakra(380, 256, 48);
  } else if (palette.pattern === 'flag_russia_su35') {
    // Sukhoi Su-35 Russian Knights Special Edition: Bold Lightning Tricolour Stripes + Flanker Crest Stars
    actx.fillStyle = '#0039a6';
    actx.fillRect(0, 0, size, size);
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 0, size, 168);
    actx.fillStyle = '#d52b1e';
    actx.fillRect(0, 344, size, 168);
    // Twin diagonal Russian Knights supersonic flashes
    actx.fillStyle = '#d52b1e';
    actx.beginPath();
    actx.moveTo(0, 128); actx.lineTo(512, 210); actx.lineTo(512, 240); actx.lineTo(0, 158);
    actx.closePath();
    actx.fill();
    actx.fillStyle = '#f8fafc';
    actx.beginPath();
    actx.moveTo(0, 316); actx.lineTo(512, 398); actx.lineTo(512, 424); actx.lineTo(0, 342);
    actx.closePath();
    actx.fill();
    const drawKnightStar = (cx: number, cy: number, r: number) => {
      actx.save();
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fillStyle = '#d52b1e';
      actx.fill();
      actx.strokeStyle = '#f8fafc';
      actx.lineWidth = 3.5;
      actx.stroke();
      actx.restore();
    };
    drawKnightStar(140, 88, 32);
    drawKnightStar(372, 88, 32);
  } else if (palette.pattern === 'flag_usa_f15ex') {
    // F-15EX Eagle II USA Special Edition: Deep Navy Starfield Spine + Bold Swept Crimson & Silver Eagle Stripes
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 0, size, size);
    for (let s = 0; s < 11; s++) {
      actx.fillStyle = s % 2 === 0 ? '#b91c1c' : '#f8fafc';
      actx.fillRect(0, s * (size / 11), size, size / 11 + 1);
    }
    // Deep navy forward eagle-wing starfield V-band
    actx.fillStyle = '#172554';
    actx.beginPath();
    actx.moveTo(0, 0); actx.lineTo(size, 0); actx.lineTo(size, 180); actx.lineTo(256, 265); actx.lineTo(0, 180);
    actx.closePath();
    actx.fill();
    actx.strokeStyle = '#f8fafc';
    actx.lineWidth = 5;
    actx.beginPath();
    actx.moveTo(0, 182); actx.lineTo(256, 267); actx.lineTo(size, 182);
    actx.stroke();
    const drawEagleStar = (cx: number, cy: number, r: number) => {
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fill();
    };
    actx.fillStyle = '#f8fafc';
    for (const [sx, sy, sr] of [
      [70, 56, 15], [160, 56, 15], [256, 56, 18], [352, 56, 15], [442, 56, 15],
      [115, 128, 15], [208, 134, 15], [304, 134, 15], [397, 128, 15], [256, 198, 20],
    ]) {
      drawEagleStar(sx, sy, sr);
    }
  } else if (palette.pattern === 'flag_turkey_kaan') {
    // TAI KAAN Turkey Special Edition: Rich Turkish Crimson Stealth RAM + Crisp White Crescent & 5-Point Star
    actx.fillStyle = '#c8102e';
    actx.fillRect(0, 0, size, size);
    // Faceted 5th-gen stealth crimson bands
    actx.fillStyle = '#a00c24';
    actx.beginPath();
    actx.moveTo(0, 0); actx.lineTo(256, 70); actx.lineTo(512, 0);
    actx.lineTo(512, 115); actx.lineTo(256, 175); actx.lineTo(0, 115);
    actx.closePath();
    actx.fill();
    actx.beginPath();
    actx.moveTo(0, 395); actx.lineTo(256, 335); actx.lineTo(512, 395);
    actx.lineTo(512, 512); actx.lineTo(0, 512);
    actx.closePath();
    actx.fill();
    // Crisp white tactical trim pinstripes
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 428, size, 10);
    actx.fillRect(0, 446, size, 4);

    // Iconic Turkish Crescent & 5-Point Star emblem (paired for fuselage & wing symmetry)
    const drawCrescentStar = (cx: number, cy: number, r: number) => {
      actx.save();
      // Outer white circle
      actx.fillStyle = '#f8fafc';
      actx.beginPath();
      actx.arc(cx, cy, r, 0, Math.PI * 2);
      actx.fill();
      // Inner crimson cutout shifted right to form sharp crescent
      actx.fillStyle = '#c8102e';
      actx.beginPath();
      actx.arc(cx + r * 0.25, cy, r * 0.78, 0, Math.PI * 2);
      actx.fill();
      // Crisp 5-point white star beside the crescent horns
      const sx = cx + r * 0.88;
      const sr = r * 0.36;
      actx.fillStyle = '#f8fafc';
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? sr : sr * 0.4;
        const a = Math.PI + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(sx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(sx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fill();
      actx.restore();
    };
    drawCrescentStar(132, 256, 56);
    drawCrescentStar(372, 256, 56);
  } else if (palette.pattern === 'flag_sweden_gripen') {
    // Saab JAS 39 Gripen Sweden Special Edition: Deep Nordic Royal Blue + Golden-Yellow Asymmetric Nordic Cross
    actx.fillStyle = '#005293';
    actx.fillRect(0, 0, size, size);
    // Subtle deep Baltic stealth splinter shading
    actx.fillStyle = '#003e73';
    actx.beginPath();
    actx.moveTo(0, 0); actx.lineTo(240, 0); actx.lineTo(150, 220); actx.lineTo(0, 170);
    actx.closePath();
    actx.fill();
    actx.beginPath();
    actx.moveTo(310, 290); actx.lineTo(512, 250); actx.lineTo(512, 512); actx.lineTo(270, 512);
    actx.closePath();
    actx.fill();
    // Crisp golden-yellow Nordic Cross bars
    actx.fillStyle = '#fecd00';
    actx.fillRect(0, 212, size, 88);
    actx.fillRect(156, 0, 88, size);
    // Thin deep-blue aerodynamic border accents along the cross
    actx.strokeStyle = 'rgba(0, 45, 92, 0.45)';
    actx.lineWidth = 4;
    actx.strokeRect(0, 212, size, 88);
    // Stylized Flygvapnet golden crown emblems
    const drawCrown = (cx: number, cy: number) => {
      actx.fillStyle = '#fecd00';
      actx.beginPath();
      actx.moveTo(cx - 20, cy + 12);
      actx.lineTo(cx - 24, cy - 8);
      actx.lineTo(cx - 10, cy + 2);
      actx.lineTo(cx, cy - 14);
      actx.lineTo(cx + 10, cy + 2);
      actx.lineTo(cx + 24, cy - 8);
      actx.lineTo(cx + 20, cy + 12);
      actx.closePath();
      actx.fill();
    };
    drawCrown(382, 108);
    drawCrown(382, 404);
  } else if (palette.pattern === 'flag_usa_f16') {
    // F-16 Fighting Falcon USA Special Edition: Viper Demo Crimson & White Velocity Bars + Deep Navy Star Wingfields
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 0, size, size);
    // High-contrast crimson & white aerodynamic fuselage bars
    const bars = [
      [0, 52, '#b91c1c'],
      [96, 52, '#b91c1c'],
      [192, 56, '#b91c1c'],
      [364, 52, '#b91c1c'],
      [460, 52, '#b91c1c'],
    ] as const;
    for (const [by, bh, col] of bars) {
      actx.fillStyle = col;
      actx.fillRect(0, by, size, bh);
    }
    // Deep navy blue central star banner
    actx.fillStyle = '#172554';
    actx.fillRect(0, 248, size, 116);
    const drawViperStar = (cx: number, cy: number, r: number) => {
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fill();
    };
    actx.fillStyle = '#f8fafc';
    for (let i = 0; i < 6; i++) {
      drawViperStar(44 + i * 84, 306, 20);
    }
  } else if (palette.pattern === 'flag_eu_typhoon') {
    // Eurofighter Typhoon European Union Special Edition: Deep EU Midnight Cobalt Blue + Circle of 12 Golden-Yellow Stars
    actx.fillStyle = '#003399';
    actx.fillRect(0, 0, size, size);
    // Subtle supersonic delta navy-blue facets
    actx.fillStyle = '#002473';
    actx.beginPath();
    actx.moveTo(0, 0); actx.lineTo(256, 85); actx.lineTo(512, 0);
    actx.lineTo(512, 65); actx.lineTo(256, 145); actx.lineTo(0, 65);
    actx.closePath();
    actx.fill();
    actx.fillStyle = '#ffcc00';
    actx.fillRect(0, 464, size, 10);
    actx.fillRect(0, 480, size, 4);

    // Precision Ring of 12 Golden-Yellow 5-Point EU Stars
    const drawEuStar = (cx: number, cy: number, r: number) => {
      actx.save();
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.4;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        else actx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fillStyle = '#ffcc00';
      actx.fill();
      actx.restore();
    };
    const drawEuStarRing = (centerX: number, centerY: number, ringR: number, starR: number) => {
      for (let i = 0; i < 12; i++) {
        const ang = -Math.PI / 2 + (i / 12) * Math.PI * 2;
        drawEuStar(centerX + Math.cos(ang) * ringR, centerY + Math.sin(ang) * ringR, starR);
      }
    };
    drawEuStarRing(256, 252, 134, 21);
    // Secondary crisp gold speed pinstripe framing the star circle
    actx.strokeStyle = 'rgba(255, 204, 0, 0.35)';
    actx.lineWidth = 3;
    actx.beginPath();
    actx.arc(256, 252, 168, 0, Math.PI * 2);
    actx.stroke();
  } else if (palette.pattern === 'flag_china_j10') {
    // Chengdu J-10 China Special Edition: August 1st Aerobatic-Inspired Crimson & Golden-Yellow Star Delta Livery
    actx.fillStyle = '#de2910';
    actx.fillRect(0, 0, size, size);
    // Dynamic swept dark-crimson delta wedges
    actx.fillStyle = '#991b1b';
    actx.beginPath();
    actx.moveTo(0, 320); actx.lineTo(256, 235); actx.lineTo(512, 320);
    actx.lineTo(512, 512); actx.lineTo(0, 512);
    actx.closePath();
    actx.fill();
    // Swept gold chevron ribbons
    actx.strokeStyle = '#ffde00';
    actx.lineWidth = 10;
    actx.beginPath();
    actx.moveTo(0, 314); actx.lineTo(256, 229); actx.lineTo(512, 314);
    actx.stroke();
    actx.lineWidth = 4;
    actx.beginPath();
    actx.moveTo(0, 336); actx.lineTo(256, 251); actx.lineTo(512, 336);
    actx.stroke();

    const drawJ10Star = (cx: number, cy: number, r: number, rot = 0) => {
      actx.save();
      actx.translate(cx, cy);
      actx.rotate(rot);
      actx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.4;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) actx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else actx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      actx.closePath();
      actx.fillStyle = '#ffde00';
      actx.fill();
      actx.restore();
    };
    // 1 large golden star + 4 arcing smaller stars
    drawJ10Star(132, 128, 48, 0);
    drawJ10Star(218, 70, 17, 0.35);
    drawJ10Star(248, 114, 17, 0.6);
    drawJ10Star(246, 166, 17, 0.15);
    drawJ10Star(214, 206, 17, 0.45);
    drawJ10Star(396, 136, 36, 0);
  } else {
    // Subtle tonal panel variance
    actx.fillStyle = 'rgba(255,255,255,0.05)';
    actx.fillRect(0, 0, 256, 128);
    actx.fillRect(256, 256, 256, 128);
    actx.fillStyle = 'rgba(15,23,42,0.06)';
    actx.fillRect(256, 0, 256, 128);
    actx.fillRect(0, 256, 256, 128);
  }

  actx.restore();

  // High-resolution 1024x1024 aerospace bump & roughness bases
  const isStealthSkin =
    palette.pattern === 'stealth' ||
    aircraftId === 'f22' ||
    aircraftId === 'f35' ||
    aircraftId === 'su57' ||
    aircraftId === 'j20' ||
    aircraftId === 'kaan';

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, texSize, texSize);

  rctx.fillStyle = isStealthSkin ? '#9c9c9c' : '#6e6e6e';
  rctx.fillRect(0, 0, texSize, texSize);

  // Subtle multi-panel tonal & roughness variation (gives realistic painted aluminum/composite skin)
  const panelStep = 128;
  for (let py = 0; py < texSize; py += panelStep) {
    for (let px = 0; px < texSize; px += panelStep) {
      const seed = ((px * 31 + py * 17) / 128) % 7;
      const toneDelta = (seed - 3) * 0.009;
      if (toneDelta > 0) {
        actx.fillStyle = `rgba(255, 255, 255, ${toneDelta.toFixed(3)})`;
      } else {
        actx.fillStyle = `rgba(10, 16, 26, ${Math.abs(toneDelta).toFixed(3)})`;
      }
      actx.fillRect(px, py, panelStep, panelStep);

      const roughShade = Math.round((isStealthSkin ? 150 : 108) + (seed - 3) * 6);
      rctx.fillStyle = `rgb(${roughShade},${roughShade},${roughShade})`;
      rctx.fillRect(px, py, panelStep, panelStep);
    }
  }

  // Fine recessed aerospace skin panel lines + subtle beveled highlight + double-row flush rivets
  for (let i = 0; i <= texSize; i += panelStep) {
    // Dark recessed panel seam
    actx.strokeStyle = isStealthSkin ? 'rgba(12, 16, 24, 0.24)' : 'rgba(10, 15, 22, 0.36)';
    actx.lineWidth = 1.6;
    actx.beginPath(); actx.moveTo(0, i); actx.lineTo(texSize, i); actx.stroke();
    actx.beginPath(); actx.moveTo(i, 0); actx.lineTo(i, texSize); actx.stroke();

    // Crisp light edge catch beside seam (adds machined sheet-metal depth)
    actx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    actx.lineWidth = 1.0;
    actx.beginPath(); actx.moveTo(0, i + 1.8); actx.lineTo(texSize, i + 1.8); actx.stroke();
    actx.beginPath(); actx.moveTo(i + 1.8, 0); actx.lineTo(i + 1.8, texSize); actx.stroke();

    // Bump recess
    bctx.strokeStyle = '#323232';
    bctx.lineWidth = 2.4;
    bctx.beginPath(); bctx.moveTo(0, i); bctx.lineTo(texSize, i); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i, texSize); bctx.stroke();

    // Rougher groove
    rctx.strokeStyle = '#c4c4c4';
    rctx.lineWidth = 2.4;
    rctx.beginPath(); rctx.moveTo(0, i); rctx.lineTo(texSize, i); rctx.stroke();
    rctx.beginPath(); rctx.moveTo(i, 0); rctx.lineTo(i, texSize); rctx.stroke();

    // Sub-panel secondary seam (halfway)
    if (i < texSize) {
      const mid = i + panelStep * 0.5;
      actx.strokeStyle = 'rgba(10, 15, 22, 0.16)';
      actx.lineWidth = 1.0;
      actx.beginPath(); actx.moveTo(0, mid); actx.lineTo(texSize, mid); actx.stroke();
      bctx.strokeStyle = '#5c5c5c';
      bctx.lineWidth = 1.2;
      bctx.beginPath(); bctx.moveTo(0, mid); bctx.lineTo(texSize, mid); bctx.stroke();
    }

    // Flush aerospace fastener/rivet rows along primary seams (subtle on stealth RAM)
    if (!isStealthSkin) {
      for (let r = 10; r < texSize; r += 20) {
        bctx.fillStyle = '#9a9a9a';
        bctx.fillRect(r, i + 5, 2.2, 2.2);
        bctx.fillRect(r, i - 7, 2.2, 2.2);
        bctx.fillRect(i + 5, r, 2.2, 2.2);
        bctx.fillRect(i - 7, r, 2.2, 2.2);

        actx.fillStyle = 'rgba(15, 23, 42, 0.18)';
        actx.fillRect(r, i + 5, 1.8, 1.8);
        actx.fillRect(i + 5, r, 1.8, 1.8);
      }
    }
  }

  // Stealth RAM sawtooth access panels on 5th-gen aircraft
  if (isStealthSkin) {
    actx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
    actx.lineWidth = 1.8;
    bctx.strokeStyle = '#505050';
    bctx.lineWidth = 2.0;
    for (let s = 0; s < 6; s++) {
      const sx = ((s * 211 + 80) % 820) + 40;
      const sy = ((s * 173 + 60) % 820) + 40;
      const drawSawPanel = (ctx2d: CanvasRenderingContext2D) => {
        ctx2d.beginPath();
        ctx2d.moveTo(sx, sy);
        ctx2d.lineTo(sx + 48, sy - 14);
        ctx2d.lineTo(sx + 96, sy);
        ctx2d.lineTo(sx + 84, sy + 52);
        ctx2d.lineTo(sx + 36, sy + 64);
        ctx2d.lineTo(sx - 12, sy + 52);
        ctx2d.closePath();
        ctx2d.stroke();
      };
      drawSawPanel(actx);
      drawSawPanel(bctx);
    }
  }

  // Avionics access hatches, subtle warning stencils & aerodynamic oil/airflow weathering streaks
  for (let h = 0; h < 16; h++) {
    const hx = ((h * 137) % 7) * 128 + 24;
    const hy = ((h * 97) % 7) * 128 + 24;
    const hw = 48 + (h % 3) * 14;
    const hh = 34 + (h % 2) * 14;

    actx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
    actx.lineWidth = 1.5;
    actx.strokeRect(hx, hy, hw, hh);
    bctx.strokeStyle = '#404040';
    bctx.lineWidth = 2.0;
    bctx.strokeRect(hx, hy, hw, hh);

    // Subtle maintenance fastener dots at hatch corners
    actx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    actx.fillRect(hx + 4, hy + 4, 2.5, 2.5);
    actx.fillRect(hx + hw - 7, hy + 4, 2.5, 2.5);
    actx.fillRect(hx + 4, hy + hh - 7, 2.5, 2.5);
    actx.fillRect(hx + hw - 7, hy + hh - 7, 2.5, 2.5);

    // Subtle airflow grime/oil streak trailing aft
    const grad = actx.createLinearGradient(hx, hy + hh, hx, hy + hh + 72);
    grad.addColorStop(0, isStealthSkin ? 'rgba(15, 18, 24, 0.14)' : 'rgba(15, 18, 22, 0.22)');
    grad.addColorStop(1, 'rgba(15, 18, 22, 0)');
    actx.fillStyle = grad;
    actx.fillRect(hx + 8, hy + hh, hw - 16, 72);

    rctx.fillStyle = 'rgba(205, 205, 205, 0.26)';
    rctx.fillRect(hx + 8, hy + hh, hw - 16, 72);
  }

  // Subtle tactical no-step dashed walkway & maintenance stencil lines
  actx.save();
  actx.strokeStyle = isStealthSkin ? 'rgba(226, 232, 240, 0.14)' : 'rgba(20, 26, 36, 0.22)';
  actx.lineWidth = 2;
  actx.setLineDash([12, 8]);
  actx.strokeRect(148, 268, 220, 420);
  actx.strokeRect(656, 268, 220, 420);
  actx.restore();

  const configure = (c: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const set: AircraftTextureSet = {
    albedo: configure(albedoC, true),
    bump: configure(bumpC, false),
    roughness: configure(roughC, false),
  };
  aircraftCache.set(cacheKey, set);
  return set;
}

let cachedCarrierDeck: THREE.CanvasTexture | null = null;
let cachedNavalHull: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;

/**
 * Generates high-detail Aircraft Carrier angled flight deck texture
 * with nonskid asphalt grain, catapult tracks, arresting cables, foul lines, and hull number.
 */
export function createCarrierDeckTexture(maxAniso: number): THREE.CanvasTexture {
  if (cachedCarrierDeck) return cachedCarrierDeck;
  const [c, ctx] = createCanvas(512, 1024);

  // Dark weathered nonskid deck base
  ctx.fillStyle = '#262c34';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle tire rubber skid marks & nonskid grain
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2 + Math.random() * 8, 8 + Math.random() * 30);
  }

  // Landing zone rubber streaks near stern
  ctx.fillStyle = 'rgba(10, 12, 16, 0.36)';
  ctx.fillRect(140, 560, 130, 380);

  // Perimeter yellow/white foul lines
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 464, 976);

  // Angled landing corridor lines (amber + red/white)
  ctx.save();
  ctx.translate(215, 520);
  ctx.rotate(-0.075);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 7;
  ctx.setLineDash([34, 24]);
  ctx.beginPath();
  ctx.moveTo(0, -470);
  ctx.lineTo(0, 470);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-88, -460); ctx.lineTo(-88, 460);
  ctx.moveTo(88, -460); ctx.lineTo(88, 460);
  ctx.stroke();

  // Arrestor cables across stern landing area
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  for (let y = 180; y <= 340; y += 40) {
    ctx.beginPath();
    ctx.moveTo(-78, y);
    ctx.lineTo(78, y);
    ctx.stroke();
  }
  ctx.restore();

  // Forward catapult steam tracks
  ctx.fillStyle = '#15191f';
  ctx.fillRect(170, 55, 6, 360);
  ctx.fillRect(295, 70, 6, 345);

  // Hull designation number on bow
  ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
  ctx.font = 'bold 72px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('76', 240, 145);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedCarrierDeck = tex;
  return tex;
}

/**
 * Generates naval steel hull plating texture with horizontal welded seams and salt-spray weathering.
 */
export function createNavalHullTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (cachedNavalHull) return cachedNavalHull;
  const [c, ctx] = createCanvas(256, 256);
  const [bc, bctx] = createCanvas(256, 256);

  ctx.fillStyle = '#505d6b';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y, 256, 32);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    bctx.strokeStyle = '#484848';
    bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(256, y); bctx.stroke();
  }

  // Vertical salt/rust weathering drips
  for (let i = 0; i < 28; i++) {
    const x = (i * 37) % 256;
    const grad = ctx.createLinearGradient(x, 0, x, 110);
    grad.addColorStop(0, 'rgba(120, 68, 36, 0.22)');
    grad.addColorStop(1, 'rgba(120, 68, 36, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 4, 110);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(6, 1);
  bump.anisotropy = maxAniso;

  cachedNavalHull = { map, bump };
  return cachedNavalHull;
}

/**
 * Generates procedural skyscraper curtain-wall glass & concrete textures.
 */
export function createBuildingTexture(tintHex: string, litHex: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 256);
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, 128, 256);

  // Horizontal concrete floor spandrels
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(0, y, 128, 4);
  }

  for (let y = 6; y < 250; y += 16) {
    for (let x = 6; x < 122; x += 14) {
      const r = Math.random();
      ctx.fillStyle = r > 0.42 ? litHex : r > 0.18 ? 'rgba(20, 36, 54, 0.88)' : 'rgba(248, 224, 168, 0.72)';
      ctx.fillRect(x, y, 10, 9);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates radial volumetric glow/smoke/fire/water/crater textures.
 */
export function createRadialSpriteTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a realistic cloud-like billowing smoke puff texture (multi-lobe soft noise)
 * so smoke plumes look dense and organic instead of uniform circular dots.
 */
export function createVolumetricSmokeTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128, 128);
  const lobes = [
    [64, 64, 52, 0.92],
    [46, 52, 34, 0.78],
    [82, 56, 32, 0.76],
    [54, 80, 32, 0.72],
    [76, 78, 30, 0.7],
    [62, 42, 28, 0.65],
  ];
  for (const [x, y, r, a] of lobes) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(240, 240, 245, ${a})`);
    g.addColorStop(0.55, `rgba(170, 175, 182, ${a * 0.55})`);
    g.addColorStop(1, 'rgba(120, 125, 132, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a charred impact crater decal texture with radial blast rays & glowing ember cracks.
 */
export function createCraterDecalTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(256, 256);
  const cx = 128;
  const cy = 128;

  // Outer radial soot blast rays
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + (i % 3) * 0.08;
    const len = 84 + ((i * 29) % 42);
    ctx.strokeStyle = 'rgba(14, 12, 11, 0.55)';
    ctx.lineWidth = 4 + (i % 5) * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }

  // Main charred blast basin
  const baseGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 116);
  baseGrad.addColorStop(0, 'rgba(12, 8, 6, 0.98)');
  baseGrad.addColorStop(0.45, 'rgba(20, 16, 14, 0.92)');
  baseGrad.addColorStop(0.72, 'rgba(34, 26, 22, 0.62)');
  baseGrad.addColorStop(1, 'rgba(20, 16, 14, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Molten glowing center cracks
  const emberGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 42);
  emberGrad.addColorStop(0, 'rgba(255, 195, 65, 0.95)');
  emberGrad.addColorStop(0.45, 'rgba(255, 78, 12, 0.78)');
  emberGrad.addColorStop(1, 'rgba(180, 20, 0, 0)');
  ctx.fillStyle = emberGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an atmospheric vertical gradient sky dome texture for any weather preset.
 */
export function createSkyGradientTexture(top: string, mid: string, horizon: string): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(32, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, top);
  g.addColorStop(0.42, mid);
  g.addColorStop(0.54, horizon);
  g.addColorStop(1.0, horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a rich equirectangular Night Sky texture featuring:
 * - Deep zenith midnight indigo transitioning to natural blue-violet horizon
 * - Sweeping Milky Way galactic band with bright star-dust clusters & dark dust lanes
 * - Subtle cosmic blue-indigo & violet nebula clouds
 */
export function createNightSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const [c, ctx] = createCanvas(w, h);

  // Base vertical night sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#020510');
  grad.addColorStop(0.24, '#050b1f');
  grad.addColorStop(0.42, '#0b1636');
  grad.addColorStop(0.51, '#1a274d');
  grad.addColorStop(0.57, '#242e57');
  grad.addColorStop(1.0, '#0c1226');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle cosmic nebula clouds (deep cyan-blue & soft violet)
  const nebulae: Array<[number, number, number, string]> = [
    [220, 125, 190, 'rgba(56, 102, 210, 0.14)'],
    [470, 95, 220, 'rgba(116, 78, 198, 0.14)'],
    [710, 138, 210, 'rgba(42, 132, 195, 0.12)'],
    [880, 105, 170, 'rgba(138, 86, 206, 0.11)'],
    [130, 180, 160, 'rgba(65, 118, 214, 0.10)'],
  ];
  for (const [nx, ny, r, col] of nebulae) {
    const ng = ctx.createRadialGradient(nx, ny, 8, nx, ny, r);
    ng.addColorStop(0, col);
    ng.addColorStop(0.6, col.replace(/0\.\d+\)/, '0.04)'));
    ng.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sweeping Milky Way galactic band arching across upper hemisphere
  ctx.save();
  for (let i = 0; i < 160; i++) {
    const t = i / 160;
    const x = t * w;
    const archY = 170 - Math.sin(t * Math.PI * 1.15 + 0.25) * 110 + Math.sin(t * 9) * 10;
    const radius = 38 + Math.sin(t * Math.PI) * 58;
    const mwGrad = ctx.createRadialGradient(x, archY, 2, x, archY, radius);
    mwGrad.addColorStop(0, 'rgba(205, 224, 255, 0.12)');
    mwGrad.addColorStop(0.45, 'rgba(128, 152, 226, 0.065)');
    mwGrad.addColorStop(1, 'rgba(20, 30, 64, 0)');
    ctx.fillStyle = mwGrad;
    ctx.beginPath();
    ctx.arc(x, archY, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark galactic rift dust lane inside the Milky Way core
  for (let i = 0; i < 65; i++) {
    const t = 0.12 + (i / 65) * 0.76;
    const x = t * w;
    const archY = 172 - Math.sin(t * Math.PI * 1.15 + 0.25) * 108 + Math.cos(t * 14) * 5;
    const r = 14 + (i % 5) * 4;
    const dg = ctx.createRadialGradient(x, archY, 1, x, archY, r);
    dg.addColorStop(0, 'rgba(3, 6, 16, 0.32)');
    dg.addColorStop(1, 'rgba(3, 6, 16, 0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(x, archY, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Generates a realistic cratered full Moon albedo texture with maria basins & highland rims.
 */
export function createMoonTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft illuminated lunar disc
  const base = ctx.createRadialGradient(cx - 18, cy - 18, 12, cx, cy, size * 0.49);
  base.addColorStop(0.0, '#fbfdff');
  base.addColorStop(0.65, '#e2e9f2');
  base.addColorStop(0.92, '#b9c6d8');
  base.addColorStop(1.0, 'rgba(180, 198, 224, 0)');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.455, 0, Math.PI * 2);
  ctx.clip();

  // Lunar Maria (dark basaltic plains)
  const maria: Array<[number, number, number, number, number]> = [
    [98, 92, 42, 34, 0.28],
    [152, 108, 36, 44, 0.24],
    [122, 148, 48, 26, 0.20],
    [76, 134, 28, 32, 0.22],
    [168, 152, 26, 24, 0.18],
  ];
  for (const [mx, my, rx, ry, alpha] of maria) {
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, Math.max(rx, ry));
    mg.addColorStop(0, `rgba(92, 104, 124, ${alpha})`);
    mg.addColorStop(1, 'rgba(92, 104, 124, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Impact craters with bright rim highlights
  const craters: Array<[number, number, number]> = [
    [116, 174, 14], [154, 78, 11], [86, 112, 9], [168, 128, 8],
    [134, 120, 7], [96, 158, 10], [142, 166, 6], [78, 82, 7],
  ];
  for (const [x, y, r] of craters) {
    ctx.fillStyle = 'rgba(110, 122, 140, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x - 1, y - 1, r, -Math.PI * 0.85, Math.PI * 0.2);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  return createRadialSpriteTexture([
    [0.0, 'rgba(255, 255, 255, 0.98)'],
    [0.45, 'rgba(232, 244, 255, 0.78)'],
    [1.0, 'rgba(210, 232, 252, 0)'],
  ]);
}

export function createSandTexture(): THREE.CanvasTexture {
  return createRadialSpriteTexture([
    [0.0, 'rgba(244, 206, 148, 0.75)'],
    [0.5, 'rgba(214, 162, 102, 0.42)'],
    [1.0, 'rgba(186, 134, 78, 0)'],
  ]);
}

let cachedAfterburnerFlameTex: THREE.CanvasTexture | null = null;
let cachedShockDiamondTex: THREE.CanvasTexture | null = null;
let cachedContactShadowTex: THREE.CanvasTexture | null = null;

/**
 * Generates a soft, smooth volumetric supersonic afterburner plasma plume texture
 * (eliminates harsh geometric cone edges in favor of authentic jet-exhaust falloff).
 */
export function createAfterburnerFlameTexture(): THREE.CanvasTexture {
  if (cachedAfterburnerFlameTex) return cachedAfterburnerFlameTex;
  const [c, ctx] = createCanvas(128, 256);

  // Longitudinal & radial Gaussian plasma falloff: bright hot nozzle exit at top (v=1 -> y=0) tapering smoothly aft
  const img = ctx.createImageData(128, 256);
  const data = img.data;
  for (let y = 0; y < 256; y++) {
    const v = y / 255; // 0 = nozzle throat, 1 = tail tip
    const widthProfile = Math.max(0.08, 1.0 - v * 0.84) * (0.85 + 0.15 * Math.sin(v * Math.PI * 5.5));
    const longFade = Math.pow(1.0 - v, 1.15) * Math.min(1.0, v * 12.0 + 0.35);
    // Subtle supersonic Mach shock-node brightenings along plume axis
    const shockBoost = 1.0 + 0.42 * Math.pow(Math.max(0, Math.sin(v * Math.PI * 6.5 - 0.5)), 4) * (1.0 - v);
    for (let x = 0; x < 128; x++) {
      const dx = Math.abs((x / 127) * 2 - 1);
      const radial = Math.max(0, 1.0 - dx / widthProfile);
      const intensity = Math.min(1.0, Math.pow(radial, 1.85) * longFade * shockBoost);
      const idx = (y * 128 + x) * 4;
      data[idx] = 255;
      data[idx + 1] = Math.round(215 + 40 * Math.pow(radial, 2));
      data[idx + 2] = Math.round(170 + 85 * Math.pow(radial, 3));
      data[idx + 3] = Math.round(intensity * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedAfterburnerFlameTex = tex;
  return tex;
}

/**
 * Generates a bright radial Mach shock-diamond exhaust disc texture.
 */
export function createShockDiamondTexture(): THREE.CanvasTexture {
  if (cachedShockDiamondTex) return cachedShockDiamondTex;
  cachedShockDiamondTex = createRadialSpriteTexture([
    [0.0, 'rgba(255, 252, 240, 1.0)'],
    [0.32, 'rgba(255, 220, 145, 0.88)'],
    [0.65, 'rgba(255, 130, 50, 0.32)'],
    [1.0, 'rgba(255, 90, 20, 0)'],
  ]);
  return cachedShockDiamondTex;
}

/**
 * Generates a soft elliptical grounded contact shadow under parked & hangar aircraft.
 */
export function createJetContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const [c, ctx] = createCanvas(256, 256);
  // Central fuselage shadow + subtle wingspan shadow silhouette
  const drawSoftEllipse = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
    g.addColorStop(0, `rgba(4, 8, 14, ${alpha})`);
    g.addColorStop(0.55, `rgba(4, 8, 14, ${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(4, 8, 14, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawSoftEllipse(128, 128, 38, 108, 0.62); // fuselage core
  drawSoftEllipse(128, 142, 114, 46, 0.38); // wingspan ground AO
  drawSoftEllipse(128, 206, 56, 24, 0.3); // tailplane ground AO

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactShadowTex = tex;
  return tex;
}

