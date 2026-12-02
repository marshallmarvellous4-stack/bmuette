import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Press, Text } from './ui';
import { daysLabel, useChallenge } from '@/api/leaderboards';
import { compact } from '@/lib/money';
import { Icon } from '@/theme/icons';
import { radius } from '@/theme/tokens';
import { GOLD } from './gifts/giftMeta';

// A festive card that opens the current challenge. Shows nothing when there is no challenge, or it has ended.
export function ChallengeBanner() {
  const router = useRouter();
  const q = useChallenge();
  const c = q.data?.challenge;
  if (!c || c.status === 'ended') return null;
  return (
    <Press haptic="press" scaleTo={0.98} onPress={() => router.push(`/challenge/${c.slug}`)} accessibilityRole="button" accessibilityLabel={`${c.title} challenge. ${daysLabel(c)}`}>
      <LinearGradient colors={['#0F5A38', '#0B2F24', '#3A0E14']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg, padding: 18, gap: 10, borderWidth: 1, borderColor: 'rgba(232,199,122,0.35)', overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="star" size={16} color={GOLD.mid} active /><Text variant="caption" style={{ color: GOLD.light, letterSpacing: 1.2 }}>CHALLENGE</Text></View>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.12)' }}><Text variant="caption" style={{ color: '#fff' }}>{daysLabel(c)}</Text></View>
        </View>
        <Text variant="title" style={{ color: '#fff' }}>{c.title}</Text>
        <Text tone="muted" style={{ color: 'rgba(255,255,255,0.75)' }} numberOfLines={2}>#{c.tag} · Post your December. Most gifted creators win.</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
          <Text variant="small" style={{ color: GOLD.light }}>{compact(c.entries ?? 0)} entries · {compact(c.coins ?? 0)} coins gifted</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Text variant="bodyStrong" style={{ color: GOLD.light }}>{c.joined ? 'View' : 'Join'}</Text><Icon name="chevron" size={16} color={GOLD.light} /></View>
        </View>
      </LinearGradient>
    </Press>
  );
}
