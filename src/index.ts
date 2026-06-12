// Browser-safe Data Dragon asset client for Airshade frontends. Fetches
// champion/item/rune/spell data from the public DDragon CDN and builds asset
// image URLs. Built on the global `fetch` — zero runtime dependencies.
export {
  DataDragonClient,
  DDRAGON_BASE,
  type AssetResult,
  type AssetFailure,
} from "./dataDragon.js";

export * from "./types.js";
