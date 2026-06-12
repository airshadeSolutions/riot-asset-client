# @airshade/riot-asset-client

A **browser-safe Data Dragon client** for Airshade frontends. It fetches
champion / item / rune / summoner-spell data from the public
[Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) CDN and
builds asset image URLs.

- Built on the global `fetch` — works in the browser and Node ≥ 18.
- **Zero runtime dependencies**, ESM, tree-shakeable (`sideEffects: false`).
- No Riot API key — DDragon is public static content.
- Data fetchers never throw (they return an `AssetResult`); the synchronous
  lookup/image helpers throw if used before `init()`.

This is the asset/static-data counterpart to
[`@airshade/riot-client`](../riot-client) (the live-data gateway transport).

## Usage

```ts
import { DataDragonClient } from '@airshade/riot-asset-client';

const dd = new DataDragonClient(); // latest version, en_US, full URLs
const ready = await dd.init(); // fetch version + preload data into cache
if (!ready.ok) throw new Error(ready.message);

// Synchronous image URLs (after init)
dd.getChampionImageUrl(103); // .../cdn/<ver>/img/champion/Ahri.png
dd.getItemImageUrl(1001); // .../cdn/<ver>/img/item/1001.png
dd.getProfileIconUrl(29); // .../cdn/<ver>/img/profileicon/29.png
dd.getSummonerSpellImageUrl(4); // .../cdn/<ver>/img/spell/SummonerFlash.png
dd.getRuneTreeImageUrl(8000);
dd.getRuneImageUrl(8000, 8005);
```

Or fetch raw data without `init()` (e.g. to populate a store yourself):

```ts
const champs = await dd.getChampions(); // AssetResult<Record<string, ChampionResume>>
if (champs.ok) console.log(Object.keys(champs.data).length);
```

### React sketch

```tsx
const dd = useMemo(() => new DataDragonClient(), []);
useEffect(() => {
  dd.init().then((r) => r.ok && setReady(true));
}, [dd]);
// ready && <img src={dd.getChampionImageUrl(championId)} />
```

## Result shape

```ts
type AssetResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string };
```

`status: 0` is a network error or timeout.

## Config

| Option           | Default                                | Description                                              |
| ---------------- | -------------------------------------- | -------------------------------------------------------- |
| `version`        | latest (fetched)                       | Pin a DDragon version, e.g. `'14.10.1'`.                 |
| `language`       | `'en_US'`                              | DDragon locale.                                          |
| `includeFullUrl` | `true`                                 | `false` → asset helpers return bare paths, not full URLs. |
| `baseUrl`        | `https://ddragon.leagueoflegends.com`  | Override the CDN host.                                   |
| `timeoutMs`      | `10000`                                | Per-request timeout (`status: 0` on abort).             |

## API

- `init()` — resolve version + preload all data.
- `getVersions()`, `getLatestVersion()`
- `getChampions()`, `getItems()`, `getRunes()`, `getSummonerSpells()` (optional `version` arg)
- `getChampionResumeById`, `getItemById`, `getRuneTreeById`, `getSummonerSpellById` (require `init`)
- `getChampionImageUrl`, `getItemImageUrl`, `getSummonerSpellImageUrl`, `getProfileIconUrl`, `getRuneTreeImageUrl`, `getRuneImageUrl`, `getAssetUrl`
- `updateConfig`, `getConfig`, `currentVersion`, `isInitialized`

## Scripts

```sh
npm run build   # tsc -> dist/ (ESM)
npm test        # vitest
```
