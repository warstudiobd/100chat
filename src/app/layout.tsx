import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BRAND, SOCIAL } from "@/lib/data";

export const metadata: Metadata = {
  title: `${BRAND}.game – ডেমো গেম লবি`,
  description:
    "Internal prototype gaming lobby with sample data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body>
        <AuthProvider>
          <Header brand={BRAND} social={SOCIAL} />
          <main>{children}</main>
          <Footer brand={BRAND} social={SOCIAL} />
        </AuthProvider>
      </body>
    </html>
  );
}
