"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { AlertTriangle, FileText, Plus } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, fcfa, Pastille, SelecteurClient, Sources, Tuile, Vide, type ClientCourt } from "@/components/financement/ui";
import type { FactureAnalysee, LigneProposee } from "@/lib/financement/affacturage";
import { toast } from "@/lib/toast";

// Affacturage : repérer les factures clients cessibles, suivre les contrats et les cessions, proposer les écritures.

type Cession = { id: string; date: string; debiteur: string; piece: string; montant: number; echeance: string; statut: string; jours: number; calcul: { avanceBrute: number; commission: number; fraisFinancement: number; retenue: number; verse: number; solde: number }; ecritures: LigneProposee[] };
type Contrat = { id: string; affactureur: string; reference: string | null; recours: string; plafond: number; tauxAvance: number; commissionPct: number; tauxFinancement: number; retenuePct: number; inscriptionRccm: string; inscriptionRccmLe: string | null; detail: { cessions: Cession[]; encoursCede: number; rappels: string[] } };
type Reponse = {
  clients: ClientCourt[]; sources: { libelle: string; url: string }[]; criteres: { retardMaxJours: number; montantMin: number; concentrationMaxPct: number };
  analyse?: { factures: FactureAnalysee[]; synthese: { encoursClients: number; cessible: number; nombreCessibles: number; nombreExclues: number; concentrations: { debiteur: string; part: number }[] } };
  contrats?: Contrat[];
};

const CONTRAT_VIDE = { affactureur: "", reference: "", recours: "AVEC_RECOURS", plafond: "", tauxAvance: "80", commissionPct: "", tauxFinancement: "", retenuePct: "" };

export default function AffacturagePage() {
  const [clientId, setClientId] = useState("");
  const [criteres, setCriteres] = useState({ retardMax: "30", montantMin: "100000", concentration: "30" });
  const [d, setD] = useState<Reponse | null>(null);
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [nouveau, setNouveau] = useState<typeof CONTRAT_VIDE | null>(null);
  const [cible, setCible] = useState("");
  const [detail, setDetail] = useState<string | null>(null);

  const charger = useCallback(() => {
    const q = new URLSearchParams(clientId ? { clientId, ...criteres } : {});
    appel<Reponse>(`/api/financement/affacturage?${q}`).then((r) => { setD(r); if (r.contrats?.length) setCible((c) => c || r.contrats![0].id); }).catch((e) => toast.error(e.message));
  }, [clientId, criteres]);
  useEffect(() => { charger(); }, [charger]);
  useEffect(() => { setChoix(new Set()); setCible(""); }, [clientId]);

  const basculer = (p: string) => setChoix((s) => { const n = new Set(s); if (n.has(p)) n.delete(p); else n.add(p); return n; });
  const creerContrat = async () => {
    if (!nouveau) return;
    const n = (v: string) => Number(v.replace(/\s/g, "").replace(",", ".")) || 0;
    try {
      await appel("/api/financement/affacturage", { method: "POST", body: JSON.stringify({ clientId, affactureur: nouveau.affactureur, reference: nouveau.reference || undefined, recours: nouveau.recours, plafond: n(nouveau.plafond), tauxAvance: n(nouveau.tauxAvance), commissionPct: n(nouveau.commissionPct), tauxFinancement: n(nouveau.tauxFinancement), retenuePct: n(nouveau.retenuePct) }) });
      setNouveau(null); charger(); toast.success("Contrat enregistré.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const majContrat = async (id: string, corps: Record<string, unknown>, ok?: string) => {
    try {
      const r = await appel<{ doublons?: string[] }>(`/api/financement/affacturage/${id}`, { method: "PUT", body: JSON.stringify(corps) });
      if (r.doublons?.length) toast.error(`Déjà cédées : ${r.doublons.join(", ")}`);
      else if (ok) toast.success(ok);
      charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const remettre = () => {
    const f = (d?.analyse?.factures ?? []).filter((x) => choix.has(x.piece));
    if (!cible || !f.length) return;
    const auj = new Date().toISOString().slice(0, 10);
    majContrat(cible, { ajouterCessions: f.map((x) => ({ date: auj, debiteur: x.debiteur, piece: x.piece, montant: x.montant, echeance: x.echeance })) }, `${f.length} facture(s) remise(s) à l'affactureur.`);
    setChoix(new Set());
  };

  const a = d?.analyse;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Financement"
        titre="Affacturage : financer les factures clients"
        description="Cabinet 360 lit les créances clients non lettrées du dossier, repère les factures qu'un affactureur accepterait vraisemblablement (critères du cabinet, modifiables), puis suit les cessions et propose les écritures. Les écritures restent des propositions : l'expert les valide."
      />
      <div className="apix-card mb-6 grid gap-4 p-5 md:grid-cols-4">
        <div className="md:col-span-1"><SelecteurClient clients={d?.clients ?? []} valeur={clientId} onChange={setClientId} /></div>
        <label className="text-sm font-medium">Retard maximal après échéance (jours)<input className={champ} inputMode="numeric" value={criteres.retardMax} onChange={(e) => setCriteres({ ...criteres, retardMax: e.target.value })} /></label>
        <label className="text-sm font-medium">Montant minimal d&apos;une facture<input className={champ} inputMode="numeric" value={criteres.montantMin} onChange={(e) => setCriteres({ ...criteres, montantMin: e.target.value })} /></label>
        <label className="text-sm font-medium">Part maximale d&apos;un débiteur (%)<input className={champ} inputMode="numeric" value={criteres.concentration} onChange={(e) => setCriteres({ ...criteres, concentration: e.target.value })} /></label>
      </div>
      {!d ? <LoadingState label="Chargement…" /> : !clientId ? <Vide>Choisissez un dossier pour analyser ses créances clients.</Vide> : !a ? <LoadingState label="Analyse des créances…" /> : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tuile libelle="Créances clients ouvertes" valeur={fcfa(a.synthese.encoursClients)} />
            <Tuile libelle="Cessibles selon vos critères" valeur={fcfa(a.synthese.cessible)} aide={`${a.synthese.nombreCessibles} facture(s)`} />
            <Tuile libelle="Écartées" valeur={a.synthese.nombreExclues} aide="Voir les motifs dans le tableau." />
            <Tuile libelle="Contrats suivis" valeur={d.contrats?.length ?? 0} />
          </div>
          {a.synthese.concentrations.length > 0 && <p className="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Concentration : {a.synthese.concentrations.map((c) => `${c.debiteur} pèse ${c.part} % du portefeuille cessible`).join(" ; ")}. Un affactureur limite souvent l&apos;encours par débiteur.</p>}
          {a.factures.length === 0 ? <Vide>Aucune créance client ouverte : les écritures clients doivent être validées et rattachées à un compte de tiers.</Vide> : (
            <div className="apix-card mb-6 overflow-x-auto p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
                <p className="text-sm font-semibold">Factures ouvertes</p>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {d.contrats?.length ? <>
                    <select aria-label="Contrat" className="rounded-md border border-border bg-background px-2 py-1" value={cible} onChange={(e) => setCible(e.target.value)}>{d.contrats.map((c) => <option key={c.id} value={c.id}>{c.affactureur}{c.reference ? ` — ${c.reference}` : ""}</option>)}</select>
                    <button type="button" className="apix-btn text-sm" disabled={!choix.size} onClick={remettre}>Remettre {choix.size || ""} facture(s)</button>
                  </> : <span className="text-xs text-muted-foreground">Enregistrez un contrat pour remettre des factures.</span>}
                </div>
              </div>
              <table className="w-full min-w-[760px] text-sm">
                <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3"></th><th className="p-3">Facture</th><th className="p-3">Débiteur</th><th className="p-3 text-right">Montant</th><th className="p-3">Échéance</th><th className="p-3">Analyse</th></tr></thead>
                <tbody>
                  {a.factures.map((f) => (
                    <tr key={`${f.tiersId}-${f.piece}`} className="border-b border-border/60 align-top">
                      <td className="p-3"><input type="checkbox" className="h-4 w-4" aria-label={`Choisir ${f.piece}`} disabled={!f.cessible} checked={choix.has(f.piece)} onChange={() => basculer(f.piece)} /></td>
                      <td className="p-3 font-medium">{f.piece}<span className="block text-xs text-muted-foreground">{dateFr(f.date)}</span></td>
                      <td className="p-3">{f.debiteur}</td>
                      <td className="p-3 text-right tabular-nums">{fcfa(f.montant)}</td>
                      <td className="whitespace-nowrap p-3 text-xs">{dateFr(f.echeance)}<span className="block text-muted-foreground">{f.joursAvantEcheance >= 0 ? `dans ${f.joursAvantEcheance} j` : `échue depuis ${-f.joursAvantEcheance} j`}</span></td>
                      <td className="p-3">{f.cessible ? <Pastille ton="vert">Cessible</Pastille> : <><Pastille ton="ambre">Écartée</Pastille><ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">{f.motifs.map((m) => <li key={m}>{m}</li>)}</ul></>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">Contrats d&apos;affacturage</h2><button type="button" className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm" onClick={() => setNouveau(CONTRAT_VIDE)}><Plus className="h-4 w-4" /> Nouveau contrat</button></div>
          {nouveau && (
            <div className="apix-card mb-4 grid gap-3 p-5 md:grid-cols-4">
              <label className="text-sm font-medium md:col-span-2">Affactureur<input className={champ} value={nouveau.affactureur} onChange={(e) => setNouveau({ ...nouveau, affactureur: e.target.value })} /></label>
              <label className="text-sm font-medium">Référence<input className={champ} value={nouveau.reference} onChange={(e) => setNouveau({ ...nouveau, reference: e.target.value })} /></label>
              <label className="text-sm font-medium">Recours<select className={champ} value={nouveau.recours} onChange={(e) => setNouveau({ ...nouveau, recours: e.target.value })}><option value="AVEC_RECOURS">Avec recours</option><option value="SANS_RECOURS">Sans recours</option></select></label>
              {([["plafond", "Plafond (FCFA)"], ["tauxAvance", "Avance (% du montant cédé)"], ["commissionPct", "Commission (% HT)"], ["tauxFinancement", "Taux de financement annuel (%)"], ["retenuePct", "Retenue de garantie (%)"]] as const).map(([k, l]) => (
                <label key={k} className="text-sm font-medium">{l}<input className={champ} inputMode="decimal" value={nouveau[k]} onChange={(e) => setNouveau({ ...nouveau, [k]: e.target.value })} /></label>
              ))}
              <div className="flex items-end gap-2"><button type="button" className="apix-btn" disabled={!nouveau.affactureur} onClick={creerContrat}>Enregistrer</button><button type="button" className="text-sm text-muted-foreground" onClick={() => setNouveau(null)}>Annuler</button></div>
            </div>
          )}
          {!d.contrats?.length ? <Vide>Aucun contrat enregistré pour ce dossier.</Vide> : d.contrats.map((c) => (
            <section key={c.id} className="apix-card mb-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{c.affactureur}{c.reference ? ` — ${c.reference}` : ""}</h3>
                  <p className="text-xs text-muted-foreground">{c.recours === "SANS_RECOURS" ? "Sans recours" : "Avec recours"} · avance {c.tauxAvance} % · commission {c.commissionPct} % · financement {c.tauxFinancement} %/an · retenue {c.retenuePct} %{c.plafond ? ` · plafond ${fcfa(c.plafond)}` : ""}</p>
                  <p className="mt-1 text-sm">Encours cédé : <span className="font-semibold tabular-nums">{fcfa(c.detail.encoursCede)}</span></p>
                </div>
                <label className="text-xs font-medium">Inscription au RCCM
                  <select className="mt-1 block rounded-md border border-border bg-background px-2 py-1 text-sm" value={c.inscriptionRccm} onChange={(e) => majContrat(c.id, { inscriptionRccm: e.target.value })}><option value="A_FAIRE">À vérifier</option><option value="FAITE">Faite</option><option value="SANS_OBJET">Sans objet</option></select>
                  {c.inscriptionRccmLe && <span className="mt-1 block font-normal text-muted-foreground">le {dateFr(c.inscriptionRccmLe)}</span>}
                </label>
              </div>
              {c.detail.rappels.length > 0 && <ul className="mt-3 space-y-1 text-sm text-amber-800 dark:text-amber-200">{c.detail.rappels.map((r) => <li key={r} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {r}</li>)}</ul>}
              {c.detail.cessions.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Facture</th><th className="py-2 pr-3 text-right">Montant</th><th className="py-2 pr-3 text-right">Versé</th><th className="py-2 pr-3 text-right">Coût</th><th className="py-2 pr-3">Statut</th><th className="py-2"></th></tr></thead>
                    <tbody>
                      {c.detail.cessions.map((s) => (
                        <Fragment key={s.id}>
                          <tr className="border-t border-border/60">
                            <td className="py-2 pr-3">{s.piece}<span className="block text-xs text-muted-foreground">{s.debiteur} · remise le {dateFr(s.date)}</span></td>
                            <td className="py-2 pr-3 text-right tabular-nums">{fcfa(s.montant)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{fcfa(s.calcul.verse)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{fcfa(s.calcul.commission + s.calcul.fraisFinancement)}</td>
                            <td className="py-2 pr-3"><select aria-label="Statut de la cession" className="rounded-md border border-border bg-background px-2 py-1 text-xs" value={s.statut} onChange={(e) => majContrat(c.id, { statutCession: { id: s.id, statut: e.target.value } })}><option value="REMISE">Remise</option><option value="REGLEE">Réglée par le débiteur</option><option value="IMPAYEE">Impayée</option></select></td>
                            <td className="py-2 text-right"><button type="button" className="inline-flex items-center gap-1 text-xs hover:underline" onClick={() => setDetail(detail === s.id ? null : s.id)}><FileText className="h-3 w-3" /> Écritures</button></td>
                          </tr>
                          {detail === s.id && (
                            <tr className="bg-muted/30"><td colSpan={6} className="p-3">
                              <p className="mb-2 text-xs text-muted-foreground">Écritures proposées ({c.recours === "SANS_RECOURS" ? "la créance sort du bilan" : "la créance reste au bilan, l'avance est une dette à court terme"}) . La taxe sur la commission (taxe sur les opérations bancaires ou TVA, selon l&apos;établissement) n&apos;est pas incluse : l&apos;ajouter d&apos;après la facture de l&apos;affactureur.</p>
                              <table className="w-full text-xs"><thead className="text-left text-muted-foreground"><tr><th className="py-1">Compte</th><th className="py-1">Libellé</th><th className="py-1 text-right">Débit</th><th className="py-1 text-right">Crédit</th></tr></thead>
                                <tbody>{s.ecritures.map((l, i) => <tr key={i}><td className="py-1 font-mono">{l.compte}</td><td className="py-1">{l.libelle}</td><td className="py-1 text-right tabular-nums">{l.debit ? l.debit.toLocaleString("fr-FR") : ""}</td><td className="py-1 text-right tabular-nums">{l.credit ? l.credit.toLocaleString("fr-FR") : ""}</td></tr>)}</tbody>
                              </table>
                            </td></tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </>
      )}
      <Sources sources={d?.sources ?? []} />
    </div>
  );
}
