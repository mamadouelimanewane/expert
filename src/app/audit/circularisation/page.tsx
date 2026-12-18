"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, MailCheck, Plus, RotateCw, Send, Trash2, X } from "lucide-react";
import { toast } from "@/lib/toast";

// Circularisation électronique (ISA 505) : les banques, clients, fournisseurs et
// avocats de l'entité auditée reçoivent un lien personnel, répondent en ligne
// (solde confirmé ou différent, relevé joint) et la réponse arrive directement
// au cabinet. Relances automatiques tous les 7 jours, 3 fois au plus.

type Client = { id: string; nom: string };
type Demande = {
  id: string; clientId: string; type: string; tiersNom: string; tiersEmail: string; compte: string | null; soldeAttendu: number | null; dateArrete: string;
  statut: string; envoyeeAt: string | null; relances: number; reponseAt: string | null; soldeConfirme: number | null; commentaire: string | null;
  reponseNom: string | null; reponseFonction: string | null; documentId: string | null; empreinteReponse: string | null;
};
type Ligne = { type: string; tiersNom: string; tiersEmail: string; compte: string; soldeAttendu: string };

const TYPES: Record<string, [string, string]> = { BANQUE: ["Banque", "521"], CLIENT: ["Client", "411"], FOURNISSEUR: ["Fournisseur", "401"], AVOCAT: ["Avocat", ""], AUTRE: ["Autre", ""] };
const ETATS: Record<string, [string, string]> = {
  A_ENVOYER: ["À envoyer", "bg-slate-100 text-[#475569]"], ENVOYEE: ["En attente", "bg-amber-100 text-[#92400E]"],
  CONFIRMEE: ["Confirmé", "bg-emerald-100 text-[#065F46]"], ECART: ["Écart", "bg-red-100 text-[#991B1B]"], ANNULEE: ["Annulée", "bg-slate-100 text-[#475569]"],
};
const fcfa = (n: number | null) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));
const vide = (): Ligne => ({ type: "BANQUE", tiersNom: "", tiersEmail: "", compte: "521", soldeAttendu: "" });

export default function CircularisationPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [dateArrete, setDateArrete] = useState(`${new Date().getFullYear() - 1}-12-31`);
  const [message, setMessage] = useState("");
  const [lignes, setLignes] = useState<Ligne[]>([vide()]);
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [emailOk, setEmailOk] = useState(true);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=300&isActive=true").then((r) => r.json())
      .then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {});
  }, []);
  const charger = useCallback(async () => {
    const r = await fetch(`/api/audit/confirmations${clientId ? `?clientId=${clientId}` : ""}`); const d = await r.json();
    if (r.ok) { setDemandes(d.demandes); setEmailOk(d.emailConfigure); }
  }, [clientId]);
  useEffect(() => { charger(); }, [charger]);

  const creer = async (envoyer: boolean) => {
    if (!clientId) { toast.warning("Choisissez le dossier audité."); return; }
    const tiers = lignes.filter((l) => l.tiersNom && l.tiersEmail).map((l) => ({
      type: l.type, tiersNom: l.tiersNom, tiersEmail: l.tiersEmail, compte: l.compte || undefined,
      soldeAttendu: l.soldeAttendu === "" ? null : Number(l.soldeAttendu.replace(/\s/g, "").replace(",", ".")),
    }));
    if (!tiers.length) { toast.warning("Ajoutez au moins un tiers (nom et e-mail)."); return; }
    setOccupe(true);
    try {
      const r = await fetch("/api/audit/confirmations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, dateArrete, message: message || undefined, envoyer, tiers }) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error || "Création impossible."); return; }
      toast.success(envoyer ? `${d.envoyees} demande(s) envoyée(s)${d.erreurs?.length ? `, échec pour : ${d.erreurs.join(", ")}` : ""}.` : `${d.creees} demande(s) enregistrée(s).`);
      setLignes([vide()]); charger();
    } finally { setOccupe(false); }
  };
  const agir = async (id: string, action: "envoyer" | "relancer" | "annuler") => {
    const r = await fetch("/api/audit/confirmations", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    const d = await r.json(); if (!r.ok) toast.error(d.error); else { toast.success("Fait."); charger(); }
  };

  const stats = useMemo(() => {
    const actives = demandes.filter((d) => d.statut !== "ANNULEE");
    const repondues = actives.filter((d) => d.statut === "CONFIRMEE" || d.statut === "ECART");
    return { total: actives.length, repondues: repondues.length, ecarts: actives.filter((d) => d.statut === "ECART").length, taux: actives.length ? Math.round((repondues.length / actives.length) * 100) : 0 };
  }, [demandes]);
  const nomClient = (id: string) => clients.find((c) => c.id === id)?.nom ?? "";
  const champ = "rounded-lg border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="page-title flex items-center gap-2"><MailCheck /> Confirmations externes (ISA 505)</h1>
        <p className="page-subtitle">Envoyez les demandes de confirmation aux banques, clients, fournisseurs et avocats : chaque tiers répond en ligne sur un lien personnel, joint son relevé, et sa réponse arrive directement au cabinet, scellée. Relance automatique tous les 7 jours, trois fois au plus.</p>
      </div>
      {!emailOk && <p className="rounded-lg bg-amber-50 p-3 text-sm text-[#92400E]">L&apos;envoi d&apos;e-mails n&apos;est pas configuré (SMTP) : les demandes peuvent être préparées mais pas envoyées.</p>}

      <div className="apix-card p-5 space-y-3">
        <div className="flex flex-wrap gap-3">
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={`${champ} min-w-64`}><option value="">Entité auditée…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
          <label className="flex items-center gap-2 text-sm">Date d&apos;arrêté <input type="date" value={dateArrete} onChange={(e) => setDateArrete(e.target.value)} className={champ} /></label>
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th>Type</th><th>Tiers</th><th>E-mail</th><th>Compte</th><th>Solde attendu</th><th></th></tr></thead>
          <tbody>{lignes.map((l, i) => (
            <tr key={i}>
              <td className="py-1 pr-1"><select value={l.type} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, type: e.target.value, compte: TYPES[e.target.value][1] } : x)))} className={champ}>{Object.entries(TYPES).map(([k, [v]]) => <option key={k} value={k}>{v}</option>)}</select></td>
              <td className="pr-1"><input value={l.tiersNom} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, tiersNom: e.target.value } : x)))} className={`${champ} w-full`} placeholder="CBAO, Service audit" /></td>
              <td className="pr-1"><input type="email" value={l.tiersEmail} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, tiersEmail: e.target.value } : x)))} className={`${champ} w-full`} /></td>
              <td className="pr-1"><input value={l.compte} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, compte: e.target.value.replace(/\D/g, "") } : x)))} className={`${champ} w-24`} /></td>
              <td className="pr-1"><input value={l.soldeAttendu} onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, soldeAttendu: e.target.value } : x)))} placeholder="selon les livres" className={`${champ} w-36`} /></td>
              <td><button onClick={() => setLignes(lignes.filter((_, j) => j !== i))} className="p-1 text-[#991B1B]"><Trash2 size={14} /></button></td>
            </tr>))}</tbody>
        </table>
        <p className="text-xs text-muted-foreground">Laissez « solde attendu » vide : il est calculé à la date d&apos;arrêté à partir des écritures du compte indiqué.</p>
        <button onClick={() => setLignes([...lignes, vide()])} className="inline-flex items-center gap-1 text-sm font-semibold"><Plus size={14} /> Ajouter un tiers</button>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} placeholder="Précisions à joindre (facultatif) : ex. merci d'indiquer aussi les garanties et engagements hors bilan." className={`${champ} w-full`} />
        <div className="flex gap-2">
          <button disabled={occupe || !emailOk} onClick={() => creer(true)} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">{occupe ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Envoyer les demandes</button>
          <button disabled={occupe} onClick={() => creer(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Préparer sans envoyer</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Demandes", String(stats.total)], ["Réponses reçues", String(stats.repondues)], ["Taux de réponse", `${stats.taux} %`], ["Écarts à analyser", String(stats.ecarts)]].map(([k, v]) => <div key={k} className="apix-card p-4"><p className="text-[11px] font-bold uppercase text-muted-foreground">{k}</p><p className="mt-1 text-lg font-bold">{v}</p></div>)}
      </div>

      <div className="apix-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Tiers</th><th className="p-2">Entité</th><th className="p-2 text-right">Attendu</th><th className="p-2 text-right">Confirmé</th><th className="p-2">État</th><th className="p-2">Réponse</th><th className="p-2"></th></tr></thead>
          <tbody>{demandes.map((d) => (
            <tr key={d.id} className="border-b border-border align-top">
              <td className="p-2"><p className="font-medium">{d.tiersNom}</p><p className="text-xs text-muted-foreground">{TYPES[d.type]?.[0]} · {d.tiersEmail}{d.compte ? ` · ${d.compte}` : ""}</p></td>
              <td className="p-2 text-xs">{nomClient(d.clientId)}<br />au {new Date(d.dateArrete).toLocaleDateString("fr-FR")}</td>
              <td className="p-2 text-right tabular-nums">{fcfa(d.soldeAttendu)}</td>
              <td className={`p-2 text-right tabular-nums ${d.statut === "ECART" ? "text-[#B91C1C] font-semibold" : ""}`}>{fcfa(d.soldeConfirme)}</td>
              <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ETATS[d.statut]?.[1]}`}>{ETATS[d.statut]?.[0] ?? d.statut}</span>{d.statut === "ENVOYEE" && <p className="mt-1 text-xs text-muted-foreground">{d.relances} relance(s)</p>}</td>
              <td className="p-2 text-xs">
                {d.reponseAt ? <>
                  <p>{d.reponseNom}{d.reponseFonction ? `, ${d.reponseFonction}` : ""} — {new Date(d.reponseAt).toLocaleDateString("fr-FR")}</p>
                  {d.commentaire && <p className="italic">« {d.commentaire} »</p>}
                  {d.documentId && <a href={`/api/documents/${d.documentId}/fichier`} target="_blank" rel="noreferrer" className="underline">Pièce jointe</a>}
                  {d.empreinteReponse && <p className="text-muted-foreground">Sceau {d.empreinteReponse.slice(0, 16)}…</p>}
                </> : "—"}
              </td>
              <td className="p-2 whitespace-nowrap">
                {d.statut === "A_ENVOYER" && <button title="Envoyer" onClick={() => agir(d.id, "envoyer")} className="p-1"><Send size={15} /></button>}
                {d.statut === "ENVOYEE" && <button title="Relancer" onClick={() => agir(d.id, "relancer")} className="p-1"><RotateCw size={15} /></button>}
                {(d.statut === "A_ENVOYER" || d.statut === "ENVOYEE") && <button title="Annuler" onClick={() => agir(d.id, "annuler")} className="p-1 text-[#991B1B]"><X size={15} /></button>}
                {d.statut === "CONFIRMEE" && <CheckCircle2 size={16} className="text-[#065F46]" />}
              </td>
            </tr>))}
            {!demandes.length && <tr><td colSpan={7} className="p-6 text-center text-sm text-muted-foreground">Aucune demande de confirmation.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
