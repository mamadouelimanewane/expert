import Link from "next/link";
import { couverture, LIBELLE_ETAT, MODULES, type Etat } from "@/lib/plateforme/couverture";

export const metadata = { title: "Couverture par pays — Cabinet 360" };

const TON: Record<Etat, string> = {
  DISPONIBLE: "bg-emerald-100 text-emerald-900",
  PARTIEL: "bg-amber-100 text-amber-900",
  PARAMETRABLE: "bg-sky-100 text-sky-900",
  PREVU: "bg-slate-100 text-slate-600",
};

// Tableau honnête de ce que Cabinet 360 couvre, pays par pays, calculé à partir des référentiels du logiciel.
export default function CouverturePage() {
  const lignes = couverture();
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 text-slate-900">
      <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Cabinet 360</p>
      <h1 className="mt-1 text-3xl font-bold">Couverture par pays de l&apos;espace OHADA</h1>
      <p className="mt-3 max-w-3xl text-slate-600">Ce tableau est calculé à partir des référentiels présents dans le logiciel et se met à jour à chaque ajout. « Disponible » signifie présent et testé dans Cabinet 360, non certifié par une administration : chaque dossier reste sous la responsabilité de l&apos;expert-comptable du pays. « Paramétrable » signifie que le cabinet saisit lui-même les taux et échéances applicables.</p>
      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="p-3">Pays</th>{MODULES.map((m) => <th key={m.cle} className="p-3">{m.libelle}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {lignes.map((p) => (
              <tr key={p.code}>
                <td className="p-3 font-medium">{p.nom}<span className="block text-xs font-normal text-slate-500">{p.zone}</span></td>
                {MODULES.map((m) => <td key={m.cle} className="p-3"><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${TON[p.etats[m.cle]]}`}>{LIBELLE_ETAT[p.etats[m.cle]]}</span></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-sm text-slate-500">Une correction ou une règle à ajouter pour votre pays ? Écrivez-nous depuis la page <Link href="/" className="text-emerald-700 underline">d&apos;accueil</Link>.</p>
    </main>
  );
}
