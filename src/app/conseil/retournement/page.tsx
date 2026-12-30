"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, fcfa, Pastille, SelecteurClient, Tuile } from "@/components/financement/ui";
import { uid, useCollection } from "@/components/travail/collection";
import { echeancier, orientation, signaux, type Creancier, type Solde } from "@/lib/conseil/retournement";
import { toast } from "@/lib/toast";

type Plan = { exercice: number; situation: { cessation?: boolean; depuisJours?: number | null; redressable?: boolean; fluxMensuel?: number; passifEchu?: number; capitalSocial?: number | null } | null; creanciers: Creancier[] | null };
type Analyse = { soldesDisponibles: boolean; soldes: Solde[]; passif: { categorie: Creancier["categorie"]; libelle: string; montant: number }[]; resultat: number; capitalSocial: number | null };

export default function RetournementPage() {
  const [clientId, setClientId] = useState("");
  const [exercice, setExercice] = useState(new Date().getUTCFullYear());
  const { d, creer, maj } = useCollection<Plan>("/api/conseil/retournement", { clientId });
  const plan = d?.elements.find((p) => p.exercice === exercice);
  const [a, setA] = useState<Analyse | null>(null);
  const [sit, setSit] = useState({ cessation: false, depuisJours: null as number | null, redressable: true, fluxMensuel: 0, passifEchu: 0, capitalSocial: null as number | null });
  const [cr, setCr] = useState<Creancier[]>([]);
  useEffect(() => { if (!clientId) return; setA(null); appel<Analyse>(`/api/conseil/retournement/analyse?clientId=${clientId}&exercice=${exercice}`).then(setA).catch((e) => toast.error(e.message)); }, [clientId, exercice]);
  useEffect(() => {
    if (plan) { setSit({ cessation: false, depuisJours: null, redressable: true, fluxMensuel: 0, passifEchu: 0, capitalSocial: null, ...(plan.situation ?? {}) }); setCr(plan.creanciers ?? []); }
    else if (a) { setSit((s) => ({ ...s, capitalSocial: a.capitalSocial })); setCr(a.passif.map((p) => ({ id: uid(), nom: p.libelle, categorie: p.categorie, montant: p.montant, echu: 0, privilegie: p.categorie === "FISCAL" || p.categorie === "SOCIAL", proposition: { moratoireMois: 3, nbEcheances: 12, abandonPct: 0 } }))); }
  }, [plan, a]);
  const sig = a ? signaux({ soldes: a.soldes, capitalSocial: sit.capitalSocial, resultat: a.resultat, tresorerieMensuelleDisponible: sit.fluxMensuel, passifEchu: sit.passifEchu || cr.reduce((s, c) => s + c.echu, 0) }) : null;
  const ori = orientation({ cessationPaiements: sit.cessation, depuisJours: sit.depuisJours, redressable: sit.redressable });
  const ech = useMemo(() => echeancier(cr), [cr]);
  const capacite = sit.fluxMensuel;
  const moisTendus = ech.parMois.map((v, i) => ({ i, v })).filter((x) => capacite > 0 && x.v > capacite);
  const enregistrer = () => (plan ? maj(plan.id, { situation: sit, creanciers: cr }, "Plan enregistré.") : creer({ clientId, exercice, situation: sit, creanciers: cr }));
  const majC = (i: number, x: Partial<Creancier>) => setCr(cr.map((c, j) => (j === i ? { ...c, ...x } : c)));

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Restructuration et retournement" description="Signaux d'alerte, passif exigible par créancier, échéancier proposé et comparaison avec la capacité de remboursement mensuelle. L'orientation entre conciliation, règlement préventif, redressement judiciaire et liquidation des biens suit l'Acte uniforme sur les procédures collectives ; elle est indicative et doit être validée avec un avocat." actions={<Link href="/conseil/previsions" className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Trésorerie prévisionnelle</Link>} />
      <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-[3fr_1fr]"><SelecteurClient clients={d.clients} valeur={clientId} onChange={setClientId} /><label className="block text-sm font-medium">Exercice<input type="number" className={champ} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label></div>
      {clientId && !a ? <LoadingState label="Analyse de la balance…" /> : a && sig && (
        <div className="space-y-4">
          {!a.soldesDisponibles && <p className="text-sm text-amber-700 dark:text-amber-300">Aucune écriture validée pour cet exercice : saisissez les créanciers à la main.</p>}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Tuile libelle="Capitaux propres" valeur={fcfa(sig.capitauxPropres)} aide={sit.capitalSocial ? `Capital ${fcfa(sit.capitalSocial)}` : undefined} /><Tuile libelle="Résultat" valeur={fcfa(a.resultat)} /><Tuile libelle="Trésorerie disponible" valeur={fcfa(sig.actifDisponible)} /><Tuile libelle="Passif retenu au plan" valeur={fcfa(cr.reduce((s, c) => s + c.montant, 0))} /></div>
          {sig.alertes.map((x, i) => <p key={i} className="flex items-start gap-2 text-sm"><Pastille ton={x.niveau === "ALERTE" ? "rouge" : "ambre"}>{x.niveau === "ALERTE" ? "Alerte" : "Attention"}</Pastille>{x.texte}</p>)}
          <div className="apix-card grid gap-3 p-4 md:grid-cols-5">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sit.cessation} onChange={(e) => setSit({ ...sit, cessation: e.target.checked })} />Cessation des paiements</label>
            <label className="block text-sm">Depuis (jours)<input type="number" className={champ} value={sit.depuisJours ?? ""} onChange={(e) => setSit({ ...sit, depuisJours: Number(e.target.value) || null })} /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sit.redressable} onChange={(e) => setSit({ ...sit, redressable: e.target.checked })} />Entreprise redressable</label>
            <label className="block text-sm">Capacité de remboursement mensuelle<input type="number" className={champ} value={sit.fluxMensuel} onChange={(e) => setSit({ ...sit, fluxMensuel: Number(e.target.value) })} /></label>
            <label className="block text-sm">Capital social<input type="number" className={champ} value={sit.capitalSocial ?? ""} onChange={(e) => setSit({ ...sit, capitalSocial: Number(e.target.value) || null })} /></label>
          </div>
          <div className={`apix-card p-4 ${ori.urgence ? "border-rose-300" : ""}`}><p className="font-semibold">Orientation indicative : {ori.procedure}</p><p className="text-sm text-muted-foreground">{ori.explication}</p></div>
          <div className="apix-card overflow-x-auto p-4">
            <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-1">Créancier</th><th className="p-1">Catégorie</th><th className="p-1">Montant</th><th className="p-1">Dont échu</th><th className="p-1">Privilégié</th><th className="p-1">Moratoire (mois)</th><th className="p-1">Échéances</th><th className="p-1">Abandon (%)</th><th className="p-1 text-right">Mensualité</th><th /></tr></thead>
              <tbody>{cr.map((c, i) => { const l = ech.lignes[i]; return <tr key={c.id}><td className="p-1"><input className="w-full rounded border border-border bg-background px-1" value={c.nom} onChange={(e) => majC(i, { nom: e.target.value })} /></td><td className="p-1"><select className="rounded border border-border bg-background px-1" value={c.categorie} onChange={(e) => majC(i, { categorie: e.target.value as Creancier["categorie"] })}><option value="FISCAL">Fiscal</option><option value="SOCIAL">Social</option><option value="BANQUE">Banque</option><option value="FOURNISSEUR">Fournisseur</option><option value="AUTRE">Autre</option></select></td><td className="p-1"><input type="number" className="w-28 rounded border border-border bg-background px-1" value={c.montant} onChange={(e) => majC(i, { montant: Number(e.target.value) })} /></td><td className="p-1"><input type="number" className="w-28 rounded border border-border bg-background px-1" value={c.echu} onChange={(e) => majC(i, { echu: Number(e.target.value) })} /></td><td className="p-1"><input type="checkbox" checked={c.privilegie} onChange={(e) => majC(i, { privilegie: e.target.checked })} /></td><td className="p-1"><input type="number" min={0} className="w-16 rounded border border-border bg-background px-1" value={c.proposition.moratoireMois} onChange={(e) => majC(i, { proposition: { ...c.proposition, moratoireMois: Number(e.target.value) } })} /></td><td className="p-1"><input type="number" min={1} className="w-16 rounded border border-border bg-background px-1" value={c.proposition.nbEcheances} onChange={(e) => majC(i, { proposition: { ...c.proposition, nbEcheances: Number(e.target.value) } })} /></td><td className="p-1"><input type="number" min={0} max={100} className="w-16 rounded border border-border bg-background px-1" value={c.proposition.abandonPct} onChange={(e) => majC(i, { proposition: { ...c.proposition, abandonPct: Number(e.target.value) } })} /></td><td className="p-1 text-right tabular-nums">{l ? fcfa(l.echeance) : ""}</td><td><button onClick={() => setCr(cr.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-3 w-3 text-muted-foreground" /></button></td></tr>; })}</tbody>
            </table>
            <button onClick={() => setCr([...cr, { id: uid(), nom: "", categorie: "FOURNISSEUR", montant: 0, echu: 0, privilegie: false, proposition: { moratoireMois: 3, nbEcheances: 12, abandonPct: 0 } }])} className="mt-2 inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Créancier</button>
            <p className="mt-2 text-xs text-muted-foreground">Les créances fiscales et sociales privilégiées se prêtent rarement à des abandons ; les délais s&apos;obtiennent auprès de l&apos;administration et des caisses selon leurs propres règles.</p>
          </div>
          <div className="apix-card p-4">
            <p className="mb-2 font-semibold">Échéancier mensuel proposé (24 mois)</p>
            <div className="flex h-32 items-end gap-0.5">{ech.parMois.map((v, i) => { const max = Math.max(1, ...ech.parMois, capacite); return <div key={i} title={`Mois ${i + 1} : ${fcfa(v)}`} className={`flex-1 rounded-t ${capacite > 0 && v > capacite ? "bg-rose-500" : "bg-primary/70"}`} style={{ height: `${(v / max) * 100}%` }} />; })}</div>
            <p className="mt-2 text-sm">Total à rembourser : {fcfa(ech.total)} · abandons demandés : {fcfa(ech.abandons)}{moisTendus.length ? ` · ${moisTendus.length} mois au-delà de la capacité de remboursement (en rouge)` : ""}.</p>
          </div>
          <button onClick={enregistrer} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer le plan</button>
        </div>
      )}
    </div>
  );
}
