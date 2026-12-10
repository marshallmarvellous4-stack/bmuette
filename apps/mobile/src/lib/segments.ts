import type { Crop, PostEdit, Seg } from '@/api/types';

// A video is never re-encoded. The clips you keep are stored as a list of start/end times and played back in order.
export const MIN_CLIP_MS = 300;
export const NO_CROP: Crop = { zoom: 1, x: 0.5, y: 0.5 };

export function segmentsOf(edit: PostEdit | null | undefined): Seg[] {
  if (edit?.segments?.length) return edit.segments;
  if (edit?.trimStartMs !== undefined || edit?.trimEndMs !== undefined) return [{ startMs: edit.trimStartMs ?? 0, endMs: edit.trimEndMs ?? 3_600_000 }];
  return [];
}

// Where should playback be, if the video has wandered outside the kept clips? null means it is fine where it is.
export function nextTime(segs: Seg[], ms: number): { to: number; wrapped: boolean } | null {
  if (!segs.length) return null;
  for (const s of segs) if (ms >= s.startMs && ms < s.endMs) return null;
  const nxt = segs.find((s) => s.startMs > ms);
  return nxt ? { to: nxt.startMs, wrapped: false } : { to: segs[0].startMs, wrapped: true };
}

export const totalMs = (segs: Seg[]) => segs.reduce((n, s) => n + (s.endMs - s.startMs), 0);

// Where in the edited result (gaps removed) a point of the original video lands.
export function editedPosition(segs: Seg[], ms: number) {
  let acc = 0;
  for (const s of segs) {
    if (ms < s.startMs) return acc;
    if (ms < s.endMs) return acc + (ms - s.startMs);
    acc += s.endMs - s.startMs;
  }
  return acc;
}

export function splitAt(segs: Seg[], ms: number): { segs: Seg[]; index: number } | null {
  const i = segs.findIndex((s) => ms - s.startMs >= MIN_CLIP_MS && s.endMs - ms >= MIN_CLIP_MS);
  if (i < 0) return null;
  const s = segs[i];
  return { segs: [...segs.slice(0, i), { startMs: s.startMs, endMs: ms }, { startMs: ms, endMs: s.endMs }, ...segs.slice(i + 1)], index: i + 1 };
}

// Zoom in and move around: keeps the picture always covering the frame.
export const clampCrop = (c: Crop): Crop => {
  const zoom = Math.min(4, Math.max(1, c.zoom));
  const lo = 0.5 / zoom, hi = 1 - 0.5 / zoom;
  return { zoom, x: Math.min(hi, Math.max(lo, c.x)), y: Math.min(hi, Math.max(lo, c.y)) };
};
export const isCropped = (c: Crop | null | undefined) => !!c && c.zoom > 1.001;
