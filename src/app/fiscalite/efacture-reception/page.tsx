"use client";

import { useEffect, useState } from "react";
import { FileInput, Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Réception de factures électroniques (UBL 2.1) : la facture structurée se lit
// sans saisie ni OCR et devient une écriture en brouillon, à valider.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Lue = { avoir: boolean; numero: string; date: string; ht: number; tva: number; ttc: number; devise: string; fournisseur: { nom: string; ninea: string }; client: { nom: string; ninea: string } };
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");

export default function ReceptionEfacturePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [sens, setSens] = useState("achat");
  const [compte, setCompte] = useState("604000");
  const [fichiers, setFichiers] = useState<{ nom: string; xml: string; lue?: Lue; erreur?: string; faite?: boolean }[]>([]);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, []);

  const appel = async (xml: string, creer: boolean) => {
    const r = await fetch("/api/efacture/reception", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, xml, sens, compteCharge: compte, creer }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Échec.");
    return d;
  };

  const choisir = async (liste: FileList | null) => {
    if (!liste) return;
    const res: typeof fichiers = [];
    for (const fic of Array.from(liste).slice(0, 50)) {
      const xml = await fic.text();
      try { res.push({ nom: fic.name, xml, lue: (await appel(xml, false)).facture }); } catch (e) { res.push({ nom: fic.name, xml, erreur: e instanceof Error ? e.message : "Illisible" }); }
    }
    setFichiers(res);
  };

  const enregistrer = async () => {
    setOccupe(true);
    let n = 0;
    const res = [...fichiers];
    for (const x of res) {
      if (!x.lue || x.faite) continue;
      try { await appel(x.xml, true); x.faite = true; n++; } catch (e) { x.erreur = e instanceof Error ? e.message : "Erreur"; }
    }
    setFichiers(res); setOccupe(false);
    if (n) toast.success(`${n} facture(s) enregistrée(s) en brouillon`);
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><FileInput className="h-6 w-6" /> Réception de factures électroniques</h1>
        <p className="page-subtitle">Déposez les factures structurées (XML UBL 2.1) reçues ou émises par le client : elles sont lues sans saisie et deviennent des écritures en brouillon.</p>
      </div>
      <div className="apix-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">Dossier<br />
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 min-w-[220px] rounded-lg border bg-background px-3 py-2">{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select>
        </label>
        <label className="text-sm">Sens<br />
          <select value={sens} onChange={(e) => setSens(e.target.value)} className="mt-1 rounded-lg border bg-background px-3 py-2"><option value="achat">Factures fournisseurs</option><option value="vente">Factures de vente</option></select>
        </label>
        {sens === "achat" && <label className="text-sm">Compte de charge<br /><input value={compte} onChange={(e) => setCompte(e.target.value.replace(/\D/g, ""))} className="mt-1 w-28 rounded-lg border bg-background px-3 py-2" /></label>}
        <label className="cursor-pointer rounded-lg border px-4 py-2 text-sm">Choisir des fichiers XML<input type="file" accept=".xml" multiple className="hidden" onChange={(e) => choisir(e.target.files)} /></label>
        {fichiers.some((x) => x.lue && !x.faite) && <button onClick={enregistrer} disabled={occupe} className="apix-btn-primary flex items-center gap-2">{occupe && <Loader2 className="h-4 w-4 animate-spin" />}Enregistrer en brouillon</button>}
      </div>
      {fichiers.length > 0 && (
        <div className="apix-card overflow-x-auto p-4">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th>Fichier</th><th>N°</th><th>Date</th><th>Tiers</th><th className="text-right">HT</th><th className="text-right">TVA</th><th className="text-right">TTC</th><th>État</th></tr></thead>
            <tbody>
              {fichiers.map((x) => (
                <tr key={x.nom} className="border-t">
                  <td className="py-2">{x.nom}</td>
                  <td>{x.lue?.avoir ? "Avoir " : ""}{x.lue?.numero ?? "—"}</td><td>{x.lue?.date ?? "—"}</td>
                  <td>{x.lue ? (sens === "vente" ? x.lue.client.nom : `${x.lue.fournisseur.nom}${x.lue.fournisseur.ninea ? ` (${x.lue.fournisseur.ninea})` : ""}`) : "—"}</td>
                  <td className="text-right">{x.lue ? f(x.lue.ht) : ""}</td><td className="text-right">{x.lue ? f(x.lue.tva) : ""}</td><td className="text-right font-medium">{x.lue ? f(x.lue.ttc) : ""}</td>
                  <td className="text-xs">{x.faite ? <span className="text-emerald-600">Enregistrée</span> : x.erreur ? <span className="text-rose-600">{x.erreur}</span> : "Prête"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
