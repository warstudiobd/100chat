import type { SocialLinks } from "@/lib/types";

export function Footer({ brand, social }: { brand: string; social: SocialLinks }) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="links">
          {social.whatsapp && <a href={social.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>}
          {social.facebook && <a href={social.facebook} target="_blank" rel="noreferrer">Facebook</a>}
        </div>
        <p className="disclaimer">
          © {new Date().getFullYear()} {brand}.game — এটি একটি অভ্যন্তরীণ ডেমো প্রোটোটাইপ। দয়া করে বুঝে নিন যে জুয়া খেলা আসক্তিজনক হতে
          পারে। দায়িত্বশীলভাবে খেলুন। 18+।
        </p>
      </div>
    </footer>
  );
}
