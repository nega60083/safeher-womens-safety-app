import React from 'react';
import { motion } from 'motion/react';
import { MascotMood } from '../types/safety';

interface MascotProps {
  mood: MascotMood;
  size?: 'sm' | 'md' | 'lg';
  onTap?: () => void;
  className?: string;
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-24 h-28',
  md: 'w-36 h-44',
  lg: 'w-44 h-52 sm:w-48 sm:h-56',
};

export const Mascot: React.FC<MascotProps> = ({
  mood,
  size = 'md',
  onTap,
  className = '',
}) => {
  const isWalking = mood === 'walking';
  const isWaving = mood === 'waving';
  const isHappy = mood === 'happy';
  const isConcerned = mood === 'concerned';

  const auraColor = isConcerned
    ? 'from-rose-500/30 via-amber-500/20 to-purple-600/20'
    : isHappy
      ? 'from-pink-500/30 via-purple-500/25 to-violet-500/20'
      : 'from-purple-500/30 via-pink-500/20 to-indigo-500/20';

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`SafeHer mascot looking ${mood}`}
      className={`group relative inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 rounded-3xl ${SIZE_MAP[size]} ${className}`}
    >
      {/* Soft ambient aura behind mascot */}
      <motion.div
        animate={{
          scale: isConcerned ? [1, 1.08, 1] : [1, 1.04, 1],
          opacity: isConcerned ? [0.7, 0.95, 0.7] : [0.55, 0.8, 0.55],
        }}
        transition={{ duration: isConcerned ? 1.8 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className={`absolute inset-2 rounded-full bg-gradient-to-tr ${auraColor} blur-xl pointer-events-none`}
      />

      <motion.svg
        viewBox="0 0 220 260"
        className="relative z-10 w-full h-full drop-shadow-[0_14px_26px_rgba(10,8,28,0.65)]"
        animate={
          isWalking
            ? { y: [0, -5, 0, -5, 0], rotate: [-1.2, 1.2, -1.2] }
            : isHappy
              ? { y: [0, -6, 0] }
              : isConcerned
                ? { y: [0, -2, 0] }
                : { y: [0, -4, 0] }
        }
        transition={{
          duration: isWalking ? 0.9 : 2.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <defs>
          <linearGradient id="hoodieGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="55%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
          <linearGradient id="hoodieHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hairGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E1B2E" />
            <stop offset="50%" stopColor="#120F1E" />
            <stop offset="100%" stopColor="#090710" />
          </linearGradient>
          <linearGradient id="skinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#C98A63" />
            <stop offset="100%" stopColor="#B5744D" />
          </linearGradient>
          <linearGradient id="jeansGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <motion.ellipse
          cx="110"
          cy="245"
          rx="42"
          ry="7"
          fill="#050712"
          opacity="0.55"
          animate={isWalking ? { rx: [38, 44, 38] } : { rx: [40, 43, 40] }}
          transition={{ duration: isWalking ? 0.9 : 2.8, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Ambient sparkles for happy / waving */}
        {(isWaving || isHappy) && (
          <g>
            <motion.path
              d="M36 68 L39 75 L46 78 L39 81 L36 88 L33 81 L26 78 L33 75 Z"
              fill="#F472B6"
              animate={{ scale: [0.7, 1.15, 0.7], opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 2.1, repeat: Infinity }}
              style={{ transformOrigin: '36px 78px' }}
            />
            <motion.path
              d="M184 52 L186.5 58 L192.5 60.5 L186.5 63 L184 69 L181.5 63 L175.5 60.5 L181.5 58 Z"
              fill="#C4B5FD"
              animate={{ scale: [0.8, 1.2, 0.8], opacity: [0.35, 0.95, 0.35] }}
              transition={{ duration: 2.5, delay: 0.6, repeat: Infinity }}
              style={{ transformOrigin: '184px 60.5px' }}
            />
          </g>
        )}

        {/* Back layer of long flowing dark hair */}
        <motion.path
          d="M66 64 C52 84, 48 128, 56 172 C62 184, 78 188, 86 180 L134 180 C142 188, 158 184, 164 172 C172 128, 168 84, 154 64 C142 40, 78 40, 66 64 Z"
          fill="url(#hairGrad)"
          animate={
            isWalking
              ? { skewX: [-2.5, 2.5, -2.5] }
              : { skewX: [-1, 1, -1] }
          }
          transition={{ duration: isWalking ? 0.9 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '110px 60px' }}
        />

        {/* Legs & sneakers */}
        <g>
          {/* Left leg */}
          <motion.g
            animate={isWalking ? { rotate: [16, -16, 16] } : { rotate: 0 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '95px 186px' }}
          >
            <rect x="85" y="184" width="20" height="44" rx="9" fill="url(#jeansGrad)" />
            <path d="M81 224 C81 220, 106 220, 106 226 L106 234 C106 237, 81 237, 81 234 Z" fill="#EC4899" />
            <rect x="82" y="232" width="24" height="5" rx="2.5" fill="#F8FAFC" />
          </motion.g>

          {/* Right leg */}
          <motion.g
            animate={isWalking ? { rotate: [-16, 16, -16] } : { rotate: 0 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '125px 186px' }}
          >
            <rect x="115" y="184" width="20" height="44" rx="9" fill="url(#jeansGrad)" />
            <path d="M114 224 C114 220, 139 220, 139 226 L139 234 C139 237, 114 237, 114 234 Z" fill="#EC4899" />
            <rect x="114" y="232" width="25" height="5" rx="2.5" fill="#F8FAFC" />
          </motion.g>
        </g>

        {/* Left Arm (Character's right side on viewer left) */}
        <motion.g
          animate={
            isWalking
              ? { rotate: [-20, 20, -20] }
              : isConcerned
                ? { rotate: -18 }
                : { rotate: [-3, 3, -3] }
          }
          transition={{ duration: isWalking ? 0.9 : 3, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '76px 128px' }}
        >
          <path
            d="M76 125 C60 132, 54 156, 62 172 C65 178, 76 176, 78 168 L84 140 Z"
            fill="url(#hoodieGrad)"
          />
          <circle cx="69" cy="174" r="7.5" fill="url(#skinGrad)" />
        </motion.g>

        {/* Purple Hoodie Torso */}
        <g>
          {/* Back hood collar */}
          <path
            d="M72 114 C82 102, 138 102, 148 114 C154 122, 146 132, 110 132 C74 132, 66 122, 72 114 Z"
            fill="#4C1D95"
          />
          {/* Main hoodie body */}
          <path
            d="M74 120 C72 146, 68 176, 73 190 C78 196, 142 196, 147 190 C152 176, 148 146, 146 120 C138 112, 82 112, 74 120 Z"
            fill="url(#hoodieGrad)"
          />
          {/* Soft chest sheen */}
          <path
            d="M80 124 C80 144, 82 162, 110 162 C138 162, 140 144, 140 124 Z"
            fill="url(#hoodieHighlight)"
          />
          {/* Kangaroo front pocket */}
          <path
            d="M84 166 L136 166 L140 185 C132 188, 88 188, 80 185 Z"
            fill="#5B21B6"
            opacity="0.85"
          />
          {/* Hoodie rib hem */}
          <rect x="74" y="187" width="72" height="7" rx="3.5" fill="#4C1D95" />
          {/* Hoodie drawstrings */}
          <path d="M98 124 Q96 142 98 153" stroke="#E9D5FF" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M122 124 Q124 142 122 153" stroke="#E9D5FF" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="98" cy="154" r="2.2" fill="#F472B6" />
          <circle cx="122" cy="154" r="2.2" fill="#F472B6" />

          {/* Small pink heart-shield emblem on hoodie */}
          <path
            d="M127 136 C127 133, 131 132, 132.5 134.5 C134 132, 138 133, 138 136 C138 139.5, 132.5 143, 132.5 143 C132.5 143, 127 139.5, 127 136 Z"
            fill="#F472B6"
          />
        </g>

        {/* Right Arm (Viewer right — waves when waving!) */}
        <motion.g
          animate={
            isWaving
              ? { rotate: [-28, -56, -24, -56, -28] }
              : isWalking
                ? { rotate: [20, -20, 20] }
                : isHappy
                  ? { rotate: [-14, -22, -14] }
                  : isConcerned
                    ? { rotate: 22 }
                    : { rotate: [2, -2, 2] }
          }
          transition={{
            duration: isWaving ? 1.5 : isWalking ? 0.9 : 2.6,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{ transformOrigin: '144px 128px' }}
        >
          {isWaving ? (
            <>
              <path
                d="M144 126 C158 118, 174 102, 178 86 C180 79, 169 76, 166 83 L142 114 Z"
                fill="url(#hoodieGrad)"
              />
              <circle cx="173" cy="79" r="8" fill="url(#skinGrad)" />
              {/* Subtle wave motion arc */}
              <path
                d="M185 68 Q192 78 186 89"
                stroke="#F472B6"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
                opacity="0.8"
              />
            </>
          ) : (
            <>
              <path
                d="M144 125 C160 132, 166 156, 158 172 C155 178, 144 176, 142 168 L136 140 Z"
                fill="url(#hoodieGrad)"
              />
              <circle cx="151" cy="174" r="7.5" fill="url(#skinGrad)" />
            </>
          )}
        </motion.g>

        {/* Neck */}
        <rect x="102" y="102" width="16" height="16" rx="6" fill="#A96944" />

        {/* Head & Face */}
        <g>
          {/* Ears & small gold jhumka/stud */}
          <circle cx="75" cy="78" r="7" fill="url(#skinGrad)" />
          <circle cx="145" cy="78" r="7" fill="url(#skinGrad)" />
          <circle cx="74" cy="83" r="2.2" fill="#FBBF24" />
          <circle cx="146" cy="83" r="2.2" fill="#FBBF24" />

          {/* Face shape */}
          <path
            d="M76 70 C76 46, 144 46, 144 70 C144 96, 128 110, 110 110 C92 110, 76 96, 76 70 Z"
            fill="url(#skinGrad)"
          />

          {/* Soft rosy cheeks */}
          <ellipse cx="89" cy="86" rx="7" ry="4" fill="#F43F5E" opacity={isHappy || isWaving ? '0.32' : '0.18'} />
          <ellipse cx="131" cy="86" rx="7" ry="4" fill="#F43F5E" opacity={isHappy || isWaving ? '0.32' : '0.18'} />

          {/* Small graceful bindi */}
          <circle cx="110" cy="65" r="2" fill={isConcerned ? '#F59E0B' : '#EC4899'} />

          {/* Eyebrows */}
          {isConcerned ? (
            <>
              <path d="M87 67 Q95 62 101 66" stroke="#1E1B2E" strokeWidth="2.6" strokeLinecap="round" fill="none" />
              <path d="M119 66 Q125 62 133 67" stroke="#1E1B2E" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <path d="M87 65 Q94 61 101 64" stroke="#1E1B2E" strokeWidth="2.6" strokeLinecap="round" fill="none" />
              <path d="M119 64 Q126 61 133 65" stroke="#1E1B2E" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            </>
          )}

          {/* Eyes (happy curved eyes when isHappy, expressive blinking almond eyes otherwise) */}
          {isHappy ? (
            <>
              <path d="M87 77 Q94 70 101 77" stroke="#18122B" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M119 77 Q126 70 133 77" stroke="#18122B" strokeWidth="3" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <motion.g
              animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
              transition={{ duration: 4.2, times: [0, 0.47, 0.5, 0.53, 1], repeat: Infinity }}
              style={{ transformOrigin: '110px 76px' }}
            >
              {/* Left eye */}
              <ellipse cx="94" cy="76" rx="6.2" ry="6.8" fill="#18122B" />
              <circle cx="96" cy="73.5" r="2.1" fill="#FFFFFF" />
              <circle cx="92" cy="78" r="1" fill="#E9D5FF" opacity="0.7" />
              {/* Right eye */}
              <ellipse cx="126" cy="76" rx="6.2" ry="6.8" fill="#18122B" />
              <circle cx="128" cy="73.5" r="2.1" fill="#FFFFFF" />
              <circle cx="124" cy="78" r="1" fill="#E9D5FF" opacity="0.7" />
            </motion.g>
          )}

          {/* Cute nose + subtle stud */}
          <path d="M110 79 Q112 84 109 86" stroke="#8C4F2B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <circle cx="106.5" cy="84.5" r="1" fill="#FDE68A" />

          {/* Mouth expression */}
          {isConcerned ? (
            <path
              d="M102 97 Q110 92 118 97"
              stroke="#5C281B"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          ) : isHappy || isWaving ? (
            <g>
              <path
                d="M99 93 Q110 104 121 93 Z"
                fill="#7F1D1D"
              />
              <path
                d="M102 94 Q110 99 118 94"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          ) : (
            <path
              d="M101 94 Q110 101 119 94"
              stroke="#6B2D20"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {/* Front hair bangs / framing strands */}
          <path
            d="M72 68 C72 40, 148 40, 148 68 C142 52, 126 48, 112 56 C100 47, 82 50, 72 68 Z"
            fill="url(#hairGrad)"
          />
          {/* Long side hair locks framing cheeks */}
          <path
            d="M73 64 C66 86, 65 118, 70 152 C74 148, 78 122, 78 88 Z"
            fill="url(#hairGrad)"
          />
          <path
            d="M147 64 C154 86, 155 118, 150 152 C146 148, 142 122, 142 88 Z"
            fill="url(#hairGrad)"
          />
        </g>
      </motion.svg>
    </button>
  );
};
