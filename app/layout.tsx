import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Footer from "./_components/Footer";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Kalo",
  description:
    "Kalo turns pantry photos into actionable restock plans powered by AI."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-slate-50`}>
        <div className="relative flex min-h-screen flex-col">
          <header className="border-b border-slate-200/70 bg-white/90 backdrop-blur">
            <div className="container flex items-center justify-between py-4">
              <div className="flex items-center">
                <span className="text-lg font-semibold tracking-tight text-slate-900">Kalo</span>
              </div>
              <a
                href="/capture"
                className="inline-flex items-center rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground shadow transition-shadow hover:shadow-lg"
              >
                Launch capture
              </a>
            </div>
          </header>
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
