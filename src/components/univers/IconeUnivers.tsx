import { Bot, Briefcase, Building2, Calculator, FileSpreadsheet, Gauge, Receipt, Settings, ShieldCheck, Smartphone, TrendingUp, Users, type LucideIcon } from "lucide-react";

const ICONES: Record<string, LucideIcon> = { Bot, Briefcase, Building2, Calculator, FileSpreadsheet, Gauge, Receipt, Settings, ShieldCheck, Smartphone, TrendingUp, Users };

export function IconeUnivers({ nom, couleur, taille = 22 }: { nom: string; couleur: string; taille?: number }) {
  const Icone = ICONES[nom] ?? Calculator;
  return (
    <span className="grid shrink-0 place-items-center rounded-xl" style={{ background: `${couleur}1a`, color: couleur, width: taille + 18, height: taille + 18 }} aria-hidden="true">
      <Icone size={taille} />
    </span>
  );
}
