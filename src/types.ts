/**
 * Lightweight, hand-written Data Dragon types. These are not validated at
 * runtime — the CDN payload is returned as-is. They cover the commonly-read
 * fields and allow extra ones (`[key: string]`) so newer DDragon additions
 * don't break typing.
 */

export interface AssetImage {
  full: string;
  sprite: string;
  group: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Entry from `champion.json` (the summary list, not the full champion file). */
export interface ChampionResume {
  version: string;
  id: string;
  key: string;
  name: string;
  title: string;
  blurb: string;
  info: { attack: number; defense: number; magic: number };
  image: AssetImage;
  tags: string[];
  partype: string;
  stats: Record<string, number>;
  [key: string]: unknown;
}

export interface ItemGold {
  base: number;
  purchasable: boolean;
  total: number;
  sell: number;
}

/** Entry from `item.json`. */
export interface ItemAsset {
  name: string;
  description: string;
  plaintext: string;
  into?: string[];
  image: AssetImage;
  gold: ItemGold;
  tags: string[];
  maps: Record<string, boolean>;
  stats: Record<string, number>;
  [key: string]: unknown;
}

export interface Rune {
  id: number;
  key: string;
  name: string;
  icon: string;
  shortDesc: string;
  longDesc: string;
}

export interface RuneSlot {
  runes: Rune[];
}

/** Entry from `runesReforged.json` (a rune tree). */
export interface RuneAsset {
  id: number;
  key: string;
  name: string;
  icon: string;
  slots: RuneSlot[];
  [key: string]: unknown;
}

/** Entry from `summoner.json`. */
export interface SummonerSpellAsset {
  id: string;
  name: string;
  description: string;
  tooltip: string;
  maxrank: number;
  cooldown: number[];
  cooldownBurn: string;
  cost: number[];
  costBurn: string;
  key: string;
  summonerLevel: number;
  modes: string[];
  costType: string;
  maxammo: string;
  range: number[];
  rangeBurn: string;
  image: AssetImage;
  resource: string;
  [key: string]: unknown;
}

export interface DataDragonConfig {
  /** Pin a specific DDragon version, e.g. `'14.10.1'`. Omit to use the latest. */
  version?: string;
  /** DDragon locale, e.g. `'en_US'`. Defaults to `'en_US'`. */
  language?: string;
  /**
   * When true (the default), asset/image helpers return absolute CDN URLs.
   * Set false to get bare paths you can prefix yourself.
   */
  includeFullUrl?: boolean;
  /** Override the DDragon base URL (custom CDN / tests). */
  baseUrl?: string;
  /** Per-request timeout in ms. Defaults to 10000. */
  timeoutMs?: number;
}

export interface DataDragonCache {
  champions: Record<string, ChampionResume> | null;
  items: Record<string, ItemAsset> | null;
  runes: RuneAsset[] | null;
  summonerSpells: Record<string, SummonerSpellAsset> | null;
}
