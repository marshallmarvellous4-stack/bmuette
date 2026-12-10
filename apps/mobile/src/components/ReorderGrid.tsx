import React, { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Press } from './ui';
import { haptics } from '@/theme/haptics';
import { Icon } from '@/theme/icons';
import { colors } from '@/theme/tokens';

const W = 74, H = 98, G = 10;

type Item = { key: string; uri: string };

// Thumbnails you can reorder: press and hold one, drag it to a new place, let go. The others slide out of the way.
function slotOf(i: number, from: number, over: number) {
  'worklet';
  if (from < 0) return i;
  if (i === from) return over;
  if (from < over) return i > from && i <= over ? i - 1 : i;
  return i < from && i >= over ? i + 1 : i;
}

function Cell({ item, i, count, cols, from, over, onDrop, onRemove }: { item: Item; i: number; count: number; cols: number; from: SharedValue<number>; over: SharedValue<number>; onDrop: (a: number, b: number) => void; onRemove: (i: number) => void }) {
  const tx = useSharedValue(0), ty = useSharedValue(0);
  const rows = Math.ceil(count / cols);
  const pan = Gesture.Pan()
    .activateAfterLongPress(220)
    .onStart(() => { from.value = i; over.value = i; runOnJS(haptics.select)(); })
    .onUpdate((e) => {
      tx.value = e.translationX; ty.value = e.translationY;
      const cx = (i % cols) * (W + G) + W / 2 + e.translationX;
      const cy = Math.floor(i / cols) * (H + G) + H / 2 + e.translationY;
      const col = Math.min(cols - 1, Math.max(0, Math.floor(cx / (W + G))));
      const row = Math.min(rows - 1, Math.max(0, Math.floor(cy / (H + G))));
      const o = Math.min(count - 1, row * cols + col);
      if (o !== over.value) { over.value = o; runOnJS(haptics.tap)(); }
    })
    .onFinalize(() => {
      if (from.value === i) {
        const o = over.value;
        from.value = -1; tx.value = 0; ty.value = 0;
        if (o !== i) runOnJS(onDrop)(i, o);
      }
    });
  const style = useAnimatedStyle(() => {
    const dragging = from.value === i;
    const s = dragging ? i : slotOf(i, from.value, over.value);
    const x = (s % cols) * (W + G), y = Math.floor(s / cols) * (H + G);
    if (dragging) return { left: x + tx.value, top: y + ty.value, zIndex: 20, transform: [{ scale: 1.08 }], opacity: 0.95 };
    return { left: withTiming(x, { duration: 160 }), top: withTiming(y, { duration: 160 }), zIndex: 1, transform: [{ scale: 1 }], opacity: 1 };
  });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ position: 'absolute', width: W, height: H, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.inkRaised }, style]}>
        <Image source={{ uri: item.uri }} style={{ flex: 1 }} contentFit="cover" />
        {i === 0 ? <View style={{ position: 'absolute', left: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.65)' }}><Icon name="image" size={11} color="#fff" /></View> : null}
        <Press haptic="tap" onPress={() => onRemove(i)} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} style={{ position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={13} color="#fff" /></Press>
      </Animated.View>
    </GestureDetector>
  );
}

export function ReorderGrid({ items, onMove, onRemove, onAdd }: { items: Item[]; onMove: (from: number, to: number) => void; onRemove: (i: number) => void; onAdd?: () => void }) {
  const [w, setW] = useState(0);
  const from = useSharedValue(-1), over = useSharedValue(-1);
  const cols = Math.max(1, Math.floor((w + G) / (W + G)));
  const total = items.length + (onAdd ? 1 : 0);
  const height = Math.ceil(total / cols) * (H + G) - G;
  const addSlot = items.length;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: Math.max(H, height) }}>
      {w > 0 ? items.map((it, i) => <Cell key={it.key} item={it} i={i} count={items.length} cols={cols} from={from} over={over} onDrop={onMove} onRemove={onRemove} />) : null}
      {w > 0 && onAdd ? (
        <Press haptic="press" onPress={onAdd} accessibilityRole="button" accessibilityLabel="Add more photos" style={{ position: 'absolute', left: (addSlot % cols) * (W + G), top: Math.floor(addSlot / cols) * (H + G), width: W, height: H, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={24} color="#fff" /></Press>
      ) : null}
    </View>
  );
}
