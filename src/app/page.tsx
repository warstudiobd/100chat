import { Hero } from "@/components/Hero";
import { Lobby } from "@/components/Lobby";
import { getHomeConfig, GAMES } from "@/lib/data";

// Home / lobby. Server-rendered from the shared data layer (which the
// /api/web/* routes also use), so it works with zero configuration.
export default function HomePage() {
  const config = getHomeConfig();
  return (
    <div className="container">
      <p className="demo-notice" role="status">ডেমো প্রোটোটাইপ — সব গেম, জ্যাকপট ও ব্যালেন্স নমুনা; আসল অর্থ বা আসল ব্যক্তিগত তথ্য ব্যবহার করবেন না।</p>
      <Hero hero={config.hero} social={config.social} />
      <Lobby
        categories={config.categories}
        games={GAMES}
        jackpots={config.jackpot}
        hero={config.hero}
        social={config.social}
        downloadUrl={config.hero.downloadUrl}
        allLabel="সব"
      />
    </div>
  );
}
