import React, { useCallback, useEffect, useRef, useState } from 'react';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { Alert, Pressable, StatusBar, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadingMark } from '@/components/Illustrations';
import { Sheet } from '@/components/Sheet';
import { Avatar, IconButton, Press, Text } from '@/components/ui';
import { useStoryActions, useStoryFeed, useStoryViewers, useUserStories } from '@/api/stories';
import { Icon } from '@/theme/icons';
import { colors } from '@/theme/tokens';

const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h`;
};

function Bar({ index, current, progress }: { index: number; current: number; progress: { value: number } }) {
  const st = useAnimatedStyle(() => ({ width: `${(index < current ? 1 : index === current ? progress.value : 0) * 100}%` }));
  return <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' }}><Animated.View style={[{ height: 3, backgroundColor: '#fff' }, st]} /></View>;
}

export default function StoryViewer() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const q = useUserStories(username);
  const feed = useStoryFeed();
  const actions = useStoryActions();
  const items = q.data?.items ?? [];
  const own = !!q.data?.own;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewers, setViewers] = useState(false);
  const started = useRef(false);
  const progress = useSharedValue(0);
  const story = items[Math.min(i, Math.max(0, items.length - 1))];
  const isVideo = story?.kind === 'video';
  const duration = isVideo ? Math.min(Math.max(story?.durationMs ?? 15000, 3000), 60000) : 5000;
  const player = useVideoPlayer(isVideo ? story!.url : null, (p) => { p.loop = false; p.muted = false; p.play(); });
  const hold = paused || viewers;

  // Start at the first story you have not seen yet.
  useEffect(() => {
    if (started.current || !items.length) return;
    started.current = true;
    const firstNew = items.findIndex((s) => !s.seen);
    setI(firstNew > 0 ? firstNew : 0);
  }, [items]);

  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);
  const nextPerson = useCallback(() => {
    const list = feed.data?.items ?? [];
    const at = list.findIndex((r) => r.user.username.toLowerCase() === String(username).toLowerCase());
    const nxt = at >= 0 ? list.slice(at + 1).find((r) => !r.own) : undefined;
    if (nxt) router.replace(`/story/${nxt.user.username}`); else leave();
  }, [feed.data, username, router, leave]);
  const next = useCallback(() => { if (i < items.length - 1) setI(i + 1); else nextPerson(); }, [i, items.length, nextPerson]);
  const prev = useCallback(() => { if (i > 0) setI(i - 1); else progress.value = 0; }, [i, progress]);

  useEffect(() => { progress.value = 0; }, [story?.id, progress]);
  useEffect(() => {
    if (!story) return;
    if (hold) { cancelAnimation(progress); if (isVideo) player.pause(); return; }
    if (isVideo) player.play();
    progress.value = withTiming(1, { duration: duration * (1 - progress.value), easing: Easing.linear }, (done) => { if (done) runOnJS(next)(); });
    return () => cancelAnimation(progress);
  }, [story?.id, hold, duration, isVideo, next, player, progress]);
  useEffect(() => { if (story && !own) void actions.seen(story.id); }, [story?.id, own]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { void feed.refetch(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = () => {
    if (!story) return;
    setPaused(true);
    Alert.alert('Delete this story?', 'It will be removed for everyone.', [
      { text: 'Cancel', style: 'cancel', onPress: () => setPaused(false) },
      { text: 'Delete', style: 'destructive', onPress: () => void actions.remove.mutateAsync(story.id).then(() => { setPaused(false); if (items.length <= 1) leave(); else { void q.refetch(); setI(Math.max(0, i - 1)); } }).catch(() => setPaused(false)) },
    ]);
  };

  if (q.isLoading) return <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}><LoadingMark /></View>;
  if (!q.data || !story) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30 }}>
        <Text variant="heading">{q.isError ? 'This story is not available' : 'No stories right now'}</Text>
        <Text tone="muted" style={{ textAlign: 'center' }}>Stories disappear after 24 hours.</Text>
        <Press haptic="tap" onPress={leave} style={{ padding: 12 }}><Text style={{ color: '#fff' }}>Close</Text></Press>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar barStyle="light-content" />
      {isVideo ? <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls={false} /> : <Image source={{ uri: story.url ?? undefined }} style={{ flex: 1 }} contentFit="contain" transition={120} />}
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 110 }} pointerEvents="none" />
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 220 }} pointerEvents="none" />

      {/* Tap the left side to go back, the right side to go on. Hold to pause. */}
      <View style={{ position: 'absolute', top: insets.top + 70, bottom: 120, left: 0, right: 0, flexDirection: 'row' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous" style={{ flex: 1 }} onPress={prev} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} delayLongPress={180} />
        <Pressable accessibilityRole="button" accessibilityLabel="Next" style={{ flex: 2 }} onPress={next} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} delayLongPress={180} />
      </View>

      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, gap: 10 }} pointerEvents="box-none">
        <View style={{ flexDirection: 'row', gap: 4 }} pointerEvents="none">{items.map((s, n) => <Bar key={s.id} index={n} current={i} progress={progress} />)}</View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Press haptic="tap" onPress={() => router.push(`/profile/${q.data!.user.username}`)} accessibilityRole="button" accessibilityLabel={`Open ${q.data.user.displayName}'s profile`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Avatar name={q.data.user.displayName} uri={q.data.user.avatarUrl} size={36} />
            <Text variant="bodyStrong" style={{ color: '#fff', flexShrink: 1 }} numberOfLines={1}>{own ? 'Your story' : q.data.user.displayName}</Text>{q.data.user.verified ? <VerifiedBadge size={14} /> : null}
            <Text variant="small" style={{ color: 'rgba(255,255,255,0.7)' }}>{ago(story.createdAt)}</Text>
          </Press>
          {own ? <IconButton icon="trash" tone="glass" label="Delete this story" size={40} onPress={remove} /> : null}
          <IconButton icon="close" tone="glass" label="Close" size={40} onPress={leave} />
        </View>
      </View>

      <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 18, gap: 14, alignItems: 'center' }} pointerEvents="box-none">
        {story.caption ? <Text style={{ color: '#fff', textAlign: 'center', fontSize: 17 }}>{story.caption}</Text> : null}
        {own ? (
          <Press haptic="tap" onPress={() => setViewers(true)} accessibilityRole="button" accessibilityLabel={`${story.viewCount ?? 0} views. See who viewed`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, backgroundColor: 'rgba(20,20,22,0.6)' }}>
            <Icon name="eye" size={18} color="#fff" /><Text variant="bodyStrong" style={{ color: '#fff' }}>{story.viewCount ?? 0}</Text>
          </Press>
        ) : null}
      </View>

      <Sheet visible={viewers} onClose={() => setViewers(false)} title="Viewed by">
        <ViewersList id={story.id} open={viewers} width={width} onOpen={(u) => { setViewers(false); router.push(`/profile/${u}`); }} />
      </Sheet>
    </View>
  );
}

function ViewersList({ id, open, onOpen }: { id: string; open: boolean; width: number; onOpen: (u: string) => void }) {
  const q = useStoryViewers(id, open);
  const rows = q.data?.items ?? [];
  return (
    <View style={{ gap: 4, paddingBottom: 20 }}>
      {q.isLoading ? <LoadingMark /> : null}
      {!q.isLoading && !rows.length ? <Text tone="muted" style={{ textAlign: 'center', padding: 24 }}>No views yet.</Text> : null}
      {rows.map((v) => (
        <Press key={v.id} haptic="tap" onPress={() => onOpen(v.username)} accessibilityRole="button" accessibilityLabel={`Open ${v.displayName}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
          <Avatar name={v.displayName} uri={v.avatarUrl} size={42} />
          <View style={{ flex: 1 }}><Text variant="bodyStrong">{v.displayName}</Text><Text variant="small" tone="muted">@{v.username}</Text></View>
          <Text variant="small" tone="muted">{ago(v.viewedAt)}</Text>
        </Press>
      ))}
    </View>
  );
}
