import { create } from 'zustand';

// Viewing choices that follow you from video to video while you scroll the home feed.
type Playback = {
  speed: number;
  autoScroll: boolean;
  clear: boolean; // "Clear display": hides buttons and text so only the video shows
  advance: (() => void) | null; // set by the home feed so a finished video can move to the next one
  setSpeed: (n: number) => void;
  setAutoScroll: (b: boolean) => void;
  setClear: (b: boolean) => void;
  setAdvance: (f: (() => void) | null) => void;
};
export const usePlayback = create<Playback>((set) => ({
  speed: 1, autoScroll: false, clear: false, advance: null,
  setSpeed: (speed) => set({ speed }),
  setAutoScroll: (autoScroll) => set({ autoScroll }),
  setClear: (clear) => set({ clear }),
  setAdvance: (advance) => set({ advance }),
}));
