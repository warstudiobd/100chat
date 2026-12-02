import type { HeroConfig, SocialLinks } from "@/lib/types";

export function Hero({ hero, social }: { hero: HeroConfig; social: SocialLinks }) {
  return (
    <section className="hero">
      <h1>{hero.titleBn}</h1>
      <p>{hero.subtitleBn}</p>
      <div className="hero-cta">
        {hero.downloadUrl && <a className="btn" href={hero.downloadUrl}>ডাউনলোড করুন</a>}
        {social.whatsapp && <a className="btn ghost" href={social.whatsapp} target="_blank" rel="noreferrer">WhatsApp চ্যানেল</a>}
      </div>
    </section>
  );
}
