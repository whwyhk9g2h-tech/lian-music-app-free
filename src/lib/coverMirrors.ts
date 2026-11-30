/**
 * Ersatz-Adressen für Cover-Bilder. Audius verteilt Bilder über viele unabhängige Server, von denen einzelne
 * zeitweise langsam oder nicht erreichbar sind. Die API nennt pro Bild "mirrors" (andere Hosts mit derselben Datei).
 * Mapper registrieren sie hier, die Cover-Komponente probiert sie der Reihe nach.
 */
const mirrors = new Map<string, string[]>();

/** Ersetzt den Host einer URL durch die Mirror-Hosts und merkt sich die Alternativen. */
export function registerMirrors(url: string | undefined, mirrorHosts: string[] | undefined): void {
  if (!url || !mirrorHosts?.length) return;
  try {
    const u = new URL(url);
    const alts = mirrorHosts
      .map((m) => {
        try {
          const host = new URL(m);
          return `${host.origin}${u.pathname}${u.search}`;
        } catch {
          return null;
        }
      })
      .filter((a): a is string => a !== null && a !== url);
    if (alts.length) mirrors.set(url, [...new Set(alts)]);
    if (mirrors.size > 2000) mirrors.delete(mirrors.keys().next().value!);
  } catch {
    /* ungültige URL ignorieren */
  }
}

/** Alle Kandidaten für ein Bild: zuerst die Original-URL, dann die Mirrors. */
export function coverCandidates(url: string | undefined): string[] {
  if (!url) return [];
  return [url, ...(mirrors.get(url) ?? [])];
}
