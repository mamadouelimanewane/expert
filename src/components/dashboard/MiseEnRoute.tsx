import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { prismaSystem } from "@/lib/prisma";
import { etapesMiseEnRoute } from "@/lib/cabinet/mise-en-route";

// Carte « Mise en route » de la page Aujourd'hui (composant serveur) : disparaît quand toutes les étapes sont faites.
export async function MiseEnRoute({ cabinetId }: { cabinetId: string }) {
  const w = { cabinetId };
  const [cab, utilisateurs, clients, balances, ecritures, lettres, portails, factures] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { raisonSociale: true, nom: true, ninea: true, adresse: true } }),
    prismaSystem.user.count({ where: { ...w, isActive: true } }),
    prismaSystem.client.count({ where: w }),
    prismaSystem.balanceImportee.count({ where: w }),
    prismaSystem.ecritureComptable.count({ where: w }),
    prismaSystem.engagementLetter.count({ where: w }),
    prismaSystem.client.count({ where: { ...w, portalToken: { not: null } } }),
    prismaSystem.invoice.count({ where: w }),
  ]);
  const etapes = etapesMiseEnRoute({ profilComplet: Boolean((cab?.raisonSociale || cab?.nom) && cab?.ninea && cab?.adresse), utilisateurs, clients, balancesOuEcritures: balances + ecritures, lettres, portails, factures });
  const faites = etapes.filter((e) => e.fait).length;
  if (faites === etapes.length) return null;
  const suivante = etapes.find((e) => !e.fait);
  return (
    <section className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Mise en route du cabinet</h2>
        <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">{faites} / {etapes.length} étapes</p>
      </div>
      <div className="mt-2 h-1.5 rounded bg-emerald-100 dark:bg-emerald-900"><div className="h-1.5 rounded bg-emerald-600" style={{ width: `${Math.round((faites / etapes.length) * 100)}%` }} /></div>
      {suivante && <p className="mt-3 text-sm">Étape suivante : <Link href={suivante.href} className="font-semibold text-emerald-800 underline dark:text-emerald-300">{suivante.titre}</Link> <span className="text-slate-500">— {suivante.aide}</span></p>}
      <ol className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
        {etapes.map((e) => (
          <li key={e.cle} className="flex items-center gap-2">
            {e.fait ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4 text-slate-400" />}
            <Link href={e.href} className={e.fait ? "text-slate-500 line-through" : "text-slate-800 hover:underline dark:text-slate-200"}>{e.titre}</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
