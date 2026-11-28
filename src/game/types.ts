export type GameMode = 'air' | 'naval';
export type AirMap = 'snow' | 'desert' | 'city' | 'base';
export type AircraftId =
  | 'su30'
  | 'su57'
  | 'f35'
  | 'f22'
  | 'j20'
  | 'a10'
  | 'mig35'
  | 'rafale'
  | 'tejas'
  | 'su35'
  | 'f15ex'
  | 'kaan'
  | 'gripen'
  | 'f16'
  | 'typhoon'
  | 'j10';
export type SkinKey = 'iaf' | 'arctic' | 'desert' | 'stealth' | 'national';
export type NationalFlagId = 'india' | 'russia' | 'usa' | 'china' | 'france' | 'turkey' | 'sweden' | 'eu';
export type AirDifficulty = 'slow' | 'normal' | 'fast' | 'ace';
export type NavalDifficulty = 'easy' | 'medium' | 'hard';
export type HudTheme = 'green' | 'amber' | 'cyan';
export type TimeOfDay = 'day' | 'night';
export type WeatherMode =
  | 'clear'
  | 'overcast'
  | 'storm'
  | 'dusk'
  | 'light_snow'
  | 'heavy_snow'
  | 'light_wind'
  | 'sandstorm';
export type AppPhase = 'title' | 'playing' | 'cinematic' | 'paused' | 'victory' | 'gameover';
export type CameraMode = 'chase' | 'cockpit';

export type DefenceSystemId =
  | 's400'
  | 'akash'
  | 'patriot'
  | 'thaad'
  | 'irondome'
  | 'hq9'
  | 's300'
  | 'nasams';

export const DEFENCE_SYSTEM_IDS: DefenceSystemId[] = [
  's400',
  'akash',
  'patriot',
  'thaad',
  'irondome',
  'hq9',
  's300',
  'nasams',
];

export type DefenceConfig = Record<DefenceSystemId, number>;

export const DEFAULT_DEFENCE_CONFIG: DefenceConfig = {
  s400: 1,
  akash: 1,
  patriot: 1,
  thaad: 0,
  irondome: 1,
  hq9: 0,
  s300: 0,
  nasams: 1,
};

export interface DefenceSystemSpec {
  id: DefenceSystemId;
  name: string;
  shortName: string;
  country: string;
  role: string;
  description: string;
  rangeM: number;
  cooldownSec: number;
  missileSpeed: number;
  missileDmg: number;
  maxHp: number;
  salvoSize: number;
  imagePath: string;
  accentHex: string;
}

export const DEFENCE_SYSTEMS_CATALOG: Record<DefenceSystemId, DefenceSystemSpec> = {
  s400: {
    id: 's400',
    name: 'S-400 Triumf',
    shortName: 'S-400',
    country: 'Russia',
    role: 'Long-Range Strategic SAM',
    description: 'Quad-canister heavy strategic air defence battery with wide-envelope phased-array acquisition and high-speed interceptors.',
    rangeM: 1750,
    cooldownSec: 12.5,
    missileSpeed: 196,
    missileDmg: 38,
    maxHp: 220,
    salvoSize: 1,
    imagePath: '/src/assets/images/sam_s400_1795238909091.jpg',
    accentHex: '#ef4444',
  },
  akash: {
    id: 'akash',
    name: 'Akash Missile Defence System',
    shortName: 'AKASH',
    country: 'India',
    role: 'Medium-Range Mobile SAM',
    description: 'Mobile triple-rail tactical missile battery paired with Rajendra 3D tracking radar for agile medium-altitude area defence.',
    rangeM: 1250,
    cooldownSec: 8.8,
    missileSpeed: 174,
    missileDmg: 28,
    maxHp: 170,
    salvoSize: 1,
    imagePath: '/src/assets/images/sam_akash_1795238909504.jpg',
    accentHex: '#f59e0b',
  },
  patriot: {
    id: 'patriot',
    name: 'Patriot Air Defence System',
    shortName: 'PATRIOT',
    country: 'United States',
    role: 'Theater High-Altitude SAM',
    description: 'Slant-launched quad-canister PAC-3 battery guided by AN/MPQ-65 radar for high-precision multi-target air interdiction.',
    rangeM: 1620,
    cooldownSec: 11.0,
    missileSpeed: 188,
    missileDmg: 35,
    maxHp: 210,
    salvoSize: 1,
    imagePath: '/src/assets/images/sam_patriot_1795238908683.jpg',
    accentHex: '#38bdf8',
  },
  thaad: {
    id: 'thaad',
    name: 'THAAD',
    shortName: 'THAAD',
    country: 'United States',
    role: 'Terminal High-Altitude Interceptor',
    description: 'Eight-cell heavy kinetic interceptor launcher engineered for extreme-velocity high-altitude air threat neutralization.',
    rangeM: 1850,
    cooldownSec: 14.0,
    missileSpeed: 210,
    missileDmg: 42,
    maxHp: 230,
    salvoSize: 1,
    imagePath: '/src/assets/images/sam_thaad_1795238909162.jpg',
    accentHex: '#60a5fa',
  },
  irondome: {
    id: 'irondome',
    name: 'Iron Dome',
    shortName: 'IRON DOME',
    country: 'Israel',
    role: 'Rapid Short-Range Point Defence',
    description: '20-cell rapid-response Tamir interceptor pod delivering fast reaction cycles and high-agility close-range point defence.',
    rangeM: 980,
    cooldownSec: 6.4,
    missileSpeed: 168,
    missileDmg: 22,
    maxHp: 150,
    salvoSize: 2,
    imagePath: '/src/assets/images/sam_irondome_1795238909380.jpg',
    accentHex: '#22d3ee',
  },
  hq9: {
    id: 'hq9',
    name: 'HQ-9',
    shortName: 'HQ-9',
    country: 'China',
    role: 'Long-Range Vertical-Launch SAM',
    description: 'Four-tube cold-launch strategic battery with phased-array fire control protecting high-value airbase corridors.',
    rangeM: 1660,
    cooldownSec: 11.8,
    missileSpeed: 186,
    missileDmg: 34,
    maxHp: 205,
    salvoSize: 1,
    imagePath: '/src/assets/images/sam_hq9_1795238909393.jpg',
    accentHex: '#fb923c',
  },
  s300: {
    id: 's300',
    name: 'S-300',
    shortName: 'S-300',
    country: 'Russia',
    role: 'Area Denial Heavy SAM',
    description: 'Battle-proven vertical four-tube TEL launcher with mast-mounted surveillance radar enforcing dense perimeter airspace control.',
    rangeM: 1520,
    cooldownSec: 10.6,
    missileSpeed: 180,
    missileDmg: 32,
    maxHp: 195,
    salvoSize: 1,
    imagePath: '/src/assets/images/sam_s300_1795238909029.jpg',
    accentHex: '#f87171',
  },
  nasams: {
    id: 'nasams',
    name: 'NASAMS',
    shortName: 'NASAMS',
    country: 'Norway / United States',
    role: 'Networked Medium-Range SAM',
    description: 'Six-cell AMRAAM canister launcher networked with Sentinel radar for rapid medium-range airbase perimeter defence.',
    rangeM: 1180,
    cooldownSec: 8.0,
    missileSpeed: 176,
    missileDmg: 26,
    maxHp: 165,
    salvoSize: 1,
    imagePath: '/src/assets/images/sam_nasams_1795238908410.jpg',
    accentHex: '#34d399',
  },
};

export type EnemyAircraftArchetype =
  | 'light_single'
  | 'twin_heavy'
  | 'stealth_twin'
  | 'stealth_single'
  | 'canard_delta'
  | 'stealth_canard'
  | 'attack_twin';

export interface EnemyAircraftSpec {
  id: string;
  name: string;
  shortLabel: string;
  country: string;
  archetype: EnemyAircraftArchetype;
  bodyColor: number;
  accentColor: number;
  trimColor: number;
  speedMul: number;
  turnMul: number;
  hpMul: number;
}

export const ENEMY_AIRCRAFT_CATALOG: EnemyAircraftSpec[] = [
  { id: 'f16', name: 'F-16 Fighting Falcon', shortLabel: 'F-16', country: 'USA', archetype: 'light_single', bodyColor: 0x7e8a96, accentColor: 0x485461, trimColor: 0x94a3b8, speedMul: 1.0, turnMul: 1.05, hpMul: 0.95 },
  { id: 'f15', name: 'F-15 Eagle', shortLabel: 'F-15', country: 'USA', archetype: 'twin_heavy', bodyColor: 0x7c8896, accentColor: 0x4b5766, trimColor: 0x60a5fa, speedMul: 1.08, turnMul: 0.98, hpMul: 1.15 },
  { id: 'f22', name: 'F-22 Raptor', shortLabel: 'F-22', country: 'USA', archetype: 'stealth_twin', bodyColor: 0x5c6673, accentColor: 0x3b434d, trimColor: 0xcbd5e1, speedMul: 1.14, turnMul: 1.14, hpMul: 1.15 },
  { id: 'f35', name: 'F-35 Lightning II', shortLabel: 'F-35', country: 'USA', archetype: 'stealth_single', bodyColor: 0x4d5661, accentColor: 0x343b44, trimColor: 0x94a3b8, speedMul: 1.04, turnMul: 1.02, hpMul: 1.1 },
  { id: 'su27', name: 'Su-27 Flanker', shortLabel: 'SU-27', country: 'Russia', archetype: 'twin_heavy', bodyColor: 0x6c8ca3, accentColor: 0x426178, trimColor: 0x38bdf8, speedMul: 1.06, turnMul: 1.06, hpMul: 1.12 },
  { id: 'su30', name: 'Su-30 Flanker', shortLabel: 'SU-30', country: 'Russia', archetype: 'twin_heavy', bodyColor: 0x6d7d8c, accentColor: 0x3d4b58, trimColor: 0xf59e0b, speedMul: 1.05, turnMul: 1.08, hpMul: 1.14 },
  { id: 'su35', name: 'Su-35 Flanker', shortLabel: 'SU-35', country: 'Russia', archetype: 'twin_heavy', bodyColor: 0x475c6e, accentColor: 0x2d3f4f, trimColor: 0xef4444, speedMul: 1.1, turnMul: 1.12, hpMul: 1.16 },
  { id: 'su57', name: 'Su-57 Felon', shortLabel: 'SU-57', country: 'Russia', archetype: 'stealth_twin', bodyColor: 0x5a748c, accentColor: 0x2d4154, trimColor: 0x38bdf8, speedMul: 1.13, turnMul: 1.14, hpMul: 1.16 },
  { id: 'mig29', name: 'MiG-29 Fulcrum', shortLabel: 'MIG-29', country: 'Russia', archetype: 'twin_heavy', bodyColor: 0x778287, accentColor: 0x4c585c, trimColor: 0xdc2626, speedMul: 1.04, turnMul: 1.08, hpMul: 0.98 },
  { id: 'mig35', name: 'MiG-35', shortLabel: 'MIG-35', country: 'Russia', archetype: 'twin_heavy', bodyColor: 0x5d6b78, accentColor: 0x36434f, trimColor: 0x38bdf8, speedMul: 1.07, turnMul: 1.1, hpMul: 1.04 },
  { id: 'j10', name: 'Chengdu J-10', shortLabel: 'J-10', country: 'China', archetype: 'canard_delta', bodyColor: 0x828c96, accentColor: 0x545f69, trimColor: 0xf59e0b, speedMul: 1.02, turnMul: 1.06, hpMul: 0.96 },
  { id: 'j20', name: 'Chengdu J-20', shortLabel: 'J-20', country: 'China', archetype: 'stealth_canard', bodyColor: 0x4f5863, accentColor: 0x313840, trimColor: 0xdc2626, speedMul: 1.12, turnMul: 1.08, hpMul: 1.14 },
  { id: 'jf17', name: 'JF-17 Thunder', shortLabel: 'JF-17', country: 'Pakistan', archetype: 'light_single', bodyColor: 0x8c97a2, accentColor: 0x525d69, trimColor: 0x15803d, speedMul: 0.98, turnMul: 1.02, hpMul: 0.92 },
  { id: 'typhoon', name: 'Eurofighter Typhoon', shortLabel: 'TYPHOON', country: 'Europe', archetype: 'canard_delta', bodyColor: 0x86909c, accentColor: 0x58626e, trimColor: 0x60a5fa, speedMul: 1.09, turnMul: 1.1, hpMul: 1.06 },
  { id: 'rafale', name: 'Dassault Rafale', shortLabel: 'RAFALE', country: 'France', archetype: 'canard_delta', bodyColor: 0x737d87, accentColor: 0x4b545e, trimColor: 0xef4444, speedMul: 1.06, turnMul: 1.12, hpMul: 1.06 },
  { id: 'gripen', name: 'Saab JAS 39 Gripen', shortLabel: 'GRIPEN', country: 'Sweden', archetype: 'canard_delta', bodyColor: 0x6c7a82, accentColor: 0x455259, trimColor: 0xfacc15, speedMul: 1.03, turnMul: 1.11, hpMul: 0.96 },
  { id: 'tejas', name: 'HAL Tejas', shortLabel: 'TEJAS', country: 'India', archetype: 'canard_delta', bodyColor: 0x808c99, accentColor: 0x4c5866, trimColor: 0xff9933, speedMul: 1.01, turnMul: 1.11, hpMul: 0.94 },
  { id: 'kaan', name: 'TAI KAAN', shortLabel: 'KAAN', country: 'Turkey', archetype: 'stealth_twin', bodyColor: 0x566270, accentColor: 0x313a45, trimColor: 0xe30a17, speedMul: 1.12, turnMul: 1.1, hpMul: 1.14 },
  { id: 'f15ex', name: 'F-15EX Eagle II', shortLabel: 'F-15EX', country: 'USA', archetype: 'twin_heavy', bodyColor: 0x72808e, accentColor: 0x465260, trimColor: 0x38bdf8, speedMul: 1.14, turnMul: 1.01, hpMul: 1.2 },
];

export const ALLY_AIRCRAFT_CATALOG: EnemyAircraftSpec[] = [
  ...ENEMY_AIRCRAFT_CATALOG,
  { id: 'a10', name: 'A-10 Thunderbolt II', shortLabel: 'A-10', country: 'USA', archetype: 'attack_twin', bodyColor: 0x6a7680, accentColor: 0x47515a, trimColor: 0x34d399, speedMul: 0.88, turnMul: 0.96, hpMul: 1.45 },
];

export interface GameConfig {
  gameMode: GameMode;
  map: AirMap;
  aircraft: AircraftId;
  skin: SkinKey;
  timeOfDay: TimeOfDay;
  enemyCount: number;
  allyCount: number;
  difficulty: AirDifficulty;
  carrierCount: number;
  warshipCount: number;
  navalDifficulty: NavalDifficulty;
  sensitivity: number;
  soundEnabled: boolean;
  hudTheme: HudTheme;
  autoLock: boolean;
  weather: WeatherMode;
  militaryDefences: DefenceConfig;
}

export const DEFAULT_CONFIG: GameConfig = {
  gameMode: 'air',
  map: 'snow',
  aircraft: 'su30',
  skin: 'iaf',
  timeOfDay: 'day',
  enemyCount: 4,
  allyCount: 0,
  difficulty: 'normal',
  carrierCount: 2,
  warshipCount: 4,
  navalDifficulty: 'medium',
  sensitivity: 1.0,
  soundEnabled: true,
  hudTheme: 'green',
  autoLock: true,
  weather: 'clear',
  militaryDefences: { ...DEFAULT_DEFENCE_CONFIG },
};

const STORAGE_KEY = 'skydominion_config_v2';

export const AIRCRAFT_IDS: AircraftId[] = [
  'su30',
  'su57',
  'f35',
  'f22',
  'j20',
  'a10',
  'mig35',
  'rafale',
  'tejas',
  'su35',
  'f15ex',
  'kaan',
  'gripen',
  'f16',
  'typhoon',
  'j10',
];
export const STANDARD_SKIN_KEYS: SkinKey[] = ['iaf', 'stealth', 'arctic', 'desert'];
export const SKIN_KEYS: SkinKey[] = ['iaf', 'stealth', 'arctic', 'desert', 'national'];

export interface SkinPalette {
  name: string;
  category: string;
  body: number;
  accent: number;
  belly: number;
  nose: number;
  trim: number;
  canopy: number;
  swatchPrimary: string;
  swatchAccent: string;
  pattern:
    | 'solid'
    | 'digital'
    | 'desert'
    | 'stealth'
    | 'splinter'
    | 'specops'
    | 'flag_india'
    | 'flag_russia'
    | 'flag_usa_f35'
    | 'flag_usa_f22'
    | 'flag_china'
    | 'flag_usa_a10'
    | 'flag_russia_mig35'
    | 'flag_france_rafale'
    | 'flag_india_tejas'
    | 'flag_russia_su35'
    | 'flag_usa_f15ex'
    | 'flag_turkey_kaan'
    | 'flag_sweden_gripen'
    | 'flag_usa_f16'
    | 'flag_eu_typhoon'
    | 'flag_china_j10';
  isNationalSpecial?: boolean;
  flagId?: NationalFlagId;
  countryLabel?: string;
}

export interface AircraftHandling {
  baseSpeed: number;
  boostSpeed: number;
  agilityMul: number;
  rollMul: number;
  maxHp: number;
  gunCooldown: number;
  gunDamage: number;
  missileDamage: number;
  cannonLabel: string;
  radarLabel: string;
  ordnanceLabel: string;
  afterburnerColor: number;
  afterburnerCore: number;
  hasAfterburner: boolean;
  engineBaseFreq: number;
  engineBoostFreq: number;
  gunProfile: 'gsh30' | 'vulcan20' | 'gau22' | 'gau8_brrrt';
}

export interface AircraftSpec {
  id: AircraftId;
  name: string;
  designation: string;
  role: string;
  origin: string;
  tagline: string;
  stats: {
    speed: number;
    agility: number;
    maneuverability: number;
    durability: number;
  };
  handling: AircraftHandling;
  skins: Record<SkinKey, SkinPalette>;
}

export const AIRCRAFT_CATALOG: Record<AircraftId, AircraftSpec> = {
  su30: {
    id: 'su30',
    name: 'Su-30MKI Flanker-H',
    designation: 'SU-30MKI',
    role: 'Air Superiority Heavy Fighter',
    origin: 'Multirole Twin-Engine TVC',
    tagline: 'Super-maneuverable thrust-vectoring air dominance fighter with tandem canards and heavy missile payload.',
    stats: { speed: 88, agility: 92, maneuverability: 95, durability: 82 },
    handling: {
      baseSpeed: 82,
      boostSpeed: 146,
      agilityMul: 1.0,
      rollMul: 1.0,
      maxHp: 100,
      gunCooldown: 0.082,
      gunDamage: 16,
      missileDamage: 120,
      cannonLabel: '30MM GSH',
      radarLabel: 'SU-30MKI · BARS-N011M',
      ordnanceLabel: 'ORD: GSH-30-1 / R-77 AAM',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xffa63d,
      hasAfterburner: true,
      engineBaseFreq: 320,
      engineBoostFreq: 920,
      gunProfile: 'gsh30',
    },
    skins: {
      iaf: {
        name: 'IAF Superiority Grey',
        category: 'Standard Military',
        body: 0x7b8998,
        accent: 0x4b5764,
        belly: 0x9aa8b6,
        nose: 0x353f4a,
        trim: 0xea7317,
        canopy: 0x1a334e,
        swatchPrimary: '#7b8998',
        swatchAccent: '#ea7317',
        pattern: 'solid',
      },
      stealth: {
        name: 'Stealth Obsidian',
        category: 'Dark Stealth Tactical',
        body: 0x1f242d,
        accent: 0x12151b,
        belly: 0x2c323e,
        nose: 0x0b0d11,
        trim: 0xdc2626,
        canopy: 0x3a2510,
        swatchPrimary: '#1f242d',
        swatchAccent: '#dc2626',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Arctic Digital Camo',
        category: 'Arctic White & Grey',
        body: 0xdce6f0,
        accent: 0x5c6e82,
        belly: 0xc2d0de,
        nose: 0x2c3948,
        trim: 0x38bdf8,
        canopy: 0x102840,
        swatchPrimary: '#dce6f0',
        swatchAccent: '#38bdf8',
        pattern: 'digital',
      },
      desert: {
        name: 'Desert Storm Spec-Ops',
        category: 'Special Operations',
        body: 0xc49c62,
        accent: 0x7a5733,
        belly: 0xd8c39f,
        nose: 0x47331e,
        trim: 0xd97706,
        canopy: 0x2b2015,
        swatchPrimary: '#c49c62',
        swatchAccent: '#7a5733',
        pattern: 'desert',
      },
      national: {
        name: 'India Tricolor Special',
        category: 'National Special Edition',
        body: 0xf1f5f9,
        accent: 0xff9933,
        belly: 0x138808,
        nose: 0x1e3a8a,
        trim: 0xff9933,
        canopy: 0x162d54,
        swatchPrimary: '#ff9933',
        swatchAccent: '#138808',
        pattern: 'flag_india',
        isNationalSpecial: true,
        flagId: 'india',
        countryLabel: 'India',
      },
    },
  },
  su57: {
    id: 'su57',
    name: 'Su-57 Felon',
    designation: 'SU-57 FELON',
    role: '5th-Gen Stealth Air Dominance',
    origin: 'Twin-Engine Blended Stealth',
    tagline: 'Chined 5th-generation stealth platform combining Mach 2 supercruise with wide-axis thrust-vectoring agility.',
    stats: { speed: 94, agility: 95, maneuverability: 96, durability: 84 },
    handling: {
      baseSpeed: 88,
      boostSpeed: 158,
      agilityMul: 1.09,
      rollMul: 1.08,
      maxHp: 105,
      gunCooldown: 0.076,
      gunDamage: 17,
      missileDamage: 126,
      cannonLabel: '30MM 9A1',
      radarLabel: 'SU-57 · N036 BYELKA AESA',
      ordnanceLabel: 'ORD: 9A1-4071K / R-77M',
      afterburnerColor: 0x60a5fa,
      afterburnerCore: 0xfb923c,
      hasAfterburner: true,
      engineBaseFreq: 350,
      engineBoostFreq: 990,
      gunProfile: 'gsh30',
    },
    skins: {
      iaf: {
        name: 'T-50 Pixel Blue Splinter',
        category: 'Standard Military',
        body: 0x647e96,
        accent: 0x2e4359,
        belly: 0x9ec5de,
        nose: 0xdce6f2,
        trim: 0x38bdf8,
        canopy: 0x2a2415,
        swatchPrimary: '#647e96',
        swatchAccent: '#9ec5de',
        pattern: 'splinter',
      },
      stealth: {
        name: 'Phantom Carbon RAM',
        category: 'Dark Stealth Tactical',
        body: 0x1b2029,
        accent: 0x0f131a,
        belly: 0x272e3a,
        nose: 0x141820,
        trim: 0xef4444,
        canopy: 0x422d12,
        swatchPrimary: '#1b2029',
        swatchAccent: '#ef4444',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Boreal Frost Digital',
        category: 'Arctic White & Grey',
        body: 0xe2eaf2,
        accent: 0x67798c,
        belly: 0xcbd7e3,
        nose: 0x425161,
        trim: 0x0ea5e9,
        canopy: 0x142c44,
        swatchPrimary: '#e2eaf2',
        swatchAccent: '#67798c',
        pattern: 'digital',
      },
      desert: {
        name: 'Vanguard Gold Crimson',
        category: 'Special Operations',
        body: 0x313842,
        accent: 0x8f2222,
        belly: 0x22272f,
        nose: 0x16191f,
        trim: 0xf59e0b,
        canopy: 0x5c3c10,
        swatchPrimary: '#313842',
        swatchAccent: '#f59e0b',
        pattern: 'specops',
      },
      national: {
        name: 'Russia Tricolor Special',
        category: 'National Special Edition',
        body: 0xf1f5f9,
        accent: 0x0039a6,
        belly: 0xd52b1e,
        nose: 0x0f2554,
        trim: 0xd52b1e,
        canopy: 0x182b4d,
        swatchPrimary: '#0039a6',
        swatchAccent: '#d52b1e',
        pattern: 'flag_russia',
        isNationalSpecial: true,
        flagId: 'russia',
        countryLabel: 'Russia',
      },
    },
  },
  f35: {
    id: 'f35',
    name: 'F-35 Lightning II',
    designation: 'F-35A LIGHTNING',
    role: '5th-Gen Stealth Strike Fighter',
    origin: 'Single-Engine F135 Multirole',
    tagline: 'Sensor-fused stealth strike fighter built for precision naval & ground penetration with blistering F135 thrust.',
    stats: { speed: 86, agility: 85, maneuverability: 84, durability: 88 },
    handling: {
      baseSpeed: 84,
      boostSpeed: 150,
      agilityMul: 0.98,
      rollMul: 1.04,
      maxHp: 112,
      gunCooldown: 0.068,
      gunDamage: 15,
      missileDamage: 132,
      cannonLabel: '25MM GAU-22',
      radarLabel: 'F-35A · AN/APG-81 AESA',
      ordnanceLabel: 'ORD: GAU-22/A / AIM-120D',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xfbbf24,
      hasAfterburner: true,
      engineBaseFreq: 295,
      engineBoostFreq: 860,
      gunProfile: 'gau22',
    },
    skins: {
      iaf: {
        name: 'Have Glass V Tactical',
        category: 'Standard Military',
        body: 0x525b66,
        accent: 0x3c444d,
        belly: 0x5d6773,
        nose: 0x454d57,
        trim: 0x94a3b8,
        canopy: 0x5a4318,
        swatchPrimary: '#525b66',
        swatchAccent: '#94a3b8',
        pattern: 'stealth',
      },
      stealth: {
        name: 'Nighthawk Matte Charcoal',
        category: 'Dark Stealth Tactical',
        body: 0x1a1e26,
        accent: 0x101319,
        belly: 0x222730,
        nose: 0x0e1116,
        trim: 0x38bdf8,
        canopy: 0x6b4d16,
        swatchPrimary: '#1a1e26',
        swatchAccent: '#38bdf8',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Nordic Glaciers Camo',
        category: 'Arctic White & Grey',
        body: 0xdbe5ef,
        accent: 0x617284,
        belly: 0xc5d2df,
        nose: 0x465463,
        trim: 0x0284c7,
        canopy: 0x23384d,
        swatchPrimary: '#dbe5ef',
        swatchAccent: '#0284c7',
        pattern: 'digital',
      },
      desert: {
        name: 'Aggressor Sand Viper',
        category: 'Special Operations',
        body: 0xb99364,
        accent: 0x6f5236,
        belly: 0xd4bc97,
        nose: 0x4d3a27,
        trim: 0xf59e0b,
        canopy: 0x473314,
        swatchPrimary: '#b99364',
        swatchAccent: '#6f5236',
        pattern: 'desert',
      },
      national: {
        name: 'USA Lightning Patriot',
        category: 'National Special Edition',
        body: 0xf1f5f9,
        accent: 0x1e3a8a,
        belly: 0xb91c1c,
        nose: 0x172554,
        trim: 0xdc2626,
        canopy: 0x5c4214,
        swatchPrimary: '#1e3a8a',
        swatchAccent: '#dc2626',
        pattern: 'flag_usa_f35',
        isNationalSpecial: true,
        flagId: 'usa',
        countryLabel: 'United States',
      },
    },
  },
  f22: {
    id: 'f22',
    name: 'F-22 Raptor',
    designation: 'F-22 RAPTOR',
    role: 'Air Dominance Stealth Interceptor',
    origin: 'Twin-Engine 2D TVC Stealth',
    tagline: 'Apex air-superiority interceptor featuring 2D rectangular thrust-vectoring nozzles and unmatched turn authority.',
    stats: { speed: 97, agility: 98, maneuverability: 96, durability: 85 },
    handling: {
      baseSpeed: 90,
      boostSpeed: 164,
      agilityMul: 1.14,
      rollMul: 1.12,
      maxHp: 108,
      gunCooldown: 0.062,
      gunDamage: 15,
      missileDamage: 128,
      cannonLabel: '20MM M61A2',
      radarLabel: 'F-22A · AN/APG-77 AESA',
      ordnanceLabel: 'ORD: M61A2 / AIM-9X & 120D',
      afterburnerColor: 0x7dd3fc,
      afterburnerCore: 0xfdba74,
      hasAfterburner: true,
      engineBaseFreq: 370,
      engineBoostFreq: 1040,
      gunProfile: 'vulcan20',
    },
    skins: {
      iaf: {
        name: 'Raptor Metallic Ghost',
        category: 'Standard Military',
        body: 0x6c7785,
        accent: 0x46505c,
        belly: 0x8692a0,
        nose: 0x525d6b,
        trim: 0xcbd5e1,
        canopy: 0x6e511c,
        swatchPrimary: '#6c7785',
        swatchAccent: '#cbd5e1',
        pattern: 'splinter',
      },
      stealth: {
        name: 'Obsidian Apex RAM',
        category: 'Dark Stealth Tactical',
        body: 0x1d222b,
        accent: 0x11151c,
        belly: 0x29303c,
        nose: 0x12161d,
        trim: 0xf59e0b,
        canopy: 0x7c5b1a,
        swatchPrimary: '#1d222b',
        swatchAccent: '#f59e0b',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Elmendorf Arctic Splinter',
        category: 'Arctic White & Grey',
        body: 0xe3ecf4,
        accent: 0x6b7f92,
        belly: 0xc9d7e4,
        nose: 0x495868,
        trim: 0x38bdf8,
        canopy: 0x2c3e52,
        swatchPrimary: '#e3ecf4',
        swatchAccent: '#38bdf8',
        pattern: 'digital',
      },
      desert: {
        name: 'Black Ops Cobalt Edge',
        category: 'Special Operations',
        body: 0x222c3c,
        accent: 0x162030,
        belly: 0x2c3a4f,
        nose: 0x141b26,
        trim: 0x22d3ee,
        canopy: 0x5e4314,
        swatchPrimary: '#222c3c',
        swatchAccent: '#22d3ee',
        pattern: 'specops',
      },
      national: {
        name: 'USA Raptor Heritage',
        category: 'National Special Edition',
        body: 0xe2e8f0,
        accent: 0x0f295c,
        belly: 0x991b1b,
        nose: 0x1e293b,
        trim: 0xef4444,
        canopy: 0x6e511c,
        swatchPrimary: '#0f295c',
        swatchAccent: '#ef4444',
        pattern: 'flag_usa_f22',
        isNationalSpecial: true,
        flagId: 'usa',
        countryLabel: 'United States',
      },
    },
  },
  j20: {
    id: 'j20',
    name: 'Chengdu J-20',
    designation: 'J-20 MIGHTY DRAGON',
    role: 'Long-Range Stealth Interceptor',
    origin: 'Canard-Delta Twin-Engine Stealth',
    tagline: 'Sleek long-fuselage canard-delta stealth interceptor engineered for high-speed energy combat and BVR strikes.',
    stats: { speed: 95, agility: 89, maneuverability: 90, durability: 86 },
    handling: {
      baseSpeed: 89,
      boostSpeed: 160,
      agilityMul: 1.05,
      rollMul: 1.02,
      maxHp: 110,
      gunCooldown: 0.075,
      gunDamage: 16,
      missileDamage: 130,
      cannonLabel: '30MM CANNON',
      radarLabel: 'J-20 · TYPE 1475 AESA',
      ordnanceLabel: 'ORD: PL-10 / PL-15 BVR',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xfb923c,
      hasAfterburner: true,
      engineBaseFreq: 340,
      engineBoostFreq: 960,
      gunProfile: 'gsh30',
    },
    skins: {
      iaf: {
        name: 'Dragon Low-Vis Splinter',
        category: 'Standard Military',
        body: 0x5c6773,
        accent: 0x39434d,
        belly: 0x778391,
        nose: 0x454f5a,
        trim: 0xf59e0b,
        canopy: 0x4a3918,
        swatchPrimary: '#5c6773',
        swatchAccent: '#f59e0b',
        pattern: 'splinter',
      },
      stealth: {
        name: 'Shadow Dragon Matte',
        category: 'Dark Stealth Tactical',
        body: 0x191d24,
        accent: 0x0e1116,
        belly: 0x252b34,
        nose: 0x101318,
        trim: 0xdc2626,
        canopy: 0x594017,
        swatchPrimary: '#191d24',
        swatchAccent: '#dc2626',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Himalayan Frost Camo',
        category: 'Arctic White & Grey',
        body: 0xdde7f0,
        accent: 0x627385,
        belly: 0xc3d0dc,
        nose: 0x3e4b59,
        trim: 0x0ea5e9,
        canopy: 0x1b3247,
        swatchPrimary: '#dde7f0',
        swatchAccent: '#627385',
        pattern: 'digital',
      },
      desert: {
        name: 'Gobi Tactical Bronze',
        category: 'Special Operations',
        body: 0x9b825d,
        accent: 0x5c4a32,
        belly: 0xb8a381,
        nose: 0x3d3020,
        trim: 0xf59e0b,
        canopy: 0x423015,
        swatchPrimary: '#9b825d',
        swatchAccent: '#f59e0b',
        pattern: 'desert',
      },
      national: {
        name: 'China Crimson Star Special',
        category: 'National Special Edition',
        body: 0xc81e1e,
        accent: 0x991b1b,
        belly: 0x7f1d1d,
        nose: 0x450a0a,
        trim: 0xfacc15,
        canopy: 0x594017,
        swatchPrimary: '#de2910',
        swatchAccent: '#ffde00',
        pattern: 'flag_china',
        isNationalSpecial: true,
        flagId: 'china',
        countryLabel: 'China',
      },
    },
  },
  a10: {
    id: 'a10',
    name: 'A-10 Thunderbolt II',
    designation: 'A-10C WARTHOG',
    role: 'Armored Close Air Support',
    origin: 'Twin-Turbofan GAU-8 Gunship',
    tagline: 'Heavily armored titanium-tub attack aircraft built around the devastating GAU-8/A 30mm rotary cannon.',
    stats: { speed: 68, agility: 84, maneuverability: 88, durability: 100 },
    handling: {
      baseSpeed: 68,
      boostSpeed: 112,
      agilityMul: 0.94,
      rollMul: 0.92,
      maxHp: 155,
      gunCooldown: 0.045,
      gunDamage: 21,
      missileDamage: 145,
      cannonLabel: 'GAU-8 BRRRT',
      radarLabel: 'A-10C · LITENING / SADL',
      ordnanceLabel: 'ORD: GAU-8 30MM / AGM-65',
      afterburnerColor: 0xf97316,
      afterburnerCore: 0xfef08a,
      hasAfterburner: false,
      engineBaseFreq: 215,
      engineBoostFreq: 480,
      gunProfile: 'gau8_brrrt',
    },
    skins: {
      iaf: {
        name: 'Ghost Compass Grey',
        category: 'Standard Military',
        body: 0x6f7a82,
        accent: 0x4d565e,
        belly: 0x8a959e,
        nose: 0x2d3338,
        trim: 0xef4444,
        canopy: 0x1b2f40,
        swatchPrimary: '#6f7a82',
        swatchAccent: '#ef4444',
        pattern: 'solid',
      },
      stealth: {
        name: 'Night Stalker Olive-Black',
        category: 'Dark Stealth Tactical',
        body: 0x262c27,
        accent: 0x161a17,
        belly: 0x313832,
        nose: 0x111412,
        trim: 0xf59e0b,
        canopy: 0x24332a,
        swatchPrimary: '#262c27',
        swatchAccent: '#f59e0b',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Winter Warthog Camo',
        category: 'Arctic White & Grey',
        body: 0xd9e2ea,
        accent: 0x5c6873,
        belly: 0xc2cdd6,
        nose: 0x293038,
        trim: 0x38bdf8,
        canopy: 0x162938,
        swatchPrimary: '#d9e2ea',
        swatchAccent: '#5c6873',
        pattern: 'digital',
      },
      desert: {
        name: 'Sharkmouth Desert Tan',
        category: 'Special Operations',
        body: 0xb69562,
        accent: 0x6e5432,
        belly: 0xcfb68a,
        nose: 0x3b2c1a,
        trim: 0xdc2626,
        canopy: 0x2e2316,
        swatchPrimary: '#b69562',
        swatchAccent: '#dc2626',
        pattern: 'desert',
      },
      national: {
        name: 'USA Thunderbolt Tribute',
        category: 'National Special Edition',
        body: 0xe2e8f0,
        accent: 0x1d4ed8,
        belly: 0x1e293b,
        nose: 0x1e3a8a,
        trim: 0xdc2626,
        canopy: 0x1b2f40,
        swatchPrimary: '#1d4ed8',
        swatchAccent: '#dc2626',
        pattern: 'flag_usa_a10',
        isNationalSpecial: true,
        flagId: 'usa',
        countryLabel: 'United States',
      },
    },
  },
  mig35: {
    id: 'mig35',
    name: 'MiG-35',
    designation: 'MIG-35',
    role: '4++ Gen Multirole Dogfighter',
    origin: 'Russia · Twin-Engine TVC Fulcrum-F',
    tagline: 'Hyper-agile Fulcrum-F evolution with Zhuk-AE AESA radar, thrust vectoring, and lethal close-range dogfighting reflexes.',
    stats: { speed: 90, agility: 94, maneuverability: 95, durability: 79 },
    handling: {
      baseSpeed: 84,
      boostSpeed: 150,
      agilityMul: 1.07,
      rollMul: 1.12,
      maxHp: 96,
      gunCooldown: 0.08,
      gunDamage: 16,
      missileDamage: 122,
      cannonLabel: '30MM GSH',
      radarLabel: 'MIG-35 · ZHUK-AE AESA',
      ordnanceLabel: 'ORD: GSH-30-1 / R-77M AAM',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xffb347,
      hasAfterburner: true,
      engineBaseFreq: 345,
      engineBoostFreq: 965,
      gunProfile: 'gsh30',
    },
    skins: {
      iaf: {
        name: 'Fulcrum-F Naval Grey',
        category: 'Standard Military',
        body: 0x627180,
        accent: 0x3b4856,
        belly: 0x91a0ae,
        nose: 0x2c3640,
        trim: 0x38bdf8,
        canopy: 0x162f48,
        swatchPrimary: '#627180',
        swatchAccent: '#38bdf8',
        pattern: 'solid',
      },
      stealth: {
        name: 'MiG Night Phantom',
        category: 'Dark Tactical',
        body: 0x1b2029,
        accent: 0x10141b,
        belly: 0x262d38,
        nose: 0x090c11,
        trim: 0xef4444,
        canopy: 0x3b2412,
        swatchPrimary: '#1b2029',
        swatchAccent: '#ef4444',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Siberian Frost Camo',
        category: 'Arctic Digital',
        body: 0xdbe6f2,
        accent: 0x54687d,
        belly: 0xc2d1e0,
        nose: 0x2b3947,
        trim: 0x0ea5e9,
        canopy: 0x10283d,
        swatchPrimary: '#dbe6f2',
        swatchAccent: '#54687d',
        pattern: 'digital',
      },
      desert: {
        name: 'Caspian Sand Viper',
        category: 'Desert Strike',
        body: 0xc29e68,
        accent: 0x7a5b35,
        belly: 0xd8c19d,
        nose: 0x45321c,
        trim: 0xea580c,
        canopy: 0x2d2113,
        swatchPrimary: '#c29e68',
        swatchAccent: '#7a5b35',
        pattern: 'desert',
      },
      national: {
        name: 'Russia Fulcrum Special',
        category: 'National Special Edition',
        body: 0xf1f5f9,
        accent: 0x0039a6,
        belly: 0xd52b1e,
        nose: 0x0039a6,
        trim: 0xd52b1e,
        canopy: 0x152b4a,
        swatchPrimary: '#0039a6',
        swatchAccent: '#d52b1e',
        pattern: 'flag_russia_mig35',
        isNationalSpecial: true,
        flagId: 'russia',
        countryLabel: 'Russia',
      },
    },
  },
  rafale: {
    id: 'rafale',
    name: 'Dassault Rafale',
    designation: 'RAFALE',
    role: 'Omnirole Canard-Delta Fighter',
    origin: 'France · Twin-Engine Carrier & Land',
    tagline: 'French omnirole delta-canard masterpiece pairing SPECTRA electronic warfare, close-coupled agility, and Meteor-class lethality.',
    stats: { speed: 89, agility: 95, maneuverability: 96, durability: 83 },
    handling: {
      baseSpeed: 83,
      boostSpeed: 149,
      agilityMul: 1.1,
      rollMul: 1.14,
      maxHp: 102,
      gunCooldown: 0.076,
      gunDamage: 16,
      missileDamage: 126,
      cannonLabel: '30MM GIAT',
      radarLabel: 'RAFALE · RBE2-AA AESA',
      ordnanceLabel: 'ORD: GIAT 30M791 / MICA-NG',
      afterburnerColor: 0x60a5fa,
      afterburnerCore: 0xffc062,
      hasAfterburner: true,
      engineBaseFreq: 350,
      engineBoostFreq: 980,
      gunProfile: 'gsh30',
    },
    skins: {
      iaf: {
        name: "Armée de l'Air Slate",
        category: 'Standard Military',
        body: 0x747e88,
        accent: 0x4c555f,
        belly: 0x909aa4,
        nose: 0x3b434c,
        trim: 0x2563eb,
        canopy: 0x3b2c12,
        swatchPrimary: '#747e88',
        swatchAccent: '#2563eb',
        pattern: 'solid',
      },
      stealth: {
        name: 'Rafale Nocturne Carbon',
        category: 'Night Operations',
        body: 0x1f242c,
        accent: 0x12161c,
        belly: 0x2b313b,
        nose: 0x0b0e12,
        trim: 0xf59e0b,
        canopy: 0x4a3412,
        swatchPrimary: '#1f242c',
        swatchAccent: '#f59e0b',
        pattern: 'specops',
      },
      arctic: {
        name: 'Alpine Glace Camo',
        category: 'Arctic Splinter',
        body: 0xdce6f0,
        accent: 0x5c6e80,
        belly: 0xc2d0de,
        nose: 0x313e4c,
        trim: 0x38bdf8,
        canopy: 0x183049,
        swatchPrimary: '#dce6f0',
        swatchAccent: '#5c6e80',
        pattern: 'splinter',
      },
      desert: {
        name: 'Sahara Harmattan Sand',
        category: 'Desert Operations',
        body: 0xc6a36e,
        accent: 0x826038,
        belly: 0xdcc6a2,
        nose: 0x4c3720,
        trim: 0xd97706,
        canopy: 0x332412,
        swatchPrimary: '#c6a36e',
        swatchAccent: '#826038',
        pattern: 'desert',
      },
      national: {
        name: 'France Tricolore Special',
        category: 'National Special Edition',
        body: 0xf8fafc,
        accent: 0x002395,
        belly: 0xed2939,
        nose: 0x002395,
        trim: 0xed2939,
        canopy: 0x1a2e52,
        swatchPrimary: '#002395',
        swatchAccent: '#ed2939',
        pattern: 'flag_france_rafale',
        isNationalSpecial: true,
        flagId: 'france',
        countryLabel: 'France',
      },
    },
  },
  tejas: {
    id: 'tejas',
    name: 'HAL Tejas',
    designation: 'TEJAS MK1A',
    role: 'Lightweight Compound-Delta Fighter',
    origin: 'India · Single-Engine LCA Multirole',
    tagline: 'Indigenous Indian tailless compound-delta fighter delivering blistering roll authority, compact RCS, and Astra BVR precision.',
    stats: { speed: 84, agility: 93, maneuverability: 94, durability: 75 },
    handling: {
      baseSpeed: 80,
      boostSpeed: 142,
      agilityMul: 1.09,
      rollMul: 1.18,
      maxHp: 92,
      gunCooldown: 0.078,
      gunDamage: 15,
      missileDamage: 120,
      cannonLabel: '23MM GSH',
      radarLabel: 'TEJAS · UTTAM AESA',
      ordnanceLabel: 'ORD: GSH-23 / ASTRA BVR',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xffa63d,
      hasAfterburner: true,
      engineBaseFreq: 370,
      engineBoostFreq: 1020,
      gunProfile: 'gau22',
    },
    skins: {
      iaf: {
        name: 'IAF Tejas Sky Grey',
        category: 'Standard Military',
        body: 0x84909c,
        accent: 0x525e6a,
        belly: 0xa2aeb9,
        nose: 0x37414b,
        trim: 0xf97316,
        canopy: 0x1a334e,
        swatchPrimary: '#84909c',
        swatchAccent: '#f97316',
        pattern: 'solid',
      },
      stealth: {
        name: 'Tejas Kali Stealth',
        category: 'Dark Tactical',
        body: 0x222831,
        accent: 0x13171d,
        belly: 0x2e3540,
        nose: 0x0b0e12,
        trim: 0xf59e0b,
        canopy: 0x3d2810,
        swatchPrimary: '#222831',
        swatchAccent: '#f59e0b',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Ladakh Glacier Camo',
        category: 'High-Altitude Snow',
        body: 0xe2ebf3,
        accent: 0x627488,
        belly: 0xc9d7e4,
        nose: 0x334150,
        trim: 0x38bdf8,
        canopy: 0x142c44,
        swatchPrimary: '#e2ebf3',
        swatchAccent: '#627488',
        pattern: 'digital',
      },
      desert: {
        name: 'Thar Dune Tactical',
        category: 'Desert Operations',
        body: 0xc7a065,
        accent: 0x7e5a31,
        belly: 0xdbc59e,
        nose: 0x48331a,
        trim: 0xea580c,
        canopy: 0x2f2213,
        swatchPrimary: '#c7a065',
        swatchAccent: '#7e5a31',
        pattern: 'desert',
      },
      national: {
        name: 'India Tejas Tricolor',
        category: 'National Special Edition',
        body: 0xf8fafc,
        accent: 0xff9933,
        belly: 0x138808,
        nose: 0x1d3b8a,
        trim: 0xff9933,
        canopy: 0x162d54,
        swatchPrimary: '#ff9933',
        swatchAccent: '#138808',
        pattern: 'flag_india_tejas',
        isNationalSpecial: true,
        flagId: 'india',
        countryLabel: 'India',
      },
    },
  },
  su35: {
    id: 'su35',
    name: 'Sukhoi Su-35',
    designation: 'SU-35S',
    role: 'Super-Maneuverable Air Dominance',
    origin: 'Russia · Heavy Twin-Engine Flanker-E',
    tagline: 'Ultimate Flanker evolution with twin 3D thrust-vectoring Saturn AL-41F1S engines, Irbis-E radar, and devastating energy retention.',
    stats: { speed: 94, agility: 95, maneuverability: 97, durability: 86 },
    handling: {
      baseSpeed: 86,
      boostSpeed: 155,
      agilityMul: 1.09,
      rollMul: 1.06,
      maxHp: 108,
      gunCooldown: 0.08,
      gunDamage: 17,
      missileDamage: 128,
      cannonLabel: '30MM GSH',
      radarLabel: 'SU-35S · IRBIS-E PESA',
      ordnanceLabel: 'ORD: GSH-30-1 / R-37M AAM',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xff9e2c,
      hasAfterburner: true,
      engineBaseFreq: 305,
      engineBoostFreq: 900,
      gunProfile: 'gsh30',
    },
    skins: {
      iaf: {
        name: 'Flanker-E Sky Blue',
        category: 'Air Superiority',
        body: 0x62839d,
        accent: 0x3b5870,
        belly: 0x9cb8cc,
        nose: 0xdce6f0,
        trim: 0xef4444,
        canopy: 0x162f47,
        swatchPrimary: '#62839d',
        swatchAccent: '#ef4444',
        pattern: 'splinter',
      },
      stealth: {
        name: 'Su-35 Dark Eggplant',
        category: 'VKS Tactical Dark',
        body: 0x2c3342,
        accent: 0x1a1f29,
        belly: 0x688ba4,
        nose: 0x1c222d,
        trim: 0x38bdf8,
        canopy: 0x263242,
        swatchPrimary: '#2c3342',
        swatchAccent: '#688ba4',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Barents Arctic Splinter',
        category: 'Polar Patrol',
        body: 0xd7e4ef,
        accent: 0x4b6378,
        belly: 0xbecfdc,
        nose: 0x2a3846,
        trim: 0x0ea5e9,
        canopy: 0x112a40,
        swatchPrimary: '#d7e4ef',
        swatchAccent: '#4b6378',
        pattern: 'digital',
      },
      desert: {
        name: 'Syrian Desert Flanker',
        category: 'Desert Camo',
        body: 0xbf9962,
        accent: 0x765330,
        belly: 0x90aec2,
        nose: 0x47331e,
        trim: 0xd97706,
        canopy: 0x2c2014,
        swatchPrimary: '#bf9962',
        swatchAccent: '#765330',
        pattern: 'desert',
      },
      national: {
        name: 'Russia Knights Special',
        category: 'National Special Edition',
        body: 0xf1f5f9,
        accent: 0x0039a6,
        belly: 0xd52b1e,
        nose: 0xf1f5f9,
        trim: 0xd52b1e,
        canopy: 0x142a4a,
        swatchPrimary: '#0039a6',
        swatchAccent: '#d52b1e',
        pattern: 'flag_russia_su35',
        isNationalSpecial: true,
        flagId: 'russia',
        countryLabel: 'Russia',
      },
    },
  },
  f15ex: {
    id: 'f15ex',
    name: 'F-15EX Eagle II',
    designation: 'F-15EX',
    role: 'Heavy Air Superiority & Missile Truck',
    origin: 'USA · Mach 2.5 Twin-Engine Heavy',
    tagline: 'Unmatched Mach 2.5 twin-engine heavy fighter armed with APG-82 AESA radar, massive airframe durability, and heavy ordnance power.',
    stats: { speed: 98, agility: 85, maneuverability: 86, durability: 92 },
    handling: {
      baseSpeed: 90,
      boostSpeed: 162,
      agilityMul: 0.99,
      rollMul: 1.0,
      maxHp: 118,
      gunCooldown: 0.068,
      gunDamage: 15,
      missileDamage: 134,
      cannonLabel: '20MM M61A1',
      radarLabel: 'F-15EX · AN/APG-82 AESA',
      ordnanceLabel: 'ORD: M61A1 / AIM-120D AMRAAM',
      afterburnerColor: 0x60a5fa,
      afterburnerCore: 0xffb347,
      hasAfterburner: true,
      engineBaseFreq: 295,
      engineBoostFreq: 880,
      gunProfile: 'vulcan20',
    },
    skins: {
      iaf: {
        name: 'USAF Eagle Compass Grey',
        category: 'Standard Air Superiority',
        body: 0x778390,
        accent: 0x4d5864,
        belly: 0x95a1ad,
        nose: 0x3b444e,
        trim: 0xf59e0b,
        canopy: 0x263544,
        swatchPrimary: '#778390',
        swatchAccent: '#f59e0b',
        pattern: 'solid',
      },
      stealth: {
        name: 'Eagle Night Strike',
        category: 'Dark Strike Eagle',
        body: 0x283039,
        accent: 0x181e24,
        belly: 0x343d48,
        nose: 0x11161b,
        trim: 0x38bdf8,
        canopy: 0x3b2c14,
        swatchPrimary: '#283039',
        swatchAccent: '#38bdf8',
        pattern: 'specops',
      },
      arctic: {
        name: 'Alaskan Aggressor Ice',
        category: 'Arctic Aggressor',
        body: 0xd8e3ee,
        accent: 0x56697d,
        belly: 0xc0cedc,
        nose: 0x2b3846,
        trim: 0xef4444,
        canopy: 0x162b40,
        swatchPrimary: '#d8e3ee',
        swatchAccent: '#ef4444',
        pattern: 'splinter',
      },
      desert: {
        name: 'Mojave Eagle Ochre',
        category: 'Desert Aggressor',
        body: 0xc29b63,
        accent: 0x7d5830,
        belly: 0xd8c29b,
        nose: 0x49331c,
        trim: 0xea580c,
        canopy: 0x2e2114,
        swatchPrimary: '#c29b63',
        swatchAccent: '#7d5830',
        pattern: 'desert',
      },
      national: {
        name: 'USA Eagle II Heritage',
        category: 'National Special Edition',
        body: 0x172554,
        accent: 0xb91c1c,
        belly: 0xf1f5f9,
        nose: 0x172554,
        trim: 0xf8fafc,
        canopy: 0x3b2d12,
        swatchPrimary: '#172554',
        swatchAccent: '#b91c1c',
        pattern: 'flag_usa_f15ex',
        isNationalSpecial: true,
        flagId: 'usa',
        countryLabel: 'United States',
      },
    },
  },
  kaan: {
    id: 'kaan',
    name: 'TAI KAAN',
    designation: 'KAAN TF',
    role: '5th-Gen Stealth Air Superiority',
    origin: 'Turkey · Twin-Engine Stealth Fighter',
    tagline: 'Next-generation Turkish 5th-gen stealth fighter featuring diamond chined aerodynamics, internal bays, and supercruise agility.',
    stats: { speed: 93, agility: 93, maneuverability: 92, durability: 87 },
    handling: {
      baseSpeed: 87,
      boostSpeed: 155,
      agilityMul: 1.07,
      rollMul: 1.07,
      maxHp: 110,
      gunCooldown: 0.072,
      gunDamage: 16,
      missileDamage: 130,
      cannonLabel: '20MM M61',
      radarLabel: 'KAAN · MURAD AESA',
      ordnanceLabel: 'ORD: 20MM / GOKDOGAN BVR',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xffb347,
      hasAfterburner: true,
      engineBaseFreq: 318,
      engineBoostFreq: 935,
      gunProfile: 'vulcan20',
    },
    skins: {
      iaf: {
        name: 'KAAN Anatolian Stealth',
        category: '5th-Gen RAM Finish',
        body: 0x5c6672,
        accent: 0x37404a,
        belly: 0x76808c,
        nose: 0x2c333c,
        trim: 0xe30a17,
        canopy: 0x6b5122,
        swatchPrimary: '#5c6672',
        swatchAccent: '#e30a17',
        pattern: 'stealth',
      },
      stealth: {
        name: 'KAAN Obsidian Ghost',
        category: 'Dark Stealth Tactical',
        body: 0x1b2028,
        accent: 0x0f1319,
        belly: 0x262c36,
        nose: 0x090b0f,
        trim: 0xf59e0b,
        canopy: 0x7a5b20,
        swatchPrimary: '#1b2028',
        swatchAccent: '#f59e0b',
        pattern: 'specops',
      },
      arctic: {
        name: 'Caucasus Winter RAM',
        category: 'Arctic Splinter',
        body: 0xd8e2ec,
        accent: 0x566678,
        belly: 0xc0ccd8,
        nose: 0x2b3642,
        trim: 0x38bdf8,
        canopy: 0x213952,
        swatchPrimary: '#d8e2ec',
        swatchAccent: '#566678',
        pattern: 'splinter',
      },
      desert: {
        name: 'Anatolian Steppe Sand',
        category: 'Desert Stealth',
        body: 0xbe9a66,
        accent: 0x755532,
        belly: 0xd5be99,
        nose: 0x45311c,
        trim: 0xd97706,
        canopy: 0x3f2d14,
        swatchPrimary: '#be9a66',
        swatchAccent: '#755532',
        pattern: 'desert',
      },
      national: {
        name: 'Turkey Crescent Special',
        category: 'National Special Edition',
        body: 0xc8102e,
        accent: 0x9b0a22,
        belly: 0x8f0d22,
        nose: 0xf8fafc,
        trim: 0xf8fafc,
        canopy: 0x6b5122,
        swatchPrimary: '#c8102e',
        swatchAccent: '#f8fafc',
        pattern: 'flag_turkey_kaan',
        isNationalSpecial: true,
        flagId: 'turkey',
        countryLabel: 'Turkey',
      },
    },
  },
  gripen: {
    id: 'gripen',
    name: 'Saab JAS 39 Gripen',
    designation: 'JAS 39E',
    role: 'Agile Canard-Delta Multirole',
    origin: 'Sweden · Single-Engine Nordic Fighter',
    tagline: 'Razor-sharp Swedish canard-delta fighter engineered for instant roll response, low-altitude agility, and Raven ES-05 AESA hunting.',
    stats: { speed: 88, agility: 95, maneuverability: 96, durability: 77 },
    handling: {
      baseSpeed: 83,
      boostSpeed: 147,
      agilityMul: 1.11,
      rollMul: 1.18,
      maxHp: 94,
      gunCooldown: 0.075,
      gunDamage: 15,
      missileDamage: 122,
      cannonLabel: '27MM BK-27',
      radarLabel: 'GRIPEN · RAVEN ES-05 AESA',
      ordnanceLabel: 'ORD: MAUSER BK-27 / METEOR',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xfacc15,
      hasAfterburner: true,
      engineBaseFreq: 365,
      engineBoostFreq: 1015,
      gunProfile: 'gau22',
    },
    skins: {
      iaf: {
        name: 'Flygvapnet Two-Tone',
        category: 'Standard Nordic Grey',
        body: 0x73818b,
        accent: 0x4b5963,
        belly: 0x99a6b0,
        nose: 0x36414a,
        trim: 0xfacc15,
        canopy: 0x1c344a,
        swatchPrimary: '#73818b',
        swatchAccent: '#facc15',
        pattern: 'solid',
      },
      stealth: {
        name: 'Gripen Midnight RAM',
        category: 'Night Interceptor',
        body: 0x202730,
        accent: 0x12171e,
        belly: 0x2b333e,
        nose: 0x0b0f14,
        trim: 0x38bdf8,
        canopy: 0x2a3b4d,
        swatchPrimary: '#202730',
        swatchAccent: '#38bdf8',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Nordic Winter Splinter',
        category: 'Swedish M90 Snow',
        body: 0xdee8f1,
        accent: 0x526978,
        belly: 0xc4d3df,
        nose: 0x2d3d48,
        trim: 0xfacc15,
        canopy: 0x142c40,
        swatchPrimary: '#dee8f1',
        swatchAccent: '#526978',
        pattern: 'splinter',
      },
      desert: {
        name: 'Savannah Patrol Camo',
        category: 'Expeditionary Desert',
        body: 0xc29e69,
        accent: 0x765834,
        belly: 0xd6c09c,
        nose: 0x47351e,
        trim: 0xd97706,
        canopy: 0x2e2315,
        swatchPrimary: '#c29e69',
        swatchAccent: '#765834',
        pattern: 'desert',
      },
      national: {
        name: 'Sweden Nordic Cross',
        category: 'National Special Edition',
        body: 0x005293,
        accent: 0xfecd00,
        belly: 0x003d70,
        nose: 0x005293,
        trim: 0xfecd00,
        canopy: 0x162f4e,
        swatchPrimary: '#005293',
        swatchAccent: '#fecd00',
        pattern: 'flag_sweden_gripen',
        isNationalSpecial: true,
        flagId: 'sweden',
        countryLabel: 'Sweden',
      },
    },
  },
  f16: {
    id: 'f16',
    name: 'F-16 Fighting Falcon',
    designation: 'F-16V VIPER',
    role: 'High-G Lightweight Dogfighter',
    origin: 'USA · Single-Engine 9G Viper',
    tagline: 'Legendary 9G bubble-canopy dogfighter celebrated for instantaneous turn rate, crisp roll precision, and relentless Vulcan fire.',
    stats: { speed: 88, agility: 96, maneuverability: 96, durability: 76 },
    handling: {
      baseSpeed: 83,
      boostSpeed: 148,
      agilityMul: 1.12,
      rollMul: 1.2,
      maxHp: 94,
      gunCooldown: 0.066,
      gunDamage: 14,
      missileDamage: 120,
      cannonLabel: '20MM M61A1',
      radarLabel: 'F-16V · AN/APG-83 SABR',
      ordnanceLabel: 'ORD: M61A1 / AIM-9X & AMRAAM',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xffa63d,
      hasAfterburner: true,
      engineBaseFreq: 375,
      engineBoostFreq: 1030,
      gunProfile: 'vulcan20',
    },
    skins: {
      iaf: {
        name: 'USAF Viper Have Glass',
        category: 'Standard Tactical RAM',
        body: 0x67727e,
        accent: 0x454f59,
        belly: 0x87929e,
        nose: 0x38414a,
        trim: 0xf59e0b,
        canopy: 0x5c461c,
        swatchPrimary: '#67727e',
        swatchAccent: '#f59e0b',
        pattern: 'solid',
      },
      stealth: {
        name: 'Viper Shadow Black',
        category: 'Night Viper',
        body: 0x1d222a,
        accent: 0x11151b,
        belly: 0x282f3a,
        nose: 0x0a0d12,
        trim: 0xef4444,
        canopy: 0x6b4e18,
        swatchPrimary: '#1d222a',
        swatchAccent: '#ef4444',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Boreal Aggressor Frost',
        category: 'Arctic Aggressor',
        body: 0xdbe5ef,
        accent: 0x4c6075,
        belly: 0xc2d0de,
        nose: 0x2b3847,
        trim: 0x38bdf8,
        canopy: 0x172d44,
        swatchPrimary: '#dbe5ef',
        swatchAccent: '#4c6075',
        pattern: 'splinter',
      },
      desert: {
        name: 'Nellis Aggressor Sand',
        category: 'Desert Aggressor',
        body: 0xc49c64,
        accent: 0x7b5630,
        belly: 0xd8c19c,
        nose: 0x47321c,
        trim: 0xea580c,
        canopy: 0x332414,
        swatchPrimary: '#c49c64',
        swatchAccent: '#7b5630',
        pattern: 'desert',
      },
      national: {
        name: 'USA Viper Flag Edition',
        category: 'National Special Edition',
        body: 0xf8fafc,
        accent: 0xb91c1c,
        belly: 0x172554,
        nose: 0x172554,
        trim: 0xb91c1c,
        canopy: 0x4a3816,
        swatchPrimary: '#b91c1c',
        swatchAccent: '#172554',
        pattern: 'flag_usa_f16',
        isNationalSpecial: true,
        flagId: 'usa',
        countryLabel: 'United States',
      },
    },
  },
  typhoon: {
    id: 'typhoon',
    name: 'Eurofighter Typhoon',
    designation: 'TYPHOON FGR4',
    role: 'Supercruise Delta-Canard Interceptor',
    origin: 'European Union · Twin-Engine Interceptor',
    tagline: 'European twin-engine delta-canard interceptor combining supersonic climb power, forward chin canards, and BVR air dominance.',
    stats: { speed: 94, agility: 93, maneuverability: 94, durability: 84 },
    handling: {
      baseSpeed: 87,
      boostSpeed: 156,
      agilityMul: 1.08,
      rollMul: 1.12,
      maxHp: 104,
      gunCooldown: 0.074,
      gunDamage: 16,
      missileDamage: 128,
      cannonLabel: '27MM BK-27',
      radarLabel: 'TYPHOON · CAPTOR-E AESA',
      ordnanceLabel: 'ORD: BK-27 / METEOR & IRIS-T',
      afterburnerColor: 0x60a5fa,
      afterburnerCore: 0xffb84d,
      hasAfterburner: true,
      engineBaseFreq: 332,
      engineBoostFreq: 955,
      gunProfile: 'gau22',
    },
    skins: {
      iaf: {
        name: 'Typhoon Barley Grey',
        category: 'Standard NATO Air Defense',
        body: 0x808a94,
        accent: 0x555f69,
        belly: 0x9ba5af,
        nose: 0x3d464f,
        trim: 0x38bdf8,
        canopy: 0x1b334b,
        swatchPrimary: '#808a94',
        swatchAccent: '#38bdf8',
        pattern: 'solid',
      },
      stealth: {
        name: 'Typhoon Blackjack RAM',
        category: 'Display Black Tactical',
        body: 0x1a1f27,
        accent: 0x0e1218,
        belly: 0x252b35,
        nose: 0x090b10,
        trim: 0xfacc15,
        canopy: 0x382812,
        swatchPrimary: '#1a1f27',
        swatchAccent: '#facc15',
        pattern: 'specops',
      },
      arctic: {
        name: 'Nordic Euro Frost',
        category: 'North Sea Winter',
        body: 0xdce6f0,
        accent: 0x596b7e,
        belly: 0xc2d0de,
        nose: 0x2f3d4b,
        trim: 0x60a5fa,
        canopy: 0x142c44,
        swatchPrimary: '#dce6f0',
        swatchAccent: '#596b7e',
        pattern: 'digital',
      },
      desert: {
        name: 'Mediterranean Dune',
        category: 'Desert Operations',
        body: 0xc49f68,
        accent: 0x7b5b34,
        belly: 0xd9c39e,
        nose: 0x49351e,
        trim: 0xd97706,
        canopy: 0x2f2314,
        swatchPrimary: '#c49f68',
        swatchAccent: '#7b5b34',
        pattern: 'desert',
      },
      national: {
        name: 'EU 12-Star Special',
        category: 'National Special Edition',
        body: 0x003399,
        accent: 0x002470,
        belly: 0x002060,
        nose: 0x003399,
        trim: 0xffcc00,
        canopy: 0x1a3054,
        swatchPrimary: '#003399',
        swatchAccent: '#ffcc00',
        pattern: 'flag_eu_typhoon',
        isNationalSpecial: true,
        flagId: 'eu',
        countryLabel: 'European Union',
      },
    },
  },
  j10: {
    id: 'j10',
    name: 'Chengdu J-10',
    designation: 'J-10C',
    role: 'Agile Canard-Delta Multirole',
    origin: 'China · Single-Engine Vigorous Dragon',
    tagline: 'Vigorous Dragon single-engine canard-delta fighter with DSI chin intake, razor turn authority, and PL-15 long-range strike.',
    stats: { speed: 89, agility: 94, maneuverability: 94, durability: 78 },
    handling: {
      baseSpeed: 84,
      boostSpeed: 149,
      agilityMul: 1.08,
      rollMul: 1.15,
      maxHp: 96,
      gunCooldown: 0.078,
      gunDamage: 15,
      missileDamage: 124,
      cannonLabel: '23MM TYPE-23',
      radarLabel: 'J-10C · KLJ-10 AESA',
      ordnanceLabel: 'ORD: TYPE-23 / PL-15 BVR',
      afterburnerColor: 0x38bdf8,
      afterburnerCore: 0xffa83e,
      hasAfterburner: true,
      engineBaseFreq: 358,
      engineBoostFreq: 995,
      gunProfile: 'gsh30',
    },
    skins: {
      iaf: {
        name: 'PLAAF Vigorous Grey',
        category: 'Standard Air Superiority',
        body: 0x828c96,
        accent: 0x545f69,
        belly: 0xa1abb5,
        nose: 0x3c454e,
        trim: 0xf59e0b,
        canopy: 0x1d344c,
        swatchPrimary: '#828c96',
        swatchAccent: '#f59e0b',
        pattern: 'solid',
      },
      stealth: {
        name: 'J-10 Night Dragon',
        category: 'Dark Tactical',
        body: 0x20262f,
        accent: 0x13171d,
        belly: 0x2c333e,
        nose: 0x0b0e12,
        trim: 0xdc2626,
        canopy: 0x3b2712,
        swatchPrimary: '#20262f',
        swatchAccent: '#dc2626',
        pattern: 'stealth',
      },
      arctic: {
        name: 'Tibet Highland Snow',
        category: 'Highland Winter',
        body: 0xdce5ee,
        accent: 0x596a7c,
        belly: 0xc3d1de,
        nose: 0x303d4a,
        trim: 0x38bdf8,
        canopy: 0x152c42,
        swatchPrimary: '#dce5ee',
        swatchAccent: '#596a7c',
        pattern: 'digital',
      },
      desert: {
        name: 'Gobi Desert Vigorous',
        category: 'Desert Patrol',
        body: 0xc49c64,
        accent: 0x7b5731,
        belly: 0xd9c29b,
        nose: 0x48331c,
        trim: 0xea580c,
        canopy: 0x2f2314,
        swatchPrimary: '#c49c64',
        swatchAccent: '#7b5731',
        pattern: 'desert',
      },
      national: {
        name: 'China Vigorous Special',
        category: 'National Special Edition',
        body: 0xc81e1e,
        accent: 0x991b1b,
        belly: 0x7f1d1d,
        nose: 0x991b1b,
        trim: 0xffde00,
        canopy: 0x3a2610,
        swatchPrimary: '#c81e1e',
        swatchAccent: '#ffde00',
        pattern: 'flag_china_j10',
        isNationalSpecial: true,
        flagId: 'china',
        countryLabel: 'China',
      },
    },
  },
};

// Backward-compatible Su-30MKI skin registry
export const SKINS: Record<SkinKey, SkinPalette> = AIRCRAFT_CATALOG.su30.skins;

export function getSkinPalette(aircraft: AircraftId, skin: SkinKey): SkinPalette {
  const spec = AIRCRAFT_CATALOG[aircraft] ?? AIRCRAFT_CATALOG.su30;
  return spec.skins[skin] ?? spec.skins.iaf;
}

export interface AirDiffSpec {
  speed: number;
  turnRate: number;
  gunAcc: number;
  missileCD: number;
  hp: number;
  gunDmg: number;
  mslDmg: number;
  label: string;
}

export const DIFFICULTY_PARAMS: Record<AirDifficulty, AirDiffSpec> = {
  slow: { speed: 54, turnRate: 0.95, gunAcc: 0.25, missileCD: 12.0, hp: 75, gunDmg: 3.5, mslDmg: 26, label: 'Slow' },
  normal: { speed: 70, turnRate: 1.35, gunAcc: 0.45, missileCD: 8.5, hp: 100, gunDmg: 4.5, mslDmg: 32, label: 'Normal' },
  fast: { speed: 86, turnRate: 1.75, gunAcc: 0.65, missileCD: 6.0, hp: 120, gunDmg: 5.5, mslDmg: 36, label: 'Fast' },
  ace: { speed: 100, turnRate: 2.25, gunAcc: 0.85, missileCD: 4.2, hp: 145, gunDmg: 6.8, mslDmg: 42, label: 'Ace' },
};

export interface NavalDiffSpec {
  label: string;
  desc: string;
  shipAaCD: number;
  shipSamCD: number;
  aaDmg: number;
  samDmg: number;
  takeoffCD: number;
  maxAirJets: number;
  jetSpeed: number;
  jetTurn: number;
  jetGunAcc: number;
  jetGunDmg: number;
  jetMslCD: number;
  jetMslDmg: number;
  jetHp: number;
  warshipHp: number;
  carrierHp: number;
}

export const NAVAL_DIFF_PARAMS: Record<NavalDifficulty, NavalDiffSpec> = {
  easy: {
    label: 'Easy',
    desc: 'Light naval fire, longer weapon cooldowns, and slower carrier sortie launches.',
    shipAaCD: 2.3,
    shipSamCD: 14.5,
    aaDmg: 1.8,
    samDmg: 14,
    takeoffCD: 17.5,
    maxAirJets: 4,
    jetSpeed: 54,
    jetTurn: 0.95,
    jetGunAcc: 0.25,
    jetGunDmg: 2.0,
    jetMslCD: 14.0,
    jetMslDmg: 16,
    jetHp: 70,
    warshipHp: 220,
    carrierHp: 420,
  },
  medium: {
    label: 'Medium',
    desc: 'Balanced fleet AA/SAM defense and steady carrier fighter launches.',
    shipAaCD: 1.25,
    shipSamCD: 9.2,
    aaDmg: 3.4,
    samDmg: 24,
    takeoffCD: 11.5,
    maxAirJets: 7,
    jetSpeed: 68,
    jetTurn: 1.35,
    jetGunAcc: 0.48,
    jetGunDmg: 3.8,
    jetMslCD: 9.0,
    jetMslDmg: 26,
    jetHp: 95,
    warshipHp: 280,
    carrierHp: 540,
  },
  hard: {
    label: 'Hard',
    desc: 'Dense flak curtains, rapid SAM volleys, and high-tempo carrier air wings.',
    shipAaCD: 0.65,
    shipSamCD: 5.5,
    aaDmg: 5.2,
    samDmg: 34,
    takeoffCD: 6.8,
    maxAirJets: 11,
    jetSpeed: 84,
    jetTurn: 1.85,
    jetGunAcc: 0.72,
    jetGunDmg: 5.5,
    jetMslCD: 5.5,
    jetMslDmg: 36,
    jetHp: 115,
    warshipHp: 340,
    carrierHp: 680,
  },
};

export interface WeatherProfile {
  key: WeatherMode;
  label: string;
  shortDesc: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  cloudColor: number;
  cloudOpacity: number;
  rainIntensity: number; // 0..1
  snowIntensity: number; // 0..1
  sandIntensity: number; // 0..1
  turbulence: number;    // 0..1
  waveScale: number;     // 0.7..2.0
  exposure: number;
}

export const WEATHER_PRESETS: Record<WeatherMode, WeatherProfile> = {
  clear: {
    key: 'clear',
    label: 'Clear Skies',
    shortDesc: 'Crisp visibility & bright sun',
    skyTop: '#134487',
    skyMid: '#4c9ad8',
    skyHorizon: '#b8dff5',
    fogColor: 0xa2cde8,
    fogDensity: 0.00021,
    sunColor: 0xfff5e2,
    sunIntensity: 1.85,
    sunPos: [950, 1250, -1100],
    hemiSky: 0xcbe8ff,
    hemiGround: 0x3b5369,
    hemiIntensity: 1.05,
    cloudColor: 0xffffff,
    cloudOpacity: 0.84,
    rainIntensity: 0,
    snowIntensity: 0,
    sandIntensity: 0,
    turbulence: 0.12,
    waveScale: 1.0,
    exposure: 1.08,
  },
  overcast: {
    key: 'overcast',
    label: 'Overcast',
    shortDesc: 'Dense cloud deck & mist',
    skyTop: '#425364',
    skyMid: '#6f8294',
    skyHorizon: '#a5b5c4',
    fogColor: 0x9aaab8,
    fogDensity: 0.00038,
    sunColor: 0xe6edf5,
    sunIntensity: 1.15,
    sunPos: [600, 950, -800],
    hemiSky: 0xbfd0e0,
    hemiGround: 0x38424d,
    hemiIntensity: 1.1,
    cloudColor: 0xd0d9e2,
    cloudOpacity: 0.94,
    rainIntensity: 0.22,
    snowIntensity: 0,
    sandIntensity: 0,
    turbulence: 0.38,
    waveScale: 1.35,
    exposure: 0.98,
  },
  storm: {
    key: 'storm',
    label: 'Storm Rain',
    shortDesc: 'Heavy rain & turbulent wind',
    skyTop: '#182433',
    skyMid: '#2d3f52',
    skyHorizon: '#51667a',
    fogColor: 0x45586b,
    fogDensity: 0.00056,
    sunColor: 0xc6dcf0,
    sunIntensity: 0.82,
    sunPos: [450, 820, -700],
    hemiSky: 0x7b93ab,
    hemiGround: 0x1c2530,
    hemiIntensity: 0.95,
    cloudColor: 0x5c6d7e,
    cloudOpacity: 0.96,
    rainIntensity: 1.0,
    snowIntensity: 0,
    sandIntensity: 0,
    turbulence: 0.85,
    waveScale: 1.95,
    exposure: 0.92,
  },
  dusk: {
    key: 'dusk',
    label: 'Golden Dusk',
    shortDesc: 'Amber sunset horizon glow',
    skyTop: '#162447',
    skyMid: '#7c4e6b',
    skyHorizon: '#e8955c',
    fogColor: 0xcf845e,
    fogDensity: 0.00031,
    sunColor: 0xffa65c,
    sunIntensity: 2.05,
    sunPos: [1450, 320, -1400],
    hemiSky: 0xffc8a2,
    hemiGround: 0x262940,
    hemiIntensity: 0.92,
    cloudColor: 0xf4c2a4,
    cloudOpacity: 0.86,
    rainIntensity: 0.08,
    snowIntensity: 0,
    sandIntensity: 0,
    turbulence: 0.25,
    waveScale: 1.15,
    exposure: 1.05,
  },
  light_snow: {
    key: 'light_snow',
    label: 'Light Snowfall',
    shortDesc: 'Gentle drifting flakes & alpine chill',
    skyTop: '#324c68',
    skyMid: '#6e8ea8',
    skyHorizon: '#c9dce8',
    fogColor: 0xbdd1df,
    fogDensity: 0.00034,
    sunColor: 0xf0f7ff,
    sunIntensity: 1.38,
    sunPos: [760, 1080, -960],
    hemiSky: 0xdbeeff,
    hemiGround: 0x5a6e82,
    hemiIntensity: 1.15,
    cloudColor: 0xe6eff7,
    cloudOpacity: 0.92,
    rainIntensity: 0,
    snowIntensity: 0.48,
    sandIntensity: 0,
    turbulence: 0.26,
    waveScale: 1.1,
    exposure: 1.04,
  },
  heavy_snow: {
    key: 'heavy_snow',
    label: 'Active Snowfall',
    shortDesc: 'Swirling flakes & winter alpine haze',
    skyTop: '#24384e',
    skyMid: '#516c84',
    skyHorizon: '#b4c9d8',
    fogColor: 0x9fb8ca,
    fogDensity: 0.00049,
    sunColor: 0xdeeeff,
    sunIntensity: 1.05,
    sunPos: [580, 920, -820],
    hemiSky: 0xcbe0f2,
    hemiGround: 0x455a6e,
    hemiIntensity: 1.12,
    cloudColor: 0xcddbe6,
    cloudOpacity: 0.96,
    rainIntensity: 0,
    snowIntensity: 1.0,
    sandIntensity: 0,
    turbulence: 0.48,
    waveScale: 1.4,
    exposure: 1.0,
  },
  light_wind: {
    key: 'light_wind',
    label: 'Light Desert Wind',
    shortDesc: 'Warm breeze & drifting dune dust',
    skyTop: '#2d5c8c',
    skyMid: '#86a9c4',
    skyHorizon: '#e8c796',
    fogColor: 0xdcb989,
    fogDensity: 0.00028,
    sunColor: 0xffe4b3,
    sunIntensity: 1.95,
    sunPos: [1080, 1120, -1040],
    hemiSky: 0xffe8c7,
    hemiGround: 0x7a5c3d,
    hemiIntensity: 1.08,
    cloudColor: 0xf7e6cf,
    cloudOpacity: 0.74,
    rainIntensity: 0,
    snowIntensity: 0,
    sandIntensity: 0.42,
    turbulence: 0.28,
    waveScale: 1.05,
    exposure: 1.06,
  },
  sandstorm: {
    key: 'sandstorm',
    label: 'Mild Sandstorm',
    shortDesc: 'Golden airborne sand & sunlit haze',
    skyTop: '#6b4c30',
    skyMid: '#b58450',
    skyHorizon: '#dfb074',
    fogColor: 0xc9965c,
    fogDensity: 0.00052,
    sunColor: 0xffc675,
    sunIntensity: 1.45,
    sunPos: [1220, 740, -1100],
    hemiSky: 0xf4cfa0,
    hemiGround: 0x6b4b2b,
    hemiIntensity: 1.02,
    cloudColor: 0xdcb480,
    cloudOpacity: 0.9,
    rainIntensity: 0,
    snowIntensity: 0,
    sandIntensity: 1.0,
    turbulence: 0.52,
    waveScale: 1.3,
    exposure: 0.98,
  },
};

export function getWeatherOptionsForTheater(gameMode: GameMode, map: AirMap): WeatherMode[] {
  if (gameMode === 'air' && map === 'snow') {
    return ['clear', 'light_snow', 'heavy_snow', 'dusk'];
  }
  if (gameMode === 'air' && map === 'desert') {
    return ['clear', 'light_wind', 'sandstorm', 'dusk'];
  }
  return ['clear', 'overcast', 'storm', 'dusk'];
}

export function loadSavedConfig(): GameConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_CONFIG, militaryDefences: { ...DEFAULT_DEFENCE_CONFIG } };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG, militaryDefences: { ...DEFAULT_DEFENCE_CONFIG } };
    const parsed = JSON.parse(raw) as Partial<GameConfig>;
    const mergedDefences: DefenceConfig = { ...DEFAULT_DEFENCE_CONFIG };
    if (parsed.militaryDefences && typeof parsed.militaryDefences === 'object') {
      for (const id of DEFENCE_SYSTEM_IDS) {
        const val = parsed.militaryDefences[id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          mergedDefences[id] = Math.max(0, Math.min(3, Math.round(val)));
        }
      }
    }
    const merged: GameConfig = { ...DEFAULT_CONFIG, ...parsed, militaryDefences: mergedDefences };
    if (!AIRCRAFT_CATALOG[merged.aircraft]) merged.aircraft = DEFAULT_CONFIG.aircraft;
    if (!SKIN_KEYS.includes(merged.skin)) merged.skin = DEFAULT_CONFIG.skin;
    if (merged.timeOfDay !== 'day' && merged.timeOfDay !== 'night') merged.timeOfDay = 'day';
    if (!WEATHER_PRESETS[merged.weather]) merged.weather = 'clear';
    merged.enemyCount = Math.max(1, Math.min(20, Math.round(merged.enemyCount || 4)));
    merged.allyCount =
      typeof merged.allyCount === 'number' && Number.isFinite(merged.allyCount)
        ? Math.max(0, Math.min(20, Math.round(merged.allyCount)))
        : 0;
    return merged;
  } catch {
    return { ...DEFAULT_CONFIG, militaryDefences: { ...DEFAULT_DEFENCE_CONFIG } };
  }
}

export function saveConfig(cfg: GameConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export interface RunSummary {
  victory: boolean;
  gameMode: GameMode;
  map?: AirMap;
  aircraftName: string;
  kills: number;
  totalEnemies: number;
  shipsSunk: number;
  totalShips: number;
  missilesFired: number;
  missionTime: number;
  theaterLabel: string;
  difficultyLabel: string;
  samsDestroyed?: number;
  totalSams?: number;
  barrageKills?: number;
  defeatedBySam?: string;
  missionScore?: number;
  alliesSpawned?: number;
  alliesLost?: number;
  alliesSurvived?: number;
}

export interface CinemaUIState {
  active: boolean;
  badge: string;
  subtitle: string;
}

export interface HudRefs {
  hpBar: HTMLDivElement | null;
  hpGhostBar: HTMLDivElement | null;
  hpText: HTMLSpanElement | null;
  boostBar: HTMLDivElement | null;
  boostText: HTMLSpanElement | null;
  speedVal: HTMLSpanElement | null;
  machVal: HTMLSpanElement | null;
  altVal: HTMLSpanElement | null;
  gForceVal: HTMLSpanElement | null;
  hdgVal: HTMLSpanElement | null;
  enemiesLeftVal: HTMLSpanElement | null;
  killsVal: HTMLSpanElement | null;
  carriersLeftVal: HTMLSpanElement | null;
  warshipsLeftVal: HTMLSpanElement | null;
  navalJetsVal: HTMLSpanElement | null;
  samsLeftVal: HTMLSpanElement | null;
  alliesLeftVal: HTMLSpanElement | null;
  objPanel: HTMLDivElement | null;
  objEnemiesVal: HTMLSpanElement | null;
  objSamsVal: HTMLSpanElement | null;
  objTotalVal: HTMLSpanElement | null;
  objStatusVal: HTMLSpanElement | null;
  flareCount: HTMLSpanElement | null;
  missileWarning: HTMLDivElement | null;
  missileDistText: HTMLDivElement | null;
  samWarning: HTMLDivElement | null;
  samWarningText: HTMLDivElement | null;
  barrageBtn: HTMLButtonElement | null;
  barrageStatusText: HTMLSpanElement | null;
  barrageCooldownFill: HTMLDivElement | null;
  radarCanvas: HTMLCanvasElement | null;
  rainCanvas: HTMLCanvasElement | null;
  markersLayer: HTMLDivElement | null;
  lockReticle: HTMLDivElement | null;
  lockRing: HTMLDivElement | null;
  lockLabel: HTMLSpanElement | null;
  horizonGroup: SVGGElement | null;
  damageVignette: HTMLDivElement | null;
  cockpitFrame: HTMLDivElement | null;
  peerHpBar: HTMLDivElement | null;
  peerHpText: HTMLSpanElement | null;
  peerNameVal: HTMLSpanElement | null;
  peerKillsVal: HTMLSpanElement | null;
}
