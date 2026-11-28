export interface OrientationEvaluation {
  width: number;
  height: number;
  isPortrait: boolean;
  isLandscape: boolean;
  aspectRatio: number;
  orientationLabel: 'portrait' | 'landscape';
}

export interface FullscreenLockResult {
  fullscreenSupported: boolean;
  fullscreenGranted: boolean;
  orientationLockSupported: boolean;
  orientationLocked: boolean;
  reason?: string;
}

export interface OrientationLike {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
  type?: string;
}

export interface FullscreenElementLike {
  requestFullscreen?: (options?: { navigationUI?: 'auto' | 'hide' | 'show' }) => Promise<void>;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface DocumentFullscreenLike {
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  exitFullscreen?: () => Promise<void>;
  webkitExitFullscreen?: () => Promise<void> | void;
  documentElement?: FullscreenElementLike;
}

export interface HistoryNavState {
  phase: 'title' | 'playing' | 'paused' | 'cinematic' | 'victory' | 'gameover';
  titleView: 'hub' | 'jet_select' | 'multiplayer';
  hasOpenModal: boolean;
  hasActiveMpRoom: boolean;
}

export type SafeBackAction =
  | 'close_modal'
  | 'return_hub'
  | 'leave_mp_room'
  | 'pause_battle'
  | 'return_home'
  | 'noop';

/**
 * Evaluates viewport dimensions to determine whether the device is in
 * landscape or portrait orientation. Portrait is strictly true whenever
 * height exceeds width.
 */
export function evaluateOrientationState(width: number, height: number): OrientationEvaluation {
  const safeW = Math.max(1, Math.round(Number.isFinite(width) ? width : 1));
  const safeH = Math.max(1, Math.round(Number.isFinite(height) ? height : 1));
  const isPortrait = safeH > safeW;
  return {
    width: safeW,
    height: safeH,
    isPortrait,
    isLandscape: !isPortrait,
    aspectRatio: safeW / safeH,
    orientationLabel: isPortrait ? 'portrait' : 'landscape',
  };
}

/**
 * Returns true whenever the viewport is in portrait orientation.
 * In landscape-first mode, the normal game UI must be replaced by the
 * Rotate Your Device overlay whenever height > width.
 */
export function shouldShowRotateOverlay(width: number, height: number): boolean {
  return evaluateOrientationState(width, height).isPortrait;
}

/**
 * Determines the safe in-app transition when the user presses the browser
 * or Android hardware Back button, preventing abrupt page exits or
 * unexpected portrait forcing.
 */
export function computeSafeHistoryAction(state: HistoryNavState): SafeBackAction {
  if (state.phase === 'playing' || state.phase === 'cinematic') {
    return 'pause_battle';
  }
  if (state.phase === 'paused' || state.phase === 'victory' || state.phase === 'gameover') {
    return 'return_home';
  }
  if (state.hasOpenModal) {
    return 'close_modal';
  }
  if (state.titleView === 'multiplayer') {
    return state.hasActiveMpRoom ? 'leave_mp_room' : 'return_hub';
  }
  if (state.titleView === 'jet_select') {
    return 'return_hub';
  }
  return 'noop';
}

export function isDocumentFullscreen(doc?: DocumentFullscreenLike | null): boolean {
  const d = doc ?? (typeof document !== 'undefined' ? (document as unknown as DocumentFullscreenLike) : null);
  if (!d) return false;
  return Boolean(d.fullscreenElement || d.webkitFullscreenElement);
}

/**
 * Requests browser fullscreen and landscape orientation lock from a user gesture
 * (such as pressing BATTLE or the Rotate overlay's Lock Landscape CTA).
 * Gracefully handles unsupported APIs, rejected permissions, and iOS/desktop quirks.
 */
export async function enterImmersiveLandscape(options?: {
  targetElement?: FullscreenElementLike | null;
  doc?: DocumentFullscreenLike | null;
  screenOrientation?: OrientationLike | null;
}): Promise<FullscreenLockResult> {
  const doc =
    options?.doc !== undefined
      ? options.doc
      : typeof document !== 'undefined'
        ? (document as unknown as DocumentFullscreenLike)
        : null;
  const target = options?.targetElement ?? doc?.documentElement ?? null;
  const orientation: OrientationLike | null =
    options?.screenOrientation !== undefined
      ? options.screenOrientation
      : typeof screen !== 'undefined' && screen.orientation
        ? (screen.orientation as unknown as OrientationLike)
        : null;

  let fullscreenSupported = false;
  let fullscreenGranted = isDocumentFullscreen(doc);
  let orientationLockSupported = false;
  let orientationLocked = false;
  const reasons: string[] = [];

  if (target) {
    const hasStd = typeof target.requestFullscreen === 'function';
    const hasWebkit = typeof target.webkitRequestFullscreen === 'function';
    fullscreenSupported = hasStd || hasWebkit;

    if (!fullscreenGranted && fullscreenSupported) {
      try {
        if (hasStd && target.requestFullscreen) {
          await target.requestFullscreen({ navigationUI: 'hide' });
          fullscreenGranted = true;
        } else if (hasWebkit && target.webkitRequestFullscreen) {
          await Promise.resolve(target.webkitRequestFullscreen());
          fullscreenGranted = true;
        }
      } catch (err) {
        fullscreenGranted = false;
        reasons.push(err instanceof Error ? `fullscreen:${err.name || err.message}` : 'fullscreen:denied');
      }
    }
  } else {
    reasons.push('fullscreen:unsupported');
  }

  if (orientation && typeof orientation.lock === 'function') {
    orientationLockSupported = true;
    try {
      await orientation.lock('landscape');
      orientationLocked = true;
    } catch {
      try {
        await orientation.lock('landscape-primary');
        orientationLocked = true;
      } catch (err) {
        orientationLocked = false;
        reasons.push(err instanceof Error ? `orientation:${err.name || err.message}` : 'orientation:denied');
      }
    }
  } else {
    reasons.push('orientation:unsupported');
  }

  return {
    fullscreenSupported,
    fullscreenGranted,
    orientationLockSupported,
    orientationLocked,
    reason: reasons.length > 0 ? reasons.join('; ') : undefined,
  };
}

/**
 * Best-effort silent landscape lock on app startup where browsers allow it
 * (e.g., installed Android PWA or TWA). Never throws on rejection.
 */
export async function attemptInitialLandscapeLock(
  screenOrientation?: OrientationLike | null
): Promise<boolean> {
  const orientation: OrientationLike | null =
    screenOrientation !== undefined
      ? screenOrientation
      : typeof screen !== 'undefined' && screen.orientation
        ? (screen.orientation as unknown as OrientationLike)
        : null;

  if (!orientation || typeof orientation.lock !== 'function') return false;
  try {
    await orientation.lock('landscape');
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely exits browser fullscreen when requested without forcing portrait mode.
 */
export async function exitImmersiveFullscreen(doc?: DocumentFullscreenLike | null): Promise<boolean> {
  const d =
    doc !== undefined
      ? doc
      : typeof document !== 'undefined'
        ? (document as unknown as DocumentFullscreenLike)
        : null;
  if (!d || !isDocumentFullscreen(d)) return false;

  try {
    if (typeof d.exitFullscreen === 'function') {
      await d.exitFullscreen();
      return true;
    }
    if (typeof d.webkitExitFullscreen === 'function') {
      await Promise.resolve(d.webkitExitFullscreen());
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
