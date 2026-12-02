import Link from "next/link";
import { notFound } from "next/navigation";
import { getGame, GAMES } from "@/lib/data";
import { gradientFor } from "@/lib/colors";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

// Game launch screen. In production this embeds the licensed game-provider
// iframe (Pragmatic / PGSoft / Evolution / etc.) via a signed launch URL.
export default async function GameLaunchPage({ params }: { params: Promise<{ id: string }> }) {
  const game = getGame((await params).id);
  if (!game) notFound();

  return (
    <div className="container">
      <div className="launch">
        <div
          className="card-thumb"
          style={{ background: gradientFor(game.id), width: 120, height: 120, borderRadius: 16, fontSize: 48 }}
        >
          {game.nameEn.charAt(0)}
        </div>
        <h1 style={{ margin: 0 }}>{game.nameBn}</h1>
        <p style={{ color: "var(--muted)", margin: 0 }}>
          {game.provider} · RTP {game.rtp ? `${game.rtp}%` : "—"}
        </p>

        <p style={{ color: "var(--muted)" }}>ডেমো: গেম প্রোভাইডার ইন্টিগ্রেশন এখনো সংযুক্ত নয়।</p>
        <Link className="btn ghost" href="/">← লবিতে ফিরে যান</Link>
      </div>
    </div>
  );
}
