// Deterministic gradient generator so each game tile has a stable, distinct
// colour without needing external thumbnail assets.
const PALETTES: [string, string][] = [
  ["#ff3b5c", "#ff8a3d"],
  ["#7b5cff", "#3da5ff"],
  ["#2fd27a", "#13b3c9"],
  ["#ffce4f", "#ff7a3d"],
  ["#ff4f9a", "#9b5cff"],
  ["#3da5ff", "#2fd27a"],
  ["#ff6a3d", "#ffce4f"],
  ["#13c9a5", "#3da5ff"],
];

export function gradientFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const [a, b] = PALETTES[h % PALETTES.length];
  const angle = h % 360;
  return `linear-gradient(${angle}deg, ${a}, ${b})`;
}
