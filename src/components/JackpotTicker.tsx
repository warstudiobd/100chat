"use client";

import type { JackpotRecord } from "@/lib/types";

function fmt(n: number) {
  return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

export function JackpotTicker({ records }: { records: JackpotRecord[] }) {
  if (!records.length) return null;
  // duplicate the list so the marquee loops seamlessly
  const items = [...records, ...records];
  return (
    <section className="section">
      <div className="section-title">
        <span className="bar" /> গ্র্যান্ড প্রাইজ রেকর্ড (নমুনা)
      </div>
      <div className="ticker">
        <div className="ticker-track">
          {items.map((r, i) => (
            <span className="ticker-item" key={i}>
              <span className="game">{r.game}</span>
              <span className="player">{r.player}</span>
              <span className="amt">৳ {fmt(r.amount)}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
