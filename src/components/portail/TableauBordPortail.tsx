"use client";

import { useEffect, useState } from "react";
import { SituationsPortail } from "./SituationsPortail";
import { QuestionsPortail } from "./QuestionsPortail";
import { LoadingState } from "@/components/ui/LoadingState";

type D = { disponible: boolean; exercice?: number; chiffreAffaires?: number; resultat?: number; tresorerie?: number; creancesClients?: number; dettesFournisseurs?: number; echeances?: { libelle: string; date: string; montant: number | null }[]; prevision?: { semaines: { semaine: string; encaissements: number; decaissements: number; solde: number }[]; pointBas: { semaine: string; solde: number }; tension: boolean } };
const f = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;

export function TableauBordPortail({ token, accent }: { token: string; accent: string }) {
  const [d, setD] = useState<D | null>(null);
  useEffect(() => { fetch("/api/portal/tableau-bord", { headers: { "x-portal-token": token } }).then((r) => r.json()).then(setD).catch(() => setD({ disponible: false })); }, [token]);
  if (!d) return <LoadingState />;
  if (!d.disponible) return <div className="space-y-3"><QuestionsPortail token={token} /><SituationsPortail token={token} /><div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 text-sm text-[#475569]">Votre tableau de bord apparaîtra ici dès que votre comptabilité de l&apos;année sera tenue par le cabinet.</div></div>;
  const max = Math.max(1, ...d.prevision!.semaines.map((s) => Math.abs(s.solde)));
  const tuile = "rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3";
  return (
    <div className="space-y-3">
      <QuestionsPortail token={token} />
      <SituationsPortail token={token} />
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {[["Chiffre d'affaires", d.chiffreAffaires!], ["Résultat", d.resultat!], ["Trésorerie", d.tresorerie!], ["Vos clients vous doivent", d.creancesClients!], ["Vous devez aux fournisseurs", d.dettesFournisseurs!]].map(([l, v]) => (
          <div key={l as string} className={tuile}><div className="text-xs text-[#64748B]">{l}</div><div className={`font-bold ${(v as number) < 0 ? "text-[#B91C1C]" : ""}`}>{f(v as number)}</div></div>
        ))}
      </div>
      <div className={tuile}>
        <div className="flex justify-between items-baseline"><h3 className="font-semibold text-sm">Trésorerie prévue sur 13 semaines</h3>{d.prevision!.tension && <span className="text-xs font-semibold text-[#B91C1C]">Tension prévue la semaine du {new Date(d.prevision!.pointBas.semaine).toLocaleDateString("fr-FR")}</span>}</div>
        <svg viewBox="0 0 390 120" className="w-full mt-2" role="img" aria-label="Solde de trésorerie prévu par semaine">
          <line x1="0" x2="390" y1="60" y2="60" stroke="#CBD5E1" />
          {d.prevision!.semaines.map((s, i) => { const h = (Math.abs(s.solde) / max) * 55; return <rect key={s.semaine} x={i * 30 + 3} width="24" y={s.solde >= 0 ? 60 - h : 60} height={Math.max(1, h)} fill={s.solde >= 0 ? accent : "#B91C1C"} rx="2"><title>{`Semaine du ${new Date(s.semaine).toLocaleDateString("fr-FR")} : ${f(s.solde)} (entrées ${f(s.encaissements)}, sorties ${f(s.decaissements)})`}</title></rect>; })}
        </svg>
        <p className="text-xs text-[#64748B]">D&apos;après les factures clients et fournisseurs non réglées et les impôts déclarés. Survolez une barre pour le détail.</p>
      </div>
      {d.echeances!.length > 0 && <div className={tuile}><h3 className="font-semibold text-sm mb-1">Prochaines échéances fiscales et sociales</h3><ul className="text-sm space-y-0.5">{d.echeances!.map((e, i) => <li key={i}>{new Date(e.date).toLocaleDateString("fr-FR")} — {e.libelle}{e.montant ? ` : ${f(e.montant)}` : ""}</li>)}</ul></div>}
      <p className="text-xs text-[#64748B]">Chiffres provisoires de l&apos;exercice {d.exercice}, établis par votre cabinet à partir de votre comptabilité.</p>
    </div>
  );
}
