import React from 'react';
import { VerifiedBadge } from './VerifiedBadge';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Avatar, Press, Text } from './ui';
import { compact } from '@/lib/money';

export const coinsLabel = (n: number) => (n >= 100_000 ? compact(n) : n.toLocaleString());
import { Icon } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';
import { GOLD } from './gifts/giftMeta';

export const MEDAL = { 1: { ring: GOLD.mid, glow: '#F5CE6B' }, 2: { ring: '#C9CDD6', glow: '#DDE1EA' }, 3: { ring: '#C98A5B', glow: '#E0A878' } } as const;
type Who = { rank: number; user: { id: string; username: string; displayName: string; avatarUrl: string | null; verified?: boolean }; coins: number };

function Spot({ row, place, onOpen, delay }: { row: Who; place: 1 | 2 | 3; onOpen: (u: string) => void; delay: number }) {
  const m = MEDAL[place];
  const big = place === 1;
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(16)} style={{ flex: 1, alignItems: 'center', marginTop: big ? 0 : 26 }}>
      <Press haptic="tap" onPress={() => onOpen(row.user.username)} accessibilityRole="button" accessibilityLabel={`${row.user.displayName}, number ${row.rank}, ${row.coins} coins`} style={{ alignItems: 'center', gap: 6 }}>
        {big ? <Icon name="star" size={22} color={GOLD.mid} active /> : <View style={{ height: 22 }} />}
        <View style={{ padding: 3, borderRadius: 100, borderWidth: 2.5, borderColor: m.ring, shadowColor: m.glow, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } }}>
          <Avatar name={row.user.displayName} uri={row.user.avatarUrl} size={big ? 76 : 60} />
        </View>
        <View style={{ marginTop: -14, paddingHorizontal: 9, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: m.ring }}><Text variant="caption" style={{ color: '#111214', fontFamily: 'Inter_800ExtraBold' }}>{row.rank}</Text></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 124 }}><Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>{row.user.displayName}</Text>{row.user.verified ? <VerifiedBadge size={14} /> : null}</View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="coin" size={13} color={GOLD.mid} /><Text variant="small" style={{ color: GOLD.mid, fontFamily: 'Inter_600SemiBold' }}>{coinsLabel(row.coins)}</Text></View>
      </Press>
    </Animated.View>
  );
}

// Top three on a podium, with first place in the middle and a little higher.
export function Podium({ rows, onOpen }: { rows: Who[]; onOpen: (username: string) => void }) {
  if (!rows.length) return null;
  // Places go by position, so a tie still gets a gold, silver and bronze spot. The number on the badge is the real rank.
  const order = ([[rows[1], 2], [rows[0], 1], [rows[2], 3]] as [Who | undefined, 1 | 2 | 3][]).filter((x): x is [Who, 1 | 2 | 3] => !!x[0]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 22 }}>
      {order.map(([r, place]) => <Spot key={r.user.id} row={r} place={place} onOpen={onOpen} delay={place === 1 ? 0 : 140} />)}
    </View>
  );
}

export function RankRow({ rank, user, coins, sub, onOpen, me }: { rank: number; user: Who['user']; coins: number; sub?: string; onOpen: (u: string) => void; me?: boolean }) {
  return (
    <Press haptic="tap" onPress={() => onOpen(user.username)} accessibilityRole="button" accessibilityLabel={`Number ${rank}, ${user.displayName}, ${coins} coins`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: me ? 'rgba(232,199,122,0.1)' : 'transparent' }}>
      <Text style={{ width: 28, textAlign: 'center', color: colors.muted, fontFamily: 'Inter_700Bold' }}>{rank}</Text>
      <Avatar name={user.displayName} uri={user.avatarUrl} size={42} />
      <View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>{user.displayName}</Text>{user.verified ? <VerifiedBadge size={14} /> : null}</View><Text variant="small" tone="muted" numberOfLines={1}>@{user.username}{sub ? ` · ${sub}` : ''}</Text></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="coin" size={14} color={GOLD.mid} /><Text variant="bodyStrong" style={{ color: GOLD.mid }}>{coinsLabel(coins)}</Text></View>
    </Press>
  );
}
