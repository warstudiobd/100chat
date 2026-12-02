"use client";

import type { Category, CategoryKey } from "@/lib/types";

export function CategoryNav({
  categories,
  active,
  onSelect,
  allLabel,
}: {
  categories: Category[];
  active: CategoryKey | "all";
  onSelect: (key: CategoryKey | "all") => void;
  allLabel: string;
}) {
  return (
    <div className="tabs">
      <button
        className={`tab ${active === "all" ? "active" : ""}`}
        onClick={() => onSelect("all")}
      >
        {allLabel}
      </button>
      {categories.map((c) => (
        <button
          key={c.key}
          className={`tab ${active === c.key ? "active" : ""}`}
          onClick={() => onSelect(c.key)}
        >
          {c.nameBn}
        </button>
      ))}
    </div>
  );
}
