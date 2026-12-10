import React, { useEffect, useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue } from 'react-native-reanimated';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import { EditLayer } from './EditLayer';
import { Slider } from './Slider';
import { Button, Press, Text } from './ui';
import { fmtDuration } from './Voice';
import type { Crop, PostEdit, Seg, Sound } from '@/api/types';
import { clampCrop, editedPosition, nextTime, NO_CROP, splitAt, totalMs, MIN_CLIP_MS } from '@/lib/segments';
import { haptics } from '@/theme/haptics';
import { Icon } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';

export type EditTool = 'cut' | 'crop' | 'music' | 'filter' | 'text';

type Props = {
  uri: string;
  durationMs: number;
  onDuration: (ms: number) => void;
  segs: Seg[]; onSegs: (s: Seg[]) => void;
  crop: Crop; onCrop: (c: Crop) => void;
  tool: EditTool;
  edit: PostEdit;               // filter and text, shown live on the preview
  sound: Sound | null; soundVol: number; origVol: number;
};

// A small editing studio: preview, a timeline you can split and delete from, a crop, and the music you picked.
// Nothing is re-encoded. The file is uploaded as it is and the edits are stored beside it.
export function VideoEditor({ uri, durationMs, onDuration, segs, onSegs, crop, onCrop, tool, edit, sound, soundVol, origVol }: Props) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sel, setSel] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [tw, setTw] = useState(300);
  const [pw, setPw] = useState({ w: 300, h: 300 });
  const segsRef = useRef(segs); segsRef.current = segs;

  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.timeUpdateEventInterval = 0.1; });
  const music = useAudioPlayer(sound ? { uri: sound.url } : undefined);
  useEffect(() => { player.volume = origVol / 100; }, [player, origVol]);
  useEffect(() => { music.volume = soundVol / 100; music.loop = true; }, [music, soundVol, sound?.id]);

  // learn the length if the picker did not know it (the web often does not)
  useEffect(() => {
    const sub = player.addListener('statusChange', ({ status }) => { if (status === 'readyToPlay' && player.duration > 0) onDuration(Math.round(player.duration * 1000)); });
    if (player.status === 'readyToPlay' && player.duration > 0) onDuration(Math.round(player.duration * 1000));
    return () => sub.remove();
  }, [player]); // eslint-disable-line react-hooks/exhaustive-deps

  // play only the kept clips
  useEffect(() => {
    const sub = player.addListener('timeUpdate', ({ currentTime }) => {
      const ms = currentTime * 1000;
      setT(ms);
      if (!player.playing) return;
      const r = nextTime(segsRef.current, ms);
      if (r) { player.currentTime = r.to / 1000; if (r.wrapped && sound) music.seekTo(0).catch(() => {}); }
    });
    return () => sub.remove();
  }, [player, music, sound]);

  useEffect(() => {
    if (playing) { player.play(); if (sound) music.play(); } else { player.pause(); music.pause(); }
  }, [playing, player, music, sound?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { try { music.pause(); } catch { /* already gone */ } }, [music]);

  const total = totalMs(segs);
  const flash = (m: string) => { setHint(m); haptics.warning(); setTimeout(() => setHint(null), 2200); };

  const seek = (ms: number) => {
    const c = Math.min(durationMs, Math.max(0, ms));
    player.currentTime = c / 1000; setT(c);
    const i = segs.findIndex((s) => c >= s.startMs && c < s.endMs);
    if (i >= 0) setSel(i);
  };
  const xToMs = (x: number) => (x / tw) * durationMs;

  const split = () => {
    const r = splitAt(segs, t);
    if (!r) return flash('Move the line into a clip, away from its edges, then split.');
    haptics.success(); onSegs(r.segs); setSel(r.index);
  };
  const remove = () => {
    if (segs.length < 2) return flash('Keep at least one clip.');
    const rest = segs.filter((_, i) => i !== sel);
    if (totalMs(rest) < 1000) return flash('Keep at least one second of video.');
    haptics.tap(); onSegs(rest); setSel(Math.max(0, sel - 1));
  };
  const reset = () => { haptics.select(); onSegs([{ startMs: 0, endMs: durationMs }]); setSel(0); onCrop(NO_CROP); };

  // drag the preview to choose what stays in frame (crop tool)
  const cropNow = useSharedValue<Crop>(crop);
  const cropStart = useSharedValue<Crop>(crop);
  useEffect(() => { cropNow.value = crop; }, [crop, cropNow]);
  const pan = Gesture.Pan().enabled(tool === 'crop')
    .onStart(() => { cropStart.value = cropNow.value; })
    .onUpdate((e) => {
      const c = cropStart.value;
      const zoom = c.zoom, lo = 0.5 / zoom, hi = 1 - 0.5 / zoom;
      runOnJS(onCrop)({ zoom, x: Math.min(hi, Math.max(lo, c.x - e.translationX / (pw.w * zoom))), y: Math.min(hi, Math.max(lo, c.y - e.translationY / (pw.h * zoom))) });
    });

  const grant = (e: GestureResponderEvent) => seek(xToMs(e.nativeEvent.locationX));
  const cropped = crop.zoom > 1.001;
  const pct = (ms: number) => (durationMs > 0 ? `${(ms / durationMs) * 100}%` : '0%') as `${number}%`;
  const live: PostEdit = { ...edit, crop: cropped ? crop : undefined };

  return (
    <View style={{ gap: 12 }}>
      <GestureDetector gesture={pan}>
        <View onLayout={(e) => setPw({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ height: 380, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' }}>
          <EditLayer edit={live}>
            <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} />
          </EditLayer>
          {tool === 'crop' ? <View pointerEvents="none" style={{ position: 'absolute', top: 10, alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' }}><Text variant="small" style={{ color: '#fff' }}>{cropped ? 'Drag to move the frame' : 'Zoom in, then drag'}</Text></View> : null}
        </View>
      </GestureDetector>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Press haptic="press" onPress={() => setPlaying((p) => !p)} accessibilityRole="button" accessibilityLabel={playing ? 'Pause' : 'Play preview'} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={playing ? 'pause' : 'play'} size={20} color={colors.textOnCard} active />
        </Press>
        <Text variant="small" tone="muted" style={{ flex: 1 }}>{fmtDuration(editedPosition(segs, t))} / {fmtDuration(total)}{sound ? `   ·   ♪ ${sound.title}` : ''}</Text>
        <Press haptic="select" onPress={reset} accessibilityRole="button" accessibilityLabel="Reset edits"><Text variant="small" style={{ textDecorationLine: 'underline' }}>Reset</Text></Press>
      </View>

      {/* timeline: the pale bar is the whole video, bright blocks are the clips you keep, the white line is where you are */}
      <View
        onLayout={(e) => setTw(Math.max(1, e.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={grant} onResponderMove={grant}
        accessible accessibilityRole="adjustable" accessibilityLabel="Timeline"
        style={{ height: 64, borderRadius: 14, backgroundColor: colors.inkRaised, justifyContent: 'center' }}
      >
        <View pointerEvents="none" style={{ height: 40, marginHorizontal: 0 }}>
          {segs.map((s, i) => (
            <View key={`${s.startMs}-${i}`} style={{ position: 'absolute', left: pct(s.startMs), width: pct(s.endMs - s.startMs), top: 0, bottom: 0, borderRadius: 8, backgroundColor: i === sel ? '#FFD166' : 'rgba(255,255,255,0.78)', borderWidth: i === sel ? 2 : 0, borderColor: '#fff' }} />
          ))}
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: pct(t), top: 4, bottom: 4, width: 3, marginLeft: -1.5, borderRadius: 2, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 3 }} />
      </View>
      {hint ? <Text variant="small" style={{ color: '#FFD166' }}>{hint}</Text> : null}

      {tool === 'cut' ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Split" tone="ghost" icon="scissors" onPress={split} style={{ flex: 1 }} />
          <Button title="Delete clip" tone="ghost" icon="trash" onPress={remove} style={{ flex: 1 }} />
        </View>
      ) : null}
      {tool === 'cut' ? <Text variant="small" tone="muted">Slide along the timeline, tap Split to cut, pick a clip and Delete to remove it. Clips are at least {MIN_CLIP_MS / 1000}s.</Text> : null}

      {tool === 'crop' ? (
        <View style={{ gap: 2 }}>
          <Text variant="small" tone="muted">Zoom · {Math.round(crop.zoom * 100)}%</Text>
          <Slider label="Zoom" value={Math.round(crop.zoom * 100)} min={100} max={300} step={5} onChange={(v) => onCrop(clampCrop({ ...crop, zoom: v / 100 }))} />
        </View>
      ) : null}
    </View>
  );
}
