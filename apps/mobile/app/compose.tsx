import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { EditLayer } from '@/components/EditLayer';
import { ReorderGrid } from '@/components/ReorderGrid';
import { VideoEditor, type EditTool } from '@/components/VideoEditor';
import { isCropped, NO_CROP } from '@/lib/segments';
import { Slider } from '@/components/Slider';
import { SoundSheet } from '@/components/SoundSheet';
import { Button, Chip, Field, IconButton, Press, Text } from '@/components/ui';
import { fmtDuration } from '@/components/Voice';
import { FILTERS, TEXT_COLORS, TEXT_POSITIONS } from '@/lib/edit';
import type { Crop, FilterName, PostEdit, Seg, Sound, TextOverlay } from '@/api/types';
import { ApiError, api, getAccessToken } from '@/api/client';
import { uploadMedia, type PickedFile } from '@/api/upload';
import { useMyProducts } from '@/api/shop';
import { useAuth } from '@/state/auth';
import { formatMoney } from '@/lib/money';
import { haptics } from '@/theme/haptics';
import { Icon } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';

const MAX_PHOTOS = 10;

export default function Compose() {
  const { kind: kindParam, tag: tagParam } = useLocalSearchParams<{ kind?: string; tag?: string }>();
  const kind: 'video' | 'photo' = kindParam === 'photo' ? 'photo' : 'video';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [files, setFiles] = useState<PickedFile[]>([]);
  const file = files[0] ?? null;
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState(tagParam ? String(tagParam).replace(/[^\p{L}\p{N}_]/gu, '') : '');
  const [durationMs, setDurationMs] = useState(0);
  const [sound, setSound] = useState<Sound | null>(null);
  const [soundVol, setSoundVol] = useState(70);
  const [origVol, setOrigVol] = useState(100);
  const [segs, setSegs] = useState<Seg[]>([]);
  const [crop, setCrop] = useState<Crop>(NO_CROP);
  const [tool, setTool] = useState<EditTool>('cut');
  const [filter, setFilter] = useState<FilterName>('none');
  const [texts, setTexts] = useState<TextOverlay[]>([]);
  const [draft, setDraft] = useState('');
  const [draftColor, setDraftColor] = useState(TEXT_COLORS[0]);
  const [draftPos, setDraftPos] = useState<(typeof TEXT_POSITIONS)[number]['id']>('middle');
  const [soundOpen, setSoundOpen] = useState(false);
  const isMerchant = useAuth((x) => !!x.user?.isMerchant);
  const mine = useMyProducts();
  const [tagged, setTagged] = useState<{ id: string; atMs: number | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = (t: EditTool) => kind === 'photo' || tool === t;

  async function pick(addMore = false) {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { haptics.warning(); return setError('Allow photo access in Settings to choose a file.'); }
    const room = MAX_PHOTOS - (addMore ? files.length : 0);
    if (kind === 'photo' && room <= 0) { haptics.warning(); return setError(`You can post up to ${MAX_PHOTOS} photos at once.`); }
    const r = await ImagePicker.launchImageLibraryAsync(kind === 'video'
      ? { mediaTypes: ['videos'], quality: 0.85, videoMaxDuration: 180 }
      : { mediaTypes: ['images'], quality: 0.85, allowsMultipleSelection: true, selectionLimit: room, orderedSelection: true });
    if (r.canceled || !r.assets.length) return;
    haptics.select(); setError(null);
    if (kind === 'video') {
      const a = r.assets[0];
      const d = Math.round(a.duration ?? 0); setDurationMs(d); setSegs([{ startMs: 0, endMs: d }]); setCrop(NO_CROP); setTool('cut');
      setFiles([{ uri: a.uri, mimeType: a.mimeType, width: a.width, height: a.height, fileName: a.fileName }]);
      return;
    }
    const picked = r.assets.slice(0, room).map((a) => ({ uri: a.uri, mimeType: a.mimeType, width: a.width, height: a.height, fileName: a.fileName }));
    setFiles((cur) => { const have = new Set(addMore ? cur.map((c) => c.uri) : []); const add = picked.filter((p, i) => !have.has(p.uri) && picked.findIndex((q) => q.uri === p.uri) === i); return (addMore ? [...cur, ...add] : add).slice(0, MAX_PHOTOS); });
  }

  async function post() {
    if (!files.length) return;
    setBusy(true); setError(null);
    try {
      const mediaIds: string[] = [];
      for (const f of files) mediaIds.push((await uploadMedia(f, kind === 'video' ? 'video' : 'image', getAccessToken())).id);
      const tagList = tags.split(/[\s,]+/).map((t) => t.replace(/^#/, '').trim()).filter(Boolean).slice(0, 15);
      const whole = durationMs > 0 && segs.length === 1 && segs[0].startMs <= 0 && segs[0].endMs >= durationMs - 50;
      const cut = kind === 'video' && durationMs > 0 && segs.length > 0 && !whole;
      const cropped = kind === 'video' && isCropped(crop);
      const edit: PostEdit | undefined = filter !== 'none' || texts.length || cut || cropped
        ? { filter, texts, ...(cut ? { segments: segs, trimStartMs: segs[0].startMs, trimEndMs: segs[segs.length - 1].endMs } : {}), ...(cropped ? { crop } : {}) } : undefined;
      await api('/posts', { method: 'POST', body: { kind, caption: caption.trim(), tags: tagList, mediaIds, ...(sound ? { soundId: sound.id, soundVolume: soundVol } : {}), ...(kind === 'video' && sound ? { originalVolume: origVol } : {}), ...(edit ? { edit } : {}), ...(tagged.length ? { products: tagged.map((t) => ({ productId: t.id, ...(t.atMs !== null ? { atMs: t.atMs } : {}) })) } : {}) } });
      haptics.success();
      void qc.invalidateQueries({ queryKey: ['feed'] }); void qc.invalidateQueries({ queryKey: ['userPosts'] });
      router.back();
    } catch (e) {
      haptics.error();
      setError(e instanceof ApiError ? e.message : 'Could not post. Try again.');
    } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.ink }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30, gap: 20 }}>
        <View style={{ alignSelf: 'flex-start' }}><IconButton icon="close" tone="ink" label="Close" onPress={() => router.back()} /></View>
        <Text variant="title">{kind === 'video' ? 'New video' : 'New photos'}</Text>
        {kind === 'video' && file ? (
          <View style={{ gap: 14 }}>
            <VideoEditor uri={file.uri} durationMs={durationMs} onDuration={(ms) => { setDurationMs(ms); setSegs((c) => (c.length <= 1 && (c[0]?.endMs ?? 0) <= 0 ? [{ startMs: 0, endMs: ms }] : c)); }}
              segs={segs} onSegs={setSegs} crop={crop} onCrop={setCrop} tool={tool} edit={{ filter, texts }} sound={sound} soundVol={soundVol} origVol={origVol} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {([['cut', 'Cut'], ['crop', 'Crop'], ['music', 'Music'], ['filter', 'Filter'], ['text', 'Text']] as const).map(([id, label]) => <Chip key={id} label={label} selected={tool === id} onPress={() => setTool(id)} />)}
            </ScrollView>
            <Press haptic="tap" onPress={() => void pick()} accessibilityRole="button" accessibilityLabel="Choose a different video"><Text variant="small" tone="muted" style={{ textDecorationLine: 'underline' }}>Choose a different video</Text></Press>
          </View>
        ) : null}
        {kind === 'photo' || !file ? (
        <Press haptic="press" onPress={() => void pick()} accessibilityRole="button" accessibilityLabel={kind === 'photo' ? 'Choose photos' : 'Choose a video'} style={{ height: 300, borderRadius: radius.lg, backgroundColor: colors.inkRaised, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {file && kind === 'photo' ? (
            <>
              <EditLayer edit={{ filter, texts }}><Image source={{ uri: file.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" /></EditLayer>
              {files.length > 1 ? <View pointerEvents="none" style={{ position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' }}><Text variant="small" style={{ color: '#fff' }}>1 / {files.length}</Text></View> : null}
            </>
          ) : (
            <View style={{ alignItems: 'center', gap: 10 }}><Icon name={kind === 'video' ? 'video' : 'image'} size={34} color="#fff" /><Text variant="bodyStrong">Choose {kind === 'video' ? 'a video' : 'photos'}</Text><Text variant="small" tone="muted">{kind === 'video' ? 'Tap to open your library' : `Pick up to ${MAX_PHOTOS}. Viewers swipe to see them all`}</Text></View>
          )}
        </Press>
        ) : null}
        {kind === 'photo' && files.length ? (
          <View style={{ gap: 8 }}>
            <Text variant="small" tone="muted">{files.length} photo{files.length > 1 ? 's' : ''}. Hold and drag to reorder. The first one is the cover.</Text>
            <ReorderGrid
              items={files.map((f) => ({ key: f.uri, uri: f.uri }))}
              onMove={(from, to) => setFiles((l) => { const n = [...l]; const [m] = n.splice(from, 1); n.splice(to, 0, m); return n; })}
              onRemove={(i) => setFiles((l) => l.filter((_, j) => j !== i))}
              onAdd={files.length < MAX_PHOTOS ? () => void pick(true) : undefined}
            />
          </View>
        ) : null}
        {file ? (
          <View style={{ gap: 18 }}>
            {show('music') ? <View style={{ gap: 10 }}>
              <Text variant="heading">Sound</Text>
              <Press haptic="press" onPress={() => setSoundOpen(true)} accessibilityRole="button" accessibilityLabel={sound ? `Sound: ${sound.title}. Change` : 'Add sound'} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.inkRaised }}>
                <Icon name="music" size={22} color="#fff" />
                <View style={{ flex: 1 }}><Text variant="bodyStrong" numberOfLines={1}>{sound ? sound.title : 'Add a sound'}</Text>{sound ? <Text variant="small" tone="muted">{sound.artist}</Text> : <Text variant="small" tone="muted">Pick music from the library</Text>}</View>
                <Text variant="small" tone="muted">{sound ? 'Change' : ''}</Text>
              </Press>
              {sound ? (
                <View style={{ gap: 2 }}>
                  <Text variant="small" tone="muted">Music volume · {soundVol}%</Text>
                  <Slider label="Music volume" value={soundVol} onChange={setSoundVol} />
                  {kind === 'video' ? <><Text variant="small" tone="muted">Original sound · {origVol}%</Text><Slider label="Original sound volume" value={origVol} onChange={setOrigVol} /></> : null}
                </View>
              ) : null}
            </View> : null}

            {show('filter') ? <View style={{ gap: 10 }}>
              <Text variant="heading">Filter</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {FILTERS.map((f) => <Chip key={f.id} label={f.label} selected={filter === f.id} onPress={() => { haptics.select(); setFilter(f.id); }} />)}
              </ScrollView>
            </View> : null}

            {show('text') ? <View style={{ gap: 10 }}>
              <Text variant="heading">Text on {kind === 'video' ? 'video' : files.length > 1 ? 'photos' : 'photo'}</Text>
              <Field label="Words on the picture" value={draft} onChangeText={setDraft} maxLength={80} placeholder="New drop, 20% off" autoCapitalize="sentences" />
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                {TEXT_COLORS.map((c) => <Press key={c} haptic="select" onPress={() => setDraftColor(c)} accessibilityRole="button" accessibilityLabel={`Text colour ${c}`} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c, borderWidth: draftColor === c ? 3 : 1, borderColor: draftColor === c ? '#888' : 'rgba(255,255,255,0.3)' }}><View /></Press>)}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {TEXT_POSITIONS.map((p) => <Chip key={p.id} label={p.label} selected={draftPos === p.id} onPress={() => setDraftPos(p.id)} />)}
              </View>
              <Button title="Add text" tone="ghost" icon="text" disabled={!draft.trim() || texts.length >= 8} onPress={() => { const pos = TEXT_POSITIONS.find((p) => p.id === draftPos)!; setTexts((t) => [...t, { text: draft.trim(), x: pos.x, y: pos.y, color: draftColor, size: 28 }]); setDraft(''); haptics.success(); }} />
              {texts.map((t, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.color }} /><Text style={{ flex: 1 }} numberOfLines={1}>{t.text}</Text>
                  <Press haptic="tap" onPress={() => setTexts((x) => x.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel={`Remove text ${t.text}`}><Icon name="close" size={18} color={colors.muted} /></Press>
                </View>
              ))}
            </View> : null}
          </View>
        ) : null}
        {isMerchant && (mine.data?.items.filter((p) => p.status === 'active').length ?? 0) > 0 ? (
          <View style={{ gap: 10 }}>
            <Text variant="heading">Tag products</Text>
            <Text variant="small" tone="muted">Viewers tap the Shop button to buy what they see. Up to 6.</Text>
            {mine.data!.items.filter((p) => p.status === 'active').map((p) => {
              const t = tagged.find((x) => x.id === p.id);
              return (
                <View key={p.id} style={{ gap: 4 }}>
                  <Press haptic="select" onPress={() => setTagged((l) => (t ? l.filter((x) => x.id !== p.id) : l.length >= 6 ? l : [...l, { id: p.id, atMs: null }]))} accessibilityRole="checkbox" accessibilityState={{ checked: !!t }} accessibilityLabel={`Tag ${p.title}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.inkRaised, borderWidth: 1.5, borderColor: t ? '#fff' : 'transparent' }}>
                    <Icon name={t ? 'check' : 'tag'} size={20} color="#fff" />
                    <View style={{ flex: 1 }}><Text variant="bodyStrong" numberOfLines={1}>{p.title}</Text><Text variant="small" tone="muted">{formatMoney(p.price.amountMinor, p.price.currency)}</Text></View>
                  </Press>
                  {t && kind === 'video' && durationMs > 0 ? (
                    <View style={{ paddingHorizontal: 6 }}>
                      <Text variant="small" tone="muted">{t.atMs === null ? 'Shown the whole time' : `Pinned from ${fmtDuration(t.atMs)}`}   <Text variant="small" onPress={() => setTagged((l) => l.map((x) => (x.id === p.id ? { ...x, atMs: x.atMs === null ? segs[0]?.startMs ?? 0 : null } : x)))} style={{ textDecorationLine: 'underline' }} accessibilityRole="button">{t.atMs === null ? 'Pin to a moment' : 'Show all the time'}</Text></Text>
                      {t.atMs !== null ? <Slider label={`Pin time for ${p.title}`} value={t.atMs} min={0} max={Math.max(0, durationMs - 1000)} step={100} onChange={(v) => setTagged((l) => l.map((x) => (x.id === p.id ? { ...x, atMs: v } : x)))} /> : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}
        <Field label="Caption" value={caption} onChangeText={setCaption} multiline maxLength={2200} autoCapitalize="sentences" placeholder="Say something about it" style={{ height: 96, paddingTop: 14, textAlignVertical: 'top' }} />
        <Field label="Tags" value={tags} onChangeText={setTags} placeholder="sneakers style lagos" />
        {error ? <Text tone="danger">{error}</Text> : null}
        <Button title={busy ? 'Posting' : 'Post'} major disabled={!file} loading={busy} onPress={post} />
        <SoundSheet visible={soundOpen} onClose={() => setSoundOpen(false)} onPick={setSound} selectedId={sound?.id} />
        {kind === 'video' ? <Text variant="small" tone="muted" style={{ textAlign: 'center' }}>Videos are prepared after upload and appear in the feed in a moment.</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
