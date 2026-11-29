import type { Station } from './schemas';

/** Lower-cases, strips punctuation and spaces so "M.P. Nagar", "mp nagar" and "एमपी नगर" match. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[\s.\-_,'’()]/g, '');
}

function haystack(s: Station): string[] {
  return [s.name_en.value, s.name_hi.value, s.code.value, ...s.aliases.map((a) => a.name)]
    .filter((x): x is string => !!x)
    .map(normalize);
}

/** Substring match on English name, Hindi name, station code and official aliases. Never fuzzy. */
export function searchStations(stations: Station[], query: string): Station[] {
  const q = normalize(query);
  if (!q) return stations;
  return stations.filter((s) => haystack(s).some((h) => h.includes(q)));
}
