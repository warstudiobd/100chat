"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { gradientFor } from "@/lib/colors";
import type { Game } from "@/lib/types";

export function GameCard({ game }: { game: Game }) {
  const router = useRouter();
  const { token, user, refresh } = useAuth();
  const isFav = user?.favorites.includes(game.id);

  async function toggleFav(e: React.MouseEvent) {
    e.stopPropagation();
    if (!token) {
      window.alert("ফেভারিট করতে লগইন করুন");
      return;
    }
    await fetch("/api/user/favorite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ gameId: game.id }),
    });
    refresh();
  }

  return (
    <div className="card" onClick={() => router.push(`/games/${game.id}`)}>
      {game.hot && <span className="card-badge">HOT</span>}
      {game.new && !game.hot && <span className="card-badge new">NEW</span>}
      <button
        className={`card-fav ${isFav ? "on" : ""}`}
        onClick={toggleFav}
        aria-label="favorite"
      >
        {isFav ? "♥" : "♡"}
      </button>
      <div className="card-thumb" style={{ background: gradientFor(game.id) }}>
        {game.nameEn.charAt(0)}
      </div>
      <div className="card-meta">
        <div className="card-name">{game.nameBn}</div>
        <div className="card-prov">{game.provider}</div>
      </div>
    </div>
  );
}
