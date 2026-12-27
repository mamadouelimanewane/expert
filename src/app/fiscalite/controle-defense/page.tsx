"use client";

import { useState } from "react";
import { RepriseDossier } from "@/components/fiscalite/RepriseDossier";
import {
  ShieldAlert,
  Clock,
  DollarSign,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Scale,
  Building,
  Layers,
  ArrowRight,
  TrendingDown,
} from "lucide-react";
import {
  PARAMETRES_PENALITES_A_VERIFIER,
  analyserDossierControleFiscal,
  tauxMajoration,
  type DossierControleFiscal,
  type ChefRedressementFiscal,
} from "@/lib/ohada/controle-fiscal-defense";

const DOSSIER_INIT: DossierControleFiscal = {
  contribuableNom: "Société Industrielle du Cap Vert SA",
  nineaRccm: "SN-DKR-2018-B-1234",
  centreDesImpots: "Direction des Grandes Entreprises de Dakar (DGE)",
  inspecteurNom: "M. Ndiaye, Inspecteur Principal",
  dateReceptionNotification: new Date(Date.now() - 10 * 86400000).toISOString().split("T")[0], // Reçu il y a 10 jours
  chefsRedressement: [
    {
      id: "CHEF-1",
      typeChef: "REJET_CHARGE_DEDUCTIBLE",
      exerciceConcerne: 2023,
      motifInspecteur: "Factures de sous-traitance sans NINEA mentionné (Art. 18 CGI).",
      baseRedressee: 85000000,
      tauxImposition: 30,
      droitsSimplesReclames: 25500000,
      degrePenalite: "MANQUEMENT_DELIBERE",
      estContestable: true,
      argumentsContestation: "Attestations de régularité fiscale fournies et preuve irréfragable des virements bancaires compensés.",
      baseAccepteeParContribuable: 0,
    },
    {
      id: "CHEF-2",
      typeChef: "OMISSION_RETENUE_BRS",
      exerciceConcerne: 2023,
      motifInspecteur: "Défaut de retenue BRS 5% sur honoraires d'ingénierie locale.",
      baseRedressee: 40000000,
      tauxImposition: 5,
      droitsSimplesReclames: 2000000,
      degrePenalite: "BONNE_FOI_STANDARD",
      estContestable: true,
      argumentsContestation: "Le prestataire bénéficiait d'une dispense légale d'agrément code des investissements.",
      baseAccepteeParContribuable: 0,
    },
    {
      id: "CHEF-3",
      typeChef: "REINTEGRATION_TVA",
      exerciceConcerne: 2024,
      motifInspecteur: "TVA déduite sur carburant pour véhicules de service affectés au transport.",
      baseRedressee: 12000000,
      tauxImposition: 18,
      droitsSimplesReclames: 2160000,
      degrePenalite: "BONNE_FOI_STANDARD",
      estContestable: false,
      argumentsContestation: "Dépense admise, demande d'abandon des pénalités à titre transactionnel.",
      baseAccepteeParContribuable: 12000000,
    },
  ],
};

export default function ControleFiscalDefensePage() {
  const [dossier, setDossier] = useState<DossierControleFiscal>(DOSSIER_INIT);
  const [copieEffectuee, setCopieEffectuee] = useState(false);
  const [exemple, setExemple] = useState(true);
  const chefVide = (): ChefRedressementFiscal => ({ id: `CHEF-${Date.now().toString(36)}`, typeChef: "REJET_CHARGE_DEDUCTIBLE", exerciceConcerne: new Date().getFullYear() - 1, motifInspecteur: "", baseRedressee: 0, tauxImposition: 30, droitsSimplesReclames: 0, degrePenalite: "BONNE_FOI_STANDARD", estContestable: true, argumentsContestation: "", baseAccepteeParContribuable: 0 });
  const [nouveauChef, setNouveauChef] = useState<ChefRedressementFiscal | null>(null);
  const maj = (champ: Partial<DossierControleFiscal>) => setDossier((d) => ({ ...d, ...champ }));

  const analyse = analyserDossierControleFiscal(dossier);

  const handleCopier = (texte: string) => {
    navigator.clipboard.writeText(texte);
    setCopieEffectuee(true);
    setTimeout(() => setCopieEffectuee(false), 2000);
  };

  const toggleContestation = (chefId: string) => {
    setDossier((prev) => ({
      ...prev,
      chefsRedressement: prev.chefsRedressement.map((c) =>
        c.id === chefId
          ? {
              ...c,
              estContestable: !c.estContestable,
              baseAccepteeParContribuable: !c.estContestable ? 0 : c.baseRedressee,
            }
          : c
      ),
    }));
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Bouclier & Défense en Contrôle Fiscal
            </h1>
            <p className="text-sm text-muted-foreground">
              Procédure contradictoire, calcul des pénalités, négociation transactionnelle et rédaction des mémoires
            </p>
          </div>
        </div>

        {/* Compte à rebours du délai de réponse */}
        <div
          className={`flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold ${
            analyse.joursRestantsPourRepondre <= 5
              ? "bg-rose-500/20 border-rose-500/40 text-rose-300 animate-pulse"
              : "bg-amber-500/10 border-amber-500/30 text-amber-300"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>
            {analyse.joursRestantsPourRepondre} jour(s) restant(s) (Échéance : {analyse.dateEcheanceReponse})
          </span>
        </div>
      </div>

      {/* Cartes KPI Globales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Total Réclamé par le Fisc
          </span>
          <div className="text-xl font-bold font-mono text-rose-400">
            {analyse.totalReclameParFisc.toLocaleString("fr-FR")} <span className="text-xs text-muted-foreground font-normal">FCFA</span>
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            Droits : {analyse.totalDroitsSimples.toLocaleString("fr-FR")} + Pénalités : {analyse.totalPenalitesReclamees.toLocaleString("fr-FR")}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Montant Contesté (Mémoire)
          </span>
          <div className="text-xl font-bold font-mono text-cyan-400">
            {analyse.montantTotalConteste.toLocaleString("fr-FR")} <span className="text-xs text-muted-foreground font-normal">FCFA</span>
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            Droits + pénalités contestés en droit
          </span>
        </div>

        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Proposition Transactionnelle
          </span>
          <div className="text-xl font-bold font-mono text-emerald-400">
            {analyse.propositionTransactionnelle.montantFinalTransaction.toLocaleString("fr-FR")} <span className="text-xs text-muted-foreground font-normal">FCFA</span>
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            Pénalités réduites à 10% sur 12 mois
          </span>
        </div>

        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Économie Négociée Potentielle
          </span>
          <div className="text-xl font-bold font-mono text-purple-400">
            {analyse.propositionTransactionnelle.economieTotaleRealisee.toLocaleString("fr-FR")} <span className="text-xs text-muted-foreground font-normal">FCFA</span>
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            Gains pour le client
          </span>
        </div>
      </div>

      {/* Main Grid: Chefs de Redressement & Mémoire Formel */}
      {exemple && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
        <span>La notification affichée est un <b>exemple</b>. Reprenez l&apos;identité du dossier contrôlé, puis saisissez les chefs de redressement de la notification reçue.</span>
        <button className="rounded border border-border px-2 py-1" onClick={() => { setDossier({ contribuableNom: "", nineaRccm: "", centreDesImpots: "", inspecteurNom: "", dateReceptionNotification: new Date().toISOString().slice(0, 10), chefsRedressement: [] }); setExemple(false); setNouveauChef(chefVide()); }}>Partir d&apos;une notification vierge</button>
      </div>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RepriseDossier aide="Raison sociale, NINEA et RCCM repris de la fiche du dossier contrôlé." surReprise={(d) => maj({ contribuableNom: d.dossier.nom, nineaRccm: [d.dossier.ninea, d.dossier.rccm].filter(Boolean).join(" / ") })} />
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-border p-3 text-xs">
          <label>Contribuable<input className="mt-0.5 w-full rounded border border-border bg-background p-1" value={dossier.contribuableNom} onChange={(e) => maj({ contribuableNom: e.target.value })} /></label>
          <label>NINEA / RCCM<input className="mt-0.5 w-full rounded border border-border bg-background p-1" value={dossier.nineaRccm} onChange={(e) => maj({ nineaRccm: e.target.value })} /></label>
          <label>Centre des impôts<input className="mt-0.5 w-full rounded border border-border bg-background p-1" value={dossier.centreDesImpots} onChange={(e) => maj({ centreDesImpots: e.target.value })} /></label>
          <label>Inspecteur<input className="mt-0.5 w-full rounded border border-border bg-background p-1" value={dossier.inspecteurNom} onChange={(e) => maj({ inspecteurNom: e.target.value })} /></label>
          <label className="col-span-2">Date de réception de la notification<input type="date" className="mt-0.5 w-full rounded border border-border bg-background p-1" value={dossier.dateReceptionNotification} onChange={(e) => maj({ dateReceptionNotification: e.target.value })} /></label>
        </div>
      </div>
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs space-y-2">
        <p><b>Taux de majoration et délai de réponse : à vérifier.</b> Ils dépendent du pays et du texte en vigueur (CGI, Livre des procédures fiscales) et ne sont pas tirés d&apos;une source dans cet outil. Reportez ceux de la notification reçue ou du texte applicable : les montants calculés en dépendent.</p>
        <div className="flex flex-wrap gap-3">
          {([["bonneFoi", "Bonne foi (%)"], ["manquementDelibere", "Manquement délibéré (%)"], ["manoeuvresFrauduleuses", "Manœuvres frauduleuses (%)"], ["delaiReponseJours", "Délai de réponse (jours)"]] as const).map(([k, l]) => <label key={k}>{l}<input type="number" min={0} className="ml-1 w-20 rounded border border-border bg-background p-1" value={(dossier.parametres ?? PARAMETRES_PENALITES_A_VERIFIER)[k]} onChange={(e) => maj({ parametres: { ...(dossier.parametres ?? PARAMETRES_PENALITES_A_VERIFIER), [k]: Number(e.target.value) } })} /></label>)}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Colonne gauche : Liste des chefs notifiés */}
        <div className="lg:col-span-6 space-y-4">
          <div className="p-5 rounded-xl bg-card/40 border border-border space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Layers className="w-4 h-4 text-rose-400" />
              Chefs de Redressement Notifiés ({dossier.chefsRedressement.length})
            </h2>
            <button className="text-xs underline" onClick={() => setNouveauChef(chefVide())}>+ Ajouter un chef de redressement</button>
            {nouveauChef && <div className="space-y-2 rounded-xl border border-rose-500/40 bg-card/60 p-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <label>Nature<select className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveauChef.typeChef} onChange={(e) => setNouveauChef({ ...nouveauChef, typeChef: e.target.value as ChefRedressementFiscal["typeChef"] })}><option value="REJET_CHARGE_DEDUCTIBLE">Rejet de charge déductible</option><option value="REINTEGRATION_TVA">Réintégration de TVA</option><option value="OMISSION_RETENUE_BRS">Omission de retenue (BRS)</option><option value="AMORTISSEMENT_EXCEDENTAIRE">Amortissement excédentaire</option><option value="PROVISION_NON_DEDUCTIBLE">Provision non déductible</option><option value="INCOHERENCE_CHIFFRE_AFFAIRES">Incohérence du chiffre d&apos;affaires</option></select></label>
                <label>Exercice<input type="number" className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveauChef.exerciceConcerne} onChange={(e) => setNouveauChef({ ...nouveauChef, exerciceConcerne: Number(e.target.value) })} /></label>
                <label>Base redressée (FCFA)<input type="number" className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveauChef.baseRedressee} onChange={(e) => setNouveauChef({ ...nouveauChef, baseRedressee: Number(e.target.value) })} /></label>
                <label>Taux d&apos;imposition appliqué (%)<input type="number" className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveauChef.tauxImposition} onChange={(e) => setNouveauChef({ ...nouveauChef, tauxImposition: Number(e.target.value) })} /></label>
                <label>Droits simples réclamés (FCFA)<input type="number" className="mt-0.5 w-full rounded border border-border bg-background p-1" placeholder="base × taux si vide" value={nouveauChef.droitsSimplesReclames || ""} onChange={(e) => setNouveauChef({ ...nouveauChef, droitsSimplesReclames: Number(e.target.value) })} /></label>
                <label>Qualification retenue par l&apos;inspecteur<select className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveauChef.degrePenalite} onChange={(e) => setNouveauChef({ ...nouveauChef, degrePenalite: e.target.value as ChefRedressementFiscal["degrePenalite"] })}><option value="BONNE_FOI_STANDARD">Bonne foi</option><option value="MANQUEMENT_DELIBERE">Manquement délibéré</option><option value="MANOEUVRES_FRAUDULEUSES">Manœuvres frauduleuses</option></select></label>
                <label className="col-span-2">Motif de l&apos;inspecteur<input className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveauChef.motifInspecteur} onChange={(e) => setNouveauChef({ ...nouveauChef, motifInspecteur: e.target.value })} /></label>
                <label className="col-span-2">Arguments de contestation<textarea className="mt-0.5 h-16 w-full rounded border border-border bg-background p-1" value={nouveauChef.argumentsContestation} onChange={(e) => setNouveauChef({ ...nouveauChef, argumentsContestation: e.target.value })} /></label>
              </div>
              <div className="flex gap-2"><button disabled={!nouveauChef.motifInspecteur || nouveauChef.baseRedressee <= 0} className="rounded bg-rose-600 px-3 py-1 text-white disabled:opacity-50" onClick={() => { const c = { ...nouveauChef, droitsSimplesReclames: nouveauChef.droitsSimplesReclames || Math.round((nouveauChef.baseRedressee * nouveauChef.tauxImposition) / 100) }; setDossier((d) => ({ ...d, chefsRedressement: [...d.chefsRedressement, c] })); setNouveauChef(null); }}>Ajouter</button><button className="underline" onClick={() => setNouveauChef(null)}>Annuler</button></div>
            </div>}

            <div className="space-y-3">
              {dossier.chefsRedressement.map((chef) => (
                <div
                  key={chef.id}
                  className="p-4 bg-card/60 rounded-xl border border-border space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-foreground">
                        {chef.typeChef.replace(/_/g, " ")} — Ex. {chef.exerciceConcerne}
                      </div>
                      <div className="text-muted-foreground mt-0.5">{chef.motifInspecteur}</div>
                      <button className="mt-1 text-[10px] text-red-500 underline" onClick={() => setDossier((d) => ({ ...d, chefsRedressement: d.chefsRedressement.filter((c) => c.id !== chef.id) }))}>retirer</button>
                    </div>
                    <button
                      onClick={() => toggleContestation(chef.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition ${
                        chef.estContestable
                          ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                          : "bg-muted/30 text-muted-foreground border-border"
                      }`}
                    >
                      {chef.estContestable ? "Contesté" : "Admis"}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/40 font-mono text-[11px]">
                    <div>
                      <span className="text-muted-foreground block">Base notifiée</span>
                      <span className="font-bold text-foreground">
                        {chef.baseRedressee.toLocaleString("fr-FR")} FCFA
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Droits simples ({chef.tauxImposition}%)</span>
                      <span className="font-bold text-rose-400">
                        {chef.droitsSimplesReclames.toLocaleString("fr-FR")} FCFA
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Majoration</span>
                      <span className="font-bold text-amber-400">
                        {Math.round(tauxMajoration(chef.degrePenalite, dossier.parametres) * 100)} % (à vérifier)
                      </span>
                    </div>
                  </div>

                  {chef.estContestable && (
                    <div className="p-2.5 bg-muted/20 border border-border/60 rounded text-[11px] text-muted-foreground">
                      <span className="font-semibold text-foreground block mb-0.5">Moyen de défense invoqué :</span>
                      <span>{chef.argumentsContestation}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Colonne droite : Mémoire en réponse */}
        <div className="lg:col-span-6 space-y-4">
          <div className="p-5 rounded-xl bg-card/40 border border-border space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-cyan-400" />
                Mémoire en réponse (projet à relire)
              </h2>
              <button
                onClick={() => handleCopier(analyse.memoireReponseFormel)}
                className="flex items-center gap-1.5 px-3 py-1 bg-card/60 hover:bg-card border border-border rounded text-xs font-medium transition"
              >
                {copieEffectuee ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Copié !
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copier le Mémoire
                  </>
                )}
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-mono text-[11px] text-muted-foreground bg-muted/10 p-3.5 rounded-lg border border-border leading-relaxed max-h-[500px] overflow-y-auto">
              {analyse.memoireReponseFormel}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
