import React, { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';

// A scalloped seal with a white tick, the same idea as the blue tick on TikTok.
// The outline is drawn once from a wavy circle so it stays crisp at any size.
function sealPath(lobes = 8, depth = 0.085) {
  const pts: string[] = [];
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = 11.2 * (1 + depth * Math.cos(lobes * a));
    pts.push(`${i === 0 ? 'M' : 'L'}${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `${pts.join('')}Z`;
}

export const VERIFIED_BLUE = '#20A4F3';

export function VerifiedBadge({ size = 16, color = VERIFIED_BLUE }: { size?: number; color?: string }) {
  const d = useMemo(() => sealPath(), []);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Verified" accessibilityRole="image">
      <Path d={d} fill={color} />
      <Path d="M7.4 12.4l3.1 3.1 6.1-6.5" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** A name with the tick after it, only when the person is verified. */
export function NameWithTick({ children, verified, size = 14 }: { children: React.ReactNode; verified?: boolean; size?: number }) {
  if (!verified) return <>{children}</>;
  return <>{children}{' '}<VerifiedBadge size={size} /></>;
}
