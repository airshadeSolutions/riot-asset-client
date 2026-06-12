import type {
  ChampionResume,
  DataDragonCache,
  DataDragonConfig,
  ItemAsset,
  RuneAsset,
  SummonerSpellAsset,
} from "./types.js";

export const DDRAGON_BASE = "https://ddragon.leagueoflegends.com";

/** A failed CDN fetch. `status` is 0 for network/timeout errors. */
export interface AssetFailure {
  ok: false;
  status: number;
  message: string;
}

export type AssetResult<T> = { ok: true; data: T } | AssetFailure;

/**
 * Browser-safe Data Dragon client. Fetches champion/item/rune/spell data from
 * the public DDragon CDN and builds asset image URLs. Built on the global
 * `fetch` — no Node dependency, no API key, zero runtime dependencies.
 *
 * Data fetchers never throw — they resolve to an `AssetResult`. The synchronous
 * lookup/image helpers (`getChampionImageUrl`, …) throw if used before `init()`.
 */
export class DataDragonClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private language: string;
  private includeFullUrl: boolean;
  /** Resolved DDragon version; undefined until pinned in config or fetched. */
  private version: string | undefined;
  private initialized = false;
  private cache: DataDragonCache = {
    champions: null,
    items: null,
    runes: null,
    summonerSpells: null,
  };

  constructor(config: DataDragonConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DDRAGON_BASE).replace(/\/$/, "");
    this.timeoutMs = config.timeoutMs ?? 10000;
    this.language = config.language ?? "en_US";
    this.includeFullUrl = config.includeFullUrl ?? true;
    this.version = config.version;
  }

  /** The resolved version, once pinned or fetched. */
  get currentVersion(): string | undefined {
    return this.version;
  }

  get isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Resolve the latest version (unless pinned) and pre-load champions, items,
   * runes and summoner spells into the in-memory cache so the synchronous
   * lookup/image helpers can be used. Returns the first failure encountered.
   */
  async init(): Promise<AssetResult<void>> {
    const ver = await this.ensureVersion();
    if (ver) return ver;

    const [champions, items, runes, summonerSpells] = await Promise.all([
      this.getChampions(),
      this.getItems(),
      this.getRunes(),
      this.getSummonerSpells(),
    ]);

    if (!champions.ok) return champions;
    if (!items.ok) return items;
    if (!runes.ok) return runes;
    if (!summonerSpells.ok) return summonerSpells;

    this.cache = {
      champions: champions.data,
      items: items.data,
      runes: runes.data,
      summonerSpells: summonerSpells.data,
    };
    this.initialized = true;
    return { ok: true, data: undefined };
  }

  // --- Remote data (raw CDN payloads, no validation) ------------------------

  /** All available DDragon versions, newest first. */
  getVersions(): Promise<AssetResult<string[]>> {
    return this.get<string[]>(`${this.baseUrl}/api/versions.json`);
  }

  /** The latest DDragon version string. */
  async getLatestVersion(): Promise<AssetResult<string>> {
    const res = await this.getVersions();
    if (!res.ok) return res;
    const latest = res.data[0];
    if (!latest)
      return {
        ok: false,
        status: 502,
        message: "No DDragon versions available",
      };
    return { ok: true, data: latest };
  }

  /** `champion.json` — summary entries keyed by champion id (e.g. `Ahri`). */
  async getChampions(
    version?: string,
  ): Promise<AssetResult<Record<string, ChampionResume>>> {
    const ver = await this.resolveVersion(version);
    if (typeof ver !== "string") return ver;
    const res = await this.get<{ data: Record<string, ChampionResume> }>(
      `${this.baseUrl}/cdn/${ver}/data/${this.language}/champion.json`,
    );
    return res.ok ? { ok: true, data: res.data.data } : res;
  }

  /** `item.json` — entries keyed by numeric item id. */
  async getItems(
    version?: string,
  ): Promise<AssetResult<Record<string, ItemAsset>>> {
    const ver = await this.resolveVersion(version);
    if (typeof ver !== "string") return ver;
    const res = await this.get<{ data: Record<string, ItemAsset> }>(
      `${this.baseUrl}/cdn/${ver}/data/${this.language}/item.json`,
    );
    return res.ok ? { ok: true, data: res.data.data } : res;
  }

  /** `runesReforged.json` — array of rune trees. */
  async getRunes(version?: string): Promise<AssetResult<RuneAsset[]>> {
    const ver = await this.resolveVersion(version);
    if (typeof ver !== "string") return ver;
    return this.get<RuneAsset[]>(
      `${this.baseUrl}/cdn/${ver}/data/${this.language}/runesReforged.json`,
    );
  }

  /** `summoner.json` — entries keyed by spell id (e.g. `SummonerFlash`). */
  async getSummonerSpells(
    version?: string,
  ): Promise<AssetResult<Record<string, SummonerSpellAsset>>> {
    const ver = await this.resolveVersion(version);
    if (typeof ver !== "string") return ver;
    const res = await this.get<{ data: Record<string, SummonerSpellAsset> }>(
      `${this.baseUrl}/cdn/${ver}/data/${this.language}/summoner.json`,
    );
    return res.ok ? { ok: true, data: res.data.data } : res;
  }

  // --- Synchronous lookups (require init) -----------------------------------

  /** Champion summary by numeric key (the match-v5 `championId`). */
  getChampionResumeById(championId: number): ChampionResume {
    const champions = this.requireCache("champions");
    for (const key in champions) {
      if (champions[key]!.key === championId.toString()) return champions[key]!;
    }
    throw new Error(`Champion with id ${championId} doesn't exist!`);
  }

  /** Item by numeric id. */
  getItemById(itemId: number): ItemAsset {
    const items = this.requireCache("items");
    const item = items[itemId.toString()];
    if (!item) throw new Error(`Item with id ${itemId} doesn't exist!`);
    return item;
  }

  /** Rune tree by id. */
  getRuneTreeById(runeTreeId: number): RuneAsset {
    const runes = this.requireCache("runes");
    const tree = runes.find((r) => r.id === runeTreeId);
    if (!tree)
      throw new Error(`Rune tree with id ${runeTreeId} doesn't exist!`);
    return tree;
  }

  /** Summoner spell by numeric key. */
  getSummonerSpellById(spellId: number): SummonerSpellAsset {
    const spells = this.requireCache("summonerSpells");
    for (const key in spells) {
      if (spells[key]!.key === spellId.toString()) return spells[key]!;
    }
    throw new Error(`Summoner spell with id ${spellId} doesn't exist!`);
  }

  // --- Asset image URLs -----------------------------------------------------

  /** Prefix a CDN asset path with base + version when `includeFullUrl`. */
  getAssetUrl(assetPath: string): string {
    if (!this.includeFullUrl) return assetPath;
    return `${this.baseUrl}/cdn/${this.requireVersion()}/${assetPath}`;
  }

  getChampionImageUrl(championId: number): string {
    return this.getAssetUrl(
      `img/champion/${this.getChampionResumeById(championId).image.full}`,
    );
  }

  getItemImageUrl(itemId: number | string): string {
    return this.getAssetUrl(`img/item/${itemId}.png`);
  }

  getSummonerSpellImageUrl(spellId: number): string {
    return this.getAssetUrl(
      `img/spell/${this.getSummonerSpellById(spellId).id}.png`,
    );
  }

  getProfileIconUrl(iconId: number): string {
    return this.getAssetUrl(`img/profileicon/${iconId}.png`);
  }

  /** Rune tree icons are versionless: `{base}/cdn/img/{icon}`. */
  getRuneTreeImageUrl(runeTreeId: number): string {
    return `${this.baseUrl}/cdn/img/${this.getRuneTreeById(runeTreeId).icon}`;
  }

  getRuneImageUrl(runeTreeId: number, runeId: number): string {
    const tree = this.getRuneTreeById(runeTreeId);
    for (const slot of tree.slots) {
      const rune = slot.runes.find((r) => r.id === runeId);
      if (rune) return `${this.baseUrl}/cdn/img/${rune.icon}`;
    }
    throw new Error(
      `Rune with id ${runeId} not found in rune tree ${runeTreeId}`,
    );
  }

  // --- Config ---------------------------------------------------------------

  updateConfig(config: Partial<DataDragonConfig>): void {
    if (config.language !== undefined) this.language = config.language;
    if (config.includeFullUrl !== undefined)
      this.includeFullUrl = config.includeFullUrl;
    if (config.version !== undefined) this.version = config.version;
  }

  getConfig(): DataDragonConfig {
    return {
      baseUrl: this.baseUrl,
      language: this.language,
      includeFullUrl: this.includeFullUrl,
      timeoutMs: this.timeoutMs,
      ...(this.version !== undefined ? { version: this.version } : {}),
    };
  }

  // --- Internals ------------------------------------------------------------

  private async get<T>(url: string): Promise<AssetResult<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let response: Response;
    try {
      response = await fetch(url, { signal: controller.signal });
    } catch (error) {
      const aborted = error instanceof Error && error.name === "AbortError";
      return {
        ok: false,
        status: 0,
        message: aborted
          ? `Request timed out after ${this.timeoutMs}ms`
          : error instanceof Error
            ? error.message
            : "fetch failed",
      };
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: response.statusText || `HTTP ${response.status}`,
      };
    }

    try {
      return { ok: true, data: (await response.json()) as T };
    } catch {
      return {
        ok: false,
        status: 502,
        message: "Invalid JSON from Data Dragon",
      };
    }
  }

  /** Resolve the latest version into `this.version` unless already known. */
  private async ensureVersion(): Promise<AssetFailure | null> {
    if (this.version) return null;
    const res = await this.getLatestVersion();
    if (!res.ok) return res;
    this.version = res.data;
    return null;
  }

  private async resolveVersion(
    version?: string,
  ): Promise<string | AssetFailure> {
    if (version) return version;
    const failure = await this.ensureVersion();
    return failure ?? this.version!;
  }

  private requireVersion(): string {
    if (!this.version) {
      throw new Error(
        "Data Dragon version unknown — call init() or pin a version in the config first.",
      );
    }
    return this.version;
  }

  private requireCache<K extends keyof DataDragonCache>(
    key: K,
  ): NonNullable<DataDragonCache[K]> {
    const value = this.cache[key];
    if (!value)
      throw new Error(
        "Data Dragon client not initialized — call init() first.",
      );
    return value as NonNullable<DataDragonCache[K]>;
  }
}
