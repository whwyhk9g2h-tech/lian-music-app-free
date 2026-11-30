import { describe, expect, it, vi } from 'vitest';
import { shortcutFor, type TargetInfo } from './useKeyboardShortcuts';
import type { PlayerState } from '@/store/playerStore';

function fakeState() {
  return {
    togglePlay: vi.fn(),
    next: vi.fn(),
    prev: vi.fn(),
    seekBy: vi.fn(),
    changeVolumeBy: vi.fn(),
    toggleMute: vi.fn(),
  };
}

function run(key: string, opts: { shiftKey?: boolean; ctrlKey?: boolean } = {}, target: TargetInfo | null = { tagName: 'BODY' }) {
  const s = fakeState();
  const action = shortcutFor({ key, ...opts }, target);
  action?.(s as unknown as PlayerState);
  return { s, handled: action !== null };
}

describe('Tastenkürzel', () => {
  it('Leertaste = Play/Pause', () => {
    expect(run(' ').s.togglePlay).toHaveBeenCalled();
  });
  it('Pfeile spulen bzw. wechseln mit Shift den Titel', () => {
    expect(run('ArrowRight').s.seekBy).toHaveBeenCalledWith(5);
    expect(run('ArrowLeft').s.seekBy).toHaveBeenCalledWith(-5);
    expect(run('ArrowRight', { shiftKey: true }).s.next).toHaveBeenCalled();
    expect(run('ArrowLeft', { shiftKey: true }).s.prev).toHaveBeenCalled();
  });
  it('↑/↓ ändern die Lautstärke, M schaltet stumm', () => {
    expect(run('ArrowUp').s.changeVolumeBy).toHaveBeenCalledWith(0.05);
    expect(run('ArrowDown').s.changeVolumeBy).toHaveBeenCalledWith(-0.05);
    expect(run('m').s.toggleMute).toHaveBeenCalled();
  });
  it('ist in Eingabefeldern inaktiv', () => {
    expect(run(' ', {}, { tagName: 'INPUT' }).handled).toBe(false);
    expect(run('ArrowLeft', {}, { tagName: 'TEXTAREA' }).handled).toBe(false);
    expect(run('m', {}, { tagName: 'DIV', isContentEditable: true }).handled).toBe(false);
  });
  it('lässt der Leertaste auf Buttons/Links ihr Standardverhalten', () => {
    expect(run(' ', {}, { tagName: 'BUTTON' }).handled).toBe(false);
    expect(run(' ', {}, { tagName: 'A' }).handled).toBe(false);
    expect(run(' ', {}, { tagName: 'DIV', role: 'button' }).handled).toBe(false);
    // Pfeile funktionieren auf Buttons trotzdem
    expect(run('ArrowRight', {}, { tagName: 'BUTTON' }).handled).toBe(true);
  });
  it('respektiert data-shortcuts="off" (Drag-Griffe) und Modifier-Tasten', () => {
    expect(run('ArrowUp', {}, { tagName: 'BUTTON', shortcutsOff: true }).handled).toBe(false);
    expect(run('ArrowRight', { ctrlKey: true }).handled).toBe(false);
  });
  it('ignoriert andere Tasten', () => {
    expect(run('x').handled).toBe(false);
  });
});
