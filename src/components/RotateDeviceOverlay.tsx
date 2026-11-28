import React, { useState } from 'react';
import { Maximize2, RotateCw, ShieldAlert } from 'lucide-react';

interface RotateDeviceOverlayProps {
  onAttemptLandscapeLock: () => Promise<unknown>;
  lockHint: string | null;
}

export const RotateDeviceOverlay: React.FC<RotateDeviceOverlayProps> = ({
  onAttemptLandscapeLock,
  lockHint,
}) => {
  const [trying, setTrying] = useState(false);

  const handleLockClick = async () => {
    setTrying(true);
    try {
      await onAttemptLandscapeLock();
    } finally {
      setTrying(false);
    }
  };

  return (
    <div
      data-testid="rotate-device-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate your device to landscape"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060a12] px-6 py-8 text-slate-100 select-none overflow-hidden"
    >
      {/* Subtle Tactical Aviation Grid & Horizon Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.22) 0%, rgba(9, 13, 20, 0) 60%), linear-gradient(rgba(56, 189, 248, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(56, 189, 248, 0.08) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 36px 36px, 36px 36px',
        }}
      />

      {/* Corner HUD Brackets */}
      <div aria-hidden="true" className="pointer-events-none absolute top-5 left-5 w-7 h-7 border-t-2 border-l-2 border-amber-400/60" />
      <div aria-hidden="true" className="pointer-events-none absolute top-5 right-5 w-7 h-7 border-t-2 border-r-2 border-amber-400/60" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-5 left-5 w-7 h-7 border-b-2 border-l-2 border-sky-400/50" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-5 right-5 w-7 h-7 border-b-2 border-r-2 border-sky-400/50" />

      <div className="relative z-10 flex flex-col items-center max-w-sm text-center">
        {/* Top Squadron Brand */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-slate-900/90 border border-sky-400/35 mb-6">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="font-mono-hud text-[10px] font-bold tracking-[0.22em] text-sky-300 uppercase">
            SKY DOMINION · COCKPIT LOCK
          </span>
        </div>

        {/* Animated Rotating Smartphone Illustration */}
        <div className="relative w-44 h-44 flex items-center justify-center mb-6">
          {/* Outer Radar Rings */}
          <div className="rotate-radar-pulse absolute inset-1 rounded-full border border-sky-400/30" />
          <div className="absolute inset-5 rounded-full border border-dashed border-amber-400/35" />

          {/* Curved Rotation Arrow Guide */}
          <svg
            viewBox="0 0 180 180"
            className="absolute inset-0 w-full h-full text-amber-400/80"
            aria-hidden="true"
          >
            <path
              d="M 146 72 A 58 58 0 0 0 88 30"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="6 6"
            />
            <polygon points="82,30 95,23 94,37" fill="currentColor" />
            <path
              d="M 34 108 A 58 58 0 0 0 92 150"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="6 6"
            />
            <polygon points="98,150 85,157 86,143" fill="#38bdf8" />
          </svg>

          {/* Animated Smartphone SVG */}
          <div className="rotate-phone-anim relative flex items-center justify-center">
            <svg viewBox="0 0 88 148" className="w-20 h-32 drop-shadow-[0_10px_28px_rgba(14,165,233,0.35)]" aria-hidden="true">
              {/* Chassis */}
              <rect
                x="6"
                y="4"
                width="76"
                height="140"
                rx="14"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="3"
              />
              {/* Screen */}
              <rect x="13" y="16" width="62" height="116" rx="7" fill="#08111e" stroke="#1e293b" strokeWidth="1.5" />
              {/* Speaker notch */}
              <rect x="33" y="9" width="22" height="3.5" rx="1.75" fill="#475569" />
              {/* Mini Jet Horizon Silhouette inside screen */}
              <line x1="20" y1="74" x2="68" y2="74" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="4 3" />
              <circle cx="44" cy="74" r="16" fill="none" stroke="#f59e0b" strokeOpacity="0.6" strokeWidth="1.5" />
              <polygon
                points="44,54 48,68 62,76 62,80 48,76 47,87 54,92 54,95 44,91 34,95 34,92 41,87 40,76 26,80 26,76 40,68"
                fill="#f8fafc"
              />
              {/* Home bar */}
              <rect x="31" y="136.5" width="26" height="3" rx="1.5" fill="#64748b" />
            </svg>
          </div>
        </div>

        {/* Title & Instructions */}
        <h1 className="font-display text-2xl font-bold tracking-[0.12em] uppercase text-white mb-2">
          ROTATE YOUR DEVICE
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          Turn your phone sideways to <span className="text-amber-400 font-semibold">landscape mode</span> to access the fighter hangar and flight controls.
        </p>

        {/* Direct User-Gesture Fullscreen + Landscape Lock Button */}
        <button
          type="button"
          data-testid="rotate-lock-landscape-btn"
          onClick={() => void handleLockClick()}
          disabled={trying}
          className="w-full max-w-xs py-3.5 px-5 rounded-sm bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-[0.99] text-slate-950 font-display font-bold text-sm tracking-[0.14em] uppercase flex items-center justify-center gap-2.5 shadow-[0_8px_24px_rgba(245,158,11,0.38)] border border-amber-200/70 transition cursor-pointer disabled:opacity-60"
        >
          {trying ? <RotateCw className="w-4 h-4 animate-spin" /> : <Maximize2 className="w-4 h-4" />}
          {trying ? 'LOCKING LANDSCAPE...' : 'ENTER LANDSCAPE FULLSCREEN'}
        </button>

        {lockHint && (
          <div className="mt-4 px-3.5 py-2.5 rounded-sm bg-amber-950/70 border border-amber-500/45 text-amber-200 text-xs flex items-start gap-2 text-left">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{lockHint}</span>
          </div>
        )}

        <p className="mt-5 font-mono-hud text-[10px] tracking-[0.16em] text-slate-500 uppercase">
          LANDSCAPE INTERFACE UNLOCKS AUTOMATICALLY
        </p>
      </div>
    </div>
  );
};
