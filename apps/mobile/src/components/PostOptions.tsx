import React from 'react';
import { Alert, ScrollView, Switch, View, useWindowDimensions } from 'react-native';
import { Press, Text } from './ui';
import { Sheet } from './Sheet';
import { Icon, type IconName } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';

export type OptionRow = { label: string; icon: IconName; danger?: boolean; onPress: () => void };

const SPEEDS = [0.5, 1, 1.5, 2];

function Row({ icon, label, danger, onPress, right }: { icon: IconName; label: string; danger?: boolean; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <Press haptic="tap" scaleTo={0.985} onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 14 }}>
      <Icon name={icon} size={22} color={danger ? colors.danger : colors.textOnCard} />
      <Text variant="bodyStrong" tone={danger ? 'danger' : 'card'} style={{ flex: 1, fontSize: 16 }}>{label}</Text>
      {right}
    </Press>
  );
}
const Group = ({ children }: { children: React.ReactNode }) => (
  <View style={{ backgroundColor: colors.cardSoft, borderRadius: radius.lg, paddingVertical: 4 }}>{children}</View>
);

// The menu that opens when you press and hold a video. Same layout as the one people know from other video apps:
// what you can do with this video on top, how you watch it underneath.
export function PostOptions({ visible, onClose, actions, speed, onSpeed, hasSound, muted, onMuted, onClear, autoScroll, onAutoScroll }: {
  visible: boolean; onClose: () => void; actions: OptionRow[];
  speed: number; onSpeed: (n: number) => void;
  hasSound: boolean; muted: boolean; onMuted: (m: boolean) => void;
  onClear: () => void; autoScroll: boolean; onAutoScroll: (b: boolean) => void;
}) {
  const { height } = useWindowDimensions();
  return (
    <Sheet visible={visible} onClose={onClose}>
      <ScrollView style={{ maxHeight: Math.round(height * 0.72) }} contentContainerStyle={{ gap: 12, paddingHorizontal: 14, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
        <Group>{actions.map((a) => <Row key={a.label} icon={a.icon} label={a.label} danger={a.danger} onPress={() => { onClose(); setTimeout(a.onPress, 180); }} />)}</Group>
        <Group>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: 14 }}>
            <Icon name="speed" size={22} color={colors.textOnCard} />
            <Text variant="bodyStrong" tone="card" style={{ fontSize: 16, flex: 1 }}>Speed</Text>
            <View style={{ flexDirection: 'row', backgroundColor: 'rgba(17,18,20,0.06)', borderRadius: 12, padding: 3 }}>
              {SPEEDS.map((s) => (
                <Press key={s} haptic="select" onPress={() => onSpeed(s)} accessibilityRole="button" accessibilityLabel={`Speed ${s} times`} accessibilityState={{ selected: speed === s }} style={{ minWidth: 48, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: speed === s ? '#fff' : 'transparent' }}>
                  <Text variant="bodyStrong" style={{ color: speed === s ? colors.ink : colors.mutedOnCard, fontSize: 15 }}>{s}×</Text>
                </Press>
              ))}
            </View>
          </View>
          <Row icon="frame" label="Clear display" onPress={() => { onClose(); setTimeout(onClear, 180); }} />
          <Row icon="autoScroll" label="Auto scroll" right={<Switch value={autoScroll} onValueChange={onAutoScroll} trackColor={{ true: colors.ink, false: '#D9DADF' }} thumbColor="#fff" />} />
          {hasSound ? <Row icon={muted ? 'volumeOff' : 'volumeOn'} label="Sound" right={<Switch value={!muted} onValueChange={(on) => onMuted(!on)} trackColor={{ true: colors.ink, false: '#D9DADF' }} thumbColor="#fff" />} /> : null}
        </Group>
      </ScrollView>
    </Sheet>
  );
}
export const tell = (title: string, message: string) => Alert.alert(title, message);
