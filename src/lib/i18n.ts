// Minimal bilingual (Bengali / English) label helpers used across the UI.
// The reference skin is Bengali-first, so category names are shown in Bengali
// with an English subtitle.

export const STRINGS = {
  download: { bn: "ডাউনলোড করুন", en: "Download" },
  allGames: { bn: "সব", en: "All" },
  jackpot: { bn: "গ্র্যান্ড প্রাইজ রেকর্ড", en: "Grand Prize Record" },
  login: { bn: "লগইন", en: "Login" },
  register: { bn: "রেজিস্টার", en: "Register" },
  deposit: { bn: "ডিপোজিট", en: "Deposit" },
  wallet: { bn: "ওয়ালেট", en: "Wallet" },
  searchPlaceholder: { bn: "গেম খুঁজুন...", en: "Search games..." },
  play: { bn: "খেলুন", en: "Play" },
  launching: { bn: "গেম লোড হচ্ছে...", en: "Launching game..." },
  backToLobby: { bn: "লবিতে ফিরে যান", en: "Back to lobby" },
  categoryAll: { bn: "সব", en: "All" },
} as const;

export type Lang = "bn" | "en";

export function pick(s: { bn: string; en: string }, lang: Lang = "bn"): string {
  return s[lang];
}
