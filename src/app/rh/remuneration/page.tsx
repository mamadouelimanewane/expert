"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { appel, bouton, champ, dateFr, EnteteRH, Message } from "@/components/rh/ui";
import { LoadingState } from "@/components/ui/LoadingState";

type Plan = { id: string; nom: string; type: string; actif: boolean; updatedAt: string };
type Modele = { cle: string; nom: string; type: string; description: string };

export default function RemunerationsPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [modeles, setModeles] = useState<Modele[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [nom, setNom] = useState("");
  useEffect(() => { void appel<{ plans: Plan[]; modeles: Modele[] }>("/api/rh/plans").then((r) => { if (r.ok) { setPlans(r.data.plans); setModeles(r.data.modeles); } else setMsg(r.data.error ?? "Chargement impossible."); }); }, []);
  const creer = async (corps: Record<string, string>) => {
    const r = await appel<{ plan: { id: string } }>("/api/rh/plans", "POST", corps);
    if (r.ok) router.push(`/rh/remuneration/${r.data.plan.id}`); else setMsg(r.data.error ?? "Création impossible.");
  };
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <EnteteRH titre="Rémunérations et émoluments" sousTitre="Primes des collaborateurs et répartition du résultat entre associés : régimes entièrement paramétrables, calculs détaillés et traçables." />
      {msg && <Message texte={msg} type="erreur" />}
      <section className="rounded-2xl border border-border bg-card">
        <h2 className="p-4 pb-2 font-bold">Régimes du cabinet</h2>
        {plans === null ? <LoadingState /> : !plans.length ? <p className="p-4 text-sm text-muted-foreground">Aucun régime. Partez d&apos;un modèle ci-dessous ou d&apos;un régime vierge.</p> : (
          <table className="w-full text-sm"><tbody>{plans.map((p) => (
            <tr key={p.id} className="border-t border-border"><td className="p-3 font-semibold"><Link href={`/rh/remuneration/${p.id}`} className="hover:underline">{p.nom}</Link></td><td className="p-3">{p.type === "PRIMES" ? "Primes" : "Répartition entre associés"}</td><td className="p-3">{p.actif ? "Actif" : "Inactif"}</td><td className="p-3 text-muted-foreground">{dateFr(p.updatedAt)}</td></tr>
          ))}</tbody></table>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="font-bold">Partir d&apos;un modèle</h2>
        <div className="grid gap-3 md:grid-cols-2">{modeles.map((m) => (
          <button key={m.cle} onClick={() => void creer({ modele: m.cle })} className="rounded-2xl border border-border bg-card p-4 text-left hover:border-primary">
            <p className="text-xs font-semibold text-primary">{m.type === "PRIMES" ? "Primes" : "Associés"}</p><p className="font-semibold">{m.nom}</p><p className="mt-1 text-sm text-muted-foreground">{m.description}</p>
          </button>
        ))}</div>
        <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-dashed border-border p-4">
          <label className="text-xs font-semibold text-muted-foreground">Régime vierge<input className={`${champ} mt-1 w-72`} placeholder="Nom du régime" value={nom} onChange={(e) => setNom(e.target.value)} /></label>
          <button className={bouton} onClick={() => void creer({ nom: nom || "Nouveau régime de primes", type: "PRIMES" })}>Primes</button>
          <button className={bouton} onClick={() => void creer({ nom: nom || "Répartition entre associés", type: "REPARTITION_ASSOCIES" })}>Répartition associés</button>
        </div>
      </section>
    </main>
  );
}
