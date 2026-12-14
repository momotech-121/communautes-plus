import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "COMMUNAUTÉS+",
    template: "%s | COMMUNAUTÉS+",
  },
  description:
    "Suivi des communautés technologiques de Lomé partenaires de l'Institut français du Togo.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
