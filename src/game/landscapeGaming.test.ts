import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attemptInitialLandscapeLock,
  computeSafeHistoryAction,
  enterImmersiveLandscape,
  evaluateOrientationState,
  exitImmersiveFullscreen,
  shouldShowRotateOverlay,
} from './orientation.ts';
import {
  canClaimDailyReward,
  canClaimSupplyCrate,
  claimChallengeReward,
  claimDailyReward,
  claimSupplyCrate,
  createDefaultPilotProfile,
  formatCountdownHhMmSs,
  getAircraftStarRating,
  getRankForXp,
  recordMissionCompletion,
  sanitizePilotProfile,
  SUPPLY_CRATE_COOLDOWN_MS,
} from './progression.ts';

test('evaluateOrientationState & shouldShowRotateOverlay enforce landscape-first gating', () => {
  // Mobile portrait viewports
  assert.equal(shouldShowRotateOverlay(390, 844), true);
  assert.equal(shouldShowRotateOverlay(360, 800), true);
  assert.equal(shouldShowRotateOverlay(768, 1024), true);
  const portrait = evaluateOrientationState(390, 844);
  assert.equal(portrait.isPortrait, true);
  assert.equal(portrait.isLandscape, false);
  assert.equal(portrait.orientationLabel, 'portrait');

  // Mobile landscape & desktop viewports
  assert.equal(shouldShowRotateOverlay(844, 390), false);
  assert.equal(shouldShowRotateOverlay(915, 412), false);
  assert.equal(shouldShowRotateOverlay(1280, 720), false);
  assert.equal(shouldShowRotateOverlay(1440, 900), false);
  const landscape = evaluateOrientationState(844, 390);
  assert.equal(landscape.isPortrait, false);
  assert.equal(landscape.isLandscape, true);
  assert.equal(landscape.orientationLabel, 'landscape');
  assert.ok(landscape.aspectRatio > 2.0);
});

test('enterImmersiveLandscape succeeds when Fullscreen and Screen Orientation APIs grant permission', async () => {
  let fsCalled = false;
  let lockArg: string | null = null;
  const res = await enterImmersiveLandscape({
    doc: {
      fullscreenElement: null,
      documentElement: {
        requestFullscreen: async () => {
          fsCalled = true;
        },
      },
    },
    screenOrientation: {
      lock: async (mode: string) => {
        lockArg = mode;
      },
    },
  });

  assert.equal(fsCalled, true);
  assert.equal(lockArg, 'landscape');
  assert.equal(res.fullscreenSupported, true);
  assert.equal(res.fullscreenGranted, true);
  assert.equal(res.orientationLockSupported, true);
  assert.equal(res.orientationLocked, true);
  assert.equal(res.reason, undefined);
});

test('enterImmersiveLandscape degrades gracefully on denied permissions and unsupported APIs', async () => {
  // Both denied
  const denied = await enterImmersiveLandscape({
    doc: {
      fullscreenElement: null,
      documentElement: {
        requestFullscreen: async () => {
          throw new Error('Permissions check failed');
        },
      },
    },
    screenOrientation: {
      lock: async () => {
        throw new Error('NotSupportedError');
      },
    },
  });
  assert.equal(denied.fullscreenSupported, true);
  assert.equal(denied.fullscreenGranted, false);
  assert.equal(denied.orientationLockSupported, true);
  assert.equal(denied.orientationLocked, false);
  assert.ok(denied.reason && denied.reason.includes('fullscreen:'));

  // Unsupported browser (e.g., iOS Safari without screen.orientation.lock)
  const unsupported = await enterImmersiveLandscape({
    doc: { fullscreenElement: null, documentElement: {} },
    screenOrientation: {},
  });
  assert.equal(unsupported.fullscreenSupported, false);
  assert.equal(unsupported.fullscreenGranted, false);
  assert.equal(unsupported.orientationLockSupported, false);
  assert.equal(unsupported.orientationLocked, false);

  // Silent startup lock never throws
  const silentResult = await attemptInitialLandscapeLock({
    lock: async () => {
      throw new Error('SecurityError');
    },
  });
  assert.equal(silentResult, false);

  // Safe fullscreen exit
  let exited = false;
  const didExit = await exitImmersiveFullscreen({
    fullscreenElement: {} as Element,
    exitFullscreen: async () => {
      exited = true;
    },
  });
  assert.equal(didExit, true);
  assert.equal(exited, true);
});

test('computeSafeHistoryAction safely handles browser Back across all states', () => {
  assert.equal(
    computeSafeHistoryAction({ phase: 'playing', titleView: 'hub', hasOpenModal: false, hasActiveMpRoom: false }),
    'pause_battle'
  );
  assert.equal(
    computeSafeHistoryAction({ phase: 'paused', titleView: 'hub', hasOpenModal: false, hasActiveMpRoom: false }),
    'return_home'
  );
  assert.equal(
    computeSafeHistoryAction({ phase: 'title', titleView: 'hub', hasOpenModal: true, hasActiveMpRoom: false }),
    'close_modal'
  );
  assert.equal(
    computeSafeHistoryAction({ phase: 'title', titleView: 'jet_select', hasOpenModal: false, hasActiveMpRoom: false }),
    'return_hub'
  );
  assert.equal(
    computeSafeHistoryAction({ phase: 'title', titleView: 'multiplayer', hasOpenModal: false, hasActiveMpRoom: true }),
    'leave_mp_room'
  );
  assert.equal(
    computeSafeHistoryAction({ phase: 'title', titleView: 'hub', hasOpenModal: false, hasActiveMpRoom: false }),
    'noop'
  );
});

test('progression system handles rank-ups, daily reward idempotency, crates, and challenges', () => {
  let profile = createDefaultPilotProfile();
  const day1 = Date.UTC(2026, 4, 10, 12, 0, 0);

  assert.equal(getRankForXp(profile.xp).title, 'AIRMAN FIRST CLASS');
  assert.equal(getAircraftStarRating('f22'), 5);
  assert.equal(getAircraftStarRating('su30'), 4);

  // Claim daily reward once per UTC day
  assert.equal(canClaimDailyReward(profile, day1), true);
  const daily1 = claimDailyReward(profile, day1);
  assert.ok(daily1.claimedTier !== null);
  assert.equal(daily1.claimedTier.day, 1);
  profile = daily1.profile;
  assert.equal(canClaimDailyReward(profile, day1 + 60_000), false);
  const dailyDuplicate = claimDailyReward(profile, day1 + 60_000);
  assert.equal(dailyDuplicate.claimedTier, null);

  // Claim supply crate & verify cooldown timer
  assert.equal(canClaimSupplyCrate(profile, day1), true);
  const crateRes = claimSupplyCrate(profile, day1);
  assert.ok(crateRes.reward !== null);
  profile = crateRes.profile;
  assert.equal(canClaimSupplyCrate(profile, day1 + 1000), false);
  assert.equal(canClaimSupplyCrate(profile, day1 + SUPPLY_CRATE_COOLDOWN_MS), true);
  assert.equal(formatCountdownHhMmSs(3661_000), '01:01:01');

  // Record mission victory using exact RunSummary shape (even when optional missionScore is omitted)
  const mission = recordMissionCompletion(profile, {
    victory: true,
    gameMode: 'naval',
    aircraftName: 'Su-30MKI Flanker-H',
    kills: 5,
    totalEnemies: 5,
    shipsSunk: 2,
    totalShips: 2,
    missilesFired: 10,
    missionTime: 95,
    theaterLabel: 'Naval Strike',
    difficultyLabel: 'Medium',
  });
  profile = mission.profile;
  assert.ok(Number.isFinite(profile.credits) && profile.credits > 2000);
  assert.ok(Number.isFinite(profile.xp));
  assert.ok(mission.earnedCredits > 2000);
  assert.ok(getRankForXp(profile.xp).tier >= 2);

  // Regression: corrupted null/NaN fields from storage must heal cleanly to valid numbers
  const healed = sanitizePilotProfile({
    credits: null as unknown as number,
    xp: Number.NaN,
    gems: null as unknown as number,
    energy: undefined,
  });
  assert.ok(Number.isFinite(healed.credits) && healed.credits > 0);
  assert.ok(Number.isFinite(healed.xp) && healed.xp >= 0);
  assert.ok(Number.isFinite(healed.gems) && healed.gems >= 0);

  const chClaim = claimChallengeReward(profile, 'first_sortie');
  assert.ok(chClaim.claimed !== null);
  assert.equal(chClaim.profile.challenges.find((c) => c.id === 'first_sortie')?.claimed, true);
});
