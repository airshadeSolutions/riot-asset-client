import { describe, it, expect, vi, beforeEach } from "vitest";
import { DataDragonClient } from "../src/dataDragon";

const fetchMock = global.fetch as unknown as ReturnType<typeof vi.fn>;

const BASE = "https://ddragon.leagueoflegends.com";

const VERSIONS = ["14.10.1", "14.9.1"];
const CHAMPIONS = {
  data: {
    Ahri: {
      key: "103",
      id: "Ahri",
      name: "Ahri",
      image: {
        full: "Ahri.png",
        sprite: "champion0.png",
        group: "champion",
        x: 0,
        y: 0,
        w: 48,
        h: 48,
      },
    },
  },
};
const ITEMS = {
  data: { "1001": { name: "Boots", image: { full: "1001.png" } } },
};
const SPELLS = {
  data: { SummonerFlash: { id: "SummonerFlash", key: "4", name: "Flash" } },
};
const RUNES = [
  {
    id: 8000,
    key: "Precision",
    name: "Precision",
    icon: "perk-images/Styles/7201_Precision.png",
    slots: [
      {
        runes: [
          {
            id: 8005,
            key: "PressTheAttack",
            name: "Press the Attack",
            icon: "perk-images/Styles/Precision/PressTheAttack/PressTheAttack.png",
          },
        ],
      },
    ],
  },
];

function ok(data: unknown): Response {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => data,
  } as unknown as Response;
}

/** Route DDragon URLs to canned payloads. */
function installCdn() {
  fetchMock.mockImplementation((input: URL | string) => {
    const url = String(input);
    if (url.endsWith("/api/versions.json"))
      return Promise.resolve(ok(VERSIONS));
    if (url.endsWith("/champion.json")) return Promise.resolve(ok(CHAMPIONS));
    if (url.endsWith("/item.json")) return Promise.resolve(ok(ITEMS));
    if (url.endsWith("/summoner.json")) return Promise.resolve(ok(SPELLS));
    if (url.endsWith("/runesReforged.json")) return Promise.resolve(ok(RUNES));
    return Promise.resolve({
      ok: false,
      status: 404,
      statusText: "Not Found",
    } as Response);
  });
}

describe("DataDragonClient remote data", () => {
  beforeEach(installCdn);

  it("fetches versions and the latest", async () => {
    const dd = new DataDragonClient();
    expect(await dd.getVersions()).toEqual({ ok: true, data: VERSIONS });
    expect(await dd.getLatestVersion()).toEqual({ ok: true, data: "14.10.1" });
  });

  it("resolves the latest version and language into the champion URL, unwrapping data.data", async () => {
    const dd = new DataDragonClient({ language: "de_DE" });
    const res = await dd.getChampions();
    expect(res).toEqual({ ok: true, data: CHAMPIONS.data });
    expect(String(fetchMock.mock.calls.at(-1)![0])).toBe(
      `${BASE}/cdn/14.10.1/data/de_DE/champion.json`,
    );
  });

  it("uses a pinned version without fetching versions.json", async () => {
    const dd = new DataDragonClient({ version: "14.9.1" });
    await dd.getItems();
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls).toContain(`${BASE}/cdn/14.9.1/data/en_US/item.json`);
    expect(urls.some((u) => u.endsWith("/api/versions.json"))).toBe(false);
  });

  it("surfaces CDN errors as a failure result", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 403,
      statusText: "Forbidden",
    } as Response);
    expect(await new DataDragonClient({ version: "1" }).getRunes()).toEqual({
      ok: false,
      status: 403,
      message: "Forbidden",
    });
  });
});

describe("DataDragonClient after init", () => {
  beforeEach(installCdn);

  it("populates the cache and builds full asset URLs", async () => {
    const dd = new DataDragonClient();
    const res = await dd.init();
    expect(res.ok).toBe(true);
    expect(dd.isInitialized).toBe(true);
    expect(dd.currentVersion).toBe("14.10.1");

    expect(dd.getChampionResumeById(103).id).toBe("Ahri");
    expect(dd.getChampionImageUrl(103)).toBe(
      `${BASE}/cdn/14.10.1/img/champion/Ahri.png`,
    );
    expect(dd.getItemImageUrl(1001)).toBe(
      `${BASE}/cdn/14.10.1/img/item/1001.png`,
    );
    expect(dd.getSummonerSpellImageUrl(4)).toBe(
      `${BASE}/cdn/14.10.1/img/spell/SummonerFlash.png`,
    );
    expect(dd.getProfileIconUrl(29)).toBe(
      `${BASE}/cdn/14.10.1/img/profileicon/29.png`,
    );
    expect(dd.getRuneTreeImageUrl(8000)).toBe(
      `${BASE}/cdn/img/perk-images/Styles/7201_Precision.png`,
    );
    expect(dd.getRuneImageUrl(8000, 8005)).toBe(
      `${BASE}/cdn/img/perk-images/Styles/Precision/PressTheAttack/PressTheAttack.png`,
    );
  });

  it("returns bare paths when includeFullUrl is false", async () => {
    const dd = new DataDragonClient({ includeFullUrl: false });
    await dd.init();
    expect(dd.getItemImageUrl(1001)).toBe("img/item/1001.png");
  });
});

describe("DataDragonClient guards", () => {
  it("throws on synchronous lookups before init", () => {
    const dd = new DataDragonClient({ version: "14.10.1" });
    expect(() => dd.getChampionResumeById(103)).toThrow(/not initialized/);
  });
});
