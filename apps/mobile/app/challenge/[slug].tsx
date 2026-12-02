import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadingMark } from '@/components/Illustrations';
import { Podium, RankRow, coinsLabel } from '@/components/Podium';
import { Button, IconButton, Text } from '@/components/ui';
import { daysLabel, useStandings } from '@/api/leaderboards';
import { useAuth } from '@/state/auth';
import { compact } from '@/lib/money';
import { Icon } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';
import { GOLD } from '@/components/gifts/giftMeta';

function Stat({ value, label }: { value: string; label: string }) {
  return <View style={{ flex: 1, alignItems: 'center', gap: 2 }}><Text variant="heading" style={{ color: '#fff' }}>{value}</Text><Text variant="caption" style={{ color: 'rgba(255,255,255,0.65)' }}>{label}</Text></View>;
}

export default function ChallengeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const meUser = useAuth((s) => s.user);
  const q = useStandings(String(slug ?? ''));
  const c = q.data?.challenge;
  const items = q.data?.items ?? [];
  const me = q.data?.me;
  const open = (u: string) => router.push(`/profile/${u}`);
  const join = () => c && router.push({ pathname: '/compose', params: { kind: 'video', tag: c.tag } });

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      <ScrollView refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor="#fff" />} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        <LinearGradient colors={['#0F6B40', '#0B2F24', colors.ink]} style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 26, gap: 14 }}>
          <View style={{ alignSelf: 'flex-start' }}><IconButton icon="back" tone="glass" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></View>
          {c ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)' }}><Text variant="caption" style={{ color: '#fff' }}>{daysLabel(c)}</Text></View>
                {c.joined ? <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: 'rgba(52,199,123,0.25)' }}><Text variant="caption" style={{ color: '#7BE0A8' }}>You are in</Text></View> : null}
              </View>
              <Text variant="display" style={{ color: '#fff' }}>{c.title}</Text>
              <Text style={{ color: GOLD.light, fontFamily: 'Inter_700Bold' }}>#{c.tag}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.8)' }}>{c.blurb}</Text>
              <View style={{ flexDirection: 'row', marginTop: 6, paddingVertical: 14, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.3)' }}>
                <Stat value={compact(c.entries ?? 0)} label="ENTRIES" /><Stat value={compact(c.creators ?? 0)} label="CREATORS" /><Stat value={compact(c.coins ?? 0)} label="COINS GIFTED" />
              </View>
            </>
          ) : null}
        </LinearGradient>

        <View style={{ paddingHorizontal: 20, gap: 18 }}>
          {q.isLoading ? <View style={{ alignItems: 'center', padding: 40 }}><LoadingMark /></View> : null}
          {q.isError ? <Text tone="muted" style={{ textAlign: 'center', padding: 30 }}>Could not load this challenge.</Text> : null}
          {c ? (
            <View style={{ gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: colors.inkRaised }}>
              <Text variant="bodyStrong">How it works</Text>
              {[`Post a video or photo with #${c.tag}.`, 'Fans send gifts on your entry.', 'The creators who receive the most gifts on their entries rank highest.'].map((t, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 10 }}><Text style={{ color: GOLD.mid, fontFamily: 'Inter_700Bold' }}>{i + 1}</Text><Text tone="muted" style={{ flex: 1 }}>{t}</Text></View>
              ))}
              {c.prize ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 }}><Icon name="star" size={16} color={GOLD.mid} active /><Text style={{ color: GOLD.light, flex: 1 }}>{c.prize}</Text></View> : null}
            </View>
          ) : null}

          {c ? <Text variant="heading">Top creators</Text> : null}
          {q.data && !items.length ? <View style={{ alignItems: 'center', padding: 28, gap: 8 }}><Text variant="bodyStrong">Be the first entry</Text><Text tone="muted" style={{ textAlign: 'center' }}>No one has posted with #{c?.tag} yet. The first spot is yours.</Text></View> : null}
          <Podium rows={items.slice(0, 3)} onOpen={open} />
          <View style={{ gap: 2 }}>{items.slice(3).map((r) => <RankRow key={r.user.id} rank={r.rank} user={r.user} coins={r.coins} sub={`${r.entries} ${r.entries === 1 ? 'entry' : 'entries'}`} onOpen={open} me={r.user.id === meUser?.id} />)}</View>
          {c ? <Button title={`See all #${c.tag} posts`} tone="ghost" onPress={() => router.push(`/tag/${encodeURIComponent(c.tag)}`)} /> : null}
        </View>
      </ScrollView>

      {c && c.status === 'live' ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 14, gap: 8 }}>
          {me ? <View style={{ alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.inkHigh, borderWidth: 1, borderColor: 'rgba(232,199,122,0.35)' }}><Text variant="small" style={{ color: GOLD.light }}>You are #{me.rank} · {coinsLabel(me.coins)} coins · {me.entries} {me.entries === 1 ? 'entry' : 'entries'}</Text></View> : null}
          <Button title={c.joined ? 'Post another entry' : `Join ${c.title}`} major icon="video" onPress={join} />
        </View>
      ) : c?.status === 'ended' ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 14, alignItems: 'center' }}><Text tone="muted">This challenge has ended. Thank you for taking part.</Text></View>
      ) : null}
    </View>
  );
}
