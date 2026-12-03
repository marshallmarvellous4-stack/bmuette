import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

// The BMUETTE verified badge: a turquoise circle with a bold white tick.
export const VERIFIED_BLUE = '#4BCADB';

export function VerifiedBadge({ size = 16, color = VERIFIED_BLUE }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Verified" accessibilityRole="image">
      <Circle cx={12} cy={12} r={12} fill={color} />
      <Path d="M6.6 12.4l3.6 3.6 7.2-7.6" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** A name with the tick after it, only when the person is verified. */
export function NameWithTick({ children, verified, size = 14 }: { children: React.ReactNode; verified?: boolean; size?: number }) {
  if (!verified) return <>{children}</>;
  return <>{children}{' '}<VerifiedBadge size={size} /></>;
}
