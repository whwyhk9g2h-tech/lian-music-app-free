import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Cover from '@/components/ui/Cover';
import Icon from '@/components/ui/Icon';
import type { Genre } from '@/providers/types';
import type { Album, Artist, ProviderId } from '@/types/music';
import { usePlayerStore } from '@/store/playerStore';
import { resolveId } from '@/providers/search';
import { toast } from '@/store/toastStore';
import { describeError } from '@/components/ui/ErrorState';

const cardBase = 'group relative block rounded-lg bg-ink-900/60 p-3 transition-colors duration-200 hover:bg-ink-700/70';

export function AlbumCard({ album }: { album: Album }) {
  const year = album.releaseDate?.slice(0, 4);

  const playAlbum = async () => {
    try {
      const { provider, nativeId } = resolveId(album.id);
      const tracks = (await provider.getAlbumTracks?.(nativeId)) ?? [];
      if (tracks.length) usePlayerStore.getState().playTracks(tracks, 0);
      else toast('Dieses Album enthält keine abspielbaren Titel.', 'error');
    } catch (e) {
      toast(describeError(e).text, 'error');
    }
  };

  return (
    <article className={cardBase}>
      <div className="relative">
        <Cover src={album.coverUrl} className="aspect-square w-full shadow-lg shadow-black/40" />
        <button
          type="button"
          onClick={playAlbum}
          aria-label={`Album „${album.name}“ abspielen`}
          className="absolute bottom-2 right-2 z-10 grid size-12 translate-y-2 place-items-center rounded-full bg-ember-500 text-ink-950 opacity-0 shadow-xl transition-all duration-200 hover:scale-105 hover:bg-ember-400 focus-visible:translate-y-0 focus-visible:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
        >
          <Icon name="play" />
        </button>
      </div>
      <h3 className="mt-3 truncate font-semibold">
        <Link to={`/album/${album.id}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-ember-400">
          {album.name}
        </Link>
      </h3>
      <p className="truncate text-sm text-mist-500">
        {album.kind === 'playlist' ? 'Playlist · ' : year ? `${year} · ` : ''}
        {album.artistName}
      </p>
    </article>
  );
}

export function ArtistCard({ artist }: { artist: Artist }) {
  return (
    <Link to={`/artist/${artist.id}`} className={cardBase}>
      <Cover src={artist.imageUrl} className="aspect-square w-full shadow-lg shadow-black/40" rounded="rounded-full" />
      <h3 className="mt-3 truncate font-semibold">{artist.name}</h3>
      <p className="text-sm text-mist-500">Künstler</p>
    </Link>
  );
}

/** Adresse einer Genre-Seite: /genre/<quelle>:<tag> (Tag URL-kodiert, z.B. "Hip-Hop/Rap"). */
export const genrePath = (provider: ProviderId, tag: string) => `/genre/${provider}:${encodeURIComponent(tag)}`;

export function GenreTile({ genre, provider }: { genre: Genre; provider: ProviderId }) {
  return (
    <Link
      to={genrePath(provider, genre.id)}
      className="group relative block aspect-[2/1] overflow-hidden rounded-xl p-3 md:aspect-[16/9] md:p-4 shadow-lg shadow-black/30 transition-transform duration-200 hover:scale-[1.03]"
      style={{ background: `linear-gradient(135deg, ${genre.colors[0]}, ${genre.colors[1]})` }}
    >
      <span className="text-base font-bold text-white drop-shadow md:text-xl">{genre.label}</span>
      <span
        aria-hidden="true"
        className="absolute -bottom-3 -right-3 size-16 rotate-12 rounded-md bg-white/15 transition-transform duration-300 group-hover:rotate-6 md:size-20"
      />
    </Link>
  );
}

/**
 * Regal: am Handy waagrecht wischbar (wie bei Musik-Apps üblich), ab Tablet ein Raster.
 * `wide` = breitere Karten für Videos (16:9).
 */
export function CardRow({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div
      className={`no-scrollbar -mx-4 flex items-start snap-x snap-mandatory gap-1 overflow-x-auto scroll-px-4 px-4 pb-1 md:mx-0 md:grid md:snap-none md:overflow-visible md:px-0 md:pb-0 [&>*]:shrink-0 [&>*]:snap-start md:[&>*]:w-auto ${
        wide
          ? // ab Tablet höchstens zwei Reihen (3 bzw. 4 Spalten)
            '[&>*]:w-60 md:grid-cols-3 md:[&>*:nth-child(n+7)]:hidden xl:grid-cols-4 xl:[&>*:nth-child(n+7)]:block xl:[&>*:nth-child(n+9)]:hidden'
          : '[&>*]:w-40 md:grid-cols-4 md:[&>*:nth-child(n+9)]:hidden lg:grid-cols-5 lg:[&>*:nth-child(n+9)]:block lg:[&>*:nth-child(n+11)]:hidden'
      }`}
    >
      {children}
    </div>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{children}</div>;
}
