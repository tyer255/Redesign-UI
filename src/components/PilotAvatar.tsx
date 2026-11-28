import React from 'react';
import { PILOT_AVATARS, type PilotAvatarId } from '../multiplayer/protocol';

interface PilotAvatarProps {
  avatar: PilotAvatarId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const PilotAvatar: React.FC<PilotAvatarProps> = ({ avatar, size = 'md', className = '' }) => {
  const def = PILOT_AVATARS.find((a) => a.id === avatar) ?? PILOT_AVATARS[0];
  const dim =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';

  return (
    <div
      className={`${dim} rounded border bg-slate-950/90 flex items-center justify-center shrink-0 ${className}`}
      style={{ borderColor: `${def.accent}80` }}
      title={def.label}
      aria-hidden="true"
    >
      <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" fill="none">
        {avatar === 'eagle' && (
          <>
            <path d="M18 5L22 14L33 17L24 22L26 31L18 26L10 31L12 22L3 17L14 14L18 5Z" fill={def.accent} fillOpacity="0.22" stroke={def.accent} strokeWidth="1.8" strokeLinejoin="miter" />
            <path d="M18 9V25M12 16L18 19L24 16" stroke="#f8fafc" strokeWidth="1.4" />
          </>
        )}
        {avatar === 'falcon' && (
          <>
            <path d="M18 4L29 21L21 20L18 32L15 20L7 21L18 4Z" fill={def.accent} fillOpacity="0.24" stroke={def.accent} strokeWidth="1.8" />
            <path d="M13 15L18 12L23 15" stroke="#f8fafc" strokeWidth="1.4" />
          </>
        )}
        {avatar === 'viper' && (
          <>
            <polygon points="18,4 31,13 26,30 18,24 10,30 5,13" fill={def.accent} fillOpacity="0.22" stroke={def.accent} strokeWidth="1.8" />
            <path d="M12 15L16 18L12 20M24 15L20 18L24 20" stroke="#f8fafc" strokeWidth="1.6" strokeLinecap="square" />
          </>
        )}
        {avatar === 'phoenix' && (
          <>
            <path d="M18 4L24 13L33 11L26 21L30 30L18 25L6 30L10 21L3 11L12 13L18 4Z" fill={def.accent} fillOpacity="0.22" stroke={def.accent} strokeWidth="1.7" />
            <circle cx="18" cy="17" r="3" fill="#f8fafc" />
          </>
        )}
        {avatar === 'trident' && (
          <>
            <path d="M18 5V31M10 10V18C10 21 13 22 18 22C23 22 26 21 26 18V10" stroke={def.accent} strokeWidth="2.1" strokeLinecap="square" />
            <path d="M15 8L18 4L21 8M8 12L10 8L12 12M24 12L26 8L28 12" fill={def.accent} />
            <path d="M14 28H22" stroke="#f8fafc" strokeWidth="1.6" />
          </>
        )}
        {avatar === 'shield' && (
          <>
            <path d="M18 4L30 9V18C30 24.5 24.8 29.5 18 32C11.2 29.5 6 24.5 6 18V9L18 4Z" fill={def.accent} fillOpacity="0.22" stroke={def.accent} strokeWidth="1.8" />
            <path d="M18 10L23 21H13L18 10Z" stroke="#f8fafc" strokeWidth="1.5" />
          </>
        )}
      </svg>
    </div>
  );
};
