import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export type Board = 'gifters' | 'creators';
export type Period = 'week' | 'month' | 'all';
export type BoardUser = { id: string; username: string; displayName: string; avatarUrl: string | null; verified?: boolean };
export type BoardRow = { rank: number; user: BoardUser; coins: number };
export type GiftBoard = { board: Board; period: Period; items: BoardRow[]; me: { rank: number | null; coins: number; hidden?: boolean } | null };
export const useGiftBoard = (board: Board, period: Period) =>
  useQuery({ queryKey: ['gift-board', board, period], queryFn: () => api<GiftBoard>(`/leaderboards/gifts?board=${board}&period=${period}`), staleTime: 30_000 });

export type Challenge = {
  slug: string; title: string; tag: string; blurb: string; prize: string | null; startsAt: string; endsAt: string;
  status: 'upcoming' | 'live' | 'ended'; daysLeft: number; entries?: number; creators?: number; coins?: number; joined?: boolean;
};
export const useChallenge = () => useQuery({ queryKey: ['challenge-current'], queryFn: () => api<{ challenge: Challenge | null }>('/challenges/current'), staleTime: 60_000 });

export type Standing = { rank: number; user: BoardUser; coins: number; entries: number };
export type Standings = { challenge: Challenge; items: Standing[]; me: { rank: number; coins: number; entries: number } | null };
export const useStandings = (slug: string) => useQuery({ queryKey: ['challenge', slug], queryFn: () => api<Standings>(`/challenges/${slug}`), staleTime: 30_000 });

export const daysLabel = (c: Pick<Challenge, 'status' | 'daysLeft'>) =>
  c.status === 'ended' ? 'Ended' : c.status === 'upcoming' ? 'Starting soon' : c.daysLeft <= 1 ? 'Last day' : `${c.daysLeft} days left`;
