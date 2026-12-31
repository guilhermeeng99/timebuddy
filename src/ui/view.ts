import { createStore } from 'zustand/vanilla';
import type { SavedCity } from '../board/board';
import type { SharedBoard } from '../share/link';

export type Panel =
  { kind: 'city'; key: string } | { kind: 'home' } | { kind: 'settings' } | { kind: 'share' };

export interface Notice {
  text: string;
  action?: { label: string; run: () => void };
  /**
   * The moment the text is about, null being the present. When the screen leaves it, the
   * notice goes too. Without one, as in "Lisbon left the board", it stays its time.
   */
  about?: number | null;
}

/** What is open on the screen. None of it is saved. */
export interface View {
  panel: Panel | null;
  notice: Notice | null;
  /** What only a screen reader needs to be told: the others saw it happen. */
  heard: string;
  /** A city somebody asked about without adding it. */
  visitor: SavedCity | null;
  /** A board that came in a link, shown in the place of the person's own. */
  preview: SharedBoard | null;
}

export type ViewStore = ReturnType<typeof createView>;

export const createView = (preview: SharedBoard | null) =>
  createStore<View>(() => ({ panel: null, notice: null, heard: '', visitor: null, preview }));
