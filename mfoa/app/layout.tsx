import type { Metadata } from "next";
import "./globals.css";
import "./film-banner.css";
import "./week.css";
import "./mobile-money.css";
import "./account.css";

export const metadata: Metadata = {
  title: "Culture Parc Mfoa — Cinéma à Brazzaville et à Pointe-Noire",
  description: "Retrouvez le programme cinéma de Culture Parc Mfoa, choisissez votre séance et réservez vos billets à Brazzaville et à Pointe-Noire.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="fr"><body>{children}</body></html>;
}
