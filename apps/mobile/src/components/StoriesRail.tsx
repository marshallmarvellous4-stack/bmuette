import React from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, Press, Text } from './ui';
import { useStoryFeed } from '@/api/stories';
import { useAuth } from '@/state/auth';
import { Icon } from '@/theme/icons';
import { colors } from '@/theme/tokens';
import { GOLD } from './gifts/giftMeta';

/** A round picture with a gold ring when there is something new to watch, a faint ring once it has been seen. */
export function StoryRing({ name, uri, size, state, children }: { name: string; uri: string | null; size: number; state: 'none' | 'unseen' | 'seen'; children?: React.ReactNode }) {
  const ring = state === 'unseen' ? GOLD.mid : state === 'seen' ? 'rgba(255,255,255,0.28)' : 'transparent';
  return (
    <View style={{ width: size + 10, height: size + 10, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size + 10, height: size + 10, borderRadius: (size + 10) / 2, borderWidth: state === 'none' ? 0 : 2.5, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>
        <Avatar name={name} uri={uri} size={size} />
      </View>
      {children}
    </View>
  );
}

function Bubble({ label, onPress, children, a11y }: { label: string; onPress: () => void; children: React.ReactNode; a11y: string }) {
  return (
    <Press haptic="tap" scaleTo={0.95} onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={{ width: 74, alignItems: 'center', gap: 5 }}>
      {children}
      <Text variant="caption" numberOfLines={1} style={{ maxWidth: 72 }}>{label}</Text>
    </Press>
  );
}

// The row of circles at the top of Inbox and Search: your story first, then people you follow.
export function StoriesRail() {
  const router = useRouter();
  const me = useAuth((s) => s.user);
  const q = useStoryFeed();
  if (!me) return null;
  const rows = q.data?.items ?? [];
  const mine = rows.find((r) => r.own);
  const others = rows.filter((r) => !r.own);
  const open = (u: string) => router.push(`/story/${u}`);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, paddingVertical: 4 }}>
      <Bubble label="Your story" a11y={mine ? 'Watch your story' : 'Add to your story'} onPress={() => (mine ? open(me.username) : router.push('/story/new'))}>
        <StoryRing name={me.displayName} uri={me.avatarUrl} size={58} state={mine ? 'seen' : 'none'}>
          <Press haptic="press" onPress={() => router.push('/story/new')} accessibilityRole="button" accessibilityLabel="Add a story" style={{ position: 'absolute', right: 2, bottom: 2, width: 22, height: 22, borderRadius: 11, backgroundColor: GOLD.mid, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={12} color="#111214" />
          </Press>
        </StoryRing>
      </Bubble>
      {others.map((r) => (
        <Bubble key={r.user.id} label={r.user.displayName.split(' ')[0]} a11y={`${r.user.displayName}'s story${r.unseen ? ', new' : ''}`} onPress={() => open(r.user.username)}>
          <StoryRing name={r.user.displayName} uri={r.user.avatarUrl} size={58} state={r.unseen ? 'unseen' : 'seen'} />
        </Bubble>
      ))}
    </ScrollView>
  );
}
