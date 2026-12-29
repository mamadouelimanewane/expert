"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, SelecteurClient, Tuile, type ClientCourt } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

type Dossier = { client: string; deposees: number; total: number; points: { gravite: "ATTENTION" | "BLOQUANT" | "INFO"; texte: string }[]; declarations: { id: string; type: string; period: string; status: string; dueDate: string; submittedDate: string | null; reference: string | null; amount: number | null; accuse: boolean }[]; documents: { categorie: string; libelle: string; nombre: number }[] };
const annee = new Date().getUTCFullYear();

export default function ControlePage() {
  const [clients, setClients] = useState<ClientCourt[]>([]);
  const [clientId, setClientId] = useState("");
  const [debut, setDebut] = useState(`${annee - 3}-01-01`);
  const [fin, setFin] = useState(`${annee - 1}-12-31`);
  const [d, setD] = useState<Dossier | null>(null);
  const [charge, setCharge] = useState(false);
  useEffect(() => { appel<{ clients: ClientCourt[] }>("/api/secretariat/controle").then((r) => setClients(r.clients)).catch((e) => toast.error(e.message)); }, []);

  const preparer = async () => {
    if (!clientId) return toast.error("Choisissez le dossier client.");
    setCharge(true);
    try { setD(await appel<Dossier>(`/api/secretariat/controle?${new URLSearchParams({ clientId, debut, fin })}`)); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setCharge(false); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Fiscalité" titre="Préparation d'un contrôle fiscal" description="Un avis de vérification arrive : sur la période visée, Cabinet 360 rassemble les déclarations, les preuves de dépôt et les pièces disponibles, et signale les manques à combler avant la première visite. La défense reste l'affaire de l'expert." actions={<Link href="/fiscalite/controle-defense" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Défense en contrôle</Link>} />
      <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-4 md:items-end print:hidden">
        <SelecteurClient clients={clients} valeur={clientId} onChange={setClientId} />
        <label className="block text-sm font-medium">Du<input type="date" className={champ} value={debut} onChange={(e) => setDebut(e.target.value)} /></label>
        <label className="block text-sm font-medium">Au<input type="date" className={champ} value={fin} onChange={(e) => setFin(e.target.value)} /></label>
        <button onClick={preparer} className="apix-btn rounded-lg px-4 py-2 text-sm">Préparer le dossier</button>
      </div>
      {charge && <LoadingState label="Rassemblement des pièces…" />}
      {d && !charge && (
        <div className="space-y-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{d.client} — {dateFr(debut)} au {dateFr(fin)}</h2><button onClick={() => window.print()} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm print:hidden"><Printer className="h-4 w-4" />Imprimer</button></div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3"><Tuile libelle="Déclarations sur la période" valeur={d.total} /><Tuile libelle="Déposées" valeur={d.deposees} /><Tuile libelle="Points à traiter" valeur={d.points.filter((p) => p.gravite !== "INFO").length} /></div>
          <div className="apix-card space-y-2 p-4">{d.points.map((p, i) => <p key={i} className="flex items-start gap-2 text-sm"><Pastille ton={p.gravite === "BLOQUANT" ? "rouge" : p.gravite === "ATTENTION" ? "ambre" : "vert"}>{p.gravite === "BLOQUANT" ? "Bloquant" : p.gravite === "ATTENTION" ? "Attention" : "Info"}</Pastille>{p.texte}</p>)}</div>
          <div className="apix-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-3">Impôt</th><th className="p-3">Période</th><th className="p-3">Échéance</th><th className="p-3">Dépôt</th><th className="p-3 text-right">Montant</th><th className="p-3">Preuve</th></tr></thead>
              <tbody className="divide-y divide-border">{d.declarations.map((x) => <tr key={x.id}><td className="p-3">{x.type}</td><td className="p-3">{x.period}</td><td className="p-3">{dateFr(x.dueDate)}</td><td className="p-3">{x.submittedDate ? dateFr(x.submittedDate) : <Pastille ton="rouge">non déposée</Pastille>}</td><td className="p-3 text-right tabular-nums">{x.amount ? fcfa(x.amount) : "—"}</td><td className="p-3">{x.accuse ? <Pastille ton="vert">Accusé</Pastille> : x.reference ? `Réf. ${x.reference}` : <Pastille ton="ambre">manquante</Pastille>}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="apix-card p-4"><p className="mb-2 font-semibold">Pièces disponibles dans la GED (période et l&apos;année suivante)</p><ul className="grid gap-1 text-sm sm:grid-cols-2">{d.documents.map((x) => <li key={x.categorie} className="flex justify-between"><span>{x.libelle}</span><span className="tabular-nums text-muted-foreground">{x.nombre}</span></li>)}</ul></div>
        </div>
      )}
    </div>
  );
}
