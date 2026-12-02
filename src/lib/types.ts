// Domain types for the F111 iGaming clone.
// Prototype shapes (the reference backend contract is unknown); they are the
// single source of truth shared by the API routes and the UI.

export type CategoryKey =
  | "best"
  | "slots"
  | "mini"
  | "sports"
  | "live"
  | "cards"
  | "fishing"
  | "recent"
  | "favorite";

/** A lobby category (tab). `code` is the back-office / skin code. */
export interface Category {
  key: CategoryKey;
  code: string;
  nameBn: string;
  nameEn: string;
  icon: string; // relative asset path under /assets/categories
}

/** A single game in the lobby. */
export interface Game {
  id: string;
  nameBn: string;
  nameEn: string;
  category: CategoryKey;
  provider: string;
  thumbnail?: string; // optional CDN/Drive URL; falls back to a generated tile
  hot?: boolean;
  new?: boolean;
  rtp?: number; // e.g. 96.5
  status: "active" | "maintenance";
  launchedAt: string; // ISO
}

/** A jackpot / "grand prize" win record shown in the lobby ticker. */
export interface JackpotRecord {
  id: string;
  game: string;
  player: string; // masked, e.g. "5***74win"
  amount: number;
  currency: string;
  at: string; // ISO
}

export interface SocialLinks {
  whatsapp: string;
  facebook: string;
}

export interface HeroConfig {
  titleBn: string;
  subtitleBn: string;
  bannerImage?: string;
  downloadUrl: string;
}

/** Aggregated payload for the lobby home screen. */
export interface HomeConfig {
  brand: string;
  hero: HeroConfig;
  social: SocialLinks;
  categories: Category[];
  jackpot: JackpotRecord[];
  featuredGameIds: string[];
}

export interface Wallet {
  balance: number;
  bonus: number;
  currency: string;
}

export interface PublicUser {
  id: string;
  username: string;
  wallet: Wallet;
  favorites: string[];
  createdAt: string;
}

export interface GameListResponse {
  category: CategoryKey | "all";
  page: number;
  pageSize: number;
  total: number;
  items: Game[];
}
