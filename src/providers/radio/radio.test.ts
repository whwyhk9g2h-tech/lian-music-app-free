import { describe, expect, it, vi } from 'vitest';
import { createRadioClient } from './client';
import { createRadioProvider, guessCountry } from './index';
import { isPlayableStation, mapStation, mapStations, stationSubtitle, type RBStation } from './mappers';
import { ProviderError } from '../types';

const srf: RBStation = {
  stationuuid: 'be0048b7-70c2-4cc1-85dc-e6d0e00bba83',
  name: ' Radio SRF 3 ',
  url_resolved: 'https://stream.srg-ssr.ch/m/drs3/aacp_32',
  homepage: 'https://www.srf.ch/radio-srf-3',
  favicon: 'https://www.srf.ch/icon.png',
  tags: 'entertainment,pop,rock',
  countrycode: 'CH',
  codec: 'AAC',
  hls: 0,
  lastcheckok: 1,
};

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

describe('Radio-Mapper', () => {
  it('bildet einen Sender als Live-Track ab', () => {
    const t = mapStation(srf);
    expect(t).toMatchObject({
      id: 'radio:be0048b7-70c2-4cc1-85dc-e6d0e00bba83',
      provider: 'radio',
      title: 'Radio SRF 3',
      duration: 0,
      live: true,
      coverUrl: 'https://www.srf.ch/icon.png',
      streamUrl: 'https://stream.srg-ssr.ch/m/drs3/aacp_32',
      sourceUrl: 'https://www.srf.ch/radio-srf-3',
    });
    expect(t.artistName).toBe('Schweiz · Entertainment · Pop');
  });

  it('filtert http-, HLS-, defekte und exotische Streams', () => {
    expect(isPlayableStation(srf)).toBe(true);
    expect(isPlayableStation({ ...srf, url_resolved: 'http://unsicher.example/stream' })).toBe(false);
    expect(isPlayableStation({ ...srf, hls: 1 })).toBe(false);
    expect(isPlayableStation({ ...srf, lastcheckok: 0 })).toBe(false);
    expect(isPlayableStation({ ...srf, codec: 'WMA' })).toBe(false);
    expect(isPlayableStation({ ...srf, codec: '' })).toBe(true);
  });

  it('ignoriert http-Logos (Mixed Content) und entfernt Dubletten', () => {
    expect(mapStation({ ...srf, favicon: 'http://logo.example/x.png' }).coverUrl).toBeUndefined();
    const list = mapStations([
      srf,
      { ...srf, stationuuid: 'dup', url_resolved: 'https://andere.example/192k', name: 'radio srf  3' }, // andere Bitrate, gleicher Name
      { ...srf, stationuuid: 'x', name: 'Anderer Sender' },
    ]);
    expect(list.map((t) => t.id)).toEqual([`radio:${srf.stationuuid}`, 'radio:x']);
  });

  it('Untertitel ohne Land und Tags', () => {
    expect(stationSubtitle({ stationuuid: '1', name: 'X' })).toBe('Radio');
  });
});

describe('Land aus der Browsersprache', () => {
  it.each([
    ['de-CH', 'CH'],
    ['de-AT', 'AT'],
    ['de', 'DE'],
    ['en', 'US'],
    ['fr-FR', 'FR'],
  ])('%s → %s', (locale, code) => {
    expect(guessCountry(locale)).toBe(code);
  });
});

describe('Radio-Client', () => {
  it('weicht bei Netzwerkfehlern oder 5xx auf den nächsten Server aus', async () => {
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(json([srf]));
    const c = createRadioClient({ fetchFn, servers: ['a.example', 'b.example', 'c.example'] });
    const data = await c.get<RBStation[]>('stations/search', { name: 'srf' });
    expect(data).toHaveLength(1);
    expect(fetchFn.mock.calls.map((call) => new URL(call[0]).host)).toEqual(['a.example', 'b.example', 'c.example']);
  });

  it('meldet offline, wenn kein Server erreichbar ist', async () => {
    const c = createRadioClient({ fetchFn: vi.fn().mockRejectedValue(new TypeError('x')), servers: ['a.example'] });
    const err = (await c.get('stations/search').catch((e) => e)) as ProviderError;
    expect(err.kind).toBe('offline');
  });

  it('429 → rate-limit', async () => {
    const c = createRadioClient({ fetchFn: vi.fn().mockResolvedValue(new Response('', { status: 429 })), servers: ['a.example'] });
    expect(((await c.get('x').catch((e) => e)) as ProviderError).kind).toBe('rate-limit');
  });
});

describe('Radio-Provider', () => {
  it('sucht nach Name, Land und Genre, sortiert nach Beliebtheit', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json([srf]));
    const p = createRadioProvider({ fetchFn, servers: ['a.example'] });
    const res = await p.searchStations({ name: 'srf', countrycode: 'CH', tag: 'pop', limit: 10 });
    expect(res[0].title).toBe('Radio SRF 3');
    const url = new URL(fetchFn.mock.calls[0][0]);
    expect(url.pathname).toBe('/json/stations/search');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ name: 'srf', countrycode: 'CH', tag: 'pop', order: 'clickcount', reverse: 'true', hidebroken: 'true' });
  });

  it('holt beim Abspielen die aktuelle URL über /json/url (zählt den Klick)', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({ ok: true, url: 'https://neu.example/stream' }));
    const p = createRadioProvider({ fetchFn, servers: ['a.example'] });
    expect(await p.resolveStreamUrl(mapStation(srf))).toBe('https://neu.example/stream');
    expect(new URL(fetchFn.mock.calls[0][0]).pathname).toBe(`/json/url/${srf.stationuuid}`);
  });

  it('nutzt die gespeicherte URL, wenn das Verzeichnis nicht erreichbar ist', async () => {
    const p = createRadioProvider({ fetchFn: vi.fn().mockRejectedValue(new TypeError('x')), servers: ['a.example'] });
    expect(await p.resolveStreamUrl(mapStation(srf))).toBe(srf.url_resolved);
  });

  it('lehnt http-Streams beim Abspielen verständlich ab', async () => {
    const p = createRadioProvider({ fetchFn: vi.fn().mockResolvedValue(json({ ok: true, url: 'http://alt.example/s' })), servers: ['a.example'] });
    const err = (await p.resolveStreamUrl(mapStation(srf)).catch((e) => e)) as ProviderError;
    expect(err.kind).toBe('not-found');
    expect(err.message).toContain('unverschlüsselt');
  });
});
