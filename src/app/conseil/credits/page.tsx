"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Landmark, Plus } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";

type Dossier = { id: string; nom: string; banque: string | null; objet: string; montant: number; statut: string; pays: string; updatedAt: string };
type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
const STATUTS: Record<string, string> = { BROUILLON: "En préparation", PRET: "Prêt à déposer", DEPOSE: "Déposé", ACCORDE: "Accordé", REFUSE: "Refusé" };
const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";

export default function DossiersCreditPage() {
  const router = useRouter();
  const [dossiers, setDossiers] = useState<Dossier[] | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [f, setF] = useState({ pour: "client" as "client" | "porteur", clientId: "", nom: "", email: "", tel: "", activite: "", pays: "SN", objet: "" });

  useEffect(() => {
    fetch("/api/conseil/credits").then((r) => r.json()).then((x) => setDossiers(x.dossiers ?? [])).catch(() => setErreur("Chargement impossible."));
    fetch("/api/clients?limit=200&isActive=true").then((r) => r.json()).then((x) => setClients(x.clients ?? x.data ?? [])).catch(() => undefined);
  }, []);
  const creer = async () => {
    setErreur(null);
    const corps = { objet: f.objet || undefined, ...(f.pour === "client" ? { clientId: f.clientId } : { porteur: { nom: f.nom, email: f.email, telephone: f.tel, activite: f.activite }, pays: f.pays }) };
    const r = await fetch("/api/conseil/credits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setErreur(x.error ?? "Création impossible."); return; }
    router.push(`/conseil/credits/${x.dossier.id}`);
  };
  const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ");

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Dossiers de crédit</h1>
          <p className="page-subtitle">Pour les petites entreprises : activité prouvée par la trésorerie réelle, montant raisonnable à demander, garanties, pièces et documents prêts pour la banque.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/conseil/projets" className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold">Business plans</Link>
          <button onClick={() => setOuvert(!ouvert)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white"><Plus className="h-4 w-4" />Nouveau dossier</button>
        </div>
      </header>
      {erreur && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{erreur}</p>}
      {ouvert && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex gap-4 text-sm">
            <label className="inline-flex items-center gap-2"><input type="radio" checked={f.pour === "client"} onChange={() => setF({ ...f, pour: "client" })} />Client du cabinet (activité tirée de ses comptes ou relevés)</label>
            <label className="inline-flex items-center gap-2"><input type="radio" checked={f.pour === "porteur"} onChange={() => setF({ ...f, pour: "porteur" })} />Entreprise hors clientèle (relevés déposés)</label>
          </div>
          {f.pour === "client" ? (
            <select className={champ} value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}><option value="">Choisir le client…</option>{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-xs font-semibold text-muted-foreground">Nom de l&apos;entreprise ou de l&apos;exploitant<input className={`${champ} mt-1`} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Activité<input className={`${champ} mt-1`} value={f.activite} onChange={(e) => setF({ ...f, activite: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Pays<select className={`${champ} mt-1`} value={f.pays} onChange={(e) => setF({ ...f, pays: e.target.value })}>{[["SN", "Sénégal"], ["CI", "Côte d'Ivoire"], ["BJ", "Bénin"], ["BF", "Burkina Faso"], ["ML", "Mali"], ["NE", "Niger"], ["TG", "Togo"], ["GW", "Guinée-Bissau"]].map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></label>
              <label className="text-xs font-semibold text-muted-foreground">Email<input className={`${champ} mt-1`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Téléphone<input className={`${champ} mt-1`} value={f.tel} onChange={(e) => setF({ ...f, tel: e.target.value })} /></label>
            </div>
          )}
          <label className="block text-xs font-semibold text-muted-foreground">Objet du crédit<input className={`${champ} mt-1`} value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })} placeholder="Ex. : achat d'un four, renouvellement du stock, véhicule de livraison" /></label>
          <button disabled={f.pour === "client" ? !f.clientId : !f.nom} onClick={() => void creer()} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Créer le dossier</button>
        </section>
      )}
      {dossiers === null ? <LoadingState /> : !dossiers.length ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground"><Landmark className="mx-auto mb-2 h-8 w-8" />Aucun dossier de crédit. Créez le premier avec « Nouveau dossier ».</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Entreprise</th><th className="p-3">Objet</th><th className="p-3">Banque</th><th className="p-3 text-right">Montant</th><th className="p-3">Étape</th><th className="p-3">Modifié</th></tr></thead>
          <tbody>{dossiers.map((d) => (
            <tr key={d.id} className="border-t border-border hover:bg-muted/40">
              <td className="p-3 font-semibold"><Link href={`/conseil/credits/${d.id}`} className="hover:underline">{d.nom}</Link></td>
              <td className="p-3">{d.objet || "—"}</td><td className="p-3">{d.banque ?? "—"}</td>
              <td className="p-3 text-right tabular-nums">{d.montant ? Math.round(d.montant).toLocaleString("fr-FR") : "—"}</td>
              <td className="p-3"><span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{STATUTS[d.statut] ?? d.statut}</span></td>
              <td className="p-3 text-muted-foreground">{new Date(d.updatedAt).toLocaleDateString("fr-FR")}</td>
            </tr>))}</tbody>
        </table></div>
      )}
    </main>
  );
}
