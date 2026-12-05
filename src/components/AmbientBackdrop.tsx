import React from 'react';

const FLOATING_PARTICLES = [
  { left: '8%', top: '78%', size: 3, dur: '11s', delay: '0s', gold: true },
  { left: '16%', top: '62%', size: 2, dur: '14s', delay: '2s', gold: false },
  { left: '24%', top: '86%', size: 3.5, dur: '13s', delay: '4s', gold: true },
  { left: '33%', top: '70%', size: 2.5, dur: '10s', delay: '1.5s', gold: false },
  { left: '42%', top: '82%', size: 3, dur: '15s', delay: '3s', gold: true },
  { left: '51%', top: '65%', size: 2, dur: '12s', delay: '0.8s', gold: false },
  { left: '59%', top: '88%', size: 4, dur: '16s', delay: '2.5s', gold: true },
  { left: '68%', top: '74%', size: 2.5, dur: '11.5s', delay: '5s', gold: false },
  { left: '76%', top: '85%', size: 3, dur: '13.5s', delay: '1s', gold: true },
  { left: '84%', top: '60%', size: 2.5, dur: '12.5s', delay: '3.5s', gold: false },
  { left: '91%', top: '79%', size: 3.5, dur: '14.5s', delay: '0.4s', gold: true },
  { left: '13%', top: '34%', size: 2, dur: '13s', delay: '6s', gold: false },
  { left: '47%', top: '28%', size: 2.5, dur: '15s', delay: '4.5s', gold: true },
  { left: '79%', top: '32%', size: 2, dur: '12s', delay: '2.2s', gold: false },
];

export const AmbientBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#2B0715]"
    >
      {/* Royal Burgundy layered velvet depth gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 65% at 50% 0%, rgba(81, 21, 46, 0.72) 0%, rgba(61, 11, 32, 0.85) 48%, rgba(43, 7, 21, 1) 100%)',
        }}
      />

      {/* Animated Champagne Gold & Rose-Gold glowing atmospheric orbs */}
      <div
        className="animate-aurora-one absolute -top-36 -right-28 w-[540px] h-[540px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(232, 193, 138, 0.2) 0%, rgba(214, 160, 165, 0.14) 52%, transparent 76%)',
        }}
      />

      <div
        className="animate-aurora-two absolute top-1/3 -left-36 w-[540px] h-[540px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(214, 160, 165, 0.2) 0%, rgba(81, 21, 46, 0.32) 52%, transparent 76%)',
        }}
      />

      <div
        className="absolute -bottom-40 right-1/4 w-[480px] h-[480px] rounded-full blur-[135px] opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(232, 193, 138, 0.16) 0%, rgba(81, 21, 46, 0.28) 55%, transparent 76%)',
        }}
      />

      {/* Subtle floating champagne & rose-gold bokeh particles */}
      {FLOATING_PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="animate-particle absolute rounded-full"
          style={
            {
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.gold ? '#E8C18A' : '#D6A0A5',
              boxShadow: p.gold
                ? '0 0 10px rgba(232, 193, 138, 0.7)'
                : '0 0 10px rgba(214, 160, 165, 0.65)',
              '--p-dur': p.dur,
              '--p-delay': p.delay,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Ultra-fine rose-gold hairline coordinate grid */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(214, 160, 165, 0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(214, 160, 165, 0.55) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 35%, black 25%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 35%, black 25%, transparent 100%)',
        }}
      />
    </div>
  );
};
