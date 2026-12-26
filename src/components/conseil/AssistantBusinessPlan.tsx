"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Globe, Search, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import type { Hypotheses } from "@/lib/conseil/business-plan";
import { questionParDefaut, type Relecture, type Suggestions, type ValeurTrouvee } from "@/lib/conseil/business-plan-assistant";

type Recherche = { id: string; le: string; question: string; texte: string; sources: { url: string; titre: string; date: string | null }[]; valeurs: ValeurTrouvee[]; recherches: number };
type Props = {
  id: string; secteur: string | null; pays: string; h: Hypotheses;
  appliquer: (x: Partial<Hypotheses>) => void;
  avantAppel: () => Promise<void>;
};
const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
const fmt = (n: number) => Math.round(n).toLocaleString("fr-FR");
const Carte = ({ icone, titre, aide, children }: { icone: React.ReactNode; titre: string; aide: string; children: React.ReactNode }) => (
  <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
    <div className="flex items-start gap-3"><div className="rounded-xl bg-primary/10 p-2 text-primary">{icone}</div><div><h3 className="font-bold">{titre}</h3><p className="text-xs text-muted-foreground">{aide}</p></div></div>
    {children}
  </section>
);
const GRAVITE = { MAJEURE: "bg-rose-100 text-rose-800", MOYENNE: "bg-amber-100 text-amber-800", MINEURE: "bg-slate-100 text-slate-700" } as const;
const CATEGORIE = { INCOHERENCE: "Incohérence", HYPOTHESE_OPTIMISTE: "Hypothèse optimiste", OUBLI: "Oubli", FINANCEMENT: "Financement", REDACTION: "Rédaction" } as const;
const AVIS = { FAVORABLE: "Appréciation provisoire favorable", RESERVES: "Appréciation provisoire avec réserves", DEFAVORABLE: "Appréciation provisoire défavorable" } as const;

export default function AssistantBusinessPlan({ id, secteur, pays, h, appliquer, avantAppel }: Props) {
  const [etat, setEtat] = useState<{ ia: boolean; rechercheWeb: boolean } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [sugg, setSugg] = useState<Suggestions | null>(null);
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [relecture, setRelecture] = useState<{ le: string; contenu: Relecture } | null>(null);
  const [recherches, setRecherches] = useState<Recherche[]>([]);
  const [question, setQuestion] = useState(questionParDefaut(secteur, pays, "prix"));
  const [confirme, setConfirme] = useState(false);
  const [ajoutes, setAjoutes] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch(`/api/conseil/projets/${id}/assistant`).then((r) => r.json()).then((x) => {
      setEtat({ ia: !!x.ia, rechercheWeb: !!x.rechercheWeb });
      if (x.analyses?.relecture) setRelecture(x.analyses.relecture);
      setRecherches(x.analyses?.recherches ?? []);
    }).catch(() => setEtat({ ia: false, rechercheWeb: false }));
  }, [id]);

  const appeler = async (corps: object, cle: string) => {
    setErreur(null); setEnCours(cle);
    try {
      await avantAppel();
      const r = await fetch(`/api/conseil/projets/${id}/assistant`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const x = await r.json().catch(() => ({}));
      if (!r.ok) { setErreur(x.error ?? "L'assistant n'a pas pu répondre."); return null; }
      return x;
    } finally { setEnCours(null); }
  };

  const proposer = async () => {
    const x = await appeler({ action: "hypotheses", description }, "hypotheses");
    if (!x) return;
    const s: Suggestions = x.suggestions;
    setSugg(s);
    setChoix(new Set([...s.revenus.map((_, k) => `r${k}`), ...s.chargesFixes.map((_, k) => `c${k}`), ...s.personnel.map((_, k) => `p${k}`), ...s.investissements.map((_, k) => `i${k}`)]));
  };
  const ajouterSuggestions = () => {
    if (!sugg) return;
    appliquer({
      revenus: [...h.revenus, ...sugg.revenus.filter((_, k) => choix.has(`r${k}`))],
      chargesFixes: [...h.chargesFixes, ...sugg.chargesFixes.filter((_, k) => choix.has(`c${k}`))],
      personnel: [...h.personnel, ...sugg.personnel.filter((_, k) => choix.has(`p${k}`))],
      investissements: [...h.investissements, ...sugg.investissements.filter((_, k) => choix.has(`i${k}`))],
      ...(sugg.bfr && choix.has("bfr") ? { bfr: { delaiClientsJours: sugg.bfr.delaiClientsJours, delaiFournisseursJours: sugg.bfr.delaiFournisseursJours, stockJoursAchats: sugg.bfr.stockJoursAchats } } : {}),
    });
    setSugg(null);
  };
  const bascule = (k: string) => { const n = new Set(choix); if (n.has(k)) n.delete(k); else n.add(k); setChoix(n); };
  const ligneSugg = (k: string, titre: string, detail: string, note?: string) => (
    <label key={k} className="flex items-start gap-2 rounded-lg border border-border p-2 text-sm">
      <input type="checkbox" className="mt-1" checked={choix.has(k)} onChange={() => bascule(k)} />
      <span><span className="font-semibold">{titre}</span> — {detail}{note && <span className="block text-xs text-muted-foreground">{note.replace(/^Estimation IA à valider : ?/, "")}</span>}</span>
    </label>
  );

  const relire = async () => { const x = await appeler({ action: "relecture" }, "relecture"); if (x) setRelecture(x.relecture); };
  const rechercher = async () => {
    const x = await appeler({ action: "recherche", question, confirmation: true }, "recherche");
    if (x) { setRecherches([x.recherche, ...recherches]); setConfirme(false); }
  };
  const ajouterValeur = (r: Recherche, v: ValeurTrouvee, k: number) => {
    const source = `Recherche internet du ${new Date(r.le).toLocaleDateString("fr-FR")} : ${v.source}`;
    if (v.type === "INVESTISSEMENT") appliquer({ investissements: [...h.investissements, { libelle: v.libelle, montant: v.montant, annee: 0, dureeAmortissement: 5, note: source }] });
    else if (v.type === "CHARGE") appliquer({ chargesFixes: [...h.chargesFixes, { libelle: v.libelle, nature: "EXTERNES", montant: v.montant, croissance: 0, note: `${source} — montant unitaire (${v.unite || "unité non précisée"}) : à convertir en montant annuel` }] });
    else if (v.type === "SALAIRE") appliquer({ personnel: [...h.personnel, { intitule: v.libelle, effectifs: [1], salaireBrutMensuel: v.montant, moisPayes: 12, croissance: 0, cadre: false, note: source }] });
    else appliquer({ revenus: [...h.revenus, { libelle: v.libelle, mode: "UNITES", quantite: 0, frequence: 1, prix: v.montant, taux: 100, croissanceVolume: [0], croissancePrix: 0, coutVariablePct: 0, note: `${source} — quantité à saisir` }] });
    setAjoutes(new Set([...ajoutes, `${r.id}:${k}`]));
  };

  if (!etat) return <p className="text-sm text-muted-foreground">Chargement de l&apos;assistant…</p>;
  if (!etat.ia) return <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Aucun moteur d&apos;IA n&apos;est configuré pour le cabinet : l&apos;assistant n&apos;est pas disponible.</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">L&apos;assistant propose, vous décidez : rien n&apos;entre dans le projet sans votre accord, et chaque ligne ajoutée garde la mention de son origine jusqu&apos;à ce que vous la validiez dans l&apos;onglet Hypothèses. Chaque utilisation consomme des crédits IA.</p>
      {erreur && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{erreur}</p>}

      <Carte icone={<Wand2 className="h-5 w-5" />} titre="Préremplir les hypothèses à partir d'une description" aide="Décrivez le projet comme le porteur vous l'a présenté : activité, lieu, capacité, prix, équipe, locaux, équipements. L'assistant ne propose ni taux d'impôt, ni taux d'intérêt, ni financement.">
        <textarea className={`${champ} min-h-[110px]`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex. : boulangerie à Thiès, deux fours, environ 400 pains par jour vendus 150 F, trois employés, local loué 150 000 F par mois, ouverture tous les jours sauf le dimanche." />
        <button disabled={enCours !== null || description.trim().length < 20} onClick={() => void proposer()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><Sparkles className="h-4 w-4" />{enCours === "hypotheses" ? "Analyse…" : "Proposer des hypothèses"}</button>
        {sugg && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Propositions : cochez celles à ajouter (elles s&apos;ajoutent aux lignes existantes).</p>
            {sugg.revenus.map((l, k) => ligneSugg(`r${k}`, `Revenu : ${l.libelle}`, `${fmt(l.quantite)}${l.mode === "CLIENTS" || l.mode === "ABONNEMENT" ? ` × ${l.frequence}` : ""} à ${fmt(l.prix)}${l.mode === "COMMISSION" ? ` (commission ${l.taux} %)` : ""}, coût variable ${l.coutVariablePct} %`, l.note))}
            {sugg.chargesFixes.map((l, k) => ligneSugg(`c${k}`, `Charge : ${l.libelle}`, `${fmt(l.montant)} par an`, l.note))}
            {sugg.personnel.map((l, k) => ligneSugg(`p${k}`, `Poste : ${l.intitule}`, `${l.effectifs.join("/")} personne(s) à ${fmt(l.salaireBrutMensuel)} brut par mois`, l.note))}
            {sugg.investissements.map((l, k) => ligneSugg(`i${k}`, `Investissement : ${l.libelle}`, `${fmt(l.montant)}, amorti sur ${l.dureeAmortissement} ans`, l.note))}
            {sugg.bfr && ligneSugg("bfr", "Fonds de roulement", `clients ${sugg.bfr.delaiClientsJours} j, fournisseurs ${sugg.bfr.delaiFournisseursJours} j, stocks ${sugg.bfr.stockJoursAchats} j (remplace les délais actuels)`, sugg.bfr.note)}
            {sugg.questions.length > 0 && <div className="rounded-lg bg-muted/50 p-3 text-sm"><p className="font-semibold">Questions à poser au porteur</p><ul className="list-disc pl-5">{sugg.questions.map((q, k) => <li key={k}>{q}</li>)}</ul></div>}
            <button onClick={ajouterSuggestions} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white">Ajouter les lignes cochées</button>
          </div>
        )}
      </Carte>

      <Carte icone={<ShieldCheck className="h-5 w-5" />} titre="Relecture critique façon analyste crédit" aide="L'assistant relit les hypothèses, les états prévisionnels et les sections rédigées comme un comité de crédit : incohérences, hypothèses optimistes, oublis, faiblesses du financement, questions à préparer.">
        <button disabled={enCours !== null} onClick={() => void relire()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><Search className="h-4 w-4" />{enCours === "relecture" ? "Relecture…" : relecture ? "Relancer la relecture" : "Lancer la relecture"}</button>
        {relecture && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">Relecture du {new Date(relecture.le).toLocaleString("fr-FR")} — sur la version enregistrée du projet.</p>
            <p className="text-sm"><span className="font-bold">{AVIS[relecture.contenu.avis]}.</span> {relecture.contenu.synthese}</p>
            <ul className="space-y-2">{relecture.contenu.points.map((pt, k) => (
              <li key={k} className="rounded-lg border border-border p-3 text-sm">
                <div className="mb-1 flex gap-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${GRAVITE[pt.gravite]}`}>{pt.gravite === "MAJEURE" ? "Majeur" : pt.gravite === "MOYENNE" ? "Moyen" : "Mineur"}</span><span className="text-xs font-semibold text-muted-foreground">{CATEGORIE[pt.categorie]}</span></div>
                <p>{pt.constat}</p>{pt.suggestion && <p className="mt-1 text-muted-foreground">→ {pt.suggestion}</p>}
              </li>))}</ul>
            {relecture.contenu.questions.length > 0 && <div className="rounded-lg bg-muted/50 p-3 text-sm"><p className="font-semibold">Questions qu&apos;un banquier poserait</p><ul className="list-disc pl-5">{relecture.contenu.questions.map((q, k) => <li key={k}>{q}</li>)}</ul></div>}
          </div>
        )}
      </Carte>

      <Carte icone={<Globe className="h-5 w-5" />} titre="Recherche de marché sur internet" aide="Prix pratiqués, équipements et fournisseurs, loyers, données publiques de marché, concurrents. Seule la question ci-dessous est envoyée, telle que vous la voyez : jamais le nom du client, ses chiffres ou ses documents.">
        {!etat.rechercheWeb ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">La recherche sur internet n&apos;est disponible qu&apos;avec Claude (Anthropic). Le moteur configuré pour le cabinet ne la propose pas.</p> : (<>
          <div className="flex flex-wrap gap-2 text-xs">{([["prix", "Prix de vente"], ["equipements", "Équipements et fournisseurs"], ["marche", "Données de marché"], ["concurrents", "Concurrents"]] as const).map(([k, l]) => <button key={k} onClick={() => setQuestion(questionParDefaut(secteur, pays, k))} className="rounded-lg border border-border px-2 py-1 font-semibold">{l}</button>)}</div>
          <label className="block text-xs font-semibold text-muted-foreground">Question envoyée (modifiable)<textarea className={`${champ} mt-1 min-h-[80px]`} value={question} onChange={(e) => { setQuestion(e.target.value); setConfirme(false); }} /></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirme} onChange={(e) => setConfirme(e.target.checked)} />Je confirme que cette question ne contient aucune information confidentielle du client (nom, chiffres, documents).</label>
          <button disabled={enCours !== null || !confirme || question.trim().length < 15} onClick={() => void rechercher()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><Globe className="h-4 w-4" />{enCours === "recherche" ? "Recherche en cours (jusqu'à une minute)…" : "Lancer la recherche"}</button>
          <p className="text-xs text-muted-foreground">Les prix trouvés en ligne sont des ordres de grandeur, souvent incomplets ou anciens : à confirmer par des devis. La recherche doit être autorisée sur le compte Anthropic du cabinet.</p>
        </>)}
        {recherches.map((r) => (
          <div key={r.id} className="space-y-2 rounded-xl border border-border p-3">
            <p className="text-xs text-muted-foreground">{new Date(r.le).toLocaleString("fr-FR")} — « {r.question} »</p>
            <div className="whitespace-pre-line text-sm">{r.texte}</div>
            {r.valeurs.length > 0 && <div className="space-y-1"><p className="text-xs font-semibold">Montants sourcés à reprendre</p>{r.valeurs.map((v, k) => (
              <div key={k} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">{v.libelle}</span><span className="tabular-nums">{fmt(v.montant)}{v.unite ? ` / ${v.unite}` : ""}</span>
                <a href={v.source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary underline">source <ExternalLink className="h-3 w-3" /></a>
                {ajoutes.has(`${r.id}:${k}`) ? <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="h-3 w-3" />ajouté</span> : <button onClick={() => ajouterValeur(r, v, k)} className="rounded border border-border px-2 py-0.5 text-xs font-semibold">Ajouter aux hypothèses ({v.type === "INVESTISSEMENT" ? "investissement" : v.type === "CHARGE" ? "charge" : v.type === "SALAIRE" ? "poste" : "prix de vente"})</button>}
              </div>))}</div>}
            {r.sources.length > 0 && <details className="text-xs"><summary className="cursor-pointer font-semibold">Sources consultées ({r.sources.length})</summary><ul className="mt-1 space-y-0.5">{r.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-primary underline">{s.titre || s.url}</a>{s.date ? ` — ${s.date}` : ""}</li>)}</ul></details>}
          </div>
        ))}
      </Carte>
      <p className="flex items-center gap-1 text-xs text-muted-foreground"><AlertTriangle className="h-3 w-3" />Les propositions de l&apos;assistant sont des estimations : elles ne remplacent ni les devis, ni l&apos;étude de terrain, ni le jugement du cabinet.</p>
    </div>
  );
}
