import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { BMark } from '@/components/BMark';
import { Button, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.ink, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }}>
      {/* a soft warm light from above, so the black feels deep rather than flat */}
      <Animated.View entering={FadeIn.duration(900)} pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LinearGradient colors={['rgba(217,178,111,0.20)', 'rgba(217,178,111,0.05)', 'rgba(11,11,13,0)']} locations={[0, 0.35, 0.7]} style={{ height: 460 }} />
      </Animated.View>
      <View style={{ flex: 1, justifyContent: 'center', gap: 28 }}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <BMark size={64} />
          <Text variant="caption" style={{ color: colors.gold, letterSpacing: 4, fontSize: 12 }}>BMUETTE</Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(120).duration(500)} style={{ gap: 16 }}>
          <Text variant="display">Watch it.{'\n'}Love it.{'\n'}Get it.</Text>
          <View style={{ width: 44, height: 2, borderRadius: 1, backgroundColor: colors.gold }} />
          <Text variant="body" tone="muted" style={{ maxWidth: 300 }}>Videos and photos you can shop, join and book without ever leaving the app.</Text>
        </Animated.View>
      </View>
      <Animated.View entering={FadeInDown.delay(260).duration(500)} style={{ gap: 12 }}>
        <Button title="Create account" major onPress={() => router.push('/register')} />
        <Button title="I already have an account" tone="ghost" onPress={() => router.push('/login')} />
      </Animated.View>
    </View>
  );
}
