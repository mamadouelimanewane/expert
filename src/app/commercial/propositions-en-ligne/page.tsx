"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, FileSignature, Loader2, Plus, Repeat, Send, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { FREQUENCES, totauxProposition, type Frequence, type LigneProposition } from "@/lib/propositions/regles";
import { confirmer } from "@/components/ui/Confirmation";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Proposition en ligne → lettre de mission → facturation récurrente.
// Le client reçoit un lien, lit et accepte ; l'acceptation crée la lettre de
// mission signée, la mission et les abonnements de facturation.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Proposition = { id: string; title: string; status: string; client: string | null; tokenPublic: string | null; envoyeeAt: string | null; accepteeAt: string | null; signataire: string | null; totaux: ReturnType<typeof totauxProposition> };
type Abonnement = { id: string; clientId: string; libelle: string; montantHT: number; frequence: Frequence; prochaineDate: string; revalorisationPct: number | null; actif: boolean };

const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const STATUTS: Record<string, [string, string]> = { DRAFT: ["Brouillon", "bg-muted"], SENT: ["Envoyée", "bg-sky-100 text-[#075985]"], SIGNED: ["Acceptée", "bg-emerald-100 text-[#065F46]"], EXPIRED: ["Expirée", "bg-amber-100 text-[#92400E]"] };

export default function PropositionsEnLignePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [catalogue, setCatalogue] = useState<LigneProposition[]>([]);
  const [propositions, setPropositions] = useState<Proposition[]>([]);
  const [abonnements, setAbonnements] = useState<Abonnement[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [titre, setTitre] = useState("Accompagnement comptable et fiscal");
  const [lignes, setLignes] = useState<LigneProposition[]>([]);
  const [conditions, setConditions] = useState("Honoraires payables à réception de facture. Engagement d'un an, renouvelable par tacite reconduction.");
  const [reval, setReval] = useState("3");
  const [occupe, setOccupe] = useState<string | null>(null);
  const [conseil, setConseil] = useState<{ suffisant: boolean; nombre: number; tranche: string | null; reference?: string; bas?: number; median?: number; haut?: number; chiffreAffairesClient: number | null } | null>(null);

  const charger = useCallback(() => {
    fetch("/api/propositions").then((r) => r.json()).then((d) => { setCatalogue(d.catalogue ?? []); setPropositions(d.propositions ?? []); setAbonnements(d.abonnements ?? []); }).catch(() => {});
  }, []);
  useEffect(() => {
    charger();
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, [charger]);

  useEffect(() => {
    if (!clientId) return;
    fetch(`/api/propositions/conseil?clientId=${clientId}`).then((r) => r.json()).then((d) => setConseil(d.error ? null : d)).catch(() => setConseil(null));
  }, [clientId]);

  const totaux = useMemo(() => totauxProposition(lignes.filter((l) => l.montantHT > 0 && l.designation)), [lignes]);
  const nomDe = useMemo(() => new Map(clients.map((c) => [c.id, nomClient(c)])), [clients]);
  const maj = (i: number, champ: keyof LigneProposition, v: string) => setLignes((ls) => ls.map((l, k) => (k === i ? { ...l, [champ]: champ === "montantHT" ? Number(v.replace(/\D/g, "")) : v } : l)));

  const creer = async () => {
    setOccupe("creer");
    try {
      const r = await fetch("/api/propositions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, titre, lignes, conditions, revalorisationPct: Number(reval) || 0 }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      toast.success("Proposition créée"); setLignes([]); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  const agir = async (id: string, action: string) => {
    setOccupe(id);
    try {
      const r = await fetch("/api/propositions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      if (d.lien) { await navigator.clipboard.writeText(`${location.origin}${d.lien}`).catch(() => {}); toast.success("Lien copié : envoyez-le au client (messagerie, e-mail, WhatsApp)"); }
      charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(null); }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><FileSignature className="h-6 w-6" /> Propositions en ligne</h1>
        <p className="page-subtitle">Le client accepte en ligne : la lettre de mission signée, la mission et la facturation récurrente se créent d&apos;elles-mêmes, avec revalorisation annuelle.</p>
      </div>

      <div className="apix-card space-y-4 p-5">
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">Client<br /><select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 min-w-[220px] rounded-lg border bg-background px-3 py-2">{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select></label>
          <label className="flex-1 text-sm">Titre<br /><input value={titre} onChange={(e) => setTitre(e.target.value)} className="mt-1 w-full rounded-lg border bg-background px-3 py-2" /></label>
          <label className="text-sm">Revalorisation annuelle (%)<br /><input value={reval} onChange={(e) => setReval(e.target.value.replace(/[^\d.]/g, ""))} className="mt-1 w-24 rounded-lg border bg-background px-3 py-2" /></label>
        </div>
        <div>
          <p className="text-sm font-semibold">Prestations</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {catalogue.map((c) => <button key={c.designation} onClick={() => setLignes((l) => [...l, { ...c }])} className="rounded-full border px-3 py-1 text-xs hover:bg-muted">+ {c.designation}</button>)}
            <button onClick={() => setLignes((l) => [...l, { designation: "", frequence: "MENSUEL", montantHT: 0 }])} className="rounded-full border px-3 py-1 text-xs"><Plus className="inline h-3 w-3" /> Ligne libre</button>
          </div>
          {lignes.map((l, i) => (
            <div key={i} className="mt-2 flex flex-wrap items-center gap-2">
              <input value={l.designation} onChange={(e) => maj(i, "designation", e.target.value)} placeholder="Prestation" className="min-w-[260px] flex-1 rounded-lg border bg-background px-3 py-1.5 text-sm" />
              <select value={l.frequence} onChange={(e) => maj(i, "frequence", e.target.value)} className="rounded-lg border bg-background px-2 py-1.5 text-sm">{(Object.keys(FREQUENCES) as Frequence[]).map((k) => <option key={k} value={k}>{FREQUENCES[k].libelle}</option>)}</select>
              <input value={l.montantHT ? f(l.montantHT) : ""} onChange={(e) => maj(i, "montantHT", e.target.value)} placeholder="Montant HT" className="w-36 rounded-lg border bg-background px-3 py-1.5 text-right text-sm" />
              <button onClick={() => setLignes((ls) => ls.filter((_, k) => k !== i))} className="p-1 text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        {conseil && (
          <p className="rounded-lg bg-muted/50 p-3 text-sm">
            <b>Conseil tarifaire : </b>
            {conseil.suffisant
              ? <>vos clients comparables {conseil.reference === "tranche" ? `(chiffre d'affaires ${conseil.tranche})` : "(tout le portefeuille)"} paient entre <b>{f(conseil.bas!)}</b> et <b>{f(conseil.haut!)}</b> FCFA HT par mois, médiane <b>{f(conseil.median!)}</b> — d&apos;après {conseil.nombre} proposition(s) acceptée(s). Votre proposition : <b>{f(totaux.mensuelEquivalentHT)}</b> par mois.</>
              : <>pas encore assez de propositions acceptées ({conseil.nombre}) pour comparer ; le conseil apparaîtra dès trois.</>}
            {conseil.chiffreAffairesClient ? <span className="block text-xs text-muted-foreground">Chiffre d&apos;affaires comptabilisé du client sur 12 mois : {f(conseil.chiffreAffairesClient)} FCFA.</span> : null}
          </p>
        )}
        <textarea value={conditions} onChange={(e) => setConditions(e.target.value)} rows={2} className="w-full rounded-lg border bg-background px-3 py-2 text-sm" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Équivalent mensuel : <b>{f(totaux.mensuelEquivalentHT)} HT</b> · Ponctuel : <b>{f(totaux.ponctuelHT)} HT</b> · Première année : <b>{f(totaux.premiereAnneeTTC)} TTC</b></p>
          <button onClick={creer} disabled={!!occupe || !lignes.length} className="apix-btn-primary flex items-center gap-2">{occupe === "creer" && <Loader2 className="h-4 w-4 animate-spin" />}Créer la proposition</button>
        </div>
      </div>

      <div className="apix-card overflow-x-auto p-4">
        <h2 className="mb-2 font-semibold">Propositions</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th>Proposition</th><th>Client</th><th className="text-right">Par mois</th><th className="text-right">1re année HT</th><th>État</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {propositions.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">Aucune proposition.</td></tr>}
            {propositions.map((p) => {
              const [lib, cls] = STATUTS[p.status] ?? STATUTS.DRAFT;
              return (
                <tr key={p.id} className="border-t">
                  <td className="py-2 font-medium">{p.title}</td><td>{p.client ?? "—"}</td>
                  <td className="text-right">{f(p.totaux.mensuelEquivalentHT)}</td><td className="text-right">{f(p.totaux.premiereAnneeHT)}</td>
                  <td><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{lib}</span>{p.signataire && <div className="text-xs text-muted-foreground">par {p.signataire}</div>}</td>
                  <td className="whitespace-nowrap text-right">
                    {p.status !== "SIGNED" && <button title={p.tokenPublic ? "Copier le lien" : "Envoyer"} onClick={() => agir(p.id, "envoyer")} className="rounded p-1 hover:bg-muted">{p.tokenPublic ? <Copy className="h-4 w-4" /> : <Send className="h-4 w-4" />}</button>}
                    {p.status !== "SIGNED" && <button title="Supprimer" onClick={async () => { if ((await confirmer("Supprimer cette proposition ?"))) agir(p.id, "supprimer"); }} className="rounded p-1 text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="apix-card overflow-x-auto p-4">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><Repeat className="h-4 w-4" /> Abonnements de facturation</h2>
        <p className="text-xs text-muted-foreground">Les factures sont préparées en brouillon chaque jour d&apos;échéance ; vous les relisez puis les émettez.</p>
        <table className="mt-2 w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th>Client</th><th>Prestation</th><th className="text-right">Montant HT</th><th>Rythme</th><th>Prochaine facture</th><th>Revalorisation</th><th /></tr></thead>
          <tbody>
            {abonnements.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-muted-foreground">Aucun abonnement : ils naissent des propositions acceptées.</td></tr>}
            {abonnements.map((a) => (
              <tr key={a.id} className={cn("border-t", !a.actif && "opacity-50")}>
                <td className="py-2">{nomDe.get(a.clientId) ?? "—"}</td><td>{a.libelle}</td><td className="text-right">{f(a.montantHT)}</td><td>{FREQUENCES[a.frequence]?.libelle}</td>
                <td>{a.actif ? new Date(a.prochaineDate).toLocaleDateString("fr-FR") : "Arrêté"}</td><td>{a.revalorisationPct ? `${a.revalorisationPct} %/an` : "—"}</td>
                <td className="text-right">{a.actif && <button onClick={async () => { if ((await confirmer("Arrêter cet abonnement ?"))) agir(a.id, "arreter-abonnement"); }} className="text-xs underline">Arrêter</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
