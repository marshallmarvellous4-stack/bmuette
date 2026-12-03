import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton, Press, Text } from '@/components/ui';
import { ApiError, getAccessToken } from '@/api/client';
import { useStoryActions } from '@/api/stories';
import { uploadMedia, type PickedFile } from '@/api/upload';
import { haptics } from '@/theme/haptics';
import { Icon } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';

type Chosen = PickedFile & { kind: 'image' | 'video' };

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.muted = true; p.play(); });
  return <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls={false} />;
}

export default function NewStory() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const actions = useStoryActions();
  const [file, setFile] = useState<Chosen | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const take = async (r: ImagePicker.ImagePickerResult) => {
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    setError(null);
    setFile({ uri: a.uri, mimeType: a.mimeType, width: a.width, height: a.height, fileName: a.fileName, kind: a.type === 'video' ? 'video' : 'image' });
  };
  const fromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setError('Allow photo access in Settings to choose a file.');
    await take(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.85, videoMaxDuration: 60 }));
  };
  const fromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError('Allow camera access in Settings to take a photo.');
    await take(await ImagePicker.launchCameraAsync({ mediaTypes: ['images', 'videos'], quality: 0.85, videoMaxDuration: 60 }));
  };

  const share = async () => {
    if (!file) return;
    setBusy(true); setError(null);
    try {
      const media = await uploadMedia(file, file.kind, getAccessToken());
      await actions.add.mutateAsync({ mediaId: media.id, caption: caption.trim() || undefined });
      haptics.success();
      router.back();
    } catch (e) {
      haptics.error();
      setError(e instanceof ApiError ? e.message : 'Could not share your story. Try again.');
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'padding'} style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={{ flex: 1, paddingTop: insets.top + 8 }}>
        <View style={{ paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton icon="close" tone="glass" label="Close" onPress={() => router.back()} />
          <Text variant="bodyStrong" style={{ color: '#fff' }}>New story</Text>
          <View style={{ width: 44 }} />
        </View>

        {file ? (
          <View style={{ flex: 1, marginTop: 10 }}>
            {file.kind === 'video' ? <VideoPreview uri={file.uri} /> : <Image source={{ uri: file.uri }} style={{ flex: 1 }} contentFit="contain" />}
            <Press haptic="tap" onPress={() => setFile(null)} accessibilityRole="button" accessibilityLabel="Choose a different file" style={{ position: 'absolute', right: 14, top: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: 'rgba(20,20,22,0.65)' }}><Text variant="small" style={{ color: '#fff' }}>Change</Text></Press>
          </View>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30 }}>
            <Text variant="title" style={{ textAlign: 'center' }}>Share a moment</Text>
            <Text tone="muted" style={{ textAlign: 'center', marginBottom: 10 }}>Your story is visible for 24 hours, then it disappears.</Text>
            <View style={{ alignSelf: 'stretch', gap: 10 }}>
              <Button title="Take a photo or video" icon="camera" onPress={() => void fromCamera()} />
              <Button title="Choose from library" icon="image" tone="ghost" onPress={() => void fromLibrary()} />
            </View>
            <Text variant="small" tone="muted">Videos can be up to 60 seconds.</Text>
          </View>
        )}

        {error ? <Text style={{ color: colors.danger, textAlign: 'center', padding: 8 }}>{error}</Text> : null}
        {file ? (
          <View style={{ padding: 14, paddingBottom: insets.bottom + 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.inkRaised }}>
              <Icon name="text" size={18} color={colors.muted} />
              <TextInput value={caption} onChangeText={setCaption} maxLength={200} placeholder="Add a caption" placeholderTextColor={colors.muted} accessibilityLabel="Caption" style={{ flex: 1, color: '#fff', fontFamily: 'Inter_500Medium', fontSize: 16 }} />
            </View>
            <Button title="Share to your story" major loading={busy} onPress={() => void share()} />
          </View>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}
