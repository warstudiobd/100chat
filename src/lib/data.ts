import type {
  Category,
  CategoryKey,
  Game,
  HomeConfig,
  JackpotRecord,
} from "./types";

// ─────────────────────────────────────────────────────────────
// Seed data. In production these come from Supabase (see supabase/schema.sql).
// Keeping a rich seed lets the app run with zero configuration.
// ─────────────────────────────────────────────────────────────

export const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME || "F111";

export const SOCIAL = {
  whatsapp:
    process.env.NEXT_PUBLIC_WHATSAPP_URL ||
    "",
  facebook:
    process.env.NEXT_PUBLIC_FACEBOOK_URL ||
    "",
};

export const DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_DOWNLOAD_URL ||
  "";

export const CATEGORIES: Category[] = [
  { key: "best", code: "rm", nameBn: "সেরা", nameEn: "Best", icon: "rm" },
  { key: "slots", code: "dz", nameBn: "স্লট", nameEn: "Slots", icon: "dz" },
  { key: "mini", code: "qkl", nameBn: "মিনি গেমস", nameEn: "Mini Games", icon: "qkl" },
  { key: "sports", code: "ty", nameBn: "খেলাধুলা", nameEn: "Sports", icon: "ty" },
  { key: "live", code: "zr", nameBn: "লাইভ", nameEn: "Live", icon: "zr" },
  { key: "cards", code: "qp", nameBn: "তাস", nameEn: "Cards", icon: "qp" },
  { key: "fishing", code: "fish", nameBn: "মাছ ধরা", nameEn: "Fishing", icon: "fish" },
  { key: "recent", code: "recent", nameBn: "সাম্প্রতিক", nameEn: "Recent", icon: "recent" },
  { key: "favorite", code: "fav", nameBn: "প্রিয়", nameEn: "Favorite", icon: "fav" },
];

const now = Date.now();
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString();

export const GAMES: Game[] = [
  // ── Best / featured ──
  { id: "flyx", nameBn: "ফ্লাইএক্স", nameEn: "FlyX", category: "best", provider: "Pragmatic", hot: true, rtp: 96.5, status: "active", launchedAt: daysAgo(2) },
  { id: "super-s", nameBn: "সুপার এস", nameEn: "Super S", category: "best", provider: "PGSoft", hot: true, rtp: 97.1, status: "active", launchedAt: daysAgo(3) },
  { id: "super-s-2", nameBn: "সুপার এস দ্বিতীয়", nameEn: "Super S II", category: "best", provider: "PGSoft", rtp: 96.8, status: "active", launchedAt: daysAgo(4) },
  { id: "magic-s-wild-lock", nameBn: "ম্যাজিক এস ওয়াইল্ড লক", nameEn: "Magic S Wild Lock", category: "best", provider: "PGSoft", new: true, rtp: 96.2, status: "active", launchedAt: daysAgo(1) },
  { id: "wild-bounty-showdown", nameBn: "ওয়াইল্ড বাউন্টি শোডাউন", nameEn: "Wild Bounty Showdown", category: "best", provider: "Pragmatic", hot: true, rtp: 96.0, status: "active", launchedAt: daysAgo(5) },
  { id: "super-s-deluxe", nameBn: "সুপার এস ডিলাক্স", nameEn: "Super S Deluxe", category: "best", provider: "PGSoft", rtp: 96.4, status: "active", launchedAt: daysAgo(6) },
  { id: "fortune-garuda-500", nameBn: "ফরচুন গরুড়া ৫০০", nameEn: "Fortune Garuda 500", category: "best", provider: "Pragmatic", hot: true, rtp: 95.5, status: "active", launchedAt: daysAgo(7) },
  { id: "boxing-king", nameBn: "বক্সিং কিং", nameEn: "Boxing King", category: "best", provider: "SpadeGaming", rtp: 96.9, status: "active", launchedAt: daysAgo(8) },
  { id: "circus-joker-4096", nameBn: "সার্কাস জোকার ৪০৯৬", nameEn: "Circus Joker 4096", category: "best", provider: "Playstar", new: true, rtp: 97.0, status: "active", launchedAt: daysAgo(1) },
  { id: "super-elements", nameBn: "সুপার এলিমেন্টস", nameEn: "Super Elements", category: "best", provider: "PGSoft", rtp: 96.6, status: "active", launchedAt: daysAgo(2) },

  // ── Slots ──
  { id: "bounty-express", nameBn: "বাউন্টি এক্সপ্রেস", nameEn: "Bounty Express", category: "slots", provider: "Pragmatic", hot: true, rtp: 96.1, status: "active", launchedAt: daysAgo(10) },
  { id: "pharaoh-power-x1000", nameBn: "ফারাওয়ের শক্তি x1000", nameEn: "Pharaoh's Power x1000", category: "slots", provider: "Pragmatic", hot: true, rtp: 95.8, status: "active", launchedAt: daysAgo(11) },
  { id: "super-fruit-slots", nameBn: "সুপার ফলের স্লট", nameEn: "Super Fruit Slots", category: "slots", provider: "Playstar", rtp: 96.3, status: "active", launchedAt: daysAgo(12) },
  { id: "alibaba-cave", nameBn: "Alibaba's Cave of Fortune", nameEn: "Alibaba's Cave of Fortune", category: "slots", provider: "SpadeGaming", new: true, rtp: 96.7, status: "active", launchedAt: daysAgo(2) },
  { id: "lucky-coin", nameBn: "লাকি কয়েন", nameEn: "Lucky Coin", category: "slots", provider: "PGSoft", rtp: 96.0, status: "active", launchedAt: daysAgo(13) },
  { id: "dragon-riches", nameBn: "ড্রাগন রিচেস", nameEn: "Dragon Riches", category: "slots", provider: "Pragmatic", rtp: 95.9, status: "active", launchedAt: daysAgo(14) },

  // ── Mini games ──
  { id: "mini-crash", nameBn: "ক্রাশ", nameEn: "Crash", category: "mini", provider: "InHouse", hot: true, status: "active", launchedAt: daysAgo(3) },
  { id: "mini-dice", nameBn: "ডাইস", nameEn: "Dice", category: "mini", provider: "InHouse", status: "active", launchedAt: daysAgo(4) },
  { id: "mini-plinko", nameBn: "প্লিংকো", nameEn: "Plinko", category: "mini", provider: "InHouse", new: true, status: "active", launchedAt: daysAgo(1) },

  // ── Sports ──
  { id: "sports-football", nameBn: "ফুটবল", nameEn: "Football", category: "sports", provider: "SABA", status: "active", launchedAt: daysAgo(5) },
  { id: "sports-cricket", nameBn: "ক্রিকেট", nameEn: "Cricket", category: "sports", provider: "SABA", hot: true, status: "active", launchedAt: daysAgo(2) },

  // ── Live ──
  { id: "live-roulette", nameBn: "লাইভ রুলেট", nameEn: "Live Roulette", category: "live", provider: "Evolution", status: "active", launchedAt: daysAgo(6) },
  { id: "live-baccarat", nameBn: "লাইভ ব্যাকারাত", nameEn: "Live Baccarat", category: "live", provider: "Evolution", hot: true, status: "active", launchedAt: daysAgo(6) },

  // ── Cards ──
  { id: "cards-andar-bahar", nameBn: "আন্দার বাহার", nameEn: "Andar Bahar", category: "cards", provider: "InHouse", status: "active", launchedAt: daysAgo(7) },
  { id: "cards-teen-patti", nameBn: "টিন পাট্টি", nameEn: "Teen Patti", category: "cards", provider: "InHouse", hot: true, status: "active", launchedAt: daysAgo(3) },

  // ── Fishing ──
  { id: "fishing-arcade", nameBn: "মাছ ধরা আর্কেড", nameEn: "Fishing Arcade", category: "fishing", provider: "Pragmatic", status: "active", launchedAt: daysAgo(8) },
  { id: "fishing-war", nameBn: "মাছ ধরা যুদ্ধ", nameEn: "Fishing War", category: "fishing", provider: "Pragmatic", new: true, status: "active", launchedAt: daysAgo(1) },
];

export const JACKPOTS: JackpotRecord[] = [
  { id: "j1", game: "Bounty Express", player: "5***74win", amount: 95605.1, currency: "BDT", at: daysAgo(0.1) },
  { id: "j2", game: "Pharaoh's Power x1000", player: "1***10win", amount: 148064.7, currency: "BDT", at: daysAgo(0.2) },
  { id: "j3", game: "Fortune Garuda 500 Jackpot", player: "1***34win", amount: 26826.4, currency: "BDT", at: daysAgo(0.3) },
  { id: "j4", game: "Super Fruit Slots", player: "6***66win", amount: 113125.5, currency: "BDT", at: daysAgo(0.4) },
  { id: "j5", game: "Alibaba's Cave of Fortune", player: "2***82win", amount: 93158.8, currency: "BDT", at: daysAgo(0.5) },
  { id: "j6", game: "Bounty Express", player: "2***98win", amount: 34013.8, currency: "BDT", at: daysAgo(0.6) },
];

export const FEATURED_GAME_IDS = [
  "flyx",
  "super-s",
  "wild-bounty-showdown",
  "fortune-garuda-500",
  "bounty-express",
  "pharaoh-power-x1000",
];

// ─────────────────────────────────────────────────────────────
// Data-access helpers (used by both the UI and the API routes).
// ─────────────────────────────────────────────────────────────

export function getCategories(): Category[] {
  return CATEGORIES;
}

export function getHomeConfig(): HomeConfig {
  return {
    brand: BRAND,
    hero: {
      titleBn: `${BRAND}.game – ডেমো গেম লবি`,
      subtitleBn:
        "নমুনা গেম ক্যাটালগ এবং প্রোটোটাইপ ইন্টারফেস। কোনো আসল গেম বা অর্থ লেনদেন উপলব্ধ নয়।",
      downloadUrl: DOWNLOAD_URL,
    },
    social: SOCIAL,
    categories: CATEGORIES,
    jackpot: JACKPOTS,
    featuredGameIds: FEATURED_GAME_IDS,
  };
}

export function listGames(opts: {
  category?: CategoryKey | "all" | string;
  search?: string;
  page?: number;
  pageSize?: number;
}): {
  category: CategoryKey | "all";
  page: number;
  pageSize: number;
  total: number;
  items: Game[];
} {
  const category = (opts.category as CategoryKey | "all") || "all";
  const search = (opts.search || "").trim().toLowerCase();
  const page = Math.max(1, Number(opts.page) || 1);
  const pageSize = Math.min(60, Math.max(1, Number(opts.pageSize) || 20));

  let items = GAMES;
  if (category !== "all") {
    // "favorite"/"recent" are client-side concepts in this seed; treat as all.
    items = items.filter((g) => g.category === category);
  }
  if (search) {
    items = items.filter(
      (g) =>
        g.nameEn.toLowerCase().includes(search) ||
        g.nameBn.includes(search) ||
        g.provider.toLowerCase().includes(search)
    );
  }

  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    category,
    page,
    pageSize,
    total,
    items: items.slice(start, start + pageSize),
  };
}

export function getGame(id: string): Game | undefined {
  return GAMES.find((g) => g.id === id);
}

export function getJackpots(): JackpotRecord[] {
  return JACKPOTS;
}

export function categoryByKey(key: string): Category | undefined {
  return CATEGORIES.find((c) => c.key === key);
}
