import React, { useRef } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { ProductMedia } from './CategoryVisual';

interface HeroProductShowcaseProps {
  imageUrl: string;
  alt: string;
}

export function HeroProductShowcase({ imageUrl, alt }: HeroProductShowcaseProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const springConfig = { stiffness: 160, damping: 24, mass: 0.6 };
  const smoothX = useSpring(pointerX, springConfig);
  const smoothY = useSpring(pointerY, springConfig);

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-4.5, 4.5]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [4.5, -4.5]);
  const translateStageX = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const translateStageY = useTransform(smoothY, [-0.5, 0.5], [-6, 6]);
  const accentOffsetX = useTransform(smoothX, [-0.5, 0.5], [10, -10]);
  const accentOffsetY = useTransform(smoothY, [-0.5, 0.5], [8, -8]);
  const sheenX = useTransform(smoothX, [-0.5, 0.5], ['-35%', '35%']);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="lg:col-span-6 relative min-h-[340px] sm:min-h-[420px] lg:min-h-[490px] bg-gradient-to-br from-[#F3F3F3] via-[#EBEBEB] to-[#E4E4E4] flex items-center justify-center p-6 sm:p-8 lg:p-10 overflow-hidden select-none"
      style={{ perspective: 1100 }}
    >
      {/* Animated Crimson Brand Stage (outer wrapper handles float, inner handles pointer parallax) */}
      <motion.div
        aria-hidden="true"
        style={prefersReducedMotion ? undefined : { x: accentOffsetX, y: accentOffsetY }}
        className="absolute -right-20 -top-16 w-[320px] h-[320px] sm:w-[410px] sm:h-[410px] pointer-events-none"
      >
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.86 }}
          animate={
            prefersReducedMotion
              ? { opacity: 1, scale: 1 }
              : {
                  opacity: 1,
                  scale: [1, 1.045, 1],
                  rotate: [0, 3, 0],
                }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : {
                  opacity: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
                  scale: { duration: 7.5, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 9, repeat: Infinity, ease: 'easeInOut' },
                }
          }
          className="w-full h-full rounded-full bg-[#C81020]"
        />
      </motion.div>

      {/* Subtle Counter-Drifting Hairline Geometry Ring */}
      <motion.div
        aria-hidden="true"
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.92 }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.25, scale: 1 }
            : {
                opacity: [0.18, 0.32, 0.18],
                scale: [0.98, 1.03, 0.98],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 8, repeat: Infinity, ease: 'easeInOut' }
        }
        className="absolute -left-20 -bottom-24 w-[280px] h-[280px] sm:w-[340px] sm:h-[340px] rounded-full border border-[#C81020]/30 pointer-events-none"
      />

      {/* Soft Dynamic Ground Shadow */}
      <motion.div
        aria-hidden="true"
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85 }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.2, scale: 1 }
            : {
                opacity: [0.22, 0.13, 0.22],
                scale: [1, 0.94, 1],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 5.8, repeat: Infinity, ease: 'easeInOut' }
        }
        className="absolute bottom-5 sm:bottom-7 w-[72%] max-w-[340px] h-7 rounded-full bg-[#171717]/30 blur-xl pointer-events-none"
      />

      {/* Floating Studio Composition Frame: Outer floats continuously, inner applies pointer parallax tilt */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 22, scale: 0.95 }}
        animate={
          prefersReducedMotion
            ? { opacity: 1, y: 0, scale: 1 }
            : {
                opacity: 1,
                y: [0, -8, 0],
                scale: 1,
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                opacity: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
                scale: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
                y: { duration: 5.8, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        className="relative z-10 w-full max-w-[360px] sm:max-w-[400px] lg:max-w-[415px] aspect-square"
      >
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  rotateX,
                  rotateY,
                  x: translateStageX,
                  y: translateStageY,
                  transformStyle: 'preserve-3d',
                }
          }
          whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full h-full rounded-[26px] overflow-hidden bg-[#EDEDED] border border-white/85 shadow-[0_24px_56px_-18px_rgba(23,23,23,0.24)]"
        >
          <ProductMedia
            src={imageUrl}
            alt={alt}
            priority
            className="w-full h-full object-cover"
            fallbackLabel="Wholesale Mobile Accessories Collection"
          />

          {/* Subtle Studio Sheen on Hover / Pointer Move */}
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              style={{ x: sheenX }}
              className="absolute inset-y-0 -left-1/3 w-2/3 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12 pointer-events-none"
            />
          )}
        </motion.div>
      </motion.div>

      {/* Editorial Corner Emblem */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.75, rotate: -8 }}
        animate={
          prefersReducedMotion
            ? { opacity: 1, scale: 1, rotate: 0 }
            : {
                opacity: 1,
                scale: 1,
                rotate: 0,
                y: [0, 5, 0],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                opacity: { duration: 0.45, delay: 0.2 },
                scale: { duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] },
                rotate: { duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] },
                y: { duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 },
              }
        }
        className="hidden sm:flex absolute top-5 right-5 lg:top-6 lg:right-6 z-20 w-20 h-20 rounded-full bg-white shadow-[0_10px_28px_-6px_rgba(23,23,23,0.2)] flex-col items-center justify-center text-center border border-[#EAEAEA]"
      >
        <span className="font-display text-xs font-extrabold text-[#171717] leading-tight">
          Bulk
        </span>
        <span className="text-[10px] font-semibold text-[#C81020] uppercase tracking-wider mt-0.5">
          Stock
        </span>
      </motion.div>
    </div>
  );
}
