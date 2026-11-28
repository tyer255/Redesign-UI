import type { AircraftId, RunSummary } from './types';

export interface PilotRankInfo {
  title: string;
  tier: number;
  minXp: number;
  nextXp: number | null;
}

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCredits: number;
  rewardGems: number;
  rewardXp: number;
  claimed: boolean;
}

export interface DailyRewardTier {
  day: number;
  label: string;
  credits: number;
  gems: number;
  energy: number;
}

export interface PilotProfile {
  callsign: string;
  xp: number;
  credits: number;
  gems: number;
  energy: number;
  maxEnergy: number;
  sortiesFlown: number;
  totalKills: number;
  totalVictories: number;
  dailyStreak: number; // 0..7 claimed days
  lastDailyClaimDayKey: string | null; // YYYY-MM-DD
  lastCrateClaimAt: number; // epoch ms
  challenges: ChallengeItem[];
}

export const PROFILE_STORAGE_KEY = 'sky_dominion_pilot_profile_v1';
export const SUPPLY_CRATE_COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4 hours

export const PILOT_RANKS: PilotRankInfo[] = [
  { title: 'AIRMAN FIRST CLASS', tier: 1, minXp: 0, nextXp: 400 },
  { title: 'SENIOR AIRMAN', tier: 2, minXp: 400, nextXp: 1000 },
  { title: 'FLIGHT SERGEANT', tier: 3, minXp: 1000, nextXp: 2000 },
  { title: 'SQUADRON LEADER', tier: 4, minXp: 2000, nextXp: 3600 },
  { title: 'WING COMMANDER', tier: 5, minXp: 3600, nextXp: 6000 },
  { title: 'ACE MARSHAL', tier: 6, minXp: 6000, nextXp: null },
];

export const DAILY_REWARDS: DailyRewardTier[] = [
  { day: 1, label: 'Day 1', credits: 1200, gems: 15, energy: 25 },
  { day: 2, label: 'Day 2', credits: 1800, gems: 25, energy: 30 },
  { day: 3, label: 'Day 3', credits: 2500, gems: 35, energy: 40 },
  { day: 4, label: 'Day 4', credits: 3200, gems: 50, energy: 50 },
  { day: 5, label: 'Day 5', credits: 4500, gems: 75, energy: 60 },
  { day: 6, label: 'Day 6', credits: 6000, gems: 100, energy: 80 },
  { day: 7, label: 'Day 7 ACE', credits: 10000, gems: 200, energy: 100 },
];

export function createDefaultChallenges(): ChallengeItem[] {
  return [
    {
      id: 'first_sortie',
      title: 'Scramble Ready',
      description: 'Complete 1 combat sortie in any theatre',
      target: 1,
      progress: 0,
      rewardCredits: 1500,
      rewardGems: 20,
      rewardXp: 200,
      claimed: false,
    },
    {
      id: 'air_ace_5',
      title: 'Air Superiority',
      description: 'Destroy 5 hostile aircraft across sorties',
      target: 5,
      progress: 0,
      rewardCredits: 3200,
      rewardGems: 45,
      rewardXp: 380,
      claimed: false,
    },
    {
      id: 'naval_strike_1',
      title: 'Fleet Hunter',
      description: 'Sink 2 hostile warships or carriers in Naval Strike',
      target: 2,
      progress: 0,
      rewardCredits: 4000,
      rewardGems: 60,
      rewardXp: 450,
      claimed: false,
    },
    {
      id: 'victory_2',
      title: 'Theatre Dominance',
      description: 'Achieve 2 mission victories',
      target: 2,
      progress: 0,
      rewardCredits: 5500,
      rewardGems: 90,
      rewardXp: 600,
      claimed: false,
    },
  ];
}

export function createDefaultPilotProfile(): PilotProfile {
  return {
    callsign: 'VIPER-01',
    xp: 180,
    credits: 4850,
    gems: 85,
    energy: 90,
    maxEnergy: 100,
    sortiesFlown: 0,
    totalKills: 0,
    totalVictories: 0,
    dailyStreak: 0,
    lastDailyClaimDayKey: null,
    lastCrateClaimAt: 0,
    challenges: createDefaultChallenges(),
  };
}

export function getRankForXp(xp: number): PilotRankInfo {
  const safeXp = Math.max(0, xp);
  let current = PILOT_RANKS[0];
  for (const rank of PILOT_RANKS) {
    if (safeXp >= rank.minXp) {
      current = rank;
    }
  }
  return current;
}

export function getDayKey(nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function canClaimDailyReward(profile: PilotProfile, nowMs: number): boolean {
  return profile.lastDailyClaimDayKey !== getDayKey(nowMs);
}

export function getSupplyCrateRemainingMs(profile: PilotProfile, nowMs: number): number {
  if (profile.lastCrateClaimAt <= 0) return 0;
  return Math.max(0, profile.lastCrateClaimAt + SUPPLY_CRATE_COOLDOWN_MS - nowMs);
}

export function canClaimSupplyCrate(profile: PilotProfile, nowMs: number): boolean {
  return getSupplyCrateRemainingMs(profile, nowMs) === 0;
}

export function countClaimableChallenges(profile: PilotProfile): number {
  return profile.challenges.filter((c) => !c.claimed && c.progress >= c.target).length;
}

export function claimDailyReward(
  profile: PilotProfile,
  nowMs: number
): { profile: PilotProfile; claimedTier: DailyRewardTier | null } {
  if (!canClaimDailyReward(profile, nowMs)) {
    return { profile, claimedTier: null };
  }
  const tierIdx = profile.dailyStreak % DAILY_REWARDS.length;
  const tier = DAILY_REWARDS[tierIdx];
  const next: PilotProfile = {
    ...profile,
    credits: profile.credits + tier.credits,
    gems: profile.gems + tier.gems,
    energy: Math.min(profile.maxEnergy, profile.energy + tier.energy),
    dailyStreak: (profile.dailyStreak % DAILY_REWARDS.length) + 1,
    lastDailyClaimDayKey: getDayKey(nowMs),
  };
  return { profile: next, claimedTier: tier };
}

export function claimSupplyCrate(
  profile: PilotProfile,
  nowMs: number
): { profile: PilotProfile; reward: { credits: number; gems: number; energy: number } | null } {
  if (!canClaimSupplyCrate(profile, nowMs)) {
    return { profile, reward: null };
  }
  const reward = { credits: 950, gems: 12, energy: 25 };
  const next: PilotProfile = {
    ...profile,
    credits: profile.credits + reward.credits,
    gems: profile.gems + reward.gems,
    energy: Math.min(profile.maxEnergy, profile.energy + reward.energy),
    lastCrateClaimAt: nowMs,
  };
  return { profile: next, reward };
}

export function claimChallengeReward(
  profile: PilotProfile,
  challengeId: string
): { profile: PilotProfile; claimed: ChallengeItem | null } {
  const target = profile.challenges.find((c) => c.id === challengeId);
  if (!target || target.claimed || target.progress < target.target) {
    return { profile, claimed: null };
  }
  const next: PilotProfile = {
    ...profile,
    credits: profile.credits + target.rewardCredits,
    gems: profile.gems + target.rewardGems,
    xp: profile.xp + target.rewardXp,
    challenges: profile.challenges.map((c) => (c.id === challengeId ? { ...c, claimed: true } : c)),
  };
  return { profile: next, claimed: target };
}

function finiteNonNeg(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function sanitizePilotProfile(raw: Partial<PilotProfile> | null | undefined): PilotProfile {
  const defaults = createDefaultPilotProfile();
  if (!raw || typeof raw !== 'object') return defaults;
  const mergedChallenges = defaults.challenges.map((defCh) => {
    const saved = Array.isArray(raw.challenges)
      ? raw.challenges.find((c) => c && c.id === defCh.id)
      : undefined;
    if (!saved) return defCh;
    return {
      ...defCh,
      progress: Math.max(0, Math.min(defCh.target, finiteNonNeg(saved.progress, 0))),
      claimed: Boolean(saved.claimed),
    };
  });
  const maxEnergy = Math.max(10, finiteNonNeg(raw.maxEnergy, defaults.maxEnergy));
  return {
    callsign: typeof raw.callsign === 'string' && raw.callsign.trim() ? raw.callsign.trim() : defaults.callsign,
    xp: finiteNonNeg(raw.xp, defaults.xp),
    credits: finiteNonNeg(raw.credits, defaults.credits),
    gems: finiteNonNeg(raw.gems, defaults.gems),
    energy: Math.min(maxEnergy, finiteNonNeg(raw.energy, defaults.energy)),
    maxEnergy,
    sortiesFlown: finiteNonNeg(raw.sortiesFlown, defaults.sortiesFlown),
    totalKills: finiteNonNeg(raw.totalKills, defaults.totalKills),
    totalVictories: finiteNonNeg(raw.totalVictories, defaults.totalVictories),
    dailyStreak: finiteNonNeg(raw.dailyStreak, defaults.dailyStreak),
    lastDailyClaimDayKey: typeof raw.lastDailyClaimDayKey === 'string' ? raw.lastDailyClaimDayKey : null,
    lastCrateClaimAt: finiteNonNeg(raw.lastCrateClaimAt, defaults.lastCrateClaimAt),
    challenges: mergedChallenges,
  };
}

export function recordMissionCompletion(
  profile: PilotProfile,
  summary: RunSummary
): { profile: PilotProfile; earnedCredits: number; earnedXp: number; earnedGems: number } {
  const safeProfile = sanitizePilotProfile(profile);
  const kills = finiteNonNeg(summary.kills, 0);
  const shipKills = finiteNonNeg(summary.shipsSunk, 0);
  const samsDestroyed = finiteNonNeg(summary.samsDestroyed, 0);
  const missionScore = finiteNonNeg(summary.missionScore, 0);
  const earnedCredits =
    (summary.victory ? 1200 : 400) +
    kills * 220 +
    shipKills * 450 +
    samsDestroyed * 180 +
    Math.round(missionScore * 0.15);
  const earnedXp = (summary.victory ? 260 : 90) + kills * 45 + shipKills * 80 + samsDestroyed * 35;
  const earnedGems = summary.victory ? 15 : 4;

  const updatedChallenges = safeProfile.challenges.map((c) => {
    if (c.claimed) return c;
    if (c.id === 'first_sortie') {
      return { ...c, progress: Math.min(c.target, c.progress + 1) };
    }
    if (c.id === 'air_ace_5') {
      return { ...c, progress: Math.min(c.target, c.progress + kills) };
    }
    if (c.id === 'naval_strike_1') {
      return { ...c, progress: Math.min(c.target, c.progress + shipKills) };
    }
    if (c.id === 'victory_2' && summary.victory) {
      return { ...c, progress: Math.min(c.target, c.progress + 1) };
    }
    return c;
  });

  const next: PilotProfile = {
    ...safeProfile,
    xp: safeProfile.xp + earnedXp,
    credits: safeProfile.credits + earnedCredits,
    gems: safeProfile.gems + earnedGems,
    sortiesFlown: safeProfile.sortiesFlown + 1,
    totalKills: safeProfile.totalKills + kills,
    totalVictories: safeProfile.totalVictories + (summary.victory ? 1 : 0),
    challenges: updatedChallenges,
  };

  return { profile: next, earnedCredits, earnedXp, earnedGems };
}

export function getAircraftStarRating(aircraftId: AircraftId): number {
  const ratings: Record<AircraftId, number> = {
    f22: 5,
    su57: 5,
    j20: 5,
    f35: 5,
    kaan: 5,
    su30: 4,
    su35: 4,
    rafale: 4,
    typhoon: 4,
    f15ex: 4,
    mig35: 4,
    gripen: 4,
    f16: 3,
    j10: 3,
    tejas: 3,
    a10: 3,
  };
  return ratings[aircraftId] ?? 4;
}

export function formatCountdownHhMmSs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function loadPilotProfile(): PilotProfile {
  const defaults = createDefaultPilotProfile();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PilotProfile>;
    return sanitizePilotProfile(parsed);
  } catch {
    return defaults;
  }
}

export function savePilotProfile(profile: PilotProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
