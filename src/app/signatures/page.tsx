"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2, PenLine, RotateCw, Send, ShieldCheck, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { LoadingState } from "@/components/ui/LoadingState";

// Signature électronique : le cabinet envoie un document ou un texte, le
// signataire reçoit un lien et signe après vérification d'un code par e-mail.

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Doc = { id: string; originalName: string | null; fileName: string };
type Demande = {
  id: string; titre: string; objet: string; client: string | null; signataireNom: string; signataireEmail: string;
  etat: string; expireAt: string; ouverteAt: string | null; signeeAt: string | null; motifRefus: string | null; lien: string | null; createdAt: string;
  preuve: { sceau: string; ip: string; horodatage: string; signataire: { nomSaisi: string }; intacte: boolean } | null;
};

const OBJETS: Record<string, string> = { LETTRE_MISSION: "Lettre de mission", LIASSE: "États financiers / liasse", PROPOSITION: "Proposition commerciale", PV: "Procès-verbal", MANDAT: "Mandat", AUTRE: "Autre document" };
const ETATS: Record<string, [string, string]> = {
  ENVOYEE: ["En attente", "bg-amber-100 text-[#92400E]"], SIGNEE: ["Signé", "bg-emerald-100 text-[#065F46]"],
  REFUSEE: ["Refusé", "bg-red-100 text-[#991B1B]"], ANNULEE: ["Annulé", "bg-slate-100 text-[#475569]"], EXPIREE: ["Expiré", "bg-slate-100 text-[#475569]"],
};
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";

export default function SignaturesPage() {
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [emailOk, setEmailOk] = useState(true);
  const [clients, setClients] = useState<Client[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [f, setF] = useState({ clientId: "", documentId: "", texte: "", titre: "", objet: "LETTRE_MISSION", signataireNom: "", signataireEmail: "" });
  const [mode, setMode] = useState<"document" | "texte">("document");
  const [occupe, setOccupe] = useState(false);
  const [chargement, setChargement] = useState(true);

  const charger = useCallback(async () => {
    const r = await fetch("/api/signatures"); const d = await r.json();
    if (r.ok) { setDemandes(d.demandes); setEmailOk(d.emailConfigure); }
    setChargement(false);
  }, []);
  useEffect(() => {
    charger();
    fetch("/api/clients?limit=300&isActive=true").then((r) => r.json()).then((d) => setClients(d.clients ?? [])).catch(() => {});
  }, [charger]);
  useEffect(() => {
    setDocs([]); setF((x) => ({ ...x, documentId: "" }));
    if (!f.clientId) return;
    fetch(`/api/documents?clientId=${f.clientId}`).then((r) => r.json()).then((d) => setDocs(d.documents ?? [])).catch(() => {});
  }, [f.clientId]);

  const envoyer = async () => {
    setOccupe(true);
    try {
      const corps = { titre: f.titre, objet: f.objet, signataireNom: f.signataireNom, signataireEmail: f.signataireEmail, clientId: f.clientId || undefined,
        ...(mode === "document" ? { documentId: f.documentId || undefined } : { texte: f.texte }) };
      const r = await fetch("/api/signatures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error || "Envoi impossible."); return; }
      toast.success(d.avertissement || "Invitation envoyée au signataire.");
      setF((x) => ({ ...x, documentId: "", texte: "", titre: "", signataireNom: "", signataireEmail: "" }));
      charger();
    } finally { setOccupe(false); }
  };

  const agir = async (id: string, action: "annuler" | "relancer") => {
    const r = await fetch("/api/signatures", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    const d = await r.json();
    if (!r.ok) toast.error(d.error || "Action impossible."); else { toast.success(action === "annuler" ? "Demande annulée." : "Relance envoyée."); charger(); }
  };

  const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="page-title flex items-center gap-2"><PenLine /> Signature électronique</h1>
        <p className="page-subtitle">Lettres de mission, états financiers, procès-verbaux : le signataire reçoit un lien, vérifie son identité par un code envoyé par e-mail et signe. Chaque signature garde son dossier de preuve.</p>
      </div>

      {!emailOk && <p className="rounded-lg bg-amber-50 p-3 text-sm text-[#92400E]">L'envoi d'e-mails n'est pas configuré sur ce serveur (SMTP_HOST, SMTP_USER, SMTP_PASSWORD) : aucune demande ne peut partir tant qu'il ne l'est pas.</p>}

      <div className="apix-card p-5 space-y-3">
        <h2 className="font-semibold">Nouvelle demande</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <select className={champ} value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })}>
            <option value="">Dossier client (facultatif)</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}
          </select>
          <select className={champ} value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })}>
            {Object.entries(OBJETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input className={champ} placeholder="Titre (ex. Lettre de mission 2027)" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} />
          <div className="flex gap-2 text-sm">
            <button onClick={() => setMode("document")} className={`rounded-lg px-3 py-2 border ${mode === "document" ? "border-primary font-semibold" : "border-border"}`}>Un fichier du dossier</button>
            <button onClick={() => setMode("texte")} className={`rounded-lg px-3 py-2 border ${mode === "texte" ? "border-primary font-semibold" : "border-border"}`}>Un texte</button>
          </div>
          {mode === "document" ? (
            <select className={`${champ} md:col-span-2`} value={f.documentId} onChange={(e) => setF({ ...f, documentId: e.target.value })} disabled={!f.clientId}>
              <option value="">{f.clientId ? "Choisir le document à signer" : "Choisissez d'abord le dossier"}</option>
              {docs.map((d) => <option key={d.id} value={d.id}>{d.originalName || d.fileName}</option>)}
            </select>
          ) : (
            <textarea className={`${champ} md:col-span-2`} rows={6} placeholder="Texte à signer" value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} />
          )}
          <input className={champ} placeholder="Nom complet du signataire" value={f.signataireNom} onChange={(e) => setF({ ...f, signataireNom: e.target.value })} />
          <input className={champ} type="email" placeholder="E-mail du signataire" value={f.signataireEmail} onChange={(e) => setF({ ...f, signataireEmail: e.target.value })} />
        </div>
        <button onClick={envoyer} disabled={occupe || !emailOk} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">
          {occupe ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Envoyer pour signature
        </button>
      </div>

      <div className="apix-card overflow-x-auto">
        {chargement ? <LoadingState /> : demandes.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Aucune demande de signature pour l'instant.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted-foreground border-b border-border"><th className="p-3">Document</th><th className="p-3">Signataire</th><th className="p-3">État</th><th className="p-3">Preuve</th><th className="p-3"></th></tr></thead>
            <tbody>
              {demandes.map((d) => (
                <tr key={d.id} className="border-b border-border align-top">
                  <td className="p-3"><p className="font-medium">{d.titre}</p><p className="text-xs text-muted-foreground">{OBJETS[d.objet] ?? d.objet}{d.client ? ` · ${d.client}` : ""}</p></td>
                  <td className="p-3"><p>{d.signataireNom}</p><p className="text-xs text-muted-foreground">{d.signataireEmail}</p></td>
                  <td className="p-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ETATS[d.etat]?.[1] ?? ""}`}>{ETATS[d.etat]?.[0] ?? d.etat}</span>
                    {d.etat === "ENVOYEE" && <p className="mt-1 text-xs text-muted-foreground">{d.ouverteAt ? "Lien ouvert" : "Pas encore ouvert"}</p>}
                    {d.motifRefus && <p className="mt-1 text-xs text-[#991B1B]">Motif : {d.motifRefus}</p>}
                  </td>
                  <td className="p-3 text-xs">
                    {d.preuve ? (
                      <div>
                        <p className={`flex items-center gap-1 font-semibold ${d.preuve.intacte ? "text-[#065F46]" : "text-[#991B1B]"}`}>{d.preuve.intacte ? <ShieldCheck size={14} /> : <X size={14} />} {d.preuve.intacte ? "Dossier de preuve intact" : "Dossier de preuve altéré"}</p>
                        <p>{new Date(d.preuve.horodatage).toLocaleString("fr-FR")} · IP {d.preuve.ip}</p>
                        <p className="break-all text-muted-foreground">Sceau {d.preuve.sceau.slice(0, 24)}…</p>
                      </div>
                    ) : "—"}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {d.etat === "ENVOYEE" && (
                      <div className="flex gap-1">
                        {d.lien && <button title="Copier le lien" onClick={() => { navigator.clipboard.writeText(d.lien!); toast.success("Lien copié."); }} className="rounded p-1.5 hover:bg-muted"><Copy size={15} /></button>}
                        <button title="Relancer" onClick={() => agir(d.id, "relancer")} className="rounded p-1.5 hover:bg-muted"><RotateCw size={15} /></button>
                        <button title="Annuler" onClick={() => agir(d.id, "annuler")} className="rounded p-1.5 hover:bg-muted text-[#991B1B]"><X size={15} /></button>
                      </div>
                    )}
                    {d.etat === "SIGNEE" && <CheckCircle2 size={18} className="text-[#065F46]" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Signature électronique simple avec vérification de l'adresse e-mail par code à usage unique (non qualifiée). Le document est scellé par son empreinte : toute modification après l'envoi bloque la signature.</p>
    </div>
  );
}
