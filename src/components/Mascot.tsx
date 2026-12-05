import React from 'react';
import { motion } from 'motion/react';
import { MascotMood } from '../types/safety';
import companionPortrait from '../assets/images/safeher_companion_3d_1796131610882.jpg';

interface MascotProps {
  mood: MascotMood;
  size?: 'sm' | 'md' | 'lg';
  onTap?: () => void;
  className?: string;
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-24 aspect-[3/4]',
  md: 'w-36 sm:w-40 aspect-[3/4]',
  lg: 'w-44 sm:w-52 aspect-[3/4]',
};

export const Mascot: React.FC<MascotProps> = ({
  mood,
  size = 'md',
  onTap,
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const isWalking = mood === 'walking';
  const isWaving = mood === 'waving';
  const isHappy = mood === 'happy';
  const isConcerned = mood === 'concerned';

  const auraTone = isConcerned
    ? 'from-[#A61C40]/50 via-[#D6A0A5]/25 to-[#2B0715]/45'
    : isHappy
      ? 'from-[#E8C18A]/45 via-[#D6A0A5]/28 to-[#3D0B20]/40'
      : 'from-[#D6A0A5]/36 via-[#E8C18A]/24 to-[#3D0B20]/40';

  const ariaLabel = isConcerned
    ? 'SafeHer companion looking concerned and attentive'
    : isHappy
      ? 'SafeHer companion smiling warmly in celebration'
      : isWalking
        ? 'SafeHer companion accompanying your journey'
        : 'SafeHer companion smiling and waving warmly';

  const Wrapper = onTap ? 'button' : 'div';

  return (
    <Wrapper
      {...(onTap
        ? {
            type: 'button' as const,
            onClick: onTap,
            className: `group relative inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C18A] rounded-3xl cursor-pointer ${SIZE_MAP[size]} ${className}`,
          }
        : {
            className: `relative inline-flex items-center justify-center select-none ${SIZE_MAP[size]} ${className}`,
          })}
      aria-label={ariaLabel}
    >
      {/* Volumetric Royal Burgundy & Rose-Gold Studio Backlight */}
      <motion.div
        aria-hidden="true"
        animate={{
          scale: [0.96, 1.05, 0.96],
          opacity: isConcerned ? [0.55, 0.88, 0.55] : [0.46, 0.76, 0.46],
        }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        className={`absolute inset-1 rounded-full bg-gradient-to-tr ${auraTone} blur-2xl pointer-events-none`}
      />

      {/* Ambient Floating Rose-Gold Light Motes */}
      {(isWaving || isHappy) && (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none z-20">
          <motion.span
            animate={{ y: [0, -8, 0], opacity: [0.25, 0.85, 0.25], scale: [0.85, 1.15, 0.85] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-[22%] left-[8%] w-1.5 h-1.5 rounded-full bg-[#E8C18A] shadow-[0_0_10px_rgba(232,193,138,0.9)]"
          />
          <motion.span
            animate={{ y: [0, -6, 0], opacity: [0.2, 0.8, 0.2], scale: [0.8, 1.1, 0.8] }}
            transition={{ duration: 4.1, delay: 0.7, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-[16%] right-[10%] w-1.5 h-1.5 rounded-full bg-[#D6A0A5] shadow-[0_0_10px_rgba(214,160,165,0.85)]"
          />
        </div>
      )}

      {/* Animated 3D Character Portrait Frame (Breathing, Gentle Posture Sway, Natural Blinking & Waving Aura) */}
      <motion.div
        animate={
          isWalking
            ? {
                y: [0, -3.5, 0, -3.5, 0],
                scaleY: [1, 1.012, 1, 1.012, 1],
                rotate: [-0.6, 0.6, -0.6],
              }
            : isWaving || isHappy
              ? {
                  y: [0, -2.5, 0],
                  scaleY: [1, 1.016, 1],
                  scaleX: [1, 1.005, 1],
                  rotate: [-0.9, 1.1, -0.9],
                }
              : {
                  y: [0, -1.6, 0],
                  scaleY: [1, 1.012, 1],
                  rotate: [-0.4, 0.4, -0.4],
                }
        }
        transition={{
          duration: isWalking ? 1.5 : 4.1,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        style={{
          transformOrigin: 'center bottom',
          WebkitMaskImage:
            'radial-gradient(ellipse 92% 94% at 50% 48%, rgba(0,0,0,1) 66%, rgba(0,0,0,0.72) 82%, rgba(0,0,0,0) 99%)',
          maskImage:
            'radial-gradient(ellipse 92% 94% at 50% 48%, rgba(0,0,0,1) 66%, rgba(0,0,0,0.72) 82%, rgba(0,0,0,0) 99%)',
        }}
        className="relative z-10 w-full h-full overflow-hidden rounded-[2rem] drop-shadow-[0_20px_34px_rgba(14,2,7,0.78)]"
      >
        <img
          src={companionPortrait}
          alt={ariaLabel}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover object-top select-none pointer-events-none"
        />

        {/* Soft Royal Burgundy Rim Integration & Mood Radiance Overlay */}
        <div
          aria-hidden="true"
          className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${
            isConcerned
              ? 'bg-[radial-gradient(circle_at_50%_40%,transparent_48%,rgba(166,28,64,0.28)_86%,rgba(43,7,21,0.75)_100%)]'
              : isHappy
                ? 'bg-[radial-gradient(circle_at_50%_38%,rgba(232,193,138,0.12)_0%,transparent_52%,rgba(43,7,21,0.7)_100%)]'
                : 'bg-[radial-gradient(circle_at_50%_42%,transparent_52%,rgba(43,7,21,0.72)_100%)]'
          }`}
        />

        {/* Subtle Luminous Smile & Cheek Warmth Pulse when Happy or Waving */}
        {(isHappy || isWaving) && (
          <motion.div
            aria-hidden="true"
            animate={{ opacity: [0.14, 0.32, 0.14] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            style={{ left: '38%', top: '28%', width: '24%', height: '12%' }}
            className="absolute rounded-full bg-[radial-gradient(circle,rgba(232,193,138,0.45)_0%,rgba(214,160,165,0.2)_55%,transparent_100%)] blur-md pointer-events-none mix-blend-screen"
          />
        )}

        {/* Synchronized Natural Eyelid Blink & Subtle Waving Gesture Shimmer Overlay (896x1200 Coordinate Lock) */}
        <svg
          viewBox="0 0 896 1200"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <defs>
            <linearGradient id={`lidSkinLeft-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#D8A68E" />
              <stop offset="65%" stopColor="#BA7F67" />
              <stop offset="100%" stopColor="#864F3C" />
            </linearGradient>
            <linearGradient id={`lidSkinRight-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#D3A088" />
              <stop offset="65%" stopColor="#B47A62" />
              <stop offset="100%" stopColor="#824B39" />
            </linearGradient>
            <filter id={`lidFeather-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.8" />
            </filter>
            <clipPath id={`eyeClipLeft-${uid}`}>
              <path d="M368 317 Q400 296 432 316 Q400 336 368 317 Z" />
            </clipPath>
            <clipPath id={`eyeClipRight-${uid}`}>
              <path d="M496 310 Q528 289 561 309 Q528 330 496 310 Z" />
            </clipPath>
          </defs>

          {/* Left Eye Natural Double-Blink */}
          <g clipPath={`url(#eyeClipLeft-${uid})`}>
            <motion.ellipse
              cx="400"
              cy="315"
              rx="36"
              ry="24"
              fill={`url(#lidSkinLeft-${uid})`}
              filter={`url(#lidFeather-${uid})`}
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{
                scaleY: [0, 0, 1, 0, 0, 0, 1, 0, 0],
                opacity: [0, 0, 0.98, 0, 0, 0, 0.98, 0, 0],
              }}
              transition={{
                duration: 5.4,
                times: [0, 0.43, 0.455, 0.48, 0.78, 0.80, 0.822, 0.845, 1],
                repeat: Infinity,
              }}
              style={{ transformOrigin: '400px 298px' }}
            />
            <motion.path
              d="M369 318 Q400 326 430 317"
              stroke="#2A100B"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
              initial={{ opacity: 0 }}
              animate={{
                opacity: [0, 0, 0.9, 0, 0, 0, 0.9, 0, 0],
              }}
              transition={{
                duration: 5.4,
                times: [0, 0.43, 0.455, 0.48, 0.78, 0.80, 0.822, 0.845, 1],
                repeat: Infinity,
              }}
            />
          </g>

          {/* Right Eye Natural Double-Blink */}
          <g clipPath={`url(#eyeClipRight-${uid})`}>
            <motion.ellipse
              cx="528"
              cy="309"
              rx="37"
              ry="24"
              fill={`url(#lidSkinRight-${uid})`}
              filter={`url(#lidFeather-${uid})`}
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{
                scaleY: [0, 0, 1, 0, 0, 0, 1, 0, 0],
                opacity: [0, 0, 0.98, 0, 0, 0, 0.98, 0, 0],
              }}
              transition={{
                duration: 5.4,
                times: [0, 0.43, 0.455, 0.48, 0.78, 0.80, 0.822, 0.845, 1],
                repeat: Infinity,
              }}
              style={{ transformOrigin: '528px 292px' }}
            />
            <motion.path
              d="M498 311 Q528 319 559 310"
              stroke="#2A100B"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
              initial={{ opacity: 0 }}
              animate={{
                opacity: [0, 0, 0.9, 0, 0, 0, 0.9, 0, 0],
              }}
              transition={{
                duration: 5.4,
                times: [0, 0.43, 0.455, 0.48, 0.78, 0.80, 0.822, 0.845, 1],
                repeat: Infinity,
              }}
            />
          </g>

          {/* Subtle Rose-Gold Gesture Shimmer beside Her Raised Waving Hand */}
          {(isWaving || isHappy) && (
            <g>
              <motion.path
                d="M72 528 Q50 578 66 632"
                stroke="#E8C18A"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
                animate={{
                  opacity: [0.15, 0.75, 0.15],
                  x: [2, -5, 2],
                }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.path
                d="M52 544 Q32 582 48 622"
                stroke="#D6A0A5"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
                animate={{
                  opacity: [0.08, 0.55, 0.08],
                  x: [4, -6, 4],
                }}
                transition={{ duration: 2.6, delay: 0.28, repeat: Infinity, ease: 'easeInOut' }}
              />
            </g>
          )}
        </svg>
      </motion.div>
    </Wrapper>
  );
};
