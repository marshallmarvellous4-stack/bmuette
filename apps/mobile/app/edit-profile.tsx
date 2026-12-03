import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Button, Field, IconButton, Press, Text } from '@/components/ui';
import { ApiError, api, getAccessToken } from '@/api/client';
import { uploadMedia, type PickedFile } from '@/api/upload';
import { useAuth } from '@/state/auth';
import { haptics } from '@/theme/haptics';
import { Icon } from '@/theme/icons';
import { colors, radius } from '@/theme/tokens';
import { GOLD } from '@/components/gifts/giftMeta';

export default function EditProfile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const me = useAuth((s) => s.user);
  const [name, setName] = useState(me?.displayName ?? '');
  const [bio, setBio] = useState(me?.bio ?? '');
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!me) return null;

  const shown = removed ? null : photo?.uri ?? me.avatarUrl;
  const take = (r: ImagePicker.ImagePickerResult) => {
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    haptics.select(); setError(null); setRemoved(false);
    setPhoto({ uri: a.uri, mimeType: a.mimeType, width: a.width, height: a.height, fileName: a.fileName });
  };
  const fromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setError('Allow photo access in Settings to choose a picture.');
    take(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 }));
  };
  const fromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError('Allow camera access in Settings to take a picture.');
    take(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 }));
  };

  const dirty = name.trim() !== me.displayName || bio.trim() !== (me.bio ?? '') || !!photo || removed;
  const save = async () => {
    if (!name.trim()) return setError('Add a name people will see.');
    setBusy(true); setError(null);
    try {
      const body: Record<string, unknown> = { displayName: name.trim(), bio: bio.trim() };
      if (photo) body.avatarMediaId = (await uploadMedia(photo, 'image', getAccessToken())).id;
      else if (removed) body.avatarMediaId = null;
      await api('/me', { method: 'PATCH', body });
      await useAuth.getState().refreshMe();
      void qc.invalidateQueries({ queryKey: ['profile'] });
      void qc.invalidateQueries({ queryKey: ['stories'] });
      haptics.success();
      router.back();
    } catch (e) {
      haptics.error();
      setError(e instanceof ApiError ? e.message : 'Could not save your profile. Try again.');
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.ink }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30, gap: 18 }}>
        <View style={{ alignSelf: 'flex-start' }}><IconButton icon="back" tone="ink" label="Go back" onPress={() => router.back()} /></View>
        <Text variant="title">Edit profile</Text>

        <View style={{ alignItems: 'center', gap: 14 }}>
          <Press haptic="tap" onPress={() => void fromLibrary()} accessibilityRole="button" accessibilityLabel="Change profile picture">
            <Avatar name={name || me.displayName} uri={shown} size={112} />
            <View style={{ position: 'absolute', right: 0, bottom: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: GOLD.mid, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="camera" size={17} color="#111214" /></View>
          </Press>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Press haptic="tap" onPress={() => void fromLibrary()} accessibilityRole="button" style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.inkRaised }}><Text variant="small">Choose photo</Text></Press>
            <Press haptic="tap" onPress={() => void fromCamera()} accessibilityRole="button" style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.inkRaised }}><Text variant="small">Take photo</Text></Press>
            {shown ? <Press haptic="tap" onPress={() => { setPhoto(null); setRemoved(true); }} accessibilityRole="button" style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.inkRaised }}><Text variant="small" style={{ color: colors.danger }}>Remove</Text></Press> : null}
          </View>
        </View>

        <Field label="Name" value={name} onChangeText={setName} maxLength={60} autoCapitalize="words" />
        <View style={{ gap: 6 }}>
          <Field label="Bio" value={bio} onChangeText={setBio} maxLength={300} multiline style={{ minHeight: 90, textAlignVertical: 'top' }} placeholder="Tell people what you share or sell" />
          <Text variant="caption" tone="muted" style={{ alignSelf: 'flex-end' }}>{bio.length}/300</Text>
        </View>
        <Text variant="small" tone="muted">@{me.username} · your username cannot be changed here.</Text>
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <Button title="Save" major loading={busy} disabled={!dirty} onPress={() => void save()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
