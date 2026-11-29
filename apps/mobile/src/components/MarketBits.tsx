import React from 'react';
import { ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Press, Text } from './ui';
import { Icon, type IconName } from '@/theme/icons';
import type { Product } from '@/api/types';
import { formatMoney } from '@/lib/money';
import { colors, radius } from '@/theme/tokens';

export const CATEGORY_STYLE: Record<string, { label: string; color: string; icon: IconName }> = {
  food: { label: 'Food', color: '#D9480F', icon: 'box' },
  fashion: { label: 'Fashion', color: '#9C36B5', icon: 'bag' },
  beauty: { label: 'Beauty', color: '#D6336C', icon: 'star' },
  tech: { label: 'Tech', color: '#1C7ED6', icon: 'settings' },
  home: { label: 'Home', color: '#2B8A3E', icon: 'home' },
  art: { label: 'Art', color: '#E67700', icon: 'image' },
  services: { label: 'Services', color: '#0B7285', icon: 'user' },
  courses: { label: 'Courses', color: '#5F3DC4', icon: 'play' },
  tickets: { label: 'Tickets', color: '#C92A2A', icon: 'tag' },
};

// Pinterest-style category tile: a small photo, then the name on a colour block.
export function CategoryTile({ id, photo, selected, onPress }: { id: string; photo?: string | null; selected?: boolean; onPress: () => void }) {
  const st = CATEGORY_STYLE[id] ?? { label: id, color: '#3A3B42', icon: 'tag' as IconName };
  return (
    <Press haptic="select" scaleTo={0.96} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={st.label}
      style={{ height: 56, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', borderWidth: selected ? 2 : 0, borderColor: '#fff' }}>
      <View style={{ width: 56, backgroundColor: colors.inkHigh, alignItems: 'center', justifyContent: 'center' }}>
        {photo ? <Image source={{ uri: photo }} style={{ width: 56, height: 56 }} contentFit="cover" /> : <Icon name={st.icon} size={22} color="#fff" />}
      </View>
      <View style={{ paddingHorizontal: 16, backgroundColor: st.color, justifyContent: 'center' }}>
        <Text variant="bodyStrong" style={{ color: '#fff', fontSize: 16 }}>{st.label}</Text>
      </View>
    </Press>
  );
}

function MiniCard({ p }: { p: Product }) {
  const router = useRouter();
  const m = p.media[0];
  return (
    <Press haptic="tap" scaleTo={0.96} onPress={() => router.push(`/product/${p.id}`)} accessibilityRole="button" accessibilityLabel={`${p.title}, ${formatMoney(p.price.amountMinor, p.price.currency)}`} style={{ width: 150 }}>
      <View style={{ width: 150, height: 170, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.inkRaised }}>
        {m?.thumbUrl || m?.url ? <Image source={{ uri: (m.thumbUrl ?? m.url)! }} style={{ flex: 1 }} contentFit="cover" transition={180} /> : null}
      </View>
      <View style={{ paddingTop: 8, gap: 2 }}>
        <Text variant="small" tone="muted" numberOfLines={1}>{p.merchant.shopName}</Text>
        <Text variant="bodyStrong" numberOfLines={1}>{formatMoney(p.price.amountMinor, p.price.currency)}</Text>
        {p.rating && p.rating.count > 0 ? <Text variant="small" tone="muted">★ {p.rating.avg.toFixed(1)} ({p.rating.count})</Text> : <Text variant="small" tone="muted" numberOfLines={1}>{p.title}</Text>}
      </View>
    </Press>
  );
}

export function Rail({ title, subtitle, items, onSeeAll }: { title: string; subtitle?: string; items: Product[]; onSeeAll?: () => void }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 12, marginBottom: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        <View style={{ flexShrink: 1 }}>
          <Text variant="heading">{title}</Text>
          {subtitle ? <Text variant="small" tone="muted">{subtitle}</Text> : null}
        </View>
        {onSeeAll ? <Press haptic="tap" onPress={onSeeAll} accessibilityRole="button" accessibilityLabel={`See all ${title}`}><Text variant="bodyStrong" style={{ color: '#fff', opacity: 0.8 }}>See all</Text></Press> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {items.map((p) => <MiniCard key={p.id} p={p} />)}
      </ScrollView>
    </View>
  );
}

export const radiusPill = radius.pill;
