import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variante = "primaire" | "secondaire" | "discret" | "danger";
type Taille = "sm" | "md";

const BASE = "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006b42]/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap";
const VARIANTES: Record<Variante, string> = {
  primaire: "bg-[#006b42] text-white hover:bg-[#005535] shadow-sm",
  secondaire: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
  discret: "text-[#006b42] hover:bg-[#006b42]/10",
  danger: "bg-[#b42318] text-white hover:bg-[#912018] shadow-sm",
};
const TAILLES: Record<Taille, string> = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm" };

export function classesBouton(variante: Variante = "primaire", taille: Taille = "md") {
  return `${BASE} ${VARIANTES[variante]} ${TAILLES[taille]}`;
}

/** Bouton commun de l'application : quatre variantes, deux tailles, le même partout. */
export function Bouton({ variante = "primaire", taille = "md", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; taille?: Taille }) {
  return <button type={p.type ?? "button"} {...p} className={`${classesBouton(variante, taille)} ${className}`} />;
}

/** Lien qui a l'apparence d'un bouton. */
export function LienBouton({ href, variante = "primaire", taille = "md", className = "", children }: { href: string; variante?: Variante; taille?: Taille; className?: string; children: ReactNode }) {
  return <Link href={href} className={`${classesBouton(variante, taille)} ${className}`}>{children}</Link>;
}
