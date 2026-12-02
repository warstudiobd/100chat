import type { Game } from "@/lib/types";
import { GameCard } from "./GameCard";

export function GameGrid({ games }: { games: Game[] }) {
  if (games.length === 0) {
    return <p style={{ color: "var(--muted)", marginTop: 16 }}>কোনো গেম পাওয়া যায়নি।</p>;
  }
  return (
    <div className="grid">
      {games.map((g) => (
        <GameCard key={g.id} game={g} />
      ))}
    </div>
  );
}
