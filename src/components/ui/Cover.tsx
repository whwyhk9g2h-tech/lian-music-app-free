import { useEffect, useRef, useState } from 'react';
import { coverCandidates } from '@/lib/coverMirrors';
import Icon from './Icon';

interface CoverProps {
  src?: string;
  alt?: string;
  className?: string;
  rounded?: string;
}

/** Wechsel auf den nächsten Server, wenn ein sichtbares Bild so lange nicht fertig ist. */
const SLOW_MS = 6000;

/**
 * Cover mit Ausweich-Servern (siehe lib/coverMirrors) und Platzhalter-Grafik,
 * wenn kein Bild vorhanden ist oder alle Adressen scheitern.
 */
export default function Cover({ src, alt = '', className = '', rounded = 'rounded-md' }: CoverProps) {
  const candidates = coverCandidates(src);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [visible, setVisible] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // Neues Bild → von vorne beginnen
  useEffect(() => {
    setAttempt(0);
    setLoaded(false);
  }, [src]);

  // Erst wenn das Bild im Sichtbereich ist, lädt der Browser es (loading="lazy") – vorher kein Timeout zählen
  useEffect(() => {
    const el = imgRef.current;
    if (!el || visible || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [visible, attempt]);

  // Langsamer Server: nach SLOW_MS den nächsten Kandidaten probieren (nur wenn es einen gibt)
  useEffect(() => {
    if (!visible || loaded || attempt >= candidates.length - 1) return;
    const id = setTimeout(() => setAttempt((a) => a + 1), SLOW_MS);
    return () => clearTimeout(id);
  }, [visible, attempt, loaded, candidates.length]);

  const current = candidates[attempt];
  if (!current) {
    return (
      <div className={`grid place-items-center bg-gradient-to-br from-ink-700 to-ink-800 text-mist-500 ${rounded} ${className}`} aria-hidden={alt ? undefined : true}>
        <Icon name="music" size={24} />
      </div>
    );
  }
  return (
    <img
      ref={imgRef}
      key={current}
      src={current}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => setAttempt((a) => a + 1)}
      className={`object-cover ${rounded} ${className}`}
    />
  );
}
