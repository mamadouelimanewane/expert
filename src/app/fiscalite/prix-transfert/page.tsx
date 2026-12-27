"use client";

import { useState } from "react";
import { RepriseDossier } from "@/components/fiscalite/RepriseDossier";
import {
  Globe,
  ShieldAlert,
  FileText,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Layers,
  ArrowRight,
  TrendingDown,
  Building,
} from "lucide-react";
import {
  evaluerFluxIntragroupe,
  genererDossierPrixTransfert,
  type FluxIntragroupe,
  type TypeFluxIntragroupe,
} from "@/lib/ohada/prix-de-transfert";

const FLUX_EXEMPLES: FluxIntragroupe[] = [
  {
    id: "FLUX-01",
    typeFlux: "MANAGEMENT_FEES",
    entiteEmettrice: "Holding Paris SAS (France)",
    entiteBeneficiaire: "Société Dakar SA (Sénégal)",
    paysPartenaire: "FR",
    montantFactureAnnuel: 65000000,
    methodeUtilisee: "COST_PLUS",
    margeAppliqueeTaux: 5,
    cleRepartition: "CHIFFRE_AFFAIRES",
    justificatifsDisponibles: true,
    tauxRetenueSourceApplique: 10,
  },
  {
    id: "FLUX-02",
    typeFlux: "ASSISTANCE_TECHNIQUE_IT",
    entiteEmettrice: "Tech Hub London Ltd (Royaume-Uni)",
    entiteBeneficiaire: "Société Dakar SA (Sénégal)",
    paysPartenaire: "GB",
    montantFactureAnnuel: 140000000,
    methodeUtilisee: "TNMM",
    margeAppliqueeTaux: 11,
    cleRepartition: "COUTS_DIRECTS",
    justificatifsDisponibles: false,
    tauxRetenueSourceApplique: 15,
  },
  {
    id: "FLUX-03",
    typeFlux: "REDEVANCES_MARQUES_BREVETS",
    entiteEmettrice: "Brand Holdings Lux (Luxembourg)",
    entiteBeneficiaire: "Société Dakar SA (Sénégal)",
    paysPartenaire: "LU",
    montantFactureAnnuel: 95000000,
    methodeUtilisee: "CUP",
    margeAppliqueeTaux: 5,
    cleRepartition: "CHIFFRE_AFFAIRES",
    justificatifsDisponibles: true,
    tauxRetenueSourceApplique: 10,
  },
];

export default function PrixDeTransfertPage() {
  const [caBeneficiaire, setCaBeneficiaire] = useState(1800000000); // 1.8 Mds
  const [rexBeneficiaire, setRexBeneficiaire] = useState(220000000);
  const [fluxList, setFluxList] = useState<FluxIntragroupe[]>(FLUX_EXEMPLES);
  const [exemples, setExemples] = useState(true);
  const [beneficiaire, setBeneficiaire] = useState("Filiale (dossier)");
  const fluxVide = (): FluxIntragroupe => ({ id: `FLUX-${Date.now().toString(36)}`, typeFlux: "MANAGEMENT_FEES", entiteEmettrice: "", entiteBeneficiaire: beneficiaire, paysPartenaire: "FR", montantFactureAnnuel: 0, methodeUtilisee: "COST_PLUS", margeAppliqueeTaux: 5, cleRepartition: "CHIFFRE_AFFAIRES", justificatifsDisponibles: false, tauxRetenueSourceApplique: 0 });
  const [nouveau, setNouveau] = useState<FluxIntragroupe | null>(null);
  const [selectedFluxId, setSelectedFluxId] = useState<string>(FLUX_EXEMPLES[0].id);
  const [copieEffectuee, setCopieEffectuee] = useState(false);

  // Taux d'IS et de majorations : dépendent du pays de la filiale et du texte en vigueur, à vérifier.
  const [tauxIS, setTauxIS] = useState(30);
  const [tauxPenalites, setTauxPenalites] = useState(35);
  const dossier = genererDossierPrixTransfert(fluxList, caBeneficiaire, rexBeneficiaire, { tauxIS: tauxIS / 100, tauxPenalites: tauxPenalites / 100 });
  const selectedAnalyse =
    dossier.analysesFlux.find((a) => a.flux.id === selectedFluxId) || dossier.analysesFlux[0];

  const handleCopier = (texte: string) => {
    navigator.clipboard.writeText(texte);
    setCopieEffectuee(true);
    setTimeout(() => setCopieEffectuee(false), 2000);
  };

  const badgeColorRisque = (niveau: string) => {
    switch (niveau) {
      case "FAIBLE":
        return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
      case "MODERE":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "ELEVE":
        return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      default:
        return "bg-rose-500/20 text-rose-400 border-rose-500/30";
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Prix de Transfert & Management Fees
            </h1>
            <p className="text-sm text-muted-foreground">
              Audit des flux intragroupes, conformité pleine concurrence et documentation Local File OHADA
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-xs text-muted-foreground block">Chiffre d'Affaires Filiale</span>
            <input
              type="number"
              value={caBeneficiaire}
              onChange={(e) => setCaBeneficiaire(Number(e.target.value))}
              className="w-36 bg-card/60 border border-border rounded px-2.5 py-1 text-sm text-right font-mono"
            />
            <span className="text-xs text-muted-foreground ml-1">FCFA</span>
          </div>
          <div className="text-right">
            <span className="text-xs text-muted-foreground block">Résultat d&apos;exploitation</span>
            <input
              type="number"
              value={rexBeneficiaire}
              onChange={(e) => setRexBeneficiaire(Number(e.target.value))}
              className="w-36 bg-card/60 border border-border rounded px-2.5 py-1 text-sm text-right font-mono"
            />
            <span className="text-xs text-muted-foreground ml-1">FCFA</span>
          </div>
        </div>
      </div>

      <RepriseDossier aide="Chiffre d'affaires (701 à 707) et résultat d'exploitation repris de la balance de la filiale. Les transactions intragroupes se saisissent ci-dessous." surReprise={(d) => {
        if (d.agregats.comptes) { setCaBeneficiaire(d.agregats.chiffreAffaires); setRexBeneficiaire(d.agregats.resultatExploitation); }
        setBeneficiaire(d.dossier.nom);
        setFluxList((l) => l.map((f) => ({ ...f, entiteBeneficiaire: d.dossier.nom })));
      }} />
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3 text-xs">
        <span><b>Paramètres à vérifier</b> pour le pays de la filiale : ils ne sont pas tirés d&apos;une source dans cet outil. Les fourchettes de marge et plafonds par nature de flux sont des repères indicatifs, à remplacer par l&apos;étude de comparables du dossier.</span>
        <label>Taux d&apos;IS (%)<input type="number" min={0} className="ml-1 w-16 rounded border border-border bg-background p-1" value={tauxIS} onChange={(e) => setTauxIS(Number(e.target.value))} /></label>
        <label>Majorations et intérêts (% des droits)<input type="number" min={0} className="ml-1 w-16 rounded border border-border bg-background p-1" value={tauxPenalites} onChange={(e) => setTauxPenalites(Number(e.target.value))} /></label>
      </div>
      {exemples && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
        <span>Les transactions affichées sont des <b>exemples</b> : remplacez-les par celles du dossier (factures intragroupe, conventions).</span>
        <button className="rounded border border-border px-2 py-1" onClick={() => { setFluxList([]); setExemples(false); setNouveau(fluxVide()); }}>Retirer les exemples et saisir les miennes</button>
      </div>}

      {/* KPI Cards Globales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Volume des Flux Intragroupes
          </span>
          <div className="text-xl font-bold font-mono text-foreground">
            {dossier.totalFluxIntragroupe.toLocaleString("fr-FR")} <span className="text-xs font-normal text-muted-foreground">FCFA</span>
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            {fluxList.length} contrat(s) audité(s)
          </span>
        </div>

        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Montant Exposé à Réintégration
          </span>
          <div className="text-xl font-bold font-mono text-rose-400">
            {dossier.montantTotalExposeRisque.toLocaleString("fr-FR")} <span className="text-xs font-normal text-muted-foreground">FCFA</span>
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            Défaut de preuve ou dépassement
          </span>
        </div>

        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Risque Financier Estimé (IS + Pénalités)
          </span>
          <div className="text-xl font-bold font-mono text-amber-400">
            {dossier.redressementEstimeGlobal.toLocaleString("fr-FR")} <span className="text-xs font-normal text-muted-foreground">FCFA</span>
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            IS {tauxIS} % + majorations {tauxPenalites} % (à vérifier)
          </span>
        </div>

        <div className="p-4 rounded-xl bg-card/40 border border-border">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground block mb-1">
            Score Conformité Documentation
          </span>
          <div className="text-xl font-bold font-mono text-emerald-400">
            {dossier.scoreConformiteDossier}%
          </div>
          <span className="text-xs text-muted-foreground mt-1 block">
            Directives UEMOA & Local File
          </span>
        </div>
      </div>

      {/* Main Grid: Liste des flux + Détails */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Colonne gauche : Liste des transactions intragroupes */}
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            Transactions Intragroupes ({fluxList.length})
          </h2>
          <button className="text-xs underline" onClick={() => setNouveau(fluxVide())}>+ Ajouter une transaction</button>
          {nouveau && <div className="space-y-2 rounded-xl border border-indigo-500/40 bg-card/60 p-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <label>Nature<select className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveau.typeFlux} onChange={(e) => setNouveau({ ...nouveau, typeFlux: e.target.value as FluxIntragroupe["typeFlux"] })}><option value="MANAGEMENT_FEES">Frais de siège (management fees)</option><option value="REDEVANCES_MARQUES_BREVETS">Redevances marques / brevets</option><option value="ASSISTANCE_TECHNIQUE_IT">Assistance technique / informatique</option><option value="ACHATS_VENTES_MARCHANDISES">Achats / ventes de marchandises</option><option value="INTERETS_COMPTE_COURANT">Intérêts de compte courant</option></select></label>
              <label>Pays du partenaire (code)<input className="mt-0.5 w-full rounded border border-border bg-background p-1 uppercase" maxLength={2} value={nouveau.paysPartenaire} onChange={(e) => setNouveau({ ...nouveau, paysPartenaire: e.target.value.toUpperCase() })} /></label>
              <label>Entité qui facture<input className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveau.entiteEmettrice} onChange={(e) => setNouveau({ ...nouveau, entiteEmettrice: e.target.value })} /></label>
              <label>Montant annuel (FCFA)<input type="number" className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveau.montantFactureAnnuel} onChange={(e) => setNouveau({ ...nouveau, montantFactureAnnuel: Number(e.target.value) })} /></label>
              <label>Méthode<select className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveau.methodeUtilisee} onChange={(e) => setNouveau({ ...nouveau, methodeUtilisee: e.target.value as FluxIntragroupe["methodeUtilisee"] })}><option value="COST_PLUS">Coût majoré</option><option value="TNMM">Marge nette (TNMM)</option><option value="RESALE_PRICE">Prix de revente</option><option value="CUP">Prix comparable (CUP)</option></select></label>
              <label>Marge appliquée (%)<input type="number" className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveau.margeAppliqueeTaux} onChange={(e) => setNouveau({ ...nouveau, margeAppliqueeTaux: Number(e.target.value) })} /></label>
              <label>Clé de répartition<select className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveau.cleRepartition} onChange={(e) => setNouveau({ ...nouveau, cleRepartition: e.target.value as FluxIntragroupe["cleRepartition"] })}><option value="CHIFFRE_AFFAIRES">Chiffre d&apos;affaires</option><option value="EFFECTIF">Effectif</option><option value="COUTS_DIRECTS">Coûts directs</option><option value="TEMPS_PASSE">Temps passé</option></select></label>
              <label>Retenue à la source appliquée (%)<input type="number" className="mt-0.5 w-full rounded border border-border bg-background p-1" value={nouveau.tauxRetenueSourceApplique} onChange={(e) => setNouveau({ ...nouveau, tauxRetenueSourceApplique: Number(e.target.value) })} /></label>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={nouveau.justificatifsDisponibles} onChange={(e) => setNouveau({ ...nouveau, justificatifsDisponibles: e.target.checked })} /> Justificatifs disponibles (livrables, feuilles de temps, rapports)</label>
            <div className="flex gap-2"><button disabled={!nouveau.entiteEmettrice || nouveau.montantFactureAnnuel <= 0} className="rounded bg-indigo-600 px-3 py-1 text-white disabled:opacity-50" onClick={() => { setFluxList((l) => [...l, { ...nouveau, entiteBeneficiaire: beneficiaire }]); setSelectedFluxId(nouveau.id); setNouveau(null); }}>Ajouter</button><button className="underline" onClick={() => setNouveau(null)}>Annuler</button></div>
          </div>}

          <div className="space-y-2">
            {dossier.analysesFlux.map((a) => {
              const isSelected = a.flux.id === selectedFluxId;
              return (
                <div
                  key={a.flux.id}
                  onClick={() => setSelectedFluxId(a.flux.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? "bg-card/90 border-indigo-500/50 shadow-sm"
                      : "bg-card/30 border-border hover:bg-card/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm">{a.flux.typeFlux.replace(/_/g, " ")} <button className="ml-2 text-[10px] font-normal text-red-500 underline" onClick={(e) => { e.stopPropagation(); setFluxList((l) => l.filter((f) => f.id !== a.flux.id)); }}>retirer</button></div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {a.flux.entiteEmettrice} ➔ {a.flux.entiteBeneficiaire}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeColorRisque(
                        a.risqueFiscalNiveau
                      )}`}
                    >
                      {a.risqueFiscalNiveau}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-muted-foreground">Rémunération : </span>
                      <span className="font-mono font-bold text-foreground">
                        {a.flux.montantFactureAnnuel.toLocaleString("fr-FR")} FCFA
                      </span>
                    </div>
                    <span className="text-muted-foreground font-mono">
                      Méthode : {a.flux.methodeUtilisee} ({a.flux.margeAppliqueeTaux}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Colonne droite : Détails du flux & Benchmark de pleine concurrence */}
        {!selectedAnalyse ? <div className="lg:col-span-7 rounded-xl border border-border p-5 text-sm text-muted-foreground">Ajoutez une transaction intragroupe pour l&apos;analyser.</div> : <div className="lg:col-span-7 space-y-4">
          <div className="p-5 rounded-xl bg-card/40 border border-border space-y-5">
            {/* Header transaction */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <span className="text-xs text-muted-foreground font-mono">
                  {selectedAnalyse.flux.id} • Méthode {selectedAnalyse.flux.methodeUtilisee}
                </span>
                <h2 className="text-xl font-bold">
                  {selectedAnalyse.flux.typeFlux.replace(/_/g, " ")}
                </h2>
                <span className="text-xs text-indigo-400">
                  Partenaire : {selectedAnalyse.flux.entiteEmettrice} ({selectedAnalyse.flux.paysPartenaire})
                </span>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${badgeColorRisque(
                  selectedAnalyse.risqueFiscalNiveau
                )}`}
              >
                Risque Fiscal : {selectedAnalyse.risqueFiscalNiveau}
              </span>
            </div>

            {/* Benchmark pleine concurrence */}
            <div className="p-4 bg-card/60 rounded-xl border border-border space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Fourchette Interquartile de Pleine Concurrence (OCDE)
              </h3>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="p-2.5 bg-card/80 rounded border border-border">
                  <span className="text-[10px] text-muted-foreground block">Minimum</span>
                  <span className="font-mono font-bold text-foreground">
                    {selectedAnalyse.intervallePleineConcurrence.min}%
                  </span>
                </div>
                <div className="p-2.5 bg-card/80 rounded border border-border">
                  <span className="text-[10px] text-muted-foreground block">Médiane</span>
                  <span className="font-mono font-bold text-blue-400">
                    {selectedAnalyse.intervallePleineConcurrence.mediane}%
                  </span>
                </div>
                <div className="p-2.5 bg-card/80 rounded border border-border">
                  <span className="text-[10px] text-muted-foreground block">Maximum</span>
                  <span className="font-mono font-bold text-foreground">
                    {selectedAnalyse.intervallePleineConcurrence.max}%
                  </span>
                </div>
                <div className="p-2.5 bg-card/80 rounded border border-border">
                  <span className="text-[10px] text-muted-foreground block">Taux Appliqué</span>
                  <span
                    className={`font-mono font-bold ${
                      selectedAnalyse.conformePleineConcurrence
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {selectedAnalyse.flux.margeAppliqueeTaux}%
                  </span>
                </div>
              </div>
            </div>

            {/* Points de vigilance fiscale */}
            {selectedAnalyse.pointsDeVigilance.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Alertes & Motifs de Redressement Détectés
                </h3>
                <div className="space-y-1.5">
                  {selectedAnalyse.pointsDeVigilance.map((pt, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-300"
                    >
                      {pt}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sommaire Local File */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Extrait Documentation Fichier Local (Local File)
                </span>
                <button
                  onClick={() => handleCopier(dossier.sommaireLocalFile)}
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
                      Copier le Local File
                    </>
                  )}
                </button>
              </div>

              <pre className="whitespace-pre-wrap font-mono text-[11px] text-muted-foreground bg-muted/10 p-3.5 rounded-lg border border-border leading-relaxed max-h-52 overflow-y-auto">
                {dossier.sommaireLocalFile}
              </pre>
            </div>
          </div>
        </div>}
      </div>
    </div>
  );
}
