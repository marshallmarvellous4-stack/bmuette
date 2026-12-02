import React, { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadingMark } from '@/components/Illustrations';
import { Podium, RankRow, coinsLabel } from '@/components/Podium';
import { Chip, IconButton, Press, Text } from '@/components/ui';
import { useGiftBoard, type Board, type Period } from '@/api/leaderboards';
import { useAuth } from '@/state/auth';
import { Icon } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';
import { GOLD } from '@/components/gifts/giftMeta';

const PERIODS: { id: Period; label: string }[] = [{ id: 'week', label: 'This week' }, { id: 'month', label: 'This month' }, { id: 'all', label: 'All time' }];

export default function Leaderboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const meUser = useAuth((s) => s.user);
  const [board, setBoard] = useState<Board>('gifters');
  const [period, setPeriod] = useState<Period>('month');
  const q = useGiftBoard(board, period);
  const items = q.data?.items ?? [];
  const me = q.data?.me;
  const open = (u: string) => router.push(`/profile/${u}`);
  const top = items.slice(0, 3), rest = items.slice(3);
  const onBoard = !!meUser && items.some((r) => r.user.id === meUser.id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      <ScrollView refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor="#fff" />}
        contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 120, gap: 18 }}>
        <View style={{ alignSelf: 'flex-start' }}><IconButton icon="back" tone="ink" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></View>
        <View style={{ gap: 4 }}>
          <Text variant="title">Leaderboard</Text>
          <Text tone="muted">{board === 'gifters' ? 'Who is sending the most gifts.' : 'Who is receiving the most gifts.'}</Text>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: colors.inkRaised, borderRadius: radius.pill, padding: 4 }}>
          {([['gifters', 'Top gifters'], ['creators', 'Top creators']] as const).map(([id, label]) => (
            <Press key={id} haptic="tap" scaleTo={0.97} onPress={() => setBoard(id)} accessibilityRole="tab" accessibilityState={{ selected: board === id }} outerStyle={{ flex: 1 }}
              style={{ height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: board === id ? '#fff' : 'transparent' }}>
              <Text variant="bodyStrong" style={{ color: board === id ? '#111214' : colors.muted }}>{label}</Text>
            </Press>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>{PERIODS.map((p) => <Chip key={p.id} label={p.label} selected={period === p.id} onPress={() => setPeriod(p.id)} />)}</View>

        {q.isLoading ? <View style={{ alignItems: 'center', padding: 40 }}><LoadingMark /></View> : null}
        {q.isError ? <View style={{ alignItems: 'center', padding: 30, gap: 10 }}><Text tone="muted">Could not load the leaderboard.</Text><Chip label="Try again" onPress={() => void q.refetch()} /></View> : null}
        {q.data && !items.length ? (
          <View style={{ alignItems: 'center', padding: 36, gap: 10 }}>
            <Icon name="gift" size={34} color={GOLD.mid} />
            <Text variant="heading">Nobody here yet</Text>
            <Text tone="muted" style={{ textAlign: 'center' }}>{board === 'gifters' ? 'Send a gift on any video and you could be the first name on this board.' : 'The first creator to receive a gift takes the top spot.'}</Text>
          </View>
        ) : null}

        <Podium rows={top} onOpen={open} />
        <View style={{ gap: 2 }}>{rest.map((r) => <RankRow key={r.user.id} rank={r.rank} user={r.user} coins={r.coins} onOpen={open} me={r.user.id === meUser?.id} />)}</View>
      </ScrollView>

      {me ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 14, borderRadius: radius.lg, backgroundColor: colors.inkHigh, borderWidth: 1, borderColor: 'rgba(232,199,122,0.35)', padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text variant="small" tone="muted">Your spot</Text>
            <Text variant="heading" style={{ color: '#fff' }}>{me.hidden ? 'Hidden' : me.rank ? `#${me.rank}` : me.coins ? 'Not ranked' : 'Not on the board yet'}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="coin" size={15} color={GOLD.mid} /><Text variant="bodyStrong" style={{ color: GOLD.mid }}>{coinsLabel(me.coins)}</Text></View>
            {me.hidden ? <Press haptic="tap" onPress={() => router.push('/settings')}><Text variant="small" style={{ color: GOLD.light }}>Change in Settings</Text></Press> : !onBoard && !me.coins ? <Text variant="small" tone="muted">{board === 'gifters' ? 'Send a gift to join' : 'Receive a gift to join'}</Text> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}
