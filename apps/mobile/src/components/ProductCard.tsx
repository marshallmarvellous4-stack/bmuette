import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Press, Text } from './ui';
import { Icon } from '@/theme/icons';
import type { Product } from '@/api/types';
import { formatMoney } from '@/lib/money';
import { colors, radius, shadow } from '@/theme/tokens';

// A white card: the photo leads, the text stays small. Photo height follows the real photo so the grid has Pinterest's uneven rhythm.
export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const m = product.media[0];
  const ratio = m?.width && m?.height ? Math.min(1.5, Math.max(0.75, m.width / m.height)) : 1;
  return (
    <Press haptic="tap" scaleTo={0.97} onPress={() => router.push(`/product/${product.id}`)} accessibilityRole="button" accessibilityLabel={`${product.title}, ${formatMoney(product.price.amountMinor, product.price.currency)}`}
      style={{ margin: 6, backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card }}>
      <View style={{ aspectRatio: ratio, backgroundColor: colors.cardSoft }}>
        {m?.thumbUrl || m?.url ? <Image source={{ uri: (m.thumbUrl ?? m.url)! }} style={{ flex: 1 }} contentFit="cover" transition={180} /> : null}
        <View style={{ position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(11,11,13,0.72)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 }}>
          <Text variant="caption" style={{ color: '#fff', fontFamily: 'Inter_700Bold' }}>{formatMoney(product.price.amountMinor, product.price.currency)}</Text>
        </View>
        {m?.kind === 'video' ? (
          <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 }}>
            <Text variant="caption" style={{ color: '#fff' }}>VIDEO</Text>
          </View>
        ) : null}
      </View>
      <View style={{ padding: 12, gap: 3 }}>
        <Text variant="bodyStrong" tone="card" numberOfLines={2}>{product.title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text variant="small" tone="mutedCard" numberOfLines={1} style={{ flexShrink: 1 }}>{product.merchant.shopName}</Text>
          {product.merchant.verified ? <Icon name="check" size={12} color="#2F6BFF" strokeWidth={3} /> : null}
          {product.rating && product.rating.count > 0 ? <Text variant="small" tone="mutedCard">  ★ {product.rating.avg.toFixed(1)}</Text> : null}
        </View>
        <View style={{ marginTop: 6, height: 36, borderRadius: 18, backgroundColor: product.inStock ? colors.ink : colors.cardSoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Text variant="bodyStrong" style={{ color: product.inStock ? '#fff' : colors.mutedOnCard, fontSize: 13 }}>{!product.inStock ? 'Sold out' : product.kind === 'food' ? 'Order now' : product.kind === 'service' ? 'Book now' : 'Shop now'}</Text>
        </View>
      </View>
    </Press>
  );
}
