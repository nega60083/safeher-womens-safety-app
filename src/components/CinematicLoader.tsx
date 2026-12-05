import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SAFEHER_BRAND_LOGO_SRC } from './SafeHerLogo';

interface CinematicLoaderProps {
  visible: boolean;
  onDismiss: () => void;
}

interface GoldLeafConfig {
  id: number;
  variant: 0 | 1 | 2;
  startX: string;
  startY: string;
  width: number;
  height: number;
  driftX: [number, number, number];
  driftY: [number, number, number];
  rotateZ: [number, number, number];
  rotateY: [number, number, number];
  delay: number;
  duration: number;
  peakOpacity: number;
}

interface GoldenSparkConfig {
  id: number;
  left: string;
  top: string;
  size: number;
  star: boolean;
  driftX: number;
  driftY: number;
  delay: number;
  duration: number;
}

const GOLD_LEAVES: GoldLeafConfig[] = [
  {
    id: 1,
    variant: 0,
    startX: '24%',
    startY: '32%',
    width: 34,
    height: 54,
    driftX: [-12, 16, 30],
    driftY: [14, -18, -42],
    rotateZ: [-28, 12, 42],
    rotateY: [0, 32, -18],
    delay: 0.15,
    duration: 4.5,
    peakOpacity: 0.92,
  },
  {
    id: 2,
    variant: 1,
    startX: '72%',
    startY: '26%',
    width: 30,
    height: 48,
    driftX: [14, -14, -28],
    driftY: [10, -20, -46],
    rotateZ: [36, -8, -44],
    rotateY: [10, -34, 15],
    delay: 0.25,
    duration: 4.4,
    peakOpacity: 0.88,
  },
  {
    id: 3,
    variant: 2,
    startX: '18%',
    startY: '56%',
    width: 26,
    height: 42,
    driftX: [-10, 20, 34],
    driftY: [18, -14, -38],
    rotateZ: [-52, -16, 18],
    rotateY: [-12, 28, -10],
    delay: 0.4,
    duration: 4.3,
    peakOpacity: 0.84,
  },
  {
    id: 4,
    variant: 0,
    startX: '78%',
    startY: '54%',
    width: 32,
    height: 50,
    driftX: [10, -18, -32],
    driftY: [16, -18, -44],
    rotateZ: [48, 8, -28],
    rotateY: [0, -38, 20],
    delay: 0.3,
    duration: 4.5,
    peakOpacity: 0.9,
  },
  {
    id: 5,
    variant: 1,
    startX: '34%',
    startY: '20%',
    width: 24,
    height: 38,
    driftX: [-8, 12, 22],
    driftY: [8, -16, -34],
    rotateZ: [-18, 22, 54],
    rotateY: [15, -24, 12],
    delay: 0.55,
    duration: 4.1,
    peakOpacity: 0.82,
  },
  {
    id: 6,
    variant: 2,
    startX: '62%',
    startY: '18%',
    width: 26,
    height: 40,
    driftX: [12, -10, -24],
    driftY: [12, -15, -36],
    rotateZ: [22, -18, -48],
    rotateY: [-10, 30, -14],
    delay: 0.48,
    duration: 4.2,
    peakOpacity: 0.85,
  },
  {
    id: 7,
    variant: 1,
    startX: '28%',
    startY: '69%',
    width: 28,
    height: 44,
    driftX: [-14, 14, 28],
    driftY: [20, -12, -38],
    rotateZ: [-34, 14, 46],
    rotateY: [8, 34, -12],
    delay: 0.6,
    duration: 4.15,
    peakOpacity: 0.8,
  },
  {
    id: 8,
    variant: 0,
    startX: '69%',
    startY: '68%',
    width: 26,
    height: 42,
    driftX: [12, -16, -26],
    driftY: [22, -14, -40],
    rotateZ: [32, -12, -40],
    rotateY: [-14, -30, 16],
    delay: 0.35,
    duration: 4.35,
    peakOpacity: 0.86,
  },
  {
    id: 9,
    variant: 2,
    startX: '12%',
    startY: '39%',
    width: 22,
    height: 36,
    driftX: [-6, 18, 30],
    driftY: [12, -14, -32],
    rotateZ: [-42, -6, 26],
    rotateY: [0, 26, -15],
    delay: 0.72,
    duration: 4.0,
    peakOpacity: 0.72,
  },
  {
    id: 10,
    variant: 1,
    startX: '86%',
    startY: '40%',
    width: 22,
    height: 36,
    driftX: [8, -18, -32],
    driftY: [14, -16, -34],
    rotateZ: [44, 6, -32],
    rotateY: [10, -28, 12],
    delay: 0.65,
    duration: 4.05,
    peakOpacity: 0.74,
  },
  {
    id: 11,
    variant: 0,
    startX: '44%',
    startY: '14%',
    width: 20,
    height: 32,
    driftX: [-10, 8, 18],
    driftY: [8, -14, -30],
    rotateZ: [-14, 18, 42],
    rotateY: [0, 24, -10],
    delay: 0.8,
    duration: 3.9,
    peakOpacity: 0.7,
  },
  {
    id: 12,
    variant: 2,
    startX: '54%',
    startY: '75%',
    width: 22,
    height: 34,
    driftX: [8, -12, -20],
    driftY: [18, -10, -32],
    rotateZ: [24, -16, -42],
    rotateY: [-8, 26, -10],
    delay: 0.75,
    duration: 3.95,
    peakOpacity: 0.72,
  },
];

const GOLDEN_SPARKLES: GoldenSparkConfig[] = [
  { id: 1, left: '14%', top: '24%', size: 4, star: true, driftX: 12, driftY: -36, delay: 0.1, duration: 3.8 },
  { id: 2, left: '22%', top: '76%', size: 3, star: false, driftX: 14, driftY: -54, delay: 0.35, duration: 4.2 },
  { id: 3, left: '30%', top: '44%', size: 5, star: true, driftX: -10, driftY: -40, delay: 0.55, duration: 3.9 },
  { id: 4, left: '38%', top: '82%', size: 2.5, star: false, driftX: 10, driftY: -62, delay: 0.2, duration: 4.4 },
  { id: 5, left: '46%', top: '22%', size: 3.5, star: true, driftX: -8, driftY: -32, delay: 0.7, duration: 3.7 },
  { id: 6, left: '55%', top: '18%', size: 3, star: false, driftX: 8, driftY: -34, delay: 0.4, duration: 4.0 },
  { id: 7, left: '64%', top: '80%', size: 4, star: true, driftX: -14, driftY: -58, delay: 0.28, duration: 4.3 },
  { id: 8, left: '71%', top: '40%', size: 2.5, star: false, driftX: -12, driftY: -42, delay: 0.62, duration: 3.8 },
  { id: 9, left: '80%', top: '66%', size: 4.5, star: true, driftX: -16, driftY: -48, delay: 0.45, duration: 4.1 },
  { id: 10, left: '87%', top: '28%', size: 3, star: false, driftX: -10, driftY: -38, delay: 0.18, duration: 4.2 },
  { id: 11, left: '18%', top: '50%', size: 2.5, star: false, driftX: 14, driftY: -44, delay: 0.85, duration: 3.6 },
  { id: 12, left: '33%', top: '16%', size: 3, star: false, driftX: 10, driftY: -28, delay: 0.5, duration: 3.9 },
  { id: 13, left: '60%', top: '72%', size: 3, star: false, driftX: -10, driftY: -50, delay: 0.78, duration: 3.8 },
  { id: 14, left: '76%', top: '19%', size: 3.5, star: true, driftX: -12, driftY: -30, delay: 0.32, duration: 4.0 },
  { id: 15, left: '41%', top: '63%', size: 2.5, star: false, driftX: 8, driftY: -40, delay: 0.92, duration: 3.5 },
  { id: 16, left: '58%', top: '34%', size: 3, star: false, driftX: -8, driftY: -36, delay: 0.66, duration: 3.7 },
  { id: 17, left: '25%', top: '62%', size: 3.5, star: true, driftX: 12, driftY: -46, delay: 0.48, duration: 4.1 },
  { id: 18, left: '84%', top: '78%', size: 3, star: false, driftX: -14, driftY: -52, delay: 0.25, duration: 4.3 },
];

const MetallicGoldLeafSvg: React.FC<{ variant: 0 | 1 | 2; uid: number }> = ({ variant, uid }) => {
  const gradId = `safeher-gold-leaf-grad-${uid}`;
  const veinId = `safeher-gold-leaf-vein-${uid}`;

  return (
    <svg
      viewBox="0 0 64 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full drop-shadow-[0_4px_12px_rgba(232,193,138,0.34)]"
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="6" x2="56" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7E2" />
          <stop offset="28%" stopColor="#F4D392" />
          <stop offset="62%" stopColor="#E1B36A" />
          <stop offset="100%" stopColor="#9C6B2C" />
        </linearGradient>
        <linearGradient id={veinId} x1="32" y1="10" x2="32" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF9EB" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#C89347" stopOpacity="0.65" />
        </linearGradient>
      </defs>

      {variant === 0 && (
        <>
          <path
            d="M32 4C46 18 54 38 50 58C47 73 39 84 32 90C25 84 17 73 14 58C10 38 18 18 32 4Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M32 8C32 34 32 62 32 93"
            stroke={`url(#${veinId})`}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M32 34L44 26M32 48L46 39M32 62L43 54M32 40L19 31M32 54L18 45M32 68L21 59"
            stroke="#FFF4DA"
            strokeOpacity="0.45"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </>
      )}

      {variant === 1 && (
        <>
          <path
            d="M36 4C51 20 55 43 46 65C40 78 31 85 24 89C16 74 12 52 19 32C24 19 30 10 36 4Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M35 8C30 34 27 60 23 93"
            stroke={`url(#${veinId})`}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M31 34L44 28M29 50L44 43M27 66L39 60M30 42L19 35M28 58L18 51"
            stroke="#FFF4DA"
            strokeOpacity="0.42"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
        </>
      )}

      {variant === 2 && (
        <>
          <path
            d="M32 5C41 22 44 45 40 66C38 77 35 84 32 89C29 84 26 77 24 66C20 45 23 22 32 5Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M32 9C32 36 32 65 32 94"
            stroke={`url(#${veinId})`}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M32 34L39 27M32 50L40 43M32 66L38 59M32 42L24 35M32 58L24 51"
            stroke="#FFF4DA"
            strokeOpacity="0.4"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
};

export const CinematicLoader: React.FC<CinematicLoaderProps> = ({ visible, onDismiss }) => {
  const [allowInteractionThrough, setAllowInteractionThrough] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAllowInteractionThrough(false);

    const fadeTimer = window.setTimeout(() => {
      setAllowInteractionThrough(true);
    }, 4350);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(fadeTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onDismiss, visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="safeher-luxury-gold-intro"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          exit={{ opacity: 0, transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } }}
          transition={{ duration: 5.0, times: [0, 0.08, 0.87, 1], ease: 'easeInOut' }}
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#2B0715] px-6 overflow-hidden select-none ${
            allowInteractionThrough ? 'pointer-events-none' : ''
          }`}
          role="dialog"
          aria-modal="false"
          aria-label="SafeHer Welcome Intro"
        >
          {/* Deep Royal Burgundy velvet radial depth */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 84% 72% at 50% 46%, rgba(81, 21, 46, 0.62) 0%, rgba(43, 7, 21, 0.96) 58%, #18030B 100%)',
            }}
          />

          {/* Subtle golden light rays rotating gently behind the logo */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.9, rotate: -10 }}
            animate={{
              opacity: [0, 0.65, 0.52, 0],
              scale: [0.9, 1.04, 1.08, 1.12],
              rotate: [-10, 6, 16, 22],
            }}
            transition={{ duration: 5.0, times: [0, 0.28, 0.82, 1], ease: 'easeInOut' }}
            className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 w-[140vmax] h-[140vmax] pointer-events-none"
            style={{
              background:
                'conic-gradient(from 12deg at 50% 50%, transparent 0deg, rgba(232,193,138,0.12) 18deg, transparent 42deg, rgba(244,211,146,0.09) 68deg, transparent 98deg, rgba(232,193,138,0.13) 132deg, transparent 168deg, rgba(214,160,165,0.08) 202deg, transparent 234deg, rgba(232,193,138,0.12) 272deg, transparent 310deg, rgba(244,211,146,0.09) 338deg, transparent 360deg)',
              maskImage:
                'radial-gradient(circle at center, rgba(0,0,0,0.95) 8%, rgba(0,0,0,0.55) 36%, transparent 66%)',
              WebkitMaskImage:
                'radial-gradient(circle at center, rgba(0,0,0,0.95) 8%, rgba(0,0,0,0.55) 36%, transparent 66%)',
            }}
          />

          {/* Tiny sparkling golden particles */}
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
            {GOLDEN_SPARKLES.map((spark) => (
              <motion.div
                key={spark.id}
                initial={{ opacity: 0, x: 0, y: 10, scale: 0.4, rotate: 0 }}
                animate={{
                  opacity: [0, 0.95, 0.4, 0.9, 0],
                  x: [0, spark.driftX * 0.5, spark.driftX],
                  y: [10, spark.driftY * 0.5, spark.driftY],
                  scale: [0.4, 1.15, 0.65, 1.05, 0.3],
                  rotate: spark.star ? [0, 35, 75] : [0, 0, 0],
                }}
                transition={{
                  duration: spark.duration,
                  delay: spark.delay,
                  times: [0, 0.25, 0.52, 0.78, 1],
                  ease: 'easeInOut',
                }}
                className="absolute"
                style={{
                  left: spark.left,
                  top: spark.top,
                  width: `${spark.star ? spark.size * 3.2 : spark.size}px`,
                  height: `${spark.star ? spark.size * 3.2 : spark.size}px`,
                }}
              >
                {spark.star ? (
                  <svg viewBox="0 0 24 24" fill="none" className="w-full h-full">
                    <path
                      d="M12 0L14.2 9.8L24 12L14.2 14.2L12 24L9.8 14.2L0 12L9.8 9.8L12 0Z"
                      fill="#F6D99C"
                    />
                  </svg>
                ) : (
                  <span
                    className="block w-full h-full rounded-full"
                    style={{
                      backgroundColor: '#F5D692',
                      boxShadow: '0 0 10px 2px rgba(232, 193, 138, 0.8)',
                    }}
                  />
                )}
              </motion.div>
            ))}
          </div>

          {/* Graceful floating & rotating metallic gold leaves around the center logo */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{ perspective: '900px' }}
          >
            {GOLD_LEAVES.map((leaf) => (
              <motion.div
                key={leaf.id}
                initial={{
                  opacity: 0,
                  x: leaf.driftX[0],
                  y: leaf.driftY[0],
                  rotateZ: leaf.rotateZ[0],
                  rotateY: leaf.rotateY[0],
                  scale: 0.78,
                }}
                animate={{
                  opacity: [0, leaf.peakOpacity, leaf.peakOpacity * 0.9, 0],
                  x: leaf.driftX,
                  y: leaf.driftY,
                  rotateZ: leaf.rotateZ,
                  rotateY: leaf.rotateY,
                  scale: [0.78, 1, 1.04, 0.92],
                }}
                transition={{
                  duration: leaf.duration,
                  delay: leaf.delay,
                  times: [0, 0.24, 0.8, 1],
                  ease: 'easeInOut',
                }}
                className="absolute"
                style={{
                  left: leaf.startX,
                  top: leaf.startY,
                  width: `${leaf.width}px`,
                  height: `${leaf.height}px`,
                }}
              >
                <MetallicGoldLeafSvg variant={leaf.variant} uid={leaf.id} />
              </motion.div>
            ))}
          </div>

          {/* Centre Focal Stage: Actual SafeHer Rose-Gold Logo + Soft Golden Glow + Tagline */}
          <div className="relative z-10 flex flex-col items-center justify-center text-center max-w-xl w-full">
            <div className="relative flex items-center justify-center">
              {/* Soft golden radial halo behind the circular logo */}
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.72 }}
                animate={{
                  opacity: [0, 0.85, 0.95, 0.72],
                  scale: [0.72, 1.02, 1.08, 1.02],
                }}
                transition={{
                  duration: 3.8,
                  delay: 0.2,
                  times: [0, 0.42, 0.72, 1],
                  ease: 'easeInOut',
                }}
                className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle, rgba(244,211,146,0.38) 0%, rgba(232,193,138,0.28) 38%, rgba(214,160,165,0.16) 58%, transparent 76%)',
                }}
              />

              {/* Actual original SafeHer Rose-Gold Logo slowly fading in with soft golden aura */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.85, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-52 h-52 sm:w-64 sm:h-64 md:w-72 md:h-72 flex items-center justify-center bg-transparent"
              >
                <img
                  src={SAFEHER_BRAND_LOGO_SRC}
                  alt="SafeHer"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  style={{
                    maskImage:
                      'radial-gradient(circle at center, rgba(0,0,0,1) 62%, rgba(0,0,0,0.88) 76%, transparent 98%)',
                    WebkitMaskImage:
                      'radial-gradient(circle at center, rgba(0,0,0,1) 62%, rgba(0,0,0,0.88) 76%, transparent 98%)',
                  }}
                  className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_0_38px_rgba(232,193,138,0.52)]"
                />
              </motion.div>
            </div>

            {/* Luxury Tagline */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.0, delay: 2.05, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2 sm:mt-3 flex flex-col items-center space-y-3"
            >
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.85, delay: 2.15, ease: [0.16, 1, 0.3, 1] }}
                className="w-28 h-[1px] bg-gradient-to-r from-transparent via-[#E8C18A]/85 to-transparent"
              />
              <p className="font-display text-lg sm:text-2xl font-medium tracking-wide bg-gradient-to-r from-[#FFF4EF] via-[#F2D399] to-[#D6A0A5] bg-clip-text text-transparent px-4">
                Your Journey. Your Safety. Your Confidence.
              </p>
            </motion.div>
          </div>

          {/* Subtle Skip Intro button (min 44px touch target) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.3 }}
            className="absolute bottom-6 sm:bottom-8 inset-x-0 z-20 flex justify-center px-4"
          >
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#3D0B20]/80 hover:bg-[#51152E]/95 border border-[#D6A0A5]/35 text-xs font-medium tracking-wide text-[#FFF4EF]/90 hover:text-[#E8C18A] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C18A]"
            >
              Skip Intro
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
