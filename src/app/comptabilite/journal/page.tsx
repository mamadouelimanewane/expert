"use client";

import { BandeauHorsLigne } from "@/components/hors-ligne/BandeauHorsLigne";
import { disponible, enLigne, mettreEnFile } from "@/lib/hors-ligne/file-attente";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { intituleCompte } from "@/lib/compta/plan";
import OngletTiers from "@/components/compta/OngletTiers";
import OngletModules from "@/components/compta/OngletModules";
import OngletRevision from "@/components/compta/OngletRevision";
import OngletParametres from "@/components/compta/OngletParametres";
import OngletInventaire from "@/components/compta/OngletInventaire";
import OngletCloture from "@/components/compta/OngletCloture";
import OngletImmobilisations from "@/components/compta/OngletImmobilisations";
import OngletDossierRevision from "@/components/compta/OngletDossierRevision";
import OngletAssistant from "@/components/compta/OngletAssistant";
import ConnexionsBancaires from "@/components/compta/ConnexionsBancaires";
import OngletAnalyse from "@/components/compta/OngletAnalyse";
import OngletEmprunts from "@/components/compta/OngletEmprunts";
import SuiviEcriture from "@/components/compta/SuiviEcriture";
import ReglesBancaires from "@/components/compta/ReglesBancaires";
import OngletSMT from "@/components/compta/OngletSMT";
import OngletSituation from "@/components/compta/OngletSituation";
import OngletCalendrierLiasse from "@/components/compta/OngletCalendrierLiasse";
import OngletFinExercicePlus from "@/components/compta/OngletFinExercicePlus";
import OngletTvaPaie from "@/components/compta/OngletTvaPaie";
import OngletControlesBudget from "@/components/compta/OngletControlesBudget";
import OngletEntite from "@/components/compta/OngletEntite";
import SelecteurGroupe from "@/components/compta/SelecteurGroupe";
import OngletSocial from "@/components/compta/OngletSocial";
import OngletAnnexe from "@/components/compta/OngletAnnexe";
import OngletRisques from "@/components/compta/OngletRisques";
import OngletSyntheseRevision from "@/components/compta/OngletSyntheseRevision";
import ExportSage from "@/components/compta/ExportSage";
import OngletEtablissements from "@/components/compta/OngletEtablissements";
import OngletContrats from "@/components/compta/OngletContrats";
import OngletControleInterne from "@/components/compta/OngletControleInterne";
import OngletAnalytique, { type Section } from "@/components/compta/OngletAnalytique";
import SaisieRapide, { type Preparation } from "@/components/compta/SaisieRapide";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

type Client = { id: string; name: string };
type Journal = { code: string; libelle: string };
type Ligne = { devise?: string | null; montantDevise?: number | null; cours?: number | null; id?: string; compte: string; libelle?: string; debit: number; credit: number; lettrage?: string | null; lettragePartiel?: string | null; validee?: boolean; tiersId?: string | null; echeance?: string | null; ventilation?: { sectionId: string; pct: number }[] | null };
type TiersRef = { id: string; code: string; nom: string; compteCollectif: string; delaiPaiementJours: number; actif: boolean };
type Ecriture = { id: string; journal: string; numero: number | null; date: string; periode: string; piece: string | null; libelle: string; statut: string; origine: string; lignes: Ligne[]; soumiseLe?: string | null; motifRenvoi?: string | null; etablissementId?: string | null };
type Verrou = { periode: string; cloture: boolean };
type LigneBal = { compte: string; intitule: string; debit: number; credit: number; soldeDebiteur: number; soldeCrediteur: number };

const ONGLETS = ["Saisie", "Entité (société, ONG, GIE)", "Établissements", "Écritures", "Tiers", "Grand livre & lettrage", "Balance", "Situation intermédiaire", "Analyse financière", "Trésorerie simplifiée (SMT)", "Rapprochement bancaire", "Paie, immobilisations & stocks", "Contrats à long terme", "Immobilisations & provisions", "Emprunts", "Subventions, social & archives", "Analytique & budgets", "Révision", "Contrôles, budget & circularisation", "Dossier de révision", "Contrôle interne", "Synthèse de révision", "Assistant", "Inventaire & extournes", "Flux, fiscal & cut-off", "TVA, dérogatoires & paie", "Déclarations & états", "Annexe & capitaux propres", "Provisions, engagements & impôt", "Calendrier fiscal & liasse", "Clôture", "Périodes & clôture", "Reprise & export", "Paramètres & plan"] as const;
/** Onglets regroupés par étape du travail comptable : on choisit l'étape, puis l'onglet. */
const GROUPES_ONGLETS: { titre: string; onglets: (typeof ONGLETS)[number][] }[] = [
  { titre: "Saisie & tiers", onglets: ["Saisie", "Écritures", "Tiers", "Rapprochement bancaire", "Grand livre & lettrage", "Balance"] },
  { titre: "Dossier & structure", onglets: ["Entité (société, ONG, GIE)", "Établissements", "Paramètres & plan", "Reprise & export"] },
  { titre: "Opérations spécifiques", onglets: ["Paie, immobilisations & stocks", "Immobilisations & provisions", "Emprunts", "Contrats à long terme", "Subventions, social & archives", "Analytique & budgets"] },
  { titre: "Analyse & pilotage", onglets: ["Situation intermédiaire", "Analyse financière", "Trésorerie simplifiée (SMT)", "Assistant"] },
  { titre: "Révision", onglets: ["Révision", "Contrôles, budget & circularisation", "Dossier de révision", "Contrôle interne", "Synthèse de révision"] },
  { titre: "Fiscalité & déclarations", onglets: ["TVA, dérogatoires & paie", "Déclarations & états", "Calendrier fiscal & liasse", "Flux, fiscal & cut-off"] },
  { titre: "Clôture", onglets: ["Inventaire & extournes", "Provisions, engagements & impôt", "Annexe & capitaux propres", "Clôture", "Périodes & clôture"] },
];

/** Identifiant d'onglet utilisable dans l'adresse (?onglet=declarations-etats). */
const slugOnglet = (o: string) => o.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fmt = (n: number) => (n ? n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : "");
const vide = (): Ligne => ({ compte: "", libelle: "", debit: 0, credit: 0 });

export default function JournalComptablePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientsCharges, setClientsCharges] = useState(false);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number]>("Saisie");
  const [journaux, setJournaux] = useState<Journal[]>([]);
  const [verrous, setVerrous] = useState<Verrou[]>([]);
  const [tiersListe, setTiersListe] = useState<TiersRef[]>([]);
  const [sectionsListe, setSectionsListe] = useState<Section[]>([]);
  const [moisExercice, setMoisExercice] = useState<string[]>([]);
  const [comptesDefaut, setComptesDefaut] = useState<Record<string, string>>({});
  const [tauxRetenues, setTauxRetenues] = useState<Record<string, number>>({});
  const [retenues, setRetenues] = useState<{ mois: string; lignes: { date: string; libelle: string; montant: number; tiers: string | null }[]; total: number }[] | null>(null);
  const [planDossier, setPlanDossier] = useState<{ numero: string; intitule: string; actif: boolean }[]>([]);
  const [bornesEx, setBornesEx] = useState<{ debut: string; fin: string } | null>(null);
  const [exercicesDef, setExercicesDef] = useState<{ id: string; code: number; debut: string; fin: string }[]>([]);
  const [nouvelEx, setNouvelEx] = useState({ debut: "", fin: "" });
  const [pageEcr, setPageEcr] = useState(1);
  const [pagesEcr, setPagesEcr] = useState(1);
  const [totalEcr, setTotalEcr] = useState(0);
  const [nbBrouillons, setNbBrouillons] = useState(0);
  const [nbSoumises, setNbSoumises] = useState(0);
  const [filtreStatut, setFiltreStatut] = useState("");
  const [recherche, setRecherche] = useState("");
  const [deviseOuverte, setDeviseOuverte] = useState<number | null>(null);
  const [suivi, setSuivi] = useState<string | null>(null);
  const [structure, setStructure] = useState("SOCIETE");
  const [historique, setHistorique] = useState<{ id: string; lignes: { action: string; createdAt: string; par: string | null; detail: Record<string, unknown> | null }[] } | null>(null);
  const [ventilOuverte, setVentilOuverte] = useState<number | null>(null);
  const [ecritures, setEcritures] = useState<Ecriture[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  // Saisie
  const [enEdition, setEnEdition] = useState<string | null>(null);
  const [journal, setJournal] = useState("OD");
  const [etablissementSaisie, setEtablissementSaisie] = useState("");
  const [etablissementsListe, setEtablissementsListe] = useState<{ id: string; code: string; libelle: string; actif: boolean }[]>([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [piece, setPiece] = useState("");
  const [libelle, setLibelle] = useState("");
  const [lignes, setLignes] = useState<Ligne[]>([vide(), vide()]);
  const [documentId, setDocumentId] = useState<string | null>(null);

  // États
  const [compteGL, setCompteGL] = useState("");
  const [grandLivre, setGrandLivre] = useState<{ intitule: string; lignes: (Ligne & { id: string; date: string; journal?: string; numero?: number; piece?: string; solde: number })[] } | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [bal, setBal] = useState<{ lignes: LigneBal[]; totaux: Omit<LigneBal, "compte" | "intitule"> } | null>(null);
  const [resultat, setResultat] = useState<number | null>(null);
  const [brouillard, setBrouillard] = useState(false);
  const [periodeReprise, setPeriodeReprise] = useState(new Date().toISOString().slice(0, 7));

  // Rapprochement
  const [periodeRap, setPeriodeRap] = useState(new Date().toISOString().slice(0, 7));
  const [compteRap, setCompteRap] = useState("");
  const [rap, setRap] = useState<{ compte: string; comptes: { compteBanque: string; banque: string }[]; releves: { id: string; date: string; libelle: string; montant: number; sens: string }[]; lignes: { id: string; date: string; libelle: string; debit: number; credit: number; validee: boolean }[]; liens: { id: string; ligneReleveId: string; ligneEcritureId: string; auto: boolean }[]; affectations?: Record<string, { compte: string; regle: string | null }>; etat: { soldeJournal: number; soldeReleve: number; ecart: number; justifie: boolean; nonPointesJournal: number; nonPointesReleve: number } } | null>(null);
  const [selReleve, setSelReleve] = useState<string | null>(null);
  const [selJournal, setSelJournal] = useState<string | null>(null);

  // Déclarations
  const [periodeTVA, setPeriodeTVA] = useState(new Date().toISOString().slice(0, 7));
  const [creditTVA, setCreditTVA] = useState(0);
  const [reint, setReint] = useState(0);
  const [deduc, setDeduc] = useState(0);
  const [decl, setDecl] = useState<{ type: string; periode: string; montant: number | null; echeance: string; echeanceAConfirmer?: boolean; ecritures: number; calcul: Record<string, unknown> & { simulation?: { is: number; impotMinimum: number; isDu: number; minimumApplique: boolean; tauxIS: number; avertissements: string[] } | null; avertissement?: string | null } } | null>(null);

  // Import
  const [typeImport, setTypeImport] = useState<"ECRITURES" | "OUVERTURE" | "TIERS" | "IMMOBILISATIONS" | "PAIE">("ECRITURES");
  const [contenuImport, setContenuImport] = useState("");
  const [nomFichier, setNomFichier] = useState("");
  const [dateOuverture, setDateOuverture] = useState(`${new Date().getFullYear()}-01-01`);
  const [apercuImport, setApercuImport] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (Number(q.get("exercice"))) setExercice(Number(q.get("exercice")));
    const o = q.get("onglet"); const trouve = o ? ONGLETS.find((x) => x === o || slugOnglet(x) === o) : undefined;
    if (trouve) setOnglet(trouve);
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); setClientsCharges(true); const voulu = q.get("clientId"); setClientId(voulu && l.some((c) => c.id === voulu) ? voulu : dossierParDefaut(l)); }).catch(() => setClientsCharges(true));
  }, []);

  const appel = useCallback(async (url: string, init?: RequestInit) => {
    const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setMessage({ ok: false, texte: d.error ?? "Erreur." });
    return r.ok ? d : null;
  }, []);

  const charger = useCallback(async () => {
    if (!clientId) return;
    const [j, e] = await Promise.all([appel(`/api/compta/journaux?clientId=${clientId}&exercice=${exercice}`), appel(`/api/compta/ecritures?clientId=${clientId}&exercice=${exercice}&page=${pageEcr}${recherche ? `&recherche=${encodeURIComponent(recherche)}` : ""}${filtreStatut ? `&statut=${filtreStatut}` : ""}`)]);
    if (j) { setJournaux(j.journaux); setVerrous(j.verrous); setMoisExercice(j.bornes.mois); setBornesEx({ debut: j.bornes.debut, fin: j.bornes.fin }); setExercicesDef(j.exercices); }
    const t = await appel(`/api/compta/tiers?clientId=${clientId}&liste=1`);
    if (t) setTiersListe(t.tiers);
    const [pa, pl] = await Promise.all([appel(`/api/compta/parametres?clientId=${clientId}`), appel(`/api/compta/plan?clientId=${clientId}`)]);
    if (pa) { setComptesDefaut(pa.parametres.comptes); setTauxRetenues(pa.parametres.fiscalite?.tauxRetenues ?? {}); setStructure(pa.parametres.structure ?? "SOCIETE"); }
    if (pl) setPlanDossier(pl.comptes);
    const a = await appel(`/api/compta/analytique?clientId=${clientId}`);
    if (a) setSectionsListe(a.sections);
    const et = await appel(`/api/compta/etablissements?clientId=${clientId}&liste=1`);
    if (et) setEtablissementsListe(et.etablissements);
    if (e) { setEcritures(e.ecritures); setPagesEcr(e.pages); setTotalEcr(e.total); setNbBrouillons(e.nbBrouillons); setNbSoumises(e.nbSoumises ?? 0); }
  }, [clientId, exercice, appel, pageEcr, recherche, filtreStatut]);
  useEffect(() => { void charger(); }, [charger]);

  const chargerEtats = useCallback(async (compte = compteGL) => {
    if (!clientId) return;
    const d = await appel(`/api/compta/etats?clientId=${clientId}&exercice=${exercice}${brouillard ? "&brouillard=1" : ""}${compte ? `&compte=${encodeURIComponent(compte)}` : ""}`);
    if (d) { setBal(d.balance); setResultat(d.resultat); setGrandLivre(d.grandLivre); setSelection([]); }
  }, [clientId, exercice, brouillard, compteGL, appel]);
  useEffect(() => { if (onglet === "Balance" || onglet === "Grand livre & lettrage") void chargerEtats(); }, [onglet, chargerEtats]);

  const totD = useMemo(() => lignes.reduce((s, l) => s + (Number(l.debit) || 0), 0), [lignes]);
  const totC = useMemo(() => lignes.reduce((s, l) => s + (Number(l.credit) || 0), 0), [lignes]);
  const ecart = Math.round((totD - totC) * 100) / 100;

  const reinitialiser = () => { setEnEdition(null); setPiece(""); setLibelle(""); setLignes([vide(), vide()]); setDocumentId(null); };
  const preparer = (p: Preparation) => {
    setEnEdition(null); setJournal(p.journal); if (p.date) setDate(p.date); setPiece(p.piece ?? ""); setLibelle(p.libelle);
    setLignes(p.lignes.map((l) => ({ compte: l.compte, libelle: l.libelle, debit: l.debit, credit: l.credit, tiersId: l.tiersId ?? null, echeance: l.echeance ? String(l.echeance).slice(0, 10) : null })));
    setDocumentId(p.documentId ?? null);
    setMessage({ ok: true, texte: "Écriture préparée : vérifiez-la, puis enregistrez ou validez." });
  };

  const enregistrer = async (valider: boolean) => {
    setMessage(null);
    const corps = { clientId, journal, date, piece: piece || null, libelle, etablissementId: etablissementSaisie || null, lignes: lignes.filter((l) => l.compte || l.debit || l.credit).map((l) => ({ ...l, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 })) };
    if (!enEdition && !enLigne() && disponible()) {
      try { await mettreEnFile({ url: "/api/compta/ecritures", corps: { ...corps, documentId }, libelle: libelle || piece || "Écriture" }); }
      catch (e) { setMessage({ ok: false, texte: e instanceof Error ? e.message : "Saisie hors ligne impossible." }); return; }
      setMessage({ ok: true, texte: valider ? "Hors ligne : écriture gardée sur ce poste. Elle partira en brouillon au retour du réseau ; validez-la ensuite." : "Hors ligne : brouillon gardé sur ce poste, envoi au retour du réseau." });
      reinitialiser(); return;
    }
    const d = enEdition
      ? await appel(`/api/compta/ecritures/${enEdition}`, { method: "PATCH", body: JSON.stringify(corps) })
      : await appel("/api/compta/ecritures", { method: "POST", body: JSON.stringify({ ...corps, valider, documentId }) });
    if (!d) return;
    if (enEdition && valider && !(await appel(`/api/compta/ecritures/${enEdition}`, { method: "POST", body: JSON.stringify({ action: "valider" }) }))) return;
    setMessage({ ok: true, texte: valider ? "Écriture validée et numérotée." : "Brouillon enregistré." });
    reinitialiser(); void charger();
  };

  const raccourcis = useRef<{ enregistrer: (v: boolean) => void; ajouter: () => void; ecart: number; onglet: string }>({ enregistrer: () => {}, ajouter: () => {}, ecart: 0, onglet: "" });
  useEffect(() => { raccourcis.current = { enregistrer: (v) => { void enregistrer(v); }, ajouter: () => setLignes((ls) => [...ls, vide()]), ecart, onglet }; });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const r = raccourcis.current;
      if (r.onglet !== "Saisie" || !(e.ctrlKey || e.metaKey)) return;
      if (e.key === "Enter") { e.preventDefault(); if (!r.ecart) r.enregistrer(true); }
      else if (e.key.toLowerCase() === "s") { e.preventDefault(); r.enregistrer(false); }
      else if (e.key.toLowerCase() === "l") { e.preventDefault(); r.ajouter(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const solderLigne = (i: number, sens: "debit" | "credit") => setLignes((ls) => {
    const autres = ls.filter((_, k) => k !== i).reduce((s, l) => s + (Number(l.debit) || 0) - (Number(l.credit) || 0), 0);
    const v = Math.round(Math.abs(autres) * 100) / 100;
    return ls.map((x, k) => k === i ? { ...x, debit: sens === "debit" ? v : 0, credit: sens === "credit" ? v : 0 } : x);
  });

  const editer = (e: Ecriture) => {
    setEnEdition(e.id); setJournal(e.journal); setEtablissementSaisie(e.etablissementId ?? ""); setDate(e.date.slice(0, 10)); setPiece(e.piece ?? ""); setLibelle(e.libelle);
    setLignes(e.lignes.map((l) => ({ compte: l.compte, libelle: l.libelle, debit: l.debit, credit: l.credit, tiersId: l.tiersId ?? null, echeance: l.echeance ? String(l.echeance).slice(0, 10) : null, ventilation: l.ventilation ?? null, devise: l.devise ?? null, montantDevise: l.montantDevise ?? null, cours: l.cours ?? null }))); setOnglet("Saisie");
  };

  const action = async (e: Ecriture, a: "valider" | "contrepasser" | "supprimer") => {
    if (a === "contrepasser" && !(await confirmer("Créer l'écriture inverse, datée d'aujourd'hui ?"))) return;
    if (a === "supprimer" && !(await confirmer("Supprimer ce brouillon ?"))) return;
    const d = a === "supprimer" ? await appel(`/api/compta/ecritures/${e.id}`, { method: "DELETE" }) : await appel(`/api/compta/ecritures/${e.id}`, { method: "POST", body: JSON.stringify({ action: a }) });
    if (d) { setMessage({ ok: true, texte: a === "valider" ? `Validée sous le numéro ${e.journal}${d.numero}.` : a === "contrepasser" ? "Contrepassation créée et validée." : "Brouillon supprimé." }); void charger(); }
  };

  const lettrer = async (mode: "total" | "partiel" | "ecartChange" = "total") => {
    const d = await appel("/api/compta/lettrage", { method: "POST", body: JSON.stringify({ clientId, ligneIds: selection, mode }) });
    if (d) { setMessage({ ok: true, texte: d.message ?? (mode === "partiel" ? `Lettrage partiel ${d.code} posé (lignes rapprochées, non soldées).` : `Lettrage ${d.code} posé.`) }); setSelection([]); void chargerEtats(); }
  };
  const delettrer = async (compte: string, code: string) => {
    const d = await appel(`/api/compta/lettrage?clientId=${clientId}&compte=${encodeURIComponent(compte)}&code=${code}`, { method: "DELETE" });
    if (d) void chargerEtats();
  };

  const verrou = async (periode: string, verrouiller: boolean) => {
    const d = await appel("/api/compta/periodes", { method: "POST", body: JSON.stringify({ clientId, periode, verrouiller }) });
    if (d) void charger();
  };
  const cloturer = async () => {
    if (!(await confirmer(`Clôturer l'exercice ${exercice} ? Tous ses mois seront verrouillés définitivement et les à-nouveaux générés au premier jour de l'exercice suivant.`))) return;
    const d = await appel("/api/compta/cloture", { method: "POST", body: JSON.stringify({ clientId, exercice }) });
    if (d) { setMessage({ ok: true, texte: `Exercice clôturé. Résultat : ${fmt(d.resultat) || 0} FCFA ; ${d.lignesANouveaux} ligne(s) d'à-nouveaux.` }); void charger(); }
  };
  const reprendre = async () => {
    const d = await appel("/api/compta/reprise", { method: "POST", body: JSON.stringify({ clientId, periode: periodeReprise }) });
    if (d) { setMessage({ ok: d.erreurs.length === 0, texte: `${d.reprises} écriture(s) reprise(s) en brouillon dans le journal OD.${d.erreurs.length ? " Anomalies : " + d.erreurs.join(" ; ") : ""}` }); void charger(); }
  };

  const chargerRap = useCallback(async () => {
    if (!clientId) return;
    const d = await appel(`/api/compta/rapprochement?clientId=${clientId}&periode=${periodeRap}${compteRap ? `&compte=${compteRap}` : ""}`);
    if (d) { setRap(d); setSelReleve(null); setSelJournal(null); }
  }, [clientId, periodeRap, compteRap, appel]);
  useEffect(() => { if (onglet === "Rapprochement bancaire") void chargerRap(); }, [onglet, chargerRap]);
  const actionRap = async (corps: object, ok: (d: Record<string, number>) => string) => {
    const d = await appel("/api/compta/rapprochement", { method: "POST", body: JSON.stringify({ clientId, ...corps }) });
    if (d) { setMessage({ ok: true, texte: ok(d) }); void chargerRap(); void charger(); }
  };

  const calculerDecl = async (type: "TVA" | "IS") => {
    const qs = type === "TVA" ? `periode=${periodeTVA}&creditAnterieur=${creditTVA}` : `periode=${exercice}&reintegrations=${reint}&deductions=${deduc}`;
    const d = await appel(`/api/compta/declarations?clientId=${clientId}&type=${type}&${qs}`);
    if (d) setDecl(d);
  };
  const enregistrerDecl = async () => {
    if (!decl) return;
    const corps = decl.type === "TVA" ? { periode: periodeTVA, creditAnterieur: creditTVA } : { periode: String(exercice), reintegrations: reint, deductions: deduc };
    const d = await appel("/api/compta/declarations", { method: "POST", body: JSON.stringify({ clientId, type: decl.type, ...corps }) });
    if (d) setMessage({ ok: true, texte: `Projet de déclaration ${decl.type} ${decl.periode} ${d.misAJour ? "mis à jour" : "enregistré"} dans le suivi fiscal, en brouillon.` });
  };

  const lireFichier = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 5_500_000) { setMessage({ ok: false, texte: "Fichier trop lourd (5 Mo au plus) : découpez-le par période." }); return; }
    setNomFichier(f.name); setApercuImport(null);
    if (/\.xlsx?$/i.test(f.name)) {
      // Classeur Excel : première feuille convertie en texte séparé par des points-virgules.
      void f.arrayBuffer().then(async (b) => { const XLSX = await import("xlsx"); const wb = XLSX.read(b, { type: "array", cellDates: true }); const ws = wb.Sheets[wb.SheetNames[0]]; setContenuImport(XLSX.utils.sheet_to_csv(ws, { FS: ";", dateNF: "yyyy-mm-dd" })); });
      return;
    }
    void f.text().then(setContenuImport);
  };
  const importer = async (apercu: boolean) => {
    const d = await appel("/api/compta/import", { method: "POST", body: JSON.stringify({ clientId, type: typeImport, contenu: contenuImport, date: dateOuverture, apercu }) });
    if (!d) return;
    if (apercu) setApercuImport(d);
    else { setApercuImport(null); setMessage({ ok: !(d.erreurs?.length), texte: typeImport === "TIERS" ? `${d.importes} tiers importé(s), ${d.dejaPresents} déjà présent(s).` : typeImport === "IMMOBILISATIONS" ? `${d.importees} immobilisation(s) ajoutée(s) au registre, ${d.dejaPresentes} déjà présente(s).` : typeImport === "PAIE" ? `Écriture de paie créée en brouillon (${d.salaries} salariés) : à valider dans l'onglet Écritures.` : typeImport === "OUVERTURE" ? `À-nouveaux importés en brouillon (${d.comptes} comptes) : validez-les dans l'onglet Écritures.` : `${d.importees} écriture(s) importée(s) en brouillon, ${d.doublons} doublon(s) ignoré(s), ${d.desequilibreesIgnorees} déséquilibrée(s) écartée(s)${d.tiersCrees ? `, ${d.tiersCrees} tiers créé(s) depuis les comptes auxiliaires` : ""}.${d.erreurs?.length ? " " + d.erreurs.join(" ; ") : ""}` }); void charger(); }
  };
  const validerLot = async () => {
    if (!(await confirmer("Valider tous les brouillons de l'exercice, dans l'ordre des dates ? Les écritures validées ne seront plus modifiables."))) return;
    const d = await appel("/api/compta/ecritures/lot", { method: "POST", body: JSON.stringify({ clientId, exercice }) });
    if (d) { setMessage({ ok: !d.erreurs.length, texte: `${d.validees} écriture(s) validée(s).${d.nonSoumises ? ` ${d.nonSoumises} brouillon(s) non soumis laissé(s) en attente (validation à deux niveaux).` : ""}${d.erreurs.length ? " " + d.erreurs.join(" ; ") : ""}` }); void charger(); }
  };
  const soumettreLot = async () => {
    const d = await appel("/api/compta/ecritures/lot", { method: "POST", body: JSON.stringify({ clientId, exercice, mode: "soumettre" }) });
    if (d) { setMessage({ ok: true, texte: `${d.soumises} brouillon(s) soumis à la validation de l'expert.` }); void charger(); }
  };
  const soumettreOuRenvoyer = async (e: Ecriture, a: "soumettre" | "renvoyer") => {
    let motif: string | undefined;
    if (a === "renvoyer") { motif = window.prompt("Motif du renvoi au collaborateur :")?.trim(); if (!motif || motif.length < 3) return; }
    const d = await appel(`/api/compta/ecritures/${e.id}`, { method: "POST", body: JSON.stringify({ action: a, motif }) });
    if (d) { setMessage({ ok: true, texte: a === "soumettre" ? "Brouillon soumis à la validation." : "Écriture renvoyée avec votre motif." }); void charger(); }
  };

  const brouillons = nbBrouillons;
  const mois = moisExercice.length ? moisExercice : Array.from({ length: 12 }, (_, i) => `${exercice}-${String(i + 1).padStart(2, "0")}`);
  const definirExercice = async () => {
    const d = await appel("/api/compta/exercices", { method: "POST", body: JSON.stringify({ clientId, ...nouvelEx }) });
    if (d) { setMessage({ ok: true, texte: `Exercice ${d.exercice.code} défini (${d.mois} mois).` }); setNouvelEx({ debut: "", fin: "" }); void charger(); }
  };
  const champ = "border border-slate-300 rounded px-2 py-1 text-sm";

  return (
    <div className="p-6 space-y-4">
      <EnTetePage titre="Journal comptable" description="Saisie en partie double, validation numérotée et intangible, contrepassation, lettrage, balance, verrouillage des périodes, clôture avec à-nouveaux et fichier des écritures." />

      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-sm">Dossier<br />
          <select className={champ} value={clientId} onChange={(e) => setClientId(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        <label className="text-sm">Exercice<br />
          <input type="number" className={`${champ} w-24`} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} />
        </label>
        {brouillons > 0 && <span className="text-xs bg-amber-100 text-amber-800 rounded px-2 py-1">{brouillons} brouillon(s){nbSoumises > 0 && `, dont ${nbSoumises} soumis à l'expert`}</span>}
      </div>
      {clientId && <SelecteurGroupe clientId={clientId} ouvrir={setClientId} />}

      <div className="flex flex-wrap gap-1.5">
        {GROUPES_ONGLETS.map((g) => <button key={g.titre} onClick={() => { if (!g.onglets.includes(onglet)) setOnglet(g.onglets[0]); }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${g.onglets.includes(onglet) ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{g.titre}</button>)}
      </div>
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {(GROUPES_ONGLETS.find((g) => g.onglets.includes(onglet))?.onglets ?? ONGLETS).map((o) => <button key={o} onClick={() => setOnglet(o)} className={`px-3 py-2 text-sm ${onglet === o ? "border-b-2 border-emerald-600 font-semibold text-emerald-700" : "text-slate-600"}`}>{o}</button>)}
      </div>

      <BandeauHorsLigne onSynchro={() => void charger()} />
      {message && <div className={`text-sm rounded px-3 py-2 ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.texte}</div>}
      {!clientId && (clientsCharges ? <p className="text-sm text-slate-500">Aucun dossier pour le moment : <Link href="/clients/new" className="font-semibold text-[#0b5e3c] underline">créer un dossier client</Link>.</p> : <LoadingState label="Chargement des dossiers…" />)}

      {clientId && onglet === "Saisie" && (
        <div className="space-y-3">
          {!enEdition && <SaisieRapide structure={structure} clientId={clientId} comptes={comptesDefaut} tauxRetenues={tauxRetenues} tiers={tiersListe} date={date} lignesCourantes={lignes} journalCourant={journal} libelleCourant={libelle} signaler={setMessage} preparer={preparer} />}
          {documentId && <p className="text-xs text-emerald-700">Écriture rattachée à une pièce lue : la pièce sera marquée comptabilisée.</p>}
          {enEdition && <p className="text-sm text-amber-700">Modification d&apos;un brouillon. <button className="underline" onClick={reinitialiser}>Annuler</button></p>}
          <div className="flex flex-wrap gap-3">
            <label className="text-sm">Journal<br /><select className={champ} value={journal} onChange={(e) => setJournal(e.target.value)}>{journaux.map((j) => <option key={j.code} value={j.code}>{j.code} — {j.libelle}</option>)}</select></label>
            {etablissementsListe.some((x) => x.actif) && <label className="text-sm">Établissement<br /><select className={champ} value={etablissementSaisie} onChange={(e) => setEtablissementSaisie(e.target.value)}><option value="">Siège / non ventilé</option>{etablissementsListe.filter((x) => x.actif).map((x) => <option key={x.id} value={x.id}>{x.code} — {x.libelle}</option>)}</select></label>}
            <label className="text-sm">Date<br /><input type="date" className={champ} value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="text-sm">Pièce<br /><input className={champ} value={piece} onChange={(e) => setPiece(e.target.value)} placeholder="FA-0012" /></label>
            <label className="text-sm champ-libelle">Libellé<br /><input className={`${champ} w-full`} value={libelle} onChange={(e) => setLibelle(e.target.value)} /></label>
          </div>
          <datalist id="plan-dossier">{planDossier.filter((c) => c.actif).map((c) => <option key={c.numero} value={c.numero}>{c.intitule}</option>)}</datalist>
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left text-slate-500"><th>Compte</th><th>Intitulé / tiers</th><th>Libellé de ligne</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th /></tr></thead>
            <tbody>
              {lignes.map((l, i) => (
                <Fragment key={i}>
                <tr>
                  <td><input list="plan-dossier" className={`${champ} w-28`} value={l.compte} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, compte: e.target.value.replace(/\s/g, "") } : x))} /></td>
                  <td className="text-xs text-slate-500">
                    {/^4[0-7]/.test(l.compte) ? (
                      <div className="flex gap-1">
                        <select className={`${champ} max-w-44`} value={l.tiersId ?? ""} onChange={(e) => { const t = tiersListe.find((x) => x.id === e.target.value); setLignes(lignes.map((x, k) => k === i ? { ...x, tiersId: e.target.value || null, compte: t && x.compte.slice(0, 2) !== t.compteCollectif.slice(0, 2) ? t.compteCollectif : (t && x.compte.length < 4 ? t.compteCollectif : x.compte), echeance: t && !x.echeance ? new Date(new Date(date).getTime() + t.delaiPaiementJours * 86400000).toISOString().slice(0, 10) : x.echeance } : x)); }}>
                          <option value="">— tiers —</option>
                          {tiersListe.filter((t) => t.actif && t.compteCollectif.slice(0, 2) === l.compte.slice(0, 2)).map((t) => <option key={t.id} value={t.id}>{t.code} {t.nom}</option>)}
                        </select>
                        {l.tiersId && <input type="date" title="Échéance" className={`${champ} w-32`} value={l.echeance ?? ""} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, echeance: e.target.value || null } : x))} />}
                      </div>
                    ) : (planDossier.find((c) => c.numero === l.compte)?.intitule ?? intituleCompte(l.compte))}
                  </td>
                  <td><input className={`${champ} w-full`} value={l.libelle} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, libelle: e.target.value } : x))} /></td>
                  <td><input type="number" min={0} className={`${champ} w-32 text-right`} value={l.debit || ""} onKeyDown={(e) => { if (e.key === "=") { e.preventDefault(); solderLigne(i, "debit"); } }} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, debit: Number(e.target.value), credit: 0 } : x))} /></td>
                  <td><input type="number" min={0} className={`${champ} w-32 text-right`} value={l.credit || ""} onKeyDown={(e) => { if (e.key === "=") { e.preventDefault(); solderLigne(i, "credit"); } }} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, credit: Number(e.target.value), debit: 0 } : x))} /></td>
                  <td className="whitespace-nowrap space-x-1">
                    {/^[67]/.test(l.compte) && sectionsListe.some((x) => x.actif) && <button className={`text-xs underline ${l.ventilation?.length ? "text-emerald-700" : "text-slate-500"}`} onClick={() => setVentilOuverte(ventilOuverte === i ? null : i)}>analytique{l.ventilation?.length ? ` (${l.ventilation.length})` : ""}</button>}
                    <button className={`text-xs underline ${l.devise ? "text-emerald-700" : "text-slate-500"}`} onClick={() => setDeviseOuverte(deviseOuverte === i ? null : i)}>{l.devise ?? "devise"}</button>
                    {lignes.length > 2 && <button className="text-red-600 text-xs" onClick={() => setLignes(lignes.filter((_, k) => k !== i))}>Retirer</button>}
                  </td>
                </tr>
                {deviseOuverte === i && (
                  <tr><td colSpan={6} className="bg-slate-50 p-2">
                    <div className="flex flex-wrap gap-2 text-xs items-end">
                      <label>Devise<br /><select className={champ} value={l.devise ?? ""} onChange={(e) => setLignes(lignes.map((x, k) => k === i ? { ...x, devise: e.target.value || null, ...(e.target.value === "EUR" ? { cours: 655.957 } : {}), ...(e.target.value ? {} : { montantDevise: null, cours: null }) } : x))}><option value="">FCFA (aucune)</option>{["EUR", "USD", "GBP", "CNY", "NGN", "GHS", "MAD"].map((dv) => <option key={dv}>{dv}</option>)}</select></label>
                      {l.devise && <>
                        <label>Montant en {l.devise}<br /><input type="number" min={0} className={`${champ} w-28`} value={l.montantDevise ?? ""} onChange={(e) => { const md = Number(e.target.value); setLignes(lignes.map((x, k) => { if (k !== i) return x; const v = Math.round(md * (x.cours ?? 0) * 100) / 100; return { ...x, montantDevise: md, ...(x.credit > 0 ? { credit: v, debit: 0 } : { debit: v, credit: 0 }) }; })); }} /></label>
                        <label>Cours (FCFA)<br /><input type="number" min={0} step="0.0001" className={`${champ} w-28`} value={l.cours ?? ""} onChange={(e) => { const c = Number(e.target.value); setLignes(lignes.map((x, k) => { if (k !== i) return x; const v = Math.round((x.montantDevise ?? 0) * c * 100) / 100; return { ...x, cours: c, ...(x.credit > 0 ? { credit: v, debit: 0 } : { debit: v, credit: 0 }) }; })); }} /></label>
                        <span className="text-slate-500">Contre-valeur reportée au {l.credit > 0 ? "crédit" : "débit"} ; l&apos;euro est à parité fixe (655,957).</span>
                      </>}
                    </div>
                  </td></tr>
                )}
                {ventilOuverte === i && (
                  <tr><td colSpan={6} className="bg-slate-50 p-2">
                    <div className="flex flex-wrap gap-3 text-xs items-center">
                      {sectionsListe.filter((x) => x.actif).map((sec) => {
                        const v = l.ventilation?.find((x) => x.sectionId === sec.id)?.pct ?? 0;
                        return <label key={sec.id} className="flex items-center gap-1">{sec.axe} {sec.code}<input type="number" min={0} max={100} className={`${champ} w-16`} value={v || ""} onChange={(e) => { const pct = Number(e.target.value); setLignes(lignes.map((x, k) => k === i ? { ...x, ventilation: [...(x.ventilation ?? []).filter((y) => y.sectionId !== sec.id), ...(pct ? [{ sectionId: sec.id, pct }] : [])] } : x)); }} />%</label>;
                      })}
                      <span className="text-slate-500">100 % attendus sur chaque axe utilisé.</span>
                    </div>
                  </td></tr>
                )}
                </Fragment>
              ))}
              <tr className="font-semibold"><td colSpan={3}><button className="text-emerald-700 text-xs" onClick={() => setLignes([...lignes, { ...vide(), debit: ecart < 0 ? -ecart : 0, credit: ecart > 0 ? ecart : 0 }])}>+ Ajouter une ligne (solde proposé)</button></td><td className="text-right">{fmt(totD)}</td><td className="text-right">{fmt(totC)}</td><td /></tr>
            </tbody>
          </table></div>
          <p className={`text-sm ${ecart ? "text-red-700" : "text-emerald-700"}`}>{ecart ? `Écart débit − crédit : ${fmt(ecart)}` : "Écriture équilibrée."}</p>
          <div className="flex gap-2">
            <button className="px-3 py-2 rounded border border-slate-300 text-sm" onClick={() => enregistrer(false)}>Enregistrer en brouillon</button>
            <button className="px-3 py-2 rounded bg-emerald-600 text-white text-sm disabled:opacity-50" disabled={!!ecart} onClick={() => enregistrer(true)}>Valider</button>
          </div>
          <p className="text-xs text-slate-500">Une écriture validée reçoit un numéro continu par journal et par exercice ; elle ne se modifie ni ne se supprime plus : on la contrepasse.</p>
        </div>
      )}

      {clientId && onglet === "Écritures" && (
        <div className="flex flex-wrap gap-2 items-center text-sm">
          <input className={champ} placeholder="Rechercher un libellé ou une pièce" value={recherche} onChange={(e) => { setRecherche(e.target.value); setPageEcr(1); }} />
          <span className="text-slate-500">{totalEcr} écriture(s)</span>
          {pagesEcr > 1 && <><button disabled={pageEcr <= 1} className="px-2 py-1 rounded border disabled:opacity-40" onClick={() => setPageEcr(pageEcr - 1)}>‹</button><span>page {pageEcr} / {pagesEcr}</span><button disabled={pageEcr >= pagesEcr} className="px-2 py-1 rounded border disabled:opacity-40" onClick={() => setPageEcr(pageEcr + 1)}>›</button></>}
        </div>
      )}
      {clientId && onglet === "Écritures" && (
        <div className="flex flex-wrap gap-2 items-center">
          {brouillons > 0 && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white text-sm" onClick={validerLot}>Valider les brouillons de l&apos;exercice</button>}
          {brouillons > nbSoumises && <button className="px-3 py-1.5 rounded border border-slate-300 text-sm" onClick={soumettreLot}>Soumettre les {brouillons - nbSoumises} brouillon(s) à l&apos;expert</button>}
          <select className={champ} value={filtreStatut} onChange={(e) => { setFiltreStatut(e.target.value); setPageEcr(1); }}>
            <option value="">Toutes les écritures</option><option value="BROUILLON">Brouillons</option><option value="A_VALIDER">À valider ({nbSoumises})</option><option value="RENVOYEE">Renvoyées</option><option value="VALIDEE">Validées</option>
          </select>
        </div>
      )}
      {clientId && onglet === "Écritures" && (
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
          <thead><tr className="text-left text-slate-500"><th>N°</th><th>Date</th><th>Pièce</th><th>Libellé</th><th>Comptes</th><th className="text-right">Montant</th><th>Statut</th><th /></tr></thead>
          <tbody>
            {ecritures.map((e) => (
              <tr key={e.id} className="border-t border-slate-100 align-top">
                <td>{e.journal}{e.numero ?? ""}</td><td>{e.date.slice(0, 10)}</td><td>{e.piece}</td><td>{e.libelle}{e.origine !== "SAISIE" && <span className="ml-1 text-xs text-slate-400">({e.origine.toLowerCase().replace("_", "-")})</span>}</td>
                <td className="text-xs">{e.lignes.map((l) => l.compte).join(", ")}</td>
                <td className="text-right">{fmt(e.lignes.reduce((s, l) => s + l.debit, 0))}</td>
                <td>{e.statut === "VALIDEE" ? <span className="text-emerald-700">Validée</span> : e.soumiseLe ? <span className="text-blue-700">À valider</span> : e.motifRenvoi ? <span className="text-red-700" title={e.motifRenvoi}>Renvoyée<span className="block text-[11px]">{e.motifRenvoi}</span></span> : <span className="text-amber-700">Brouillon</span>}</td>
                <td className="space-x-2 text-xs whitespace-nowrap">
                  <button className="underline text-slate-500" onClick={() => setSuivi(suivi === e.id ? null : e.id)}>suivi</button>
                  <button className="underline text-slate-500" onClick={async () => { if (historique?.id === e.id) { setHistorique(null); return; } const d = await appel(`/api/compta/ecritures/${e.id}`); if (d) setHistorique({ id: e.id, lignes: d.historique }); }}>historique</button>
                  {e.statut === "BROUILLON" ? <><button className="underline" onClick={() => editer(e)}>Modifier</button><button className="underline text-emerald-700" onClick={() => action(e, "valider")}>Valider</button>{e.soumiseLe ? <button className="underline text-red-700" onClick={() => soumettreOuRenvoyer(e, "renvoyer")}>Renvoyer</button> : <button className="underline text-blue-700" onClick={() => soumettreOuRenvoyer(e, "soumettre")}>Soumettre</button>}<button className="underline text-red-600" onClick={() => action(e, "supprimer")}>Supprimer</button></> : e.origine !== "A_NOUVEAUX" && <button className="underline" onClick={() => action(e, "contrepasser")}>Contrepasser</button>}
                </td>
              </tr>
            ))}
            {!ecritures.length && <tr><td colSpan={8} className="text-slate-500 py-4">Aucune écriture sur l&apos;exercice.</td></tr>}
            {suivi && clientId && <tr><td colSpan={8} className="bg-amber-50/50 p-2 text-xs"><SuiviEcriture key={suivi} clientId={clientId} ecritureId={suivi} signaler={setMessage} /></td></tr>}
            {historique && (
              <tr><td colSpan={8} className="bg-slate-50 p-2 text-xs">
                <strong>Piste d&apos;audit</strong>
                <ul className="mt-1 space-y-0.5">{historique.lignes.map((h, i) => <li key={i}>{new Date(h.createdAt).toLocaleString("fr-FR")} — {({ CREATION: "création", MODIFICATION: "modification", VALIDATION: "validation", CONTREPASSATION: "contrepassation", SUPPRESSION: "suppression", EXTOURNE: "extourne" } as Record<string, string>)[h.action] ?? h.action}{h.par ? ` par ${h.par}` : ""}{h.detail && typeof h.detail.numero === "string" ? ` (${h.detail.numero})` : ""}</li>)}{!historique.lignes.length && <li>Aucune trace (écriture antérieure à la piste d&apos;audit).</li>}</ul>
              </td></tr>
            )}
          </tbody>
        </table></div>
      )}

      {clientId && onglet === "Annexe & capitaux propres" && <OngletAnnexe clientId={clientId} exercice={exercice} signaler={setMessage} />}
      {clientId && onglet === "Contrôle interne" && <OngletControleInterne clientId={clientId} exercice={exercice} signaler={setMessage} />}
      {clientId && onglet === "Contrats à long terme" && <OngletContrats clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Établissements" && <OngletEtablissements clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Synthèse de révision" && <OngletSyntheseRevision clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Provisions, engagements & impôt" && <OngletRisques clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Subventions, social & archives" && <OngletSocial clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Entité (société, ONG, GIE)" && <OngletEntite clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Contrôles, budget & circularisation" && <OngletControlesBudget clientId={clientId} exercice={exercice} signaler={setMessage} />}
      {clientId && onglet === "TVA, dérogatoires & paie" && <OngletTvaPaie clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Flux, fiscal & cut-off" && <OngletFinExercicePlus clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Calendrier fiscal & liasse" && <OngletCalendrierLiasse clientId={clientId} exercice={exercice} signaler={setMessage} ouvrirDeclarations={() => setOnglet("Déclarations & états")} />}
      {clientId && onglet === "Situation intermédiaire" && <OngletSituation clientId={clientId} exercice={exercice} signaler={setMessage} />}
      {clientId && onglet === "Trésorerie simplifiée (SMT)" && <OngletSMT clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Emprunts" && <OngletEmprunts clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Analyse financière" && <OngletAnalyse clientId={clientId} exercice={exercice} signaler={setMessage} />}
      {clientId && onglet === "Assistant" && <OngletAssistant clientId={clientId} exercice={exercice} signaler={setMessage} />}
      {clientId && onglet === "Dossier de révision" && <OngletDossierRevision clientId={clientId} exercice={exercice} signaler={setMessage} />}
      {clientId && onglet === "Immobilisations & provisions" && <OngletImmobilisations clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Clôture" && <OngletCloture clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} allerA={(o) => setOnglet(o as (typeof ONGLETS)[number])} />}
      {clientId && onglet === "Inventaire & extournes" && <OngletInventaire clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Paramètres & plan" && <OngletParametres clientId={clientId} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Révision" && <OngletRevision clientId={clientId} exercice={exercice} signaler={setMessage} ouvrirCompte={(c) => { setCompteGL(c); setOnglet("Grand livre & lettrage"); void chargerEtats(c); }} />}
      {clientId && onglet === "Analytique & budgets" && <OngletAnalytique clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Paie, immobilisations & stocks" && <OngletModules clientId={clientId} exercice={exercice} signaler={setMessage} surChangement={charger} />}
      {clientId && onglet === "Tiers" && <OngletTiers clientId={clientId} signaler={setMessage} surChangement={charger} />}

      {clientId && onglet === "Grand livre & lettrage" && (
        <div className="space-y-3">
          <div className="flex gap-2 items-end">
            <label className="text-sm">Compte ou racine<br /><input className={champ} value={compteGL} onChange={(e) => setCompteGL(e.target.value)} placeholder="401 ou 4011001" /></label>
            <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => chargerEtats(compteGL)}>Afficher</button>
            {compteGL && <button className="px-3 py-1.5 rounded border border-emerald-600 text-emerald-700 text-sm" onClick={async () => { const d = await appel("/api/compta/lettrage", { method: "POST", body: JSON.stringify({ clientId, auto: true, compte: compteGL }) }); if (d) { setMessage({ ok: true, texte: `${d.groupes} lettrage(s) automatique(s).` }); void chargerEtats(); } }}>Lettrage automatique</button>}
            {selection.length >= 2 && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white text-sm" onClick={() => lettrer()}>Lettrer la sélection ({selection.length})</button>}
            {selection.length >= 2 && <button className="px-3 py-1.5 rounded border border-slate-400 text-sm" onClick={() => lettrer("partiel")}>Lettrage partiel</button>}
            {selection.length >= 2 && <button className="px-3 py-1.5 rounded border border-amber-500 text-amber-700 text-sm" title="Lignes soldées en devise mais pas en FCFA : passe l'écart en 676 ou 776" onClick={() => lettrer("ecartChange")}>Écart de change au règlement</button>}
          </div>
          {grandLivre && (
            <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
              <thead><tr className="text-left text-slate-500"><th /><th>Date</th><th>Pièce</th><th>Compte</th><th>Libellé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th className="text-right">Solde</th><th>Lettrage</th></tr></thead>
              <tbody>
                {grandLivre.lignes.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100">
                    <td>{!l.lettrage && l.validee && <input type="checkbox" checked={selection.includes(l.id)} onChange={(e) => setSelection(e.target.checked ? [...selection, l.id] : selection.filter((x) => x !== l.id))} />}</td>
                    <td>{String(l.date).slice(0, 10)}</td><td>{l.journal}{l.numero ?? ""} {l.piece}</td><td>{l.compte}</td><td>{l.libelle}</td>
                    <td className="text-right">{fmt(l.debit)}</td><td className="text-right">{fmt(l.credit)}</td><td className="text-right">{fmt(l.solde) || "0"}</td>
                    <td>{l.lettrage && <button title="Délettrer" className="text-xs underline" onClick={() => delettrer(l.compte, l.lettrage!)}>{l.lettrage}</button>}{!l.lettrage && l.lettragePartiel && <span className="text-xs text-slate-500" title="Lettrage partiel">{l.lettragePartiel}</span>}{l.devise && <span className="ml-1 text-[10px] text-slate-400">{l.devise}</span>}</td>
                  </tr>
                ))}
                {!grandLivre.lignes.length && <tr><td colSpan={9} className="text-slate-500 py-4">Aucun mouvement.</td></tr>}
              </tbody>
            </table></div>
          )}
          <p className="text-xs text-slate-500">Le lettrage porte sur des lignes validées d&apos;un même compte dont le total débit égale le total crédit. Le lettrage partiel (code en minuscules) rapproche un règlement partiel de sa facture sans les solder.</p>
        </div>
      )}

      {clientId && onglet === "Balance" && bal && (
        <div className="space-y-2">
          <label className="text-sm"><input type="checkbox" checked={brouillard} onChange={(e) => setBrouillard(e.target.checked)} /> Inclure les brouillons (balance provisoire)</label>
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left text-slate-500"><th>Compte</th><th>Intitulé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th className="text-right">Solde débiteur</th><th className="text-right">Solde créditeur</th></tr></thead>
            <tbody>
              {bal.lignes.map((l) => <tr key={l.compte} className="border-t border-slate-100"><td><button className="underline" onClick={() => { setCompteGL(l.compte); setOnglet("Grand livre & lettrage"); void chargerEtats(l.compte); }}>{l.compte}</button></td><td>{l.intitule}</td><td className="text-right">{fmt(l.debit)}</td><td className="text-right">{fmt(l.credit)}</td><td className="text-right">{fmt(l.soldeDebiteur)}</td><td className="text-right">{fmt(l.soldeCrediteur)}</td></tr>)}
              <tr className="font-semibold border-t-2 border-slate-300"><td colSpan={2}>Totaux</td><td className="text-right">{fmt(bal.totaux.debit)}</td><td className="text-right">{fmt(bal.totaux.credit)}</td><td className="text-right">{fmt(bal.totaux.soldeDebiteur)}</td><td className="text-right">{fmt(bal.totaux.soldeCrediteur)}</td></tr>
            </tbody>
          </table></div>
          <a className="inline-block text-sm underline text-emerald-700" href={`/comptabilite/liasse-fiscale?clientId=${clientId}&periode=${exercice}-12`}>Produire le bilan, le compte de résultat et la liasse SYSCOHADA de l&apos;exercice {exercice}</a>
          <a className="ml-4 inline-block text-sm underline text-emerald-700" href={`/comptabilite/export-liasse?clientId=${clientId}&exercice=${exercice}`}>Exporter la liasse contrôlée (Excel, PDF)</a>
          {resultat !== null && <p className="text-sm">Résultat de l&apos;exercice (classes 6 à 8) : <strong>{fmt(resultat) || "0"} FCFA</strong> {resultat >= 0 ? "(bénéfice)" : "(perte)"}</p>}
        </div>
      )}

      {clientId && onglet === "Rapprochement bancaire" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 items-end">
            <label className="text-sm">Mois<br /><input type="month" className={champ} value={periodeRap} onChange={(e) => setPeriodeRap(e.target.value)} /></label>
            <label className="text-sm">Compte de banque<br />
              <select className={champ} value={compteRap || rap?.compte || ""} onChange={(e) => setCompteRap(e.target.value)}>
                {(rap?.comptes.length ? rap.comptes : [{ compteBanque: rap?.compte ?? "521100", banque: "" }]).map((c) => <option key={c.compteBanque} value={c.compteBanque}>{c.compteBanque} {c.banque}</option>)}
              </select>
            </label>
            <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => actionRap({ action: "auto", compte: rap?.compte, periode: periodeRap }, (d) => `${d.rapproches} rapprochement(s) automatique(s).`)}>Rapprocher automatiquement</button>
            {selReleve && selJournal && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white text-sm" onClick={() => actionRap({ action: "pointer", ligneReleveId: selReleve, ligneEcritureId: selJournal }, () => "Lignes rapprochées.")}>Rapprocher la sélection</button>}
          </div>
          {rap && (
            <>
              <div className={`text-sm rounded p-2 ${rap.etat.justifie && rap.etat.ecart === 0 ? "bg-emerald-50" : "bg-amber-50"}`}>
                Solde du compte au journal : <strong>{fmt(rap.etat.soldeJournal) || 0}</strong> · mouvements du relevé : <strong>{fmt(rap.etat.soldeReleve) || 0}</strong> · écart : <strong>{fmt(rap.etat.ecart) || 0}</strong> — {rap.etat.nonPointesJournal} ligne(s) du journal et {rap.etat.nonPointesReleve} ligne(s) du relevé non rapprochées{rap.etat.justifie ? ", qui expliquent tout l'écart." : "."}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <h3 className="font-semibold text-sm mb-1">Relevé bancaire</h3>
                  <table className="w-full text-xs">
                    <tbody>
                      {rap.releves.map((r) => { const lien = rap.liens.find((l) => l.ligneReleveId === r.id); return (
                        <tr key={r.id} className={`border-t border-slate-100 ${lien ? "text-slate-400" : ""} ${selReleve === r.id ? "bg-emerald-50" : ""}`}>
                          <td>{!lien && <input type="radio" name="rel" checked={selReleve === r.id} onChange={() => setSelReleve(r.id)} />}</td>
                          <td>{r.date.slice(0, 10)}</td><td>{r.libelle}{!lien && rap.affectations?.[r.id] && <span className={`ml-1 text-[10px] ${rap.affectations[r.id].regle ? "text-emerald-700" : "text-slate-400"}`} title={rap.affectations[r.id].regle ? `Règle « ${rap.affectations[r.id].regle} »` : "Proposition automatique"}>→ {rap.affectations[r.id].compte}</span>}</td><td className="text-right">{r.sens === "IN" ? "+" : "−"}{fmt(r.montant)}</td>
                          <td>{lien ? <button className="underline" onClick={() => actionRap({ action: "depointer", lienId: lien.id }, () => "Rapprochement défait.")}>défaire</button> : <button className="underline text-emerald-700" onClick={() => actionRap({ action: "creer", ligneReleveIds: [r.id] }, (d) => `${d.creees} écriture(s) créée(s) en brouillon dans le journal BQ.`)}>créer l&apos;écriture</button>}</td>
                        </tr>); })}
                      {!rap.releves.length && <tr><td className="text-slate-500 py-2">Aucun relevé importé pour ce mois : importez-le dans Relevés bancaires des dossiers.</td></tr>}
                    </tbody>
                  </table>
                </div>
                <div>
                  <h3 className="font-semibold text-sm mb-1">Journal — compte {rap.compte}</h3>
                  <table className="w-full text-xs">
                    <tbody>
                      {rap.lignes.map((l) => { const lien = rap.liens.find((x) => x.ligneEcritureId === l.id); return (
                        <tr key={l.id} className={`border-t border-slate-100 ${lien ? "text-slate-400" : ""} ${selJournal === l.id ? "bg-emerald-50" : ""}`}>
                          <td>{!lien && <input type="radio" name="jnl" checked={selJournal === l.id} onChange={() => setSelJournal(l.id)} />}</td>
                          <td>{l.date.slice(0, 10)}</td><td>{l.libelle}{!l.validee && " (brouillon)"}</td><td className="text-right">{l.debit ? `+${fmt(l.debit)}` : `−${fmt(l.credit)}`}</td>
                        </tr>); })}
                      {!rap.lignes.length && <tr><td className="text-slate-500 py-2">Aucune écriture sur ce compte ce mois-ci.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
              <ReglesBancaires clientId={clientId} signaler={setMessage} surChangement={() => void chargerRap()} />
              <ConnexionsBancaires clientId={clientId} signaler={setMessage} />
              {rap.etat.nonPointesReleve > 0 && <button className="text-sm underline" onClick={() => actionRap({ action: "creer", ligneReleveIds: rap.releves.filter((r) => !rap.liens.some((l) => l.ligneReleveId === r.id)).map((r) => r.id) }, (d) => `${d.creees} écriture(s) créée(s) en brouillon dans le journal BQ.`)}>Créer en brouillon les écritures de toutes les lignes du relevé non rapprochées</button>}
            </>
          )}
        </div>
      )}

      {clientId && onglet === "Déclarations & états" && (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded border border-slate-200 p-3 space-y-2">
              <h3 className="font-semibold text-sm">TVA du mois</h3>
              <div className="flex gap-2 items-end">
                <label className="text-sm">Mois<br /><input type="month" className={champ} value={periodeTVA} onChange={(e) => setPeriodeTVA(e.target.value)} /></label>
                <label className="text-sm">Crédit du mois précédent<br /><input type="number" min={0} className={`${champ} w-32`} value={creditTVA || ""} onChange={(e) => setCreditTVA(Number(e.target.value))} /></label>
                <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => calculerDecl("TVA")}>Calculer</button>
              </div>
            </div>
            <div className="rounded border border-slate-200 p-3 space-y-2">
              <h3 className="font-semibold text-sm">Impôt sur les sociétés {exercice}</h3>
              <div className="flex gap-2 items-end">
                <label className="text-sm">Réintégrations<br /><input type="number" min={0} className={`${champ} w-32`} value={reint || ""} onChange={(e) => setReint(Number(e.target.value))} /></label>
                <label className="text-sm">Déductions<br /><input type="number" min={0} className={`${champ} w-32`} value={deduc || ""} onChange={(e) => setDeduc(Number(e.target.value))} /></label>
                <button className="px-3 py-1.5 rounded bg-slate-800 text-white text-sm" onClick={() => calculerDecl("IS")}>Calculer</button>
              </div>
            </div>
          </div>
          {decl && (
            <div className="rounded border border-emerald-200 p-3 text-sm space-y-1">
              <div className="font-semibold">Projet {decl.type} — {decl.periode} ({decl.ecritures} {decl.type === "TVA" ? "écritures" : "lignes"} validées)</div>
              {decl.type === "TVA" ? (
                <ul className="list-disc pl-5">
                  <li>Chiffre d&apos;affaires HT (701 à 707) : {fmt(Number(decl.calcul.caHT)) || 0}</li>
                  <li>TVA collectée (443) : {fmt(Number(decl.calcul.collectee)) || 0}</li>
                  <li>TVA déductible sur biens et services : {fmt(Number(decl.calcul.deductibleBiens)) || 0} · sur immobilisations : {fmt(Number(decl.calcul.deductibleImmo)) || 0}{Number(decl.calcul.prorata) < 100 && ` · après prorata de ${decl.calcul.prorata} % : ${fmt(Number(decl.calcul.deductibleApresProrata)) || 0}`} · crédit antérieur : {fmt(Number(decl.calcul.creditAnterieur)) || 0}{Number(decl.calcul.tvaRetenueClients) > 0 && ` · TVA retenue par les clients : ${fmt(Number(decl.calcul.tvaRetenueClients))}`}</li>
                  {decl.calcul.regime === "ENCAISSEMENTS" && <li>TVA collectée calculée sur les encaissements clients du mois (régime des encaissements).</li>}
                  <li><strong>TVA à payer : {fmt(Number(decl.calcul.tvaDue)) || 0}</strong>{Number(decl.calcul.creditAReporter) > 0 && ` · crédit à reporter : ${fmt(Number(decl.calcul.creditAReporter))}`}</li>
                </ul>
              ) : (
                <ul className="list-disc pl-5">
                  <li>Résultat comptable : {fmt(Number(decl.calcul.resultatComptable)) || 0} · base imposable : {fmt(Number(decl.calcul.baseImposable)) || 0}</li>
                  {decl.calcul.simulation ? <li><strong>Impôt dû : {fmt(decl.calcul.simulation.isDu) || 0}</strong> (IS au taux de {decl.calcul.simulation.tauxIS} % : {fmt(decl.calcul.simulation.is) || 0} ; minimum : {fmt(decl.calcul.simulation.impotMinimum) || 0}{decl.calcul.simulation.minimumApplique ? ", retenu" : ""})</li> : <li>{decl.calcul.avertissement}</li>}
                  {decl.calcul.simulation?.avertissements.map((a) => <li key={a} className="text-amber-700">{a}</li>)}
                </ul>
              )}
              <div>Échéance : {new Date(decl.echeance).toLocaleDateString("fr-FR")}{decl.echeanceAConfirmer && " (à confirmer selon le pays)"}</div>
              <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={enregistrerDecl}>Enregistrer le projet dans le suivi des déclarations</button>
              <p className="text-xs text-slate-500">Projet de calcul à vérifier par l&apos;expert : le dépôt se fait sur le portail de l&apos;administration.</p>
            </div>
          )}
          <div className="rounded border border-slate-200 p-3 text-sm space-y-2">
            <div className="flex gap-2 items-center"><h3 className="font-semibold">Retenues à la source opérées {exercice}</h3><button className="text-xs underline" onClick={async () => { const d = await appel(`/api/compta/retenues?clientId=${clientId}&exercice=${exercice}`); if (d) setRetenues(d.mois); }}>Afficher l&apos;état</button></div>
            {retenues && (retenues.length ? (
              <table className="w-full text-xs"><tbody>{retenues.map((m) => [
                <tr key={m.mois} className="bg-slate-50 font-semibold"><td colSpan={3}>{m.mois}</td><td className="text-right">{fmt(m.total)}</td></tr>,
                ...m.lignes.map((l, i) => <tr key={`${m.mois}-${i}`} className="border-t border-slate-100"><td>{l.date.slice(0, 10)}</td><td>{l.tiers ?? ""}</td><td>{l.libelle}</td><td className="text-right">{fmt(l.montant)}</td></tr>),
              ])}</tbody></table>
            ) : <p className="text-xs text-slate-500">Aucune retenue sur l&apos;exercice.</p>)}
            <p className="text-xs text-slate-500">Retenues portées au compte des retenues à reverser : à déclarer et reverser chaque mois.</p>
          </div>
          <div className="rounded border border-slate-200 p-3 text-sm space-y-1">
            <h3 className="font-semibold">États préparatoires des déclarations (CSV)</h3>
            <div className="flex flex-wrap gap-2">{[["tva", "TVA mois par mois"], ["retenues", "Retenues à la source"], ["salaires", "Salaires annuels par salarié"]].map(([t, l]) => <a key={t} className="px-3 py-1.5 rounded border border-slate-300" href={`/api/compta/preparatoires?clientId=${clientId}&exercice=${exercice}&type=${t}`}>{l}</a>)}</div>
            <p className="text-xs text-slate-500">Documents de travail pour remplir les formulaires ou plateformes officiels (DGID, IPRES, CSS) : les formats de télédéclaration officiels seront ajoutés quand ils seront disponibles.</p>
          </div>
          <div className="rounded border border-slate-200 p-3 text-sm">
            <h3 className="font-semibold">États financiers SYSCOHADA</h3>
            <p className="text-slate-600">Bilan, compte de résultat, TFT et liasse sont produits à partir des écritures validées du journal quand aucune balance n&apos;a été importée pour la période.</p>
            <a className="underline text-emerald-700" href={`/comptabilite/liasse-fiscale?clientId=${clientId}&periode=${exercice}-12`}>Ouvrir les états de l&apos;exercice {exercice}</a>
          </div>
        </div>
      )}

      {clientId && onglet === "Périodes & clôture" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {mois.map((m) => {
              const v = verrous.find((x) => x.periode === m);
              return (
                <div key={m} className={`rounded border p-2 text-sm ${v ? "bg-slate-100 border-slate-300" : "border-emerald-200"}`}>
                  <div className="font-medium">{m}</div>
                  <div className="text-xs text-slate-500">{v ? (v.cloture ? "Clôturé" : "Verrouillé") : "Ouvert"}</div>
                  {!v?.cloture && <button className="text-xs underline mt-1" onClick={() => verrou(m, !v)}>{v ? "Rouvrir" : "Verrouiller"}</button>}
                </div>
              );
            })}
          </div>
          <div className="rounded border border-slate-200 p-3 space-y-2 text-sm">
            <h3 className="font-semibold">Exercice {exercice}{bornesEx && ` : du ${new Date(bornesEx.debut).toLocaleDateString("fr-FR", { timeZone: "UTC" })} au ${new Date(bornesEx.fin).toLocaleDateString("fr-FR", { timeZone: "UTC" })}`}</h3>
            {exercicesDef.length > 0 && <p className="text-xs text-slate-600">Exercices définis : {exercicesDef.map((x) => `${x.code} (${new Date(x.debut).toLocaleDateString("fr-FR", { timeZone: "UTC" })} – ${new Date(x.fin).toLocaleDateString("fr-FR", { timeZone: "UTC" })})`).join(" · ")}</p>}
            <div className="flex flex-wrap gap-2 items-end">
              <label>Début (1er du mois)<br /><input type="date" className={champ} value={nouvelEx.debut} onChange={(e) => setNouvelEx({ ...nouvelEx, debut: e.target.value })} /></label>
              <label>Fin (dernier jour du mois)<br /><input type="date" className={champ} value={nouvelEx.fin} onChange={(e) => setNouvelEx({ ...nouvelEx, fin: e.target.value })} /></label>
              <button disabled={!nouvelEx.debut || !nouvelEx.fin} className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-50" onClick={definirExercice}>Définir un exercice décalé ou de durée particulière</button>
            </div>
            <p className="text-xs text-slate-500">Sans définition, l&apos;exercice suit l&apos;année civile. L&apos;exercice porte le numéro de l&apos;année de sa clôture ; un exercice défini se fixe avant la saisie de ses écritures.</p>
          </div>
          <button className="px-3 py-2 rounded bg-red-700 text-white text-sm" onClick={cloturer}>Clôturer l&apos;exercice {exercice}</button>
          <p className="text-xs text-slate-500">La clôture exige que toutes les écritures soient validées. Elle verrouille définitivement les douze mois et reporte les comptes de bilan (classes 1 à 5) au 1er janvier suivant dans le journal AN, résultat en 131 ou 139. Seul un administrateur peut rouvrir une période verrouillée non clôturée.</p>
        </div>
      )}

      {clientId && onglet === "Reprise & export" && (
        <div className="space-y-4">
          <div className="rounded border border-slate-200 p-3 space-y-2">
            <h3 className="font-semibold text-sm">Reprise depuis un autre logiciel</h3>
            <div className="flex flex-wrap gap-3 items-end text-sm">
              <label>Contenu<br /><select className={champ} value={typeImport} onChange={(e) => { setTypeImport(e.target.value as "ECRITURES" | "OUVERTURE" | "TIERS" | "IMMOBILISATIONS" | "PAIE"); setApercuImport(null); }}><option value="ECRITURES">Écritures (FEC, Sage, Odoo, CSV)</option><option value="OUVERTURE">Balance d&apos;ouverture</option><option value="TIERS">Fichier des tiers (Sage ou autre)</option><option value="IMMOBILISATIONS">Registre des immobilisations</option><option value="PAIE">Livre de paie du mois</option></select></label>
              {(typeImport === "OUVERTURE" || typeImport === "IMMOBILISATIONS" || typeImport === "PAIE") && <label>{typeImport === "PAIE" ? "Date de l'écriture de paie" : typeImport === "IMMOBILISATIONS" ? "Date de reprise (ouverture)" : "Date d'ouverture"}<br /><input type="date" className={champ} value={dateOuverture} onChange={(e) => setDateOuverture(e.target.value)} /></label>}
              <label>Fichier CSV, texte ou Excel<br /><input type="file" accept=".csv,.txt,.tsv,.xlsx,.xls" onChange={(e) => lireFichier(e.target.files?.[0])} /></label>
              <button disabled={!contenuImport} className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-50" onClick={() => importer(true)}>Analyser</button>
              {apercuImport && <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={() => importer(false)}>{typeImport === "IMMOBILISATIONS" ? "Ajouter au registre" : "Importer en brouillon"}</button>}
            </div>
            {nomFichier && <p className="text-xs text-slate-500">{nomFichier}</p>}
            {apercuImport && typeImport === "TIERS" && <p className="text-sm">{String(apercuImport.tiers)} tiers lus, dont {String(apercuImport.nouveaux)} nouveaux et {String(apercuImport.dejaPresents)} déjà présents (non modifiés).{(apercuImport.exemples as { code: string; nom: string; compteCollectif: string }[]).length > 0 && ` Exemples : ${(apercuImport.exemples as { code: string; nom: string; compteCollectif: string }[]).map((t) => `${t.code} ${t.nom} (${t.compteCollectif})`).join(", ")}.`}</p>}
            {apercuImport && typeImport === "IMMOBILISATIONS" && (
              <div className="text-sm space-y-1">
                <p>{String(apercuImport.immobilisations)} immobilisations lues, dont {String(apercuImport.nouvelles)} nouvelles ({fmt(Number(apercuImport.valeurTotale))} de valeur d&apos;origine) et {String(apercuImport.dejaPresentes)} déjà présentes (code identique, non modifiées).</p>
                {(apercuImport.ecartsCumul as { code: string; libelle: string; fichier: number; recalcule: number }[]).length > 0 && <p className="text-amber-800">Cumul d&apos;amortissements du fichier différent du cumul recalculé à la date de reprise : {(apercuImport.ecartsCumul as { code: string; libelle: string; fichier: number; recalcule: number }[]).slice(0, 8).map((e) => `${e.code} (${fmt(e.fichier)} contre ${fmt(e.recalcule)})`).join(", ")}. Vérifiez durée, mode et date de mise en service.</p>}
                {(apercuImport.rejets as string[]).length > 0 && <ul className="list-disc pl-5 text-xs text-amber-800">{(apercuImport.rejets as string[]).slice(0, 10).map((r) => <li key={r}>{r}</li>)}</ul>}
              </div>
            )}
            {apercuImport && typeImport === "PAIE" && (
              <div className="text-sm space-y-1">
                <p>{String(apercuImport.salaries)} salariés. Écriture proposée :</p>
                <table className="text-xs"><tbody>{(apercuImport.lignes as { compte: string; libelle: string; debit: number; credit: number }[]).map((l, i) => <tr key={i}><td className="pr-2">{l.compte}</td><td className="pr-2">{l.libelle}</td><td className="pr-2 text-right">{fmt(l.debit)}</td><td className="text-right">{fmt(l.credit)}</td></tr>)}</tbody></table>
                {(apercuImport.avertissements as string[]).map((a) => <p key={a} className="text-xs text-amber-800">{a}</p>)}
              </div>
            )}
            {apercuImport && typeImport !== "TIERS" && typeImport !== "IMMOBILISATIONS" && typeImport !== "PAIE" && (typeImport === "ECRITURES" ? (
              <p className="text-sm">Format {String(apercuImport.source)} : {String(apercuImport.ecritures)} écritures ({String(apercuImport.lignes)} lignes) du {String(apercuImport.premiere)} au {String(apercuImport.derniere)}, journaux {(apercuImport.journaux as string[]).join(", ")}.{Number(apercuImport.nbDesequilibrees) > 0 && ` ${String(apercuImport.nbDesequilibrees)} écriture(s) déséquilibrée(s) seront écartées.`}{(apercuImport.rejets as string[]).length > 0 && ` Lignes rejetées : ${(apercuImport.rejets as string[]).slice(0, 5).join(" ; ")}`}</p>
            ) : (
              <p className="text-sm">{String(apercuImport.comptes)} comptes de bilan repris, {String(apercuImport.ignores)} comptes de gestion ignorés ; débit {fmt(Number(apercuImport.totalDebit))}, crédit {fmt(Number(apercuImport.totalCredit))}{Number(apercuImport.ecart) ? ` — écart ${fmt(Number(apercuImport.ecart))} : import refusé tant qu'il subsiste.` : " — équilibrée."}</p>
            ))}
            <p className="text-xs text-slate-500">Les écritures arrivent en brouillon pour revue, puis se valident en lot depuis l&apos;onglet Écritures. Un même fichier importé deux fois ne crée pas de doublon. Les comptes auxiliaires (FEC, colonne « compte tiers » de Sage) sont rattachés aux tiers du dossier par leur code, et créés s&apos;ils manquent.</p>
          </div>
          <div className="rounded border border-slate-200 p-3 space-y-2">
            <h3 className="font-semibold text-sm">Éditions légales (impression ou PDF)</h3>
            <div className="flex flex-wrap gap-2 text-sm">
              {[["notes", "Notes annexes et contrôles"], ["journal", "Journaux"], ["centralisateur", "Journal centralisateur"], ["grand-livre", "Grand livre"], ["balance", "Balance à six colonnes"], ["grand-livre-tiers", "Grand livre des tiers"], ["echeancier", "Échéancier"], ["brouillard", "Brouillard"], ["analytique", "Balance analytique"], ["immobilisations", "Registre des immobilisations"], ["tiers", "Balance des tiers"]].map(([etat, l]) => <a key={etat} className="px-3 py-1.5 rounded border border-slate-300" target="_blank" rel="noreferrer" href={`/comptabilite/journal/editions?clientId=${clientId}&exercice=${exercice}&etat=${etat}`}>{l}</a>)}
            </div>
            <p className="text-xs text-slate-500">Écritures validées seulement (sauf le brouillard). Chaque édition s&apos;imprime ou s&apos;enregistre en PDF, et s&apos;exporte en Excel.</p>
          </div>
          <div>
            <a className="inline-block px-3 py-2 rounded bg-slate-800 text-white text-sm" href={`/api/compta/export?clientId=${clientId}&exercice=${exercice}`}>Télécharger le fichier des écritures {exercice} (CSV)</a>
            <a className="ml-2 inline-block px-3 py-2 rounded border border-slate-300 text-sm" href={`/api/compta/reversibilite?clientId=${clientId}`}>Export complet du dossier (réversibilité, JSON)</a>
            <p className="text-xs text-slate-500">L&apos;export complet contient toutes les données comptables du dossier (écritures de tous les exercices, tiers, immobilisations, emprunts, paramètres, révision) pour le reprendre dans un autre outil. Réservé à l&apos;expert et à l&apos;administrateur.</p>
            <p className="text-xs text-slate-500 mt-1">Écritures validées uniquement, colonnes du format FEC (journal, numéro, dates, compte, pièce, montants, lettrage, date de validation).</p>
          </div>
          <ExportSage clientId={clientId} exercice={exercice} journaux={journaux} />
          <div className="flex gap-2 items-end">
            <label className="text-sm">Mois<br /><input type="month" className={champ} value={periodeReprise} onChange={(e) => setPeriodeReprise(e.target.value)} /></label>
            <button className="px-3 py-1.5 rounded border border-slate-300 text-sm" onClick={reprendre}>Reprendre les écritures simplifiées approuvées</button>
          </div>
          <p className="text-xs text-slate-500">Les écritures approuvées dans la tenue simplifiée (pièces, mobile money, TPE) du mois deviennent des brouillons du journal OD, à réviser puis valider. Une écriture n&apos;est jamais reprise deux fois.</p>
        </div>
      )}
    </div>
  );
}
