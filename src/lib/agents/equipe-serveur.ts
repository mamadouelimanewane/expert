import { prismaSystem } from "@/lib/prisma";
import { completer, extraireJson } from "@/lib/llm";
import { normaliserDateISO } from "@/lib/validation";
import { ratios } from "@/lib/compta/analyse";
import { analyserDossier, noteSansIA, propositionsParametrage, scenariosTresorerie, verifierNote, type Fait, type LigneAnalyse } from "./analyste";
import { blocConnaissances, connaissancesPertinentes, prochainLancement, type Connaissance } from "./regles-agents";

// ─────────────────────────────────────────────────────────────────────────────
// Équipe d'agents (côté serveur) : analyste, planificateur, paramétrage et
// missions planifiées. Les agents lisent ; ils n'écrivent jamais d'écriture.
// Les seules écritures en base sont leurs rapports (AgentRun), les
// notifications de la boîte de réception et — sur clic explicite d'un expert —
// les comptes et règles d'imputation proposés par l'agent de paramétrage.
// ─────────────────────────────────────────────────────────────────────────────

const JOUR = 86_400_000;
const nom = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) =>
  c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";

/** Écritures validées du journal professionnel (25 derniers mois), à défaut le journal simplifié. */
export async function lignesDossier(cabinetId: string, clientId: string): Promise<LigneAnalyse[]> {
  const depuis = new Date(Date.now() - 25 * 31 * JOUR);
  const pro = await prismaSystem.ligneEcriture.findMany({ where: { cabinetId, clientId, validee: true, date: { gte: depuis } }, select: { compte: true, debit: true, credit: true, date: true, libelle: true, tiersId: true }, take: 200_000 });
  if (pro.length) return pro;
  const tpe = await prismaSystem.tpeJournal.findMany({ where: { cabinetId, clientId, status: { not: "REJECTED" } }, select: { date: true, libelle: true, montant: true, debitCompte: true, creditCompte: true }, take: 100_000 });
  return tpe.flatMap((t) => {
    const iso = normaliserDateISO(t.date);
    if (!iso) return [];
    const date = new Date(`${iso}T00:00:00Z`);
    if (date < depuis) return [];
    return [{ compte: t.debitCompte, debit: t.montant, credit: 0, date, libelle: t.libelle }, { compte: t.creditCompte, debit: 0, credit: t.montant, date, libelle: t.libelle }];
  });
}

async function contexteAnalyse(cabinetId: string, clientId: string) {
  const maintenant = new Date();
  const [brouillons, declEnRetard, declProches, demandes, factures] = await Promise.all([
    prismaSystem.ecritureComptable.count({ where: { cabinetId, clientId, statut: "BROUILLON" } }),
    prismaSystem.taxDeclaration.count({ where: { cabinetId, clientId, status: { in: ["DRAFT", "PENDING"] }, dueDate: { lt: maintenant } } }),
    prismaSystem.taxDeclaration.count({ where: { cabinetId, clientId, status: { in: ["DRAFT", "PENDING"] }, dueDate: { gte: maintenant, lte: new Date(maintenant.getTime() + 15 * JOUR) } } }),
    prismaSystem.clientRequest.count({ where: { cabinetId, clientId, statut: { in: ["ENVOYEE", "A_REVOIR"] }, echeance: { lt: maintenant } } }),
    prismaSystem.invoice.count({ where: { cabinetId, clientId, status: { in: ["SENT", "OVERDUE"] }, dueDate: { lt: maintenant } } }),
  ]);
  return { brouillons, declarationsEnRetard: declEnRetard, declarationsSous15Jours: declProches, demandesEnRetard: demandes, honorairesImpayes: factures };
}

export async function connaissancesDuCabinet(cabinetId: string): Promise<Connaissance[]> {
  return prismaSystem.connaissanceCabinet.findMany({ where: { cabinetId, actif: true }, select: { id: true, titre: true, categorie: true, contenu: true }, take: 300 });
}

async function dossier(cabinetId: string, clientId: string) {
  return prismaSystem.client.findFirst({ where: { id: clientId, cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true, sector: true } });
}

// ── Agent analyste ───────────────────────────────────────────────────────────

const CONSIGNE_ANALYSTE = `Tu es l'agent analyste d'un cabinet d'expertise comptable (SYSCOHADA révisé). Tu rédiges une note d'analyse mensuelle d'un dossier pour l'expert-comptable.
Règles impératives :
- Utilise UNIQUEMENT les faits fournis (liste « faits », chacun avec un identifiant F1, F2…). Après chaque chiffre, cite son identifiant entre crochets, par exemple « 5 000 000 FCFA [F1] ».
- N'écris aucun chiffre qui ne figure pas dans les faits : pas de calcul nouveau, pas d'estimation, pas de pourcentage recalculé.
- Structure : un titre d'une ligne, « L'essentiel » (3 phrases), « Points d'attention » (puces, du plus grave au moins grave), « Actions proposées » (puces concrètes : qui fait quoi). 220 mots au plus.
- Ton professionnel et simple. Tu ne conclus rien sans pièce : tu signales et tu proposes ; l'expert décide.`;

export type RapportAnalyste = {
  client: string; clientId: string; reference: string | null;
  faits: Fait[]; constats: ReturnType<typeof analyserDossier>["constats"]; serie: ReturnType<typeof analyserDossier>["serie"];
  note: string; redigeeParIA: boolean; verification: ReturnType<typeof verifierNote> | null; avertissement?: string;
};

export async function analyserUnDossier(p: { cabinetId: string; clientId: string; userId?: string | null; redaction?: boolean; enregistrer?: boolean }): Promise<(RapportAnalyste & { runId?: string }) | null> {
  const c = await dossier(p.cabinetId, p.clientId);
  if (!c) return null;
  const [lignes, ctx] = await Promise.all([lignesDossier(p.cabinetId, p.clientId), contexteAnalyse(p.cabinetId, p.clientId)]);
  const a = analyserDossier(lignes, ctx);
  const client = nom(c);
  let note = noteSansIA(client, a.reference, a.constats);
  let redigeeParIA = false;
  let verification: RapportAnalyste["verification"] = null;
  let avertissement: string | undefined;

  if (p.redaction !== false && a.reference) {
    try {
      const fiches = connaissancesPertinentes(await connaissancesDuCabinet(p.cabinetId), `analyse mensuelle ${client} ${c.sector ?? ""} ${a.constats.map((x) => x.titre).join(" ")}`);
      const donnees = JSON.stringify({ dossier: client, secteur: c.sector, moisDeReference: a.reference, faits: a.faits, constatsCalcules: a.constats.map((x) => ({ niveau: x.niveau, titre: x.titre, faits: x.faits })) });
      const opts = { maxTokens: 3000, reglesCabinet: true, fonction: "agent-analyste", qualite: "standard" as const, masquer: [client], contexte: { cabinetId: p.cabinetId, userId: p.userId ?? null } };
      let texte = (await completer(CONSIGNE_ANALYSTE + blocConnaissances(fiches), donnees, opts)).trim();
      verification = verifierNote(texte, a.faits);
      // Superviseur : une seconde rédaction si des chiffres ne se retrouvent pas dans les faits.
      if (!verification.fiable) {
        const correction = `${donnees}\n\nTa note précédente contenait des chiffres absents des faits : ${[...verification.nonRetrouves, ...verification.referencesInconnues].join(", ")}. Réécris la note en n'utilisant que les valeurs exactes des faits, chacune suivie de son identifiant.`;
        const texte2 = (await completer(CONSIGNE_ANALYSTE + blocConnaissances(fiches), correction, { ...opts, fonction: "agent-analyste-superviseur" })).trim();
        const v2 = verifierNote(texte2, a.faits);
        if (v2.nonRetrouves.length + v2.referencesInconnues.length <= verification.nonRetrouves.length + verification.referencesInconnues.length) { texte = texte2; verification = v2; }
      }
      note = texte;
      redigeeParIA = true;
    } catch (e) {
      avertissement = `Note rédigée sans IA (${e instanceof Error ? e.message.slice(0, 160) : "IA indisponible"}) : les constats ci-dessous sont calculés directement depuis les écritures.`;
    }
  }

  const rapport: RapportAnalyste = { client, clientId: c.id, reference: a.reference, faits: a.faits, constats: a.constats, serie: a.serie, note, redigeeParIA, verification, ...(avertissement ? { avertissement } : {}) };
  if (p.enregistrer === false) return rapport;
  const run = await prismaSystem.agentRun.create({ data: { cabinetId: p.cabinetId, type: "ANALYSTE", clientId: c.id, periode: a.reference, resultat: rapport as object, statut: verification && !verification.fiable ? "A_VERIFIER" : "TERMINE", lanceParId: p.userId ?? null } });
  return { ...rapport, runId: run.id };
}

/** Portefeuille : constats calculés de chaque dossier actif (sans IA), classés par gravité. */
export async function analyserPortefeuille(p: { cabinetId: string; userId?: string | null; limite?: number }) {
  const clients = await prismaSystem.client.findMany({ where: { cabinetId: p.cabinetId, isActive: true }, select: { id: true }, take: p.limite ?? 40 });
  const dossiers: { clientId: string; client: string; reference: string | null; alertes: number; attentions: number; constats: RapportAnalyste["constats"] }[] = [];
  for (const c of clients) {
    const r = await analyserUnDossier({ cabinetId: p.cabinetId, clientId: c.id, redaction: false, enregistrer: false });
    if (r) dossiers.push({ clientId: r.clientId, client: r.client, reference: r.reference, alertes: r.constats.filter((x) => x.niveau === "alerte").length, attentions: r.constats.filter((x) => x.niveau === "attention").length, constats: r.constats.slice(0, 5) });
  }
  dossiers.sort((a, b) => b.alertes - a.alertes || b.attentions - a.attentions);
  const resultat = { client: "Portefeuille", dossiers, synthese: { total: dossiers.length, avecAlerte: dossiers.filter((d) => d.alertes).length, aSurveiller: dossiers.filter((d) => !d.alertes && d.attentions).length } };
  const run = await prismaSystem.agentRun.create({ data: { cabinetId: p.cabinetId, type: "ANALYSTE_PORTEFEUILLE", clientId: null, periode: new Date().toISOString().slice(0, 7), resultat: resultat as object, statut: "TERMINE", lanceParId: p.userId ?? null } });
  return { ...resultat, runId: run.id };
}

// ── Agent planificateur ──────────────────────────────────────────────────────

export async function planifierTresorerie(p: { cabinetId: string; clientId: string; userId?: string | null; redaction?: boolean }) {
  const c = await dossier(p.cabinetId, p.clientId);
  if (!c) return null;
  const lignes = await lignesDossier(p.cabinetId, p.clientId);
  const a = analyserDossier(lignes, { brouillons: 0, declarationsEnRetard: 0, declarationsSous15Jours: 0, demandesEnRetard: 0, honorairesImpayes: 0 });
  const soldes = new Map<string, { compte: string; debit: number; credit: number }>();
  for (const l of lignes) { const x = soldes.get(l.compte) ?? { compte: l.compte, debit: 0, credit: 0 }; x.debit += l.debit; x.credit += l.credit; soldes.set(l.compte, x); }
  const ra = ratios([...soldes.values()]);
  const scenarios = scenariosTresorerie(a.serie, 6, ra.creancesClients, ra.delaiClientsJours);
  const client = nom(c);
  let recommandations: string[] = [];
  let redigeeParIA = false;
  if (p.redaction !== false && scenarios.length) {
    try {
      const brut = await completer(
        `Tu es l'agent planificateur d'un cabinet d'expertise comptable. À partir de trois scénarios de trésorerie calculés, propose au plus 5 actions concrètes et réalistes pour le dirigeant (relances, échéanciers fiscaux et sociaux, report de dépenses, découvert ou crédit de campagne, négociation fournisseurs). Ne cite aucun chiffre absent des données. Réponds en JSON : {"recommandations": ["…"]}. L'expert et le dirigeant décident.`,
        JSON.stringify({ dossier: client, scenarios, delaiClientsJours: ra.delaiClientsJours, delaiFournisseursJours: ra.delaiFournisseursJours }),
        { maxTokens: 2500, json: true, reglesCabinet: true, fonction: "agent-planificateur", qualite: "standard", masquer: [client], contexte: { cabinetId: p.cabinetId, userId: p.userId ?? null } },
      );
      const j = JSON.parse(extraireJson(brut)) as { recommandations?: unknown };
      recommandations = Array.isArray(j.recommandations) ? j.recommandations.filter((x): x is string => typeof x === "string").slice(0, 5) : [];
      redigeeParIA = recommandations.length > 0;
    } catch { /* scénarios calculés seuls */ }
  }
  if (!recommandations.length && scenarios.length) {
    const prudent = scenarios[0];
    recommandations = [
      prudent.premierMoisNegatif ? `Dans le scénario prudent, la trésorerie devient négative en ${prudent.premierMoisNegatif} : préparer dès maintenant une solution de financement ou un échéancier.` : "Même dans le scénario prudent, la trésorerie reste positive sur six mois.",
      ra.delaiClientsJours && ra.delaiClientsJours > 60 ? `Délai client de ${ra.delaiClientsJours} jours : organiser des relances systématiques et proposer le paiement par mobile money.` : "Maintenir le rythme actuel des encaissements clients.",
    ];
  }
  const resultat = { client, clientId: c.id, reference: a.reference, scenarios, recommandations, redigeeParIA, decision: null as null | { scenario: string; par: string | null; le: string } };
  const run = await prismaSystem.agentRun.create({ data: { cabinetId: p.cabinetId, type: "PLANIFICATEUR", clientId: c.id, periode: a.reference, resultat: resultat as object, statut: "TERMINE", lanceParId: p.userId ?? null } });
  return { ...resultat, runId: run.id };
}

/** Le collaborateur retient un scénario : la décision est tracée sur le rapport. */
export async function retenirScenario(p: { cabinetId: string; runId: string; scenario: string; userId: string | null }) {
  const run = await prismaSystem.agentRun.findFirst({ where: { id: p.runId, cabinetId: p.cabinetId, type: "PLANIFICATEUR" } });
  if (!run) return null;
  const resultat = { ...(run.resultat as object), decision: { scenario: p.scenario, par: p.userId, le: new Date().toISOString() } };
  await prismaSystem.agentRun.update({ where: { id: run.id }, data: { resultat } });
  return resultat;
}

// ── Agent de paramétrage ─────────────────────────────────────────────────────

export async function proposerParametrage(p: { cabinetId: string; clientId: string; userId?: string | null }) {
  const c = await dossier(p.cabinetId, p.clientId);
  if (!c) return null;
  const [lignes, plan, memoires] = await Promise.all([
    lignesDossier(p.cabinetId, p.clientId),
    prismaSystem.compteDossier.findMany({ where: { cabinetId: p.cabinetId, clientId: p.clientId }, select: { numero: true }, take: 5000 }),
    prismaSystem.memoireImputation.findMany({ where: { cabinetId: p.cabinetId, clientId: p.clientId }, select: { cle: true, sens: true }, take: 5000 }),
  ]);
  const props = propositionsParametrage(lignes, new Set(plan.map((x) => x.numero)), new Set(memoires.map((m) => `${m.cle}|${m.sens}`)));
  const resultat = { client: nom(c), clientId: c.id, comptesDuPlan: plan.length, ...props };
  const run = await prismaSystem.agentRun.create({ data: { cabinetId: p.cabinetId, type: "PARAMETRAGE", clientId: c.id, periode: new Date().toISOString().slice(0, 7), resultat: resultat as object, statut: "TERMINE", lanceParId: p.userId ?? null } });
  return { ...resultat, runId: run.id };
}

/** Applique les propositions retenues par l'expert : ajouts uniquement (comptes au plan, règles d'imputation), rien n'est supprimé. */
export async function appliquerParametrage(p: { cabinetId: string; clientId: string; comptes: { numero: string; intitule: string }[]; regles: { cle: string; sens: "entree" | "sortie"; compte: string; intitule: string; exemple: string }[] }) {
  let comptes = 0, regles = 0;
  for (const x of p.comptes.slice(0, 200)) {
    if (!/^\d{2,12}$/.test(x.numero)) continue;
    const existe = await prismaSystem.compteDossier.findFirst({ where: { clientId: p.clientId, numero: x.numero }, select: { id: true } });
    if (existe) continue;
    await prismaSystem.compteDossier.create({ data: { cabinetId: p.cabinetId, clientId: p.clientId, numero: x.numero, intitule: x.intitule.slice(0, 120) || x.numero } });
    comptes++;
  }
  for (const x of p.regles.slice(0, 200)) {
    if (!/^[67]\d{1,11}$/.test(x.compte) || !/^[a-z0-9]{4,40}$/.test(x.cle)) continue;
    const existe = await prismaSystem.memoireImputation.findFirst({ where: { clientId: p.clientId, cle: x.cle, sens: x.sens }, select: { id: true } });
    if (existe) continue;
    // Contrepartie par défaut : la banque, que l'imputation proposera et que le collaborateur ajuste à la saisie.
    const sortie = x.sens === "sortie";
    await prismaSystem.memoireImputation.create({ data: { cabinetId: p.cabinetId, clientId: p.clientId, cle: x.cle, sens: x.sens, libelleExemple: x.exemple.slice(0, 120), debitCompte: sortie ? x.compte : "521100", debitIntitule: sortie ? x.intitule : "Banque", creditCompte: sortie ? "521100" : x.compte, creditIntitule: sortie ? "Banque" : x.intitule, validations: 1 } });
    regles++;
  }
  return { comptes, regles };
}

// ── Missions planifiées ──────────────────────────────────────────────────────

async function notifier(cabinetId: string, destinataires: string[], titre: string, message: string, lien: string, type: "INFO" | "WARNING" = "INFO") {
  const valides = await prismaSystem.user.findMany({ where: { id: { in: destinataires }, cabinetId, isActive: true }, select: { id: true } });
  if (!valides.length) return 0;
  await prismaSystem.notification.createMany({ data: valides.map((u) => ({ cabinetId, userId: u.id, type, title: titre.slice(0, 160), message: message.slice(0, 1000), lien })) });
  return valides.length;
}

type Mission = { id: string; cabinetId: string | null; nom: string; agent: string; portee: string; clientId: string | null; frequence: string; redaction: boolean; destinataires: string[]; creeParId: string | null };

/** Exécute une mission, notifie ses destinataires et programme le passage suivant. */
export async function executerMission(m: Mission, maintenant = new Date()) {
  if (!m.cabinetId) return { ok: false, erreur: "Mission sans cabinet." };
  const cabinetId = m.cabinetId;
  const userId = m.creeParId;
  let runId: string | undefined, resume = "", lien = "/agents/analyste", alerte = false;
  try {
    if (m.agent === "ANALYSTE" && m.portee === "DOSSIER" && m.clientId) {
      const r = await analyserUnDossier({ cabinetId, clientId: m.clientId, userId, redaction: m.redaction });
      if (!r) throw new Error("Dossier introuvable.");
      runId = r.runId; lien = `/agents/analyste?run=${r.runId}`;
      alerte = r.constats.some((c) => c.niveau === "alerte");
      resume = `${r.client} — ${r.constats.length} constat(s)${r.reference ? ` sur ${r.reference}` : ""} : ${r.constats.slice(0, 3).map((c) => c.titre).join(" ; ") || "rien à signaler"}.`;
    } else if (m.agent === "ANALYSTE") {
      const r = await analyserPortefeuille({ cabinetId, userId });
      runId = r.runId; lien = `/agents/analyste?run=${r.runId}`;
      alerte = r.synthese.avecAlerte > 0;
      resume = `${r.synthese.total} dossier(s) analysé(s) : ${r.synthese.avecAlerte} avec alerte, ${r.synthese.aSurveiller} à surveiller.${r.dossiers[0]?.alertes ? ` En tête : ${r.dossiers[0].client}.` : ""}`;
    } else if (m.agent === "PLANIFICATEUR" && m.clientId) {
      const r = await planifierTresorerie({ cabinetId, clientId: m.clientId, userId, redaction: m.redaction });
      if (!r) throw new Error("Dossier introuvable.");
      runId = r.runId; lien = `/agents/planificateur?run=${r.runId}`;
      const prudent = r.scenarios[0];
      alerte = !!prudent?.premierMoisNegatif;
      resume = `${r.client} : ${prudent?.premierMoisNegatif ? `trésorerie négative dès ${prudent.premierMoisNegatif} dans le scénario prudent` : "trésorerie positive sur six mois dans les trois scénarios"}.`;
    } else if (m.agent.startsWith("PERSO:")) {
      const { lancerAgentPersonnalise } = await import("./serveur-agents");
      const r = await lancerAgentPersonnalise({ cabinetId, agentId: m.agent.slice(6), clientId: m.clientId, userId });
      if (!r) throw new Error("Agent personnalisé introuvable.");
      lien = "/agents/personnalises";
      resume = `${r.agent} : ${r.sorties.length} résultat(s). ${r.sorties[0]?.texte.slice(0, 200) ?? ""}`;
    } else throw new Error("Mission mal configurée (agent ou dossier manquant).");
    await notifier(cabinetId, m.destinataires.length ? m.destinataires : userId ? [userId] : [], `Mission « ${m.nom} »`, resume, lien, alerte ? "WARNING" : "INFO");
    await prismaSystem.missionAgent.update({ where: { id: m.id }, data: { dernierLancementAt: maintenant, dernierRunId: runId ?? null, derniereErreur: null, prochainLancementAt: prochainLancement(m.frequence, maintenant) } });
    return { ok: true, runId };
  } catch (e) {
    const erreur = e instanceof Error ? e.message.slice(0, 300) : "Erreur";
    await prismaSystem.missionAgent.update({ where: { id: m.id }, data: { dernierLancementAt: maintenant, derniereErreur: erreur, prochainLancementAt: prochainLancement(m.frequence, maintenant) } });
    return { ok: false, erreur };
  }
}

/** Tâche quotidienne : missions arrivées à échéance (dix au plus par passage). */
export async function executerMissionsDues(maintenant = new Date()) {
  const dues = await prismaSystem.missionAgent.findMany({ where: { actif: true, prochainLancementAt: { lte: maintenant } }, orderBy: { prochainLancementAt: "asc" }, take: 10 });
  const { planDonneAccesAgents, restrictionAgentsActive } = await import("./acces-regles");
  let reussies = 0;
  for (const m of dues) {
    // Offre sans agents (quand la restriction est active) : la mission est reportée, pas exécutée.
    if (restrictionAgentsActive() && m.cabinetId) {
      const cab = await prismaSystem.cabinet.findUnique({ where: { id: m.cabinetId }, select: { plan: true } });
      if (!planDonneAccesAgents(cab?.plan)) { await prismaSystem.missionAgent.update({ where: { id: m.id }, data: { derniereErreur: "Les missions d'agents font partie de l'offre Gold.", prochainLancementAt: prochainLancement(m.frequence, maintenant) } }); continue; }
    }
    if ((await executerMission(m, maintenant)).ok) reussies++;
  }
  return { dues: dues.length, reussies };
}
