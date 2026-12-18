import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simulateur PLC — S7-1200",
  description: "Simulateur web d'automates programmables : câblage 2D, programme LADDER et exemples prêts à l'emploi.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
