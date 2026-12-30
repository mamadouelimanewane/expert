"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { appel, champ, SelecteurClient, type ClientCourt } from "@/components/financement/ui";
import { copier } from "@/components/secretariat/ui";
import { texteLettreConseil, TYPES_MISSION_CONSEIL, type Livrable, type ModeHonoraires } from "@/lib/conseil/lettre-conseil";
import { toast } from "@/lib/toast";

export default function LettreConseilPage() {
  const [clients, setClients] = useState<ClientCourt[]>([]);
  const [cabinet, setCabinet] = useState("");
  const [f, setF] = useState({ clientId: "", type: TYPES_MISSION_CONSEIL[0], contexte: "", objectifs: "", mode: "FORFAIT" as ModeHonoraires, forfaitHT: 0, tauxHoraire: 0, heuresEstimees: 0, partResultat: "", exclusions: "" });
  const [livrables, setLivrables] = useState<Livrable[]>([{ libelle: "", date: "" }]);
  const [texte, setTexte] = useState("");
  useEffect(() => { appel<{ clients: ClientCourt[]; cabinet: string }>("/api/conseil/diagnostics").then((r) => { setClients(r.clients); setCabinet(r.cabinet); }).catch(() => {}); }, []);
  const preparer = () => setTexte(texteLettreConseil({ ...f, cabinet, client: clients.find((c) => c.id === f.clientId)?.nom ?? "[[client]]", livrables: livrables.filter((l) => l.libelle.trim()), date: new Date() }));
  const enregistrer = async () => {
    try { const r = await appel<{ reference: string }>("/api/conseil/lettre-mission", { method: "POST", body: JSON.stringify({ clientId: f.clientId, texte, honorairesHT: f.mode === "TEMPS_PASSE" ? f.tauxHoraire * f.heuresEstimees : f.forfaitHT || null }) }); toast.success(`Lettre ${r.reference} enregistrée en brouillon dans les lettres de mission.`); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Lettre de mission de conseil" description="Contexte, objectifs, livrables datés et mode d'honoraires (forfait, temps passé, ou partie liée au résultat là où la déontologie du pays le permet). La lettre s'enregistre en brouillon dans les lettres de mission du cabinet, d'où elle part en signature électronique." actions={<Link href="/lettres-mission" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Lettres de mission</Link>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="apix-card space-y-3 p-5">
          <SelecteurClient clients={clients} valeur={f.clientId} onChange={(clientId) => setF({ ...f, clientId })} />
          <label className="block text-sm font-medium">Type de mission<select className={champ} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES_MISSION_CONSEIL.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="block text-sm font-medium">Contexte<textarea className={champ} rows={3} value={f.contexte} onChange={(e) => setF({ ...f, contexte: e.target.value })} /></label>
          <label className="block text-sm font-medium">Objectifs<textarea className={champ} rows={3} value={f.objectifs} onChange={(e) => setF({ ...f, objectifs: e.target.value })} /></label>
          <div><p className="text-sm font-medium">Livrables</p>{livrables.map((l, i) => <div key={i} className="mt-1 flex gap-2"><input className={champ} value={l.libelle} onChange={(e) => setLivrables(livrables.map((x, j) => (j === i ? { ...x, libelle: e.target.value } : x)))} placeholder="Livrable" /><input type="date" className={`${champ} w-44`} value={l.date} onChange={(e) => setLivrables(livrables.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} /><button onClick={() => setLivrables(livrables.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>)}<button onClick={() => setLivrables([...livrables, { libelle: "", date: "" }])} className="mt-1 inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Livrable</button></div>
          <label className="block text-sm font-medium">Honoraires<select className={champ} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as ModeHonoraires })}><option value="FORFAIT">Forfait</option><option value="TEMPS_PASSE">Temps passé</option><option value="MIXTE_RESULTAT">Fixe et partie liée au résultat</option></select></label>
          {f.mode !== "TEMPS_PASSE" && <label className="block text-sm font-medium">{f.mode === "FORFAIT" ? "Forfait HT" : "Partie fixe HT"}<input type="number" className={champ} value={f.forfaitHT} onChange={(e) => setF({ ...f, forfaitHT: Number(e.target.value) })} /></label>}
          {f.mode === "TEMPS_PASSE" && <div className="grid grid-cols-2 gap-2"><label className="block text-sm font-medium">Taux horaire HT<input type="number" className={champ} value={f.tauxHoraire} onChange={(e) => setF({ ...f, tauxHoraire: Number(e.target.value) })} /></label><label className="block text-sm font-medium">Heures estimées<input type="number" className={champ} value={f.heuresEstimees} onChange={(e) => setF({ ...f, heuresEstimees: Number(e.target.value) })} /></label></div>}
          {f.mode === "MIXTE_RESULTAT" && <><label className="block text-sm font-medium">Partie variable<input className={champ} value={f.partResultat} onChange={(e) => setF({ ...f, partResultat: e.target.value })} placeholder="Ex. 1 % du financement obtenu, plafonné à…" /></label><p className="text-xs text-amber-700 dark:text-amber-300">Vérifiez que le code de déontologie de l&apos;ordre de votre pays admet des honoraires liés au résultat pour ce type de mission.</p></>}
          <label className="block text-sm font-medium">Exclusions (facultatif)<textarea className={champ} rows={2} value={f.exclusions} onChange={(e) => setF({ ...f, exclusions: e.target.value })} /></label>
          <button disabled={!f.clientId} onClick={preparer} className="apix-btn rounded-lg px-4 py-2 text-sm">Préparer la lettre</button>
        </div>
        <div className="space-y-2">
          <textarea className={`${champ} font-serif`} rows={32} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="La lettre apparaîtra ici ; elle reste modifiable." />
          {/\[\[[^\]]+\]\]/.test(texte) && <p className="text-xs text-amber-700 dark:text-amber-300">Complétez les mentions entre [[ ]] avant d&apos;enregistrer.</p>}
          <div className="flex gap-2"><button disabled={!texte} onClick={() => copier(texte)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Copy className="h-4 w-4" />Copier</button><button disabled={!texte || /\[\[[^\]]+\]\]/.test(texte)} onClick={enregistrer} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer en brouillon</button></div>
        </div>
      </div>
    </div>
  );
}
