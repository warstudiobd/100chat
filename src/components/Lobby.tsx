"use client";

import { useMemo, useState } from "react";
import type { Category, CategoryKey, Game, HeroConfig, JackpotRecord, SocialLinks } from "@/lib/types";
import { CategoryNav } from "./CategoryNav";
import { GameGrid } from "./GameGrid";
import { useAuth } from "./AuthProvider";
import { JackpotTicker } from "./JackpotTicker";

export function Lobby({
  categories,
  games,
  jackpots,
  hero,
  social,
  downloadUrl,
  allLabel,
}: {
  categories: Category[];
  games: Game[];
  jackpots: JackpotRecord[];
  hero: HeroConfig;
  social: SocialLinks;
  downloadUrl: string;
  allLabel: string;
}) {
  const { user } = useAuth();
  const [active, setActive] = useState<CategoryKey | "all">("best");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return games.filter((g) => {
      const catOk = active === "all" ? true : active === "favorite" ? !!user?.favorites.includes(g.id) : g.category === active;
      const searchOk =
        !q ||
        g.nameEn.toLowerCase().includes(q) ||
        g.nameBn.includes(q) ||
        g.provider.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [games, active, search, user]);

  return (
    <>
      <JackpotTicker records={jackpots} />

      <section className="section">
        <div className="section-title">
          <span className="bar" /> গেম লবি
        </div>
        <CategoryNav
          categories={categories}
          active={active}
          onSelect={setActive}
          allLabel={allLabel}
        />
        <div style={{ marginTop: 12 }}>
          <input
            className="search"
            placeholder="গেম খুঁজুন..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <GameGrid games={filtered} />
      </section>

      {downloadUrl && <section className="section"><a className="btn" href={downloadUrl}>ডাউনলোড করুন</a></section>}
    </>
  );
}
