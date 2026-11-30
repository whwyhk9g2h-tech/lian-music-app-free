import { useEffect } from 'react';
import { usePlayerStore, type PlayerState } from '@/store/playerStore';

/**
 * Globale Tastenkürzel:
 *  Leertaste   Play/Pause
 *  ← / →       5 s zurück/vor        Shift + ← / →  vorheriger/nächster Titel
 *  ↑ / ↓       Lautstärke ±5 %       M              Stumm
 * Nicht aktiv, solange ein Eingabefeld fokussiert ist. Leertaste auf Buttons/Links behält ihr Standardverhalten.
 */

export interface KeyInfo {
  key: string;
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** Minimal, was wir vom Fokus-Element wissen müssen (testbar ohne DOM). */
export interface TargetInfo {
  tagName: string;
  isContentEditable?: boolean;
  role?: string | null;
  /** liegt in einem Bereich mit data-shortcuts="off" (z.B. Drag-Griff) */
  shortcutsOff?: boolean;
}

export type ShortcutAction = (s: PlayerState) => void;

/** Ordnet einen Tastendruck einer Player-Aktion zu – oder null (dann Standardverhalten des Browsers). */
export function shortcutFor(e: KeyInfo, target: TargetInfo | null): ShortcutAction | null {
  if (e.altKey || e.ctrlKey || e.metaKey) return null;
  if (target) {
    const tag = target.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable || target.shortcutsOff) return null;
    const activatable = tag === 'BUTTON' || tag === 'A' || target.role === 'button';
    if ((e.key === ' ' || e.key === 'Spacebar') && activatable) return null;
  }
  switch (e.key) {
    case ' ':
    case 'Spacebar':
      return (s) => s.togglePlay();
    case 'ArrowRight':
      return e.shiftKey ? (s) => s.next() : (s) => s.seekBy(5);
    case 'ArrowLeft':
      return e.shiftKey ? (s) => s.prev() : (s) => s.seekBy(-5);
    case 'ArrowUp':
      return (s) => s.changeVolumeBy(0.05);
    case 'ArrowDown':
      return (s) => s.changeVolumeBy(-0.05);
    case 'm':
    case 'M':
      return (s) => s.toggleMute();
    default:
      return null;
  }
}

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      const target: TargetInfo | null = el
        ? { tagName: el.tagName, isContentEditable: el.isContentEditable, role: el.getAttribute('role'), shortcutsOff: !!el.closest('[data-shortcuts="off"]') }
        : null;
      const action = shortcutFor(e, target);
      if (!action) return;
      // M lässt das Scrollen usw. unberührt; für Leertaste/Pfeile das Seiten-Scrollen verhindern
      if (e.key !== 'm' && e.key !== 'M') e.preventDefault();
      action(usePlayerStore.getState());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
