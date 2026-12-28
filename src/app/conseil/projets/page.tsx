"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, FolderKanban } from "lucide-react";
import { LIBELLES_STATUT } from "@/lib/conseil/business-plan-schema";
import { LoadingState } from "@/components/ui/LoadingState";

type Projet = { id: string; nom: string; secteur: string | null; pays: string; statut: keyof typeof LIBELLES_STATUT; pour: string; updatedAt: string };
type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
const PAYS = [["SN", "Sénégal"], ["CI", "Côte d'Ivoire"], ["BJ", "Bénin"], ["BF", "Burkina Faso"], ["ML", "Mali"], ["NE", "Niger"], ["TG", "Togo"], ["GW", "Guinée-Bissau"], ["CM", "Cameroun"], ["GA", "Gabon"], ["CG", "Congo"], ["TD", "Tchad"], ["CF", "Centrafrique"], ["CD", "RD Congo"], ["GN", "Guinée"]];

export default function ProjetsPage() {
  const router = useRouter();
  const [projets, setProjets] = useState<Projet[] | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [f, setF] = useState({ nom: "", pour: "client" as "client" | "porteur", clientId: "", porteurNom: "", porteurEmail: "", porteurTel: "", secteur: "", pays: "", description: "" });
  const [filtre, setFiltre] = useState<string>("ACTIFS");

  useEffect(() => {
    fetch("/api/conseil/projets").then((r) => r.json()).then((x) => setProjets(x.projets ?? [])).catch(() => setErreur("Chargement impossible."));
    fetch("/api/clients?limit=200&isActive=true").then((r) => r.json()).then((x) => setClients(x.clients ?? x.data ?? [])).catch(() => undefined);
  }, []);

  const creer = async () => {
    setErreur(null);
    const corps = { nom: f.nom, secteur: f.secteur || undefined, pays: f.pays || undefined, description: f.description || undefined, ...(f.pour === "client" ? { clientId: f.clientId } : { porteur: { nom: f.porteurNom, email: f.porteurEmail, telephone: f.porteurTel } }) };
    const r = await fetch("/api/conseil/projets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setErreur(x.error ?? "Création impossible."); return; }
    router.push(`/conseil/projets/${x.projet.id}`);
  };
  const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ");
  const visibles = (projets ?? []).filter((p) => filtre === "TOUS" || (filtre === "ACTIFS" ? p.statut !== "ARCHIVE" : p.statut === filtre));

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Études & Business plans</h1>
          <p className="page-subtitle">Projets de création ou de développement d&apos;entreprise : étude de marché, modèle financier prévisionnel, business plan rédigé, dossier de financement.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/conseil/credits" className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold">Dossiers de crédit</Link>
          <button onClick={() => setOuvert(!ouvert)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white"><Plus className="h-4 w-4" />Nouveau projet</button>
        </div>
      </header>
      {erreur && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{erreur}</p>}
      {ouvert && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-bold">Nouveau projet</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Nom du projet<input className={`${champ} mt-1`} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} placeholder="Ex. : boulangerie à Thiès" /></label>
            <label className="text-xs font-semibold text-muted-foreground">Secteur<input className={`${champ} mt-1`} value={f.secteur} onChange={(e) => setF({ ...f, secteur: e.target.value })} /></label>
          </div>
          <div className="flex gap-4 text-sm">
            <label className="inline-flex items-center gap-2"><input type="radio" checked={f.pour === "client"} onChange={() => setF({ ...f, pour: "client" })} />Client du cabinet</label>
            <label className="inline-flex items-center gap-2"><input type="radio" checked={f.pour === "porteur"} onChange={() => setF({ ...f, pour: "porteur" })} />Porteur de projet (pas encore client)</label>
          </div>
          {f.pour === "client" ? (
            <label className="block text-xs font-semibold text-muted-foreground">Client<select className={`${champ} mt-1`} value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}><option value="">Choisir…</option>{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select></label>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              <label className="text-xs font-semibold text-muted-foreground">Nom du porteur<input className={`${champ} mt-1`} value={f.porteurNom} onChange={(e) => setF({ ...f, porteurNom: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Email<input type="email" className={`${champ} mt-1`} value={f.porteurEmail} onChange={(e) => setF({ ...f, porteurEmail: e.target.value })} /></label>
              <label className="text-xs font-semibold text-muted-foreground">Téléphone<input className={`${champ} mt-1`} value={f.porteurTel} onChange={(e) => setF({ ...f, porteurTel: e.target.value })} /></label>
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-xs font-semibold text-muted-foreground">Pays<select className={`${champ} mt-1`} value={f.pays} onChange={(e) => setF({ ...f, pays: e.target.value })}><option value="">{f.pour === "client" ? "Pays du client" : "Sénégal"}</option>{PAYS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></label>
            <label className="text-xs font-semibold text-muted-foreground md:col-span-2">Description courte<input className={`${champ} mt-1`} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
          </div>
          <button disabled={!f.nom || (f.pour === "client" ? !f.clientId : !f.porteurNom)} onClick={() => void creer()} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Créer le projet</button>
        </section>
      )}
      <div className="flex flex-wrap gap-2 text-sm">
        {[["ACTIFS", "En cours"], ...Object.entries(LIBELLES_STATUT), ["TOUS", "Tous"]].map(([k, l]) => <button key={k} onClick={() => setFiltre(k)} className={`rounded-lg px-3 py-1.5 font-semibold ${filtre === k ? "bg-primary text-white" : "border border-border bg-card"}`}>{l}</button>)}
      </div>
      {projets === null ? <LoadingState /> : visibles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground"><FolderKanban className="mx-auto mb-2 h-8 w-8" />Aucun projet. Créez le premier avec « Nouveau projet ».</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Projet</th><th className="p-3">Pour</th><th className="p-3">Secteur</th><th className="p-3">Pays</th><th className="p-3">Étape</th><th className="p-3">Modifié</th></tr></thead>
            <tbody>{visibles.map((p) => (
              <tr key={p.id} className="border-t border-border hover:bg-muted/40">
                <td className="p-3 font-semibold"><Link href={`/conseil/projets/${p.id}`} className="hover:underline">{p.nom}</Link></td>
                <td className="p-3">{p.pour}</td><td className="p-3">{p.secteur ?? "—"}</td><td className="p-3">{p.pays}</td>
                <td className="p-3"><span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{LIBELLES_STATUT[p.statut] ?? p.statut}</span></td>
                <td className="p-3 text-muted-foreground">{new Date(p.updatedAt).toLocaleDateString("fr-FR")}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </main>
  );
}
