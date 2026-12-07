'use client';

import React, { useId } from 'react';
import { cn } from '@/lib/utils';

export type MedScriptSymbolSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type MedScriptSymbolVariant = 'brand' | 'vibrant' | 'emerald' | 'indigo' | 'warm';

const SIZE_CLASSES: Record<MedScriptSymbolSize, string> = {
  xs: 'w-7 h-7',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

const VARIANT_PALETTES: Record<
  MedScriptSymbolVariant,
  { start: string; mid: string; end: string; glow: string; pulseStart: string; pulseEnd: string; spark: string }
> = {
  brand: {
    start: '#1d4ed8',
    mid: '#0891b2',
    end: '#10b981',
    glow: 'drop-shadow(0 6px 14px rgba(8, 145, 178, 0.28))',
    pulseStart: '#67e8f9',
    pulseEnd: '#fde047',
    spark: '#fb7185',
  },
  vibrant: {
    start: '#6d28d9',
    mid: '#0284c7',
    end: '#10b981',
    glow: 'drop-shadow(0 8px 18px rgba(109, 40, 217, 0.30))',
    pulseStart: '#7dd3fc',
    pulseEnd: '#f9a8d4',
    spark: '#fbbf24',
  },
  emerald: {
    start: '#0f766e',
    mid: '#10b981',
    end: '#06b6d4',
    glow: 'drop-shadow(0 6px 14px rgba(16, 185, 129, 0.28))',
    pulseStart: '#a7f3d0',
    pulseEnd: '#fde68a',
    spark: '#f472b6',
  },
  indigo: {
    start: '#4338ca',
    mid: '#6366f1',
    end: '#0ea5e9',
    glow: 'drop-shadow(0 6px 14px rgba(99, 102, 241, 0.28))',
    pulseStart: '#bae6fd',
    pulseEnd: '#f9a8d4',
    spark: '#34d399',
  },
  warm: {
    start: '#e11d48',
    mid: '#f97316',
    end: '#f59e0b',
    glow: 'drop-shadow(0 6px 14px rgba(249, 115, 22, 0.28))',
    pulseStart: '#fef08a',
    pulseEnd: '#ffffff',
    spark: '#67e8f9',
  },
};

export interface MedScriptSymbolProps {
  size?: MedScriptSymbolSize;
  variant?: MedScriptSymbolVariant;
  animated?: boolean;
  className?: string;
  label?: string;
}

/**
 * Official MedScript OPD clinical symbol combining the Rx monogram,
 * stethoscope resonance bell, and live ECG heartbeat waveform.
 */
export function MedScriptSymbol({
  size = 'md',
  variant = 'brand',
  animated = true,
  className,
  label = 'MedScript OPD Symbol',
}: MedScriptSymbolProps) {
  const uid = useId().replace(/:/g, '');
  const palette = VARIANT_PALETTES[variant];
  const bgGradId = `ms-bg-${uid}`;
  const rxCrossGradId = `ms-rx-${uid}`;
  const pulseGradId = `ms-pulse-${uid}`;

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center shrink-0 select-none',
        SIZE_CLASSES[size],
        animated && 'transition-transform duration-300 ease-out group-hover:scale-105 hover:scale-105',
        className
      )}
      style={{ filter: palette.glow }}
      role="img"
      aria-label={label}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 128 128"
        className="w-full h-full overflow-visible"
      >
        <defs>
          <linearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.start} />
            <stop offset="52%" stopColor={palette.mid} />
            <stop offset="100%" stopColor={palette.end} />
          </linearGradient>
          <linearGradient id={rxCrossGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
          <linearGradient id={pulseGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.pulseStart} />
            <stop offset="100%" stopColor={palette.pulseEnd} />
          </linearGradient>
        </defs>

        {/* Outer Rounded Squircle Tile */}
        <rect x="6" y="6" width="116" height="116" rx="30" fill={`url(#${bgGradId})`} />

        {/* Glossy Inner Highlight Rim */}
        <rect
          x="8.5"
          y="8.5"
          width="111"
          height="111"
          rx="28"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.28"
          strokeWidth="2"
        />

        {/* Soft Ambient Concentric Rings */}
        <circle cx="64" cy="62" r="40" fill="#ffffff" fillOpacity="0.09" />
        <circle cx="64" cy="62" r="28" fill="#ffffff" fillOpacity="0.11" />

        {/* Cheerful Coral Heartbeat Sparkle Accent */}
        <circle cx="96" cy="28" r="5" fill={palette.spark} />
        <circle cx="96" cy="28" r="8" fill={palette.spark} fillOpacity="0.28" />

        {/* Center Clinical Mark (Rx + Stethoscope + ECG Pulse) */}
        <g transform="translate(64, 62)">
          {/* Letter R */}
          <path
            d="M -26,-24 L -26,18 M -26,-24 L -8,-24 C 3,-24 8,-19 8,-10 C 8,-1 3,3 -8,3 L -26,3 M -5,3 L 9,18"
            fill="none"
            stroke="#ffffff"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Crossed 'x' leg of Rx */}
          <path
            d="M 2,8 L 15,20 M 15,8 L 2,20"
            fill="none"
            stroke={`url(#${rxCrossGradId})`}
            strokeWidth="5.2"
            strokeLinecap="round"
          />

          {/* Stethoscope Resonator Bell & Tubing */}
          <circle cx="24" cy="-8" r="7.5" fill="none" stroke="#fef08a" strokeWidth="4.4" />
          <circle cx="24" cy="-8" r="2.2" fill="#ffffff" />
          <path
            d="M 24,-15.5 C 34,-15.5 40,-6 40,6 C 40,18 30,24 19,24"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.95"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Bottom Live ECG Vital Pulse Line */}
          <path
            d="M -32,34 L -14,34 L -8,26 L 0,41 L 6,29 L 11,34 L 32,34"
            fill="none"
            stroke={`url(#${pulseGradId})`}
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </span>
  );
}
