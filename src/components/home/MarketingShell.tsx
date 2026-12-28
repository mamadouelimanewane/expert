import Link from "next/link";
import { LienPiege } from "@/components/layout/Filigrane";
import { ArrowRight } from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// En-tête et pied de page des pages publiques (tarifs, programme partenaire),
// dans la charte de l'accueil : Graphite #18181B, Papier chaud #FAF9F7,
// Vert patrimonial #006B3F, Ambre #B45309. Les thèmes clairs de l'appli
// remappent .text-white : couleurs hexadécimales explicites sur fond sombre.
// ─────────────────────────────────────────────────────────────────────────────

const LIENS = [
  { href: "/#modules", label: "Modules" },
  { href: "/#clients", label: "Tous vos clients" },
  { href: "/tarifs", label: "Tarifs" },
  { href: "/partenaires", label: "Cabinets partenaires" },
  { href: "/outils", label: "Les outils" },
  { href: "/securite", label: "Sécurité" },
  { href: "/comptabilite/migration", label: "Migration" },
];

export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#18181B] antialiased flex flex-col">
      <header className="sticky top-0 z-40 bg-[#FFFFFFF2] backdrop-blur border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#006B3F] text-[#FFFFFF] flex items-center justify-center font-bold text-sm">C</div>
            <span className="font-bold text-base tracking-tight text-[#18181B]">
              CABINET<span className="text-[#B45309]">360</span>
            </span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            {LIENS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-[#18181B] transition-colors">
                {l.label}
              </Link>
            ))}
          </nav>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#18181B] hover:bg-stone-800 text-[#FFFFFF] transition-colors"
          >
            Connexion <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <nav className="md:hidden flex gap-5 overflow-x-auto px-5 pb-3 text-sm font-medium text-stone-600" aria-label="Navigation">
          {LIENS.map((l) => (
            <Link key={l.href} href={l.href} className="shrink-0 hover:text-[#18181B]">
              {l.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="flex-1">{children}</main>
      <LienPiege />

      <footer className="bg-[#18181B] text-stone-300 py-8 px-5 sm:px-8 text-xs">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <span>
            <span className="font-semibold text-[#FFFFFF]">CABINET 360</span> · Suite comptable et financière OHADA · Dakar · © {new Date().getFullYear()} Cabinet 360, tous droits réservés. Reproduction et extraction automatisée interdites.
          </span>
          <div className="flex flex-wrap gap-5 font-medium">
            {LIENS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-[#FFFFFF] transition-colors">
                {l.label}
              </Link>
            ))}
            <Link href="/conditions" className="hover:text-[#FFFFFF] transition-colors">Conditions</Link>
            <Link href="/confidentialite" className="hover:text-[#FFFFFF] transition-colors">Confidentialité</Link>
            <Link href="/mentions-legales" className="hover:text-[#FFFFFF] transition-colors">Mentions légales</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
