import React from 'react';
import { motion } from 'motion/react';

export const SAFEHER_BRAND_LOGO_SRC =
  '/assets/aistudio/SafeHer_Rose-Gold_Profile_Logo_e50cad90.png';

interface SafeHerLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  floating?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg' | 'hero', string> = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  hero: 'w-32 h-32 sm:w-40 sm:h-40',
};

export const SafeHerLogo: React.FC<SafeHerLogoProps> = ({
  size = 'md',
  floating = true,
  className = '',
}) => {
  return (
    <motion.div
      animate={floating ? { y: [0, -4, 0] } : undefined}
      transition={
        floating
          ? { duration: 4.5, repeat: Infinity, ease: 'easeInOut' }
          : undefined
      }
      className={`relative inline-flex items-center justify-center shrink-0 bg-transparent ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={SAFEHER_BRAND_LOGO_SRC}
        alt="SafeHer"
        draggable={false}
        className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_6px_22px_rgba(214,160,165,0.34)]"
      />
    </motion.div>
  );
};
