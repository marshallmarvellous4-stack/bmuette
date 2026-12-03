import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export type StoryUser = { id: string; username: string; displayName: string; avatarUrl: string | null; verified?: boolean };
export type StoryRow = { user: StoryUser; count: number; unseen: number; latestAt: string; own: boolean };
export type Story = {
  id: string; kind: 'image' | 'video'; url: string | null; thumbUrl: string | null; width: number | null; height: number | null; durationMs: number | null;
  caption: string; createdAt: string; expiresAt: string; seen: boolean; viewCount?: number;
};
export type UserStories = { user: StoryUser; own: boolean; items: Story[] };
export type StoryViewer = { id: string; username: string; displayName: string; avatarUrl: string | null; viewedAt: string };

export const useStoryFeed = () => useQuery({ queryKey: ['stories', 'feed'], queryFn: () => api<{ items: StoryRow[] }>('/stories/feed'), staleTime: 30_000, refetchOnWindowFocus: true });
export const useUserStories = (username: string | undefined) =>
  useQuery({ queryKey: ['stories', 'user', username], enabled: !!username, queryFn: () => api<UserStories>(`/stories/user/${username}`), staleTime: 0, gcTime: 0 });
export const useStoryViewers = (id: string | undefined, enabled: boolean) =>
  useQuery({ queryKey: ['stories', 'viewers', id], enabled: !!id && enabled, queryFn: () => api<{ items: StoryViewer[] }>(`/stories/${id}/viewers`) });

export function useStoryActions() {
  const qc = useQueryClient();
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['stories'] }); void qc.invalidateQueries({ queryKey: ['profile'] }); };
  const add = useMutation({ mutationFn: (b: { mediaId: string; caption?: string }) => api<Story>('/stories', { method: 'POST', body: b }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api(`/stories/${id}`, { method: 'DELETE' }), onSuccess: refresh });
  return { add, remove, seen: (id: string) => api(`/stories/${id}/view`, { method: 'POST' }).catch(() => {}) };
}
