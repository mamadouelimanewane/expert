import bcrypt from "bcryptjs";
import { codeForme } from "@/lib/formes/catalogue";
import { randomBytes } from "node:crypto";
import { prismaSystem } from "@/lib/prisma";
import { TENANT_PRISMA_MODELS } from "@/lib/tenant-models";
import { CLIENTS, DOMAINE_DEMO, EQUIPE, PROFILS_DEMO, SLUGS_DEMO, ecrituresAssociation, ecrituresClient, hasard, libellePeriode, type LigneEcriture, type IdDemo } from "./jeu-demo";
import { creerJeton, lienDefinition } from "@/lib/securite/jetons-compte";

type Delegue = { deleteMany: (a: unknown) => Promise<{ count: number }> };

// Identifiant MongoDB généré côté application, pour insérer écritures et lignes en lots.
const nouvelId = () => Math.floor(Date.now() / 1000).toString(16).padStart(8, "0") + randomBytes(8).toString("hex");

/** Écritures validées du journal comptable (une par opération), numérotées par journal, pour montrer les états et la révision. */
async function installerJournal(cabinetId: string, clientId: string, lignes: LigneEcriture[], annee: number, valideePar: string) {
  const numeros: Record<string, number> = {};
  const ecritures: Record<string, unknown>[] = [], details: Record<string, unknown>[] = [];
  for (const l of [...lignes].sort((a, b) => a.date.localeCompare(b.date))) {
    const comptes = [l.debit[0], l.credit[0]];
    const journal = l.libelle.startsWith("Report à nouveau") ? "AN" : comptes.some((c) => c.startsWith("70")) || comptes.includes("4431") ? "VE" : comptes.some((c) => c.startsWith("60")) || comptes.includes("4452") ? "AC" : comptes.some((c) => c.startsWith("52")) ? "BQ" : comptes.some((c) => c.startsWith("57")) ? "CA" : "OD";
    numeros[journal] = (numeros[journal] ?? 0) + 1;
    const id = nouvelId(), date = new Date(`${l.date}T00:00:00Z`);
    const compte = (c: string) => c.padEnd(6, "0").slice(0, 6);
    ecritures.push({ id, cabinetId, clientId, journal, exercice: annee, numero: numeros[journal], date, periode: l.date.slice(0, 7), piece: `${journal}-${String(numeros[journal]).padStart(4, "0")}`, libelle: l.libelle, statut: "VALIDEE", valideeLe: date, valideeParId: valideePar, origine: journal === "AN" ? "A_NOUVEAUX" : "SAISIE" });
    details.push({ cabinetId, clientId, ecritureId: id, exercice: annee, date, compte: compte(l.debit[0]), libelle: l.libelle, debit: l.montant, credit: 0, validee: true });
    details.push({ cabinetId, clientId, ecritureId: id, exercice: annee, date, compte: compte(l.credit[0]), libelle: l.libelle, debit: 0, credit: l.montant, validee: true });
  }
  for (let i = 0; i < ecritures.length; i += 500) await prismaSystem.ecritureComptable.createMany({ data: ecritures.slice(i, i + 500) as never });
  for (let i = 0; i < details.length; i += 1000) await prismaSystem.ligneEcriture.createMany({ data: details.slice(i, i + 1000) as never });
  return ecritures.length;
}

/** Cabinet Gold historique (compatibilité). */
export const installerDemo = (presentateur: { email: string; firstName: string; lastName: string }) => installerDemoOffre("GOLD", presentateur);

// Installe (ou remet à zéro) le cabinet de démonstration d'une offre, isolé de tous les autres.
// Seuls les cabinets portant un slug de démonstration peuvent être vidés par cette fonction.
export async function installerDemoOffre(id: IdDemo, presentateur: { email: string; firstName: string; lastName: string }, cible?: { cabinetId: string }) {
  const profil = PROFILS_DEMO[id];
  const offre = profil.offre;
  const annee = new Date().getFullYear() - (new Date().getMonth() < 2 ? 1 : 0);
  // Cabinet cible (espace d'un prospect, tout juste créé et vide) : on le remplit sans le vider ni changer son nom
  // ni son statut d'essai. Sinon, cabinet de démonstration de l'offre, identifié par son slug.
  let cabinet = cible ? await prismaSystem.cabinet.findUnique({ where: { id: cible.cabinetId } }) : await prismaSystem.cabinet.findUnique({ where: { slug: profil.slug } });
  if (cible && !cabinet) throw new Error("Cabinet cible introuvable.");
  if (cible && cabinet) {
    if (SLUGS_DEMO.has(cabinet.slug)) throw new Error("Garde-fou : cabinet de démonstration inattendu.");
    if (await prismaSystem.client.count({ where: { cabinetId: cabinet.id } })) throw new Error("Garde-fou : le cabinet cible contient déjà des dossiers.");
    cabinet = await prismaSystem.cabinet.update({ where: { id: cabinet.id }, data: { plan: profil.plan, maxCollaborateurs: Math.max(5, profil.equipe + 2), maxDossiers: 100000 } });
  } else if (cabinet) {
    if (!SLUGS_DEMO.has(cabinet.slug) || cabinet.slug !== profil.slug) throw new Error("Garde-fou : cabinet inattendu.");
    // Les relations sont vérifiées par Prisma : on repasse tant qu'une table
    // refuse d'être vidée parce qu'une autre y fait encore référence.
    let restantes = TENANT_PRISMA_MODELS.filter((m) => m.name !== "User");
    for (let passe = 0; passe < 8 && restantes.length; passe++) {
      const echecs: typeof restantes = [];
      for (const m of restantes) {
        const d = (prismaSystem as unknown as Record<string, Delegue>)[m.delegate];
        if (!d?.deleteMany) continue;
        try { await d.deleteMany({ where: { cabinetId: cabinet.id } }); } catch { echecs.push(m); }
      }
      restantes = echecs;
    }
    if (restantes.length) throw new Error(`Remise à zéro incomplète : ${restantes.map((m) => m.name).join(", ")}`);
    await prismaSystem.user.deleteMany({ where: { cabinetId: cabinet.id, email: { endsWith: `@${DOMAINE_DEMO}` } } });
  } else {
    cabinet = await prismaSystem.cabinet.create({ data: { slug: profil.slug, nom: profil.nom, plan: profil.plan, statut: "ACTIVE", pays: "SN", raisonSociale: profil.raisonSociale, ville: profil.ville, adresse: `Adresse fictive, ${profil.ville}`, maxDossiers: profil.plan === "STARTER" ? 3 : 100000, maxCollaborateurs: Math.max(1, profil.equipe + 1) } });
  }
  // Abonnement fictif en cours pour Pro et Gold (sans paiement), offre Gratuit sans échéance.
  if (!cible) cabinet = await prismaSystem.cabinet.update({ where: { id: cabinet.id }, data: { nom: profil.nom, plan: profil.plan, statut: "ACTIVE", trialExpiresAt: null, abonnementFin: profil.plan === "STARTER" ? null : new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 31)), periodicite: profil.plan === "STARTER" ? null : "ANNUEL", maxCollaborateurs: Math.max(1, profil.equipe + 1), maxDossiers: profil.plan === "STARTER" ? 3 : 100000 } });
  const cabinetId = cabinet.id;
  const r = hasard();
  const mdp = await bcrypt.hash(randomBytes(24).toString("base64url"), 10);

  // Équipe fictive : comptes sans mot de passe connu (personne ne s'y connecte).
  const equipe: Awaited<ReturnType<typeof prismaSystem.user.create>>[] = [];
  for (const p of EQUIPE.slice(0, profil.equipe)) {
    // Dans l'espace d'un prospect, l'adresse porte le cabinet : chaque espace a sa propre équipe fictive.
    const email = `${p.firstName}.${p.lastName}`.toLowerCase().normalize("NFD").replace(/[^a-z.]/g, "") + (cible ? `.${cabinet.slug}` : "") + `@${DOMAINE_DEMO}`;
    equipe.push(await prismaSystem.user.create({ data: { email, firstName: p.firstName, lastName: p.lastName, role: p.role, password: mdp, cabinetId, isActive: true, costRate: p.role === "COLLABORATOR" ? 9000 : 20000 } }));
  }
  // Compte du présentateur, rattaché au cabinet de démonstration : mot de passe choisi via un lien.
  const emailPres = presentateur.email.trim().toLowerCase();
  const existant = await prismaSystem.user.findUnique({ where: { email: emailPres } });
  if (existant && existant.cabinetId !== cabinetId) throw new Error("Cette adresse appartient déjà à un compte d'un autre cabinet : utilisez une adresse dédiée à la démonstration.");
  const pres = existant ?? await prismaSystem.user.create({ data: { email: emailPres, firstName: presentateur.firstName, lastName: presentateur.lastName, role: "ADMIN", password: mdp, cabinetId, isActive: false } });
  // Avec une petite équipe, le présentateur tient les rôles manquants.
  const [awa, ousmane, mariama, ibrahima] = [0, 1, 2, 3].map((k) => equipe[k] ?? pres);
  const clientsProfil = profil.clients.map((k) => CLIENTS[k]);

  let nEcritures = 0, nFactures = 0;
  let nJournal = 0;
  for (const [i, c] of clientsProfil.entries()) {
    const slug = c.nom.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "").slice(0, 18);
    const client = await prismaSystem.client.create({ data: { cabinetId, type: c.type, companyName: c.nom, email: `contact@${slug}.example`, phone: `+221 77 000 ${String(1000 + i).slice(-4)}`, city: c.ville, fiscalRegime: c.regime, address: `${c.ville}, Sénégal`, referentiel: c.type === "ASSOCIATION" ? "SYCEBNL" : "SYSCOHADA", formeJuridique: c.type === "ASSOCIATION" ? "ASSOCIATION" : codeForme(c.nom.split(" ").pop()) } });
    const lignes = c.type === "ASSOCIATION" ? ecrituresAssociation(c, annee, r) : ecrituresClient(c, annee, r);
    let projetDemo: string | null = null;
    if (c.type === "ASSOCIATION") {
      // Projet fictif financé par un bailleur fictif, avec son budget et des dons au registre.
      const p = await prismaSystem.projetFinance.create({ data: { cabinetId, clientId: client.id, code: `PRJ-EAU-${annee}`, intitule: "Accès à l'eau potable — Casamance (fictif)", bailleur: "Fondation Horizon Solidaire (fictive)", devise: "EUR", tauxChange: 655.957, montantConvention: 150_000, dateDebut: new Date(Date.UTC(annee, 0, 1)), dateFin: new Date(Date.UTC(annee + 1, 11, 31)), lignes: [{ rubrique: "PERS", libelle: "Personnel du projet", montant: Math.round(c.ca * 0.15) }, { rubrique: "ACT", libelle: "Forages et activités", montant: Math.round(c.ca * 0.35) }, { rubrique: "FONC", libelle: "Fonctionnement", montant: Math.round(c.ca * 0.08) }, { rubrique: "DEPL", libelle: "Déplacements", montant: Math.round(c.ca * 0.03) }] } });
      projetDemo = p.id;
      const dons = [
        { donateur: "Fondation Horizon Solidaire (fictive)", qualite: "PERSONNE_MORALE", origine: "ETRANGERE", nature: "VIREMENT", montant: 50_000, devise: "EUR", projetId: p.id },
        { donateur: "Amicale des ressortissants (fictive)", qualite: "PERSONNE_MORALE", origine: "LOCALE", nature: "MOBILE", montant: 750_000, devise: "XOF", projetId: null },
        { donateur: "Donateur particulier (fictif)", qualite: "PERSONNE_PHYSIQUE", origine: "LOCALE", nature: "ESPECES", montant: 1_500_000, devise: "XOF", projetId: null },
      ];
      for (const [k, d] of dons.entries()) await prismaSystem.donRecu.create({ data: { ...d, cabinetId, clientId: client.id, numero: k + 1, date: new Date(Date.UTC(annee, k * 3, 10)), affecte: !!d.projetId } });
    }
    await prismaSystem.tpeJournal.createMany({ data: lignes.map((l) => ({ cabinetId, clientId: client.id, periode: libellePeriode(l.date), businessName: c.nom, date: l.date, libelle: l.libelle, entree: l.montant, sortie: l.montant, montant: l.montant, debitCompte: l.debit[0], debitIntitule: l.debit[1], creditCompte: l.credit[0], creditIntitule: l.credit[1], status: "APPROVED", source: "DEMONSTRATION", confidenceScore: 1, approvedAt: new Date(), approvedById: ibrahima.id, ...(projetDemo && l.debit[0].startsWith("66") ? { projetId: projetDemo, rubrique: "PERS" } : projetDemo && /^62|^60/.test(l.debit[0]) ? { projetId: projetDemo, rubrique: "FONC" } : {}) })) });
    nEcritures += lignes.length;
    nJournal += await installerJournal(cabinetId, client.id, lignes, annee, awa.id);

    const debut = new Date(Date.UTC(annee, 0, 2));
    // Une entreprise tient sa propre comptabilité : pas de missions ni d'honoraires de cabinet.
    if (profil.type === "CABINET") {
    const missions: { title: string; type: "TENUE_COMPTABLE" | "DECLARATION_FISCALE" | "AUDIT" | "PAIE"; status: "IN_PROGRESS" | "PENDING_REVIEW" }[] = [{ title: `Tenue comptable ${annee}`, type: "TENUE_COMPTABLE", status: "IN_PROGRESS" }, { title: `Déclarations fiscales ${annee}`, type: "DECLARATION_FISCALE", status: "IN_PROGRESS" }];
    if (c.audit) missions.push({ title: `Commissariat aux comptes — exercice ${annee}`, type: "AUDIT", status: i % 2 ? "PENDING_REVIEW" : "IN_PROGRESS" });
    if (c.salaries) missions.push({ title: `Gestion de la paie ${annee}`, type: "PAIE", status: "IN_PROGRESS" });
    for (const m of missions) {
      await prismaSystem.mission.create({ data: { cabinetId, clientId: client.id, title: m.title, type: m.type, status: m.status, startDate: debut, createdById: awa.id, assignedToId: m.type === "AUDIT" ? ousmane.id : m.type === "PAIE" ? mariama.id : ibrahima.id } });
    }
    const honoraires = Math.max(600_000, Math.round(c.ca * 0.004 / 50_000) * 50_000);
    for (let t = 1; t <= 4; t++) {
      const due = new Date(Date.UTC(annee, t * 3 - 1, 28));
      const statut = t <= 2 ? "PAID" : t === 3 ? (i % 3 === 0 ? "OVERDUE" : "PAID") : "SENT";
      const ht = honoraires / 4;
      await prismaSystem.invoice.create({ data: { cabinetId, clientId: client.id, invoiceNumber: `DEMO-${annee}-${String(i + 1).padStart(2, "0")}${t}`, dueDate: due, subtotal: ht, taxAmount: Math.round(ht * 0.18), total: Math.round(ht * 1.18), status: statut, issueDate: new Date(due.getTime() - 30 * 86_400_000), ...(statut === "PAID" ? { paidDate: due } : {}) } });
      nFactures++;
    }
    }
    for (const mois of [10, 11, 12]) {
      await prismaSystem.taxDeclaration.create({ data: { cabinetId, clientId: client.id, type: "TVA", period: `${annee}-${String(mois).padStart(2, "0")}`, dueDate: new Date(Date.UTC(mois === 12 ? annee + 1 : annee, mois === 12 ? 0 : mois, 15)), status: mois === 12 ? "PENDING" : "VALIDATED" } }).catch(() => null);
    }
    if (c.salaries) {
      const prenoms = ["Aliou", "Bineta", "Pape", "Seynabou", "Mamadou", "Aïssatou", "Lamine", "Coumba"];
      const employes = [];
      for (let k = 0; k < c.salaries; k++) {
        employes.push(await prismaSystem.employee.create({ data: { cabinetId, clientId: client.id, firstName: prenoms[(i + k) % prenoms.length], lastName: ["Ba", "Cissé", "Thiam", "Sy", "Dia", "Niang"][(k + i) % 6], baseSalary: 250_000 + Math.round(r() * 15) * 50_000 } as never }));
      }
      for (const mois of [10, 11, 12]) {
        const periode = await prismaSystem.payrollPeriod.create({ data: { cabinetId, clientId: client.id, periodName: `${annee}-${String(mois).padStart(2, "0")}` } });
        for (const e of employes) {
          const brut = (e as unknown as { baseSalary: number }).baseSalary;
          await prismaSystem.payslip.create({ data: { cabinetId, employeeId: e.id, periodId: periode.id, grossSalary: brut, netSalary: Math.round(brut * 0.82) } }).catch(() => null);
        }
      }
    }
  }
  // Groupe de sociétés (multisociété) pour l'entreprise Gold : holding et filiales suivies ensemble.
  if (profil.groupe) {
    const ids = (await prismaSystem.client.findMany({ where: { cabinetId }, select: { id: true }, orderBy: { createdAt: "asc" } })).map((c) => c.id);
    if (ids.length >= 2) await prismaSystem.groupeSocietes.create({ data: { cabinetId, nom: profil.groupe, societes: ids, meneId: ids[0] } });
  }
  const nPublics = profil.extras ? await installerSecteurPublic(cabinetId, annee) + await installerFormes(cabinetId, annee) : 0;
  const jeton = await creerJeton(pres.id, "INVITATION");
  return { id, offre, type: profil.type, cabinetId, clients: clientsProfil.length + nPublics, equipe: equipe.length + 1, ecritures: nEcritures, ecrituresJournal: nJournal, factures: nFactures, lienPresentateur: lienDefinition(jeton), presentateur: emailPres };
}


/** Deux entités publiques fictives : une agence (comptabilité publique) et une société nationale. */
async function installerSecteurPublic(cabinetId: string, annee: number) {
  const agence = await prismaSystem.client.create({ data: { cabinetId, type: "ENTREPRISE", companyName: "Agence de Promotion de l'Artisanat Local (fictive)", email: "contact@apal.example", phone: "+221 77 000 9001", city: "Dakar", address: "Dakar, Sénégal", secteurPublic: "AGENCE", tutelle: "Ministère de l'Artisanat (fictif)" } });
  const societe = await prismaSystem.client.create({ data: { cabinetId, type: "ENTREPRISE", companyName: "Société Nationale des Eaux du Littoral (fictive)", email: "contact@snel.example", phone: "+221 77 000 9002", city: "Thiès", address: "Thiès, Sénégal", secteurPublic: "SOCIETE_NATIONALE", tutelle: "Ministère de l'Hydraulique (fictif)" } });
  const base = { cabinetId, controleGestion: true };
  await prismaSystem.gouvernancePublique.create({ data: { ...base, clientId: agence.id, statutsConformes: false, organeDeliberant: true, administrateursIndependants: 0, representantsSalaries: 1, comiteAudit: true, comiteRemuneration: false, commissaireAuxComptes: "Teranga Conseil & Audit (démonstration)", controleInterne: true, auditInterne: false, contratPerformance: false } });
  await prismaSystem.gouvernancePublique.create({ data: { ...base, clientId: societe.id, statutsConformes: true, dateMiseConformite: new Date(Date.UTC(annee - 1, 5, 30)), organeDeliberant: true, administrateursIndependants: 2, representantsSalaries: 1, comiteAudit: true, comiteRemuneration: true, commissaireAuxComptes: "Teranga Conseil & Audit (démonstration)", controleInterne: true, auditInterne: true, contratPerformance: true } });
  for (const [clientId, organe, mois, objet, pv] of [[agence.id, "CONSEIL", 2, "Arrêté des comptes de l'exercice précédent", true], [agence.id, "CONSEIL", 10, "Budget de l'exercice suivant", false], [societe.id, "CONSEIL", 3, "Arrêté des comptes", true], [societe.id, "COMITE_AUDIT", 2, "Revue des états financiers avec le commissaire aux comptes", true], [societe.id, "ASSEMBLEE", 5, "Approbation des comptes", true]] as const) {
    await prismaSystem.reunionGouvernance.create({ data: { cabinetId, clientId, organe, date: new Date(Date.UTC(annee, mois, 15)), objet, pvSigne: pv } });
  }
  const recos = [
    { clientId: agence.id, source: "CONTROLEUR_FINANCIER", constat: "Engagements passés sans bon de commande préalable.", recommandation: "Subordonner toute dépense à un engagement visé.", echeance: new Date(Date.UTC(annee, 2, 31)), statut: "OUVERTE" },
    { clientId: agence.id, source: "CAC", constat: "Inventaire physique des matières non réalisé en fin d'exercice.", recommandation: "Organiser l'inventaire annuel et rapprocher les fiches de stock.", echeance: new Date(Date.UTC(annee, 11, 31)), statut: "EN_COURS" },
    { clientId: societe.id, source: "COUR_DES_COMPTES", constat: "Créances anciennes sur l'État non confirmées.", recommandation: "Obtenir une confirmation contradictoire des dettes croisées.", echeance: new Date(Date.UTC(annee, 5, 30)), statut: "MISE_EN_OEUVRE" },
    { clientId: societe.id, source: "AUDIT_INTERNE", constat: "Procédure de passation des marchés incomplète.", recommandation: "Mettre à jour le manuel de procédures.", echeance: new Date(Date.UTC(annee, 8, 30)), statut: "OUVERTE" },
  ];
  for (const r of recos) await prismaSystem.recommandationControle.create({ data: { ...r, cabinetId, exercice: annee, dateEmission: new Date(Date.UTC(annee, 0, 20)) } });
  // Budget de l'agence : deux lignes de dépenses, une de recettes, quelques opérations à différentes phases.
  const ligne = (nature: string, code: string, libelle: string, creditInitial: number) => prismaSystem.ligneBudgetPublic.create({ data: { cabinetId, clientId: agence.id, exercice: annee, nature, code, libelle, creditInitial } });
  const fonct = await ligne("DEPENSE", "60", "Achats et fournitures", 45_000_000);
  const pers = await ligne("DEPENSE", "66", "Charges de personnel", 120_000_000);
  const subv = await ligne("RECETTE", "71", "Subvention de fonctionnement de l'État", 180_000_000);
  const ops = [
    { ligneId: fonct.id, nature: "DEPENSE", numero: 1, tiers: "Papeterie du Plateau (fictive)", objet: "Fournitures de bureau", engage: 3_500_000, liquide: 3_500_000, ordonnance: 3_500_000, visaComptable: true, paye: 3_500_000 },
    { ligneId: fonct.id, nature: "DEPENSE", numero: 2, tiers: "Informatique Ouest (fictive)", objet: "Ordinateurs pour les artisans formateurs", engage: 12_000_000, liquide: 12_000_000, ordonnance: 12_000_000, visaComptable: false, paye: 0 },
    { ligneId: pers.id, nature: "DEPENSE", numero: 3, tiers: "Personnel de l'agence", objet: "Salaires du premier trimestre", engage: 30_000_000, liquide: 30_000_000, ordonnance: 30_000_000, visaComptable: true, paye: 30_000_000 },
    { ligneId: fonct.id, nature: "DEPENSE", numero: 4, tiers: "Atelier Couture Sokhna", objet: "Tenues pour le salon de l'artisanat", engage: 2_400_000, liquide: 0, ordonnance: 0, visaComptable: false, paye: 0 },
    { ligneId: subv.id, nature: "RECETTE", numero: 1, tiers: "Trésor public", objet: "Subvention — premier semestre", engage: 90_000_000, liquide: 90_000_000, ordonnance: 90_000_000, visaComptable: true, paye: 60_000_000 },
  ];
  for (const o of ops) await prismaSystem.operationBudgetPublic.create({ data: { ...o, cabinetId, clientId: agence.id, exercice: annee } });
  const art = await prismaSystem.articleMatiere.create({ data: { cabinetId, clientId: agence.id, code: "FB-001", designation: "Ramettes de papier A4", categorie: "CONSOMMABLE", unite: "ramette" } });
  for (const [mois, sens, q, v, aff] of [[0, "ENTREE", 200, 3500, null], [2, "SORTIE", 60, 0, "Direction"], [5, "ENTREE", 100, 3800, null], [8, "SORTIE", 90, 0, "Service formation"]] as const) {
    await prismaSystem.mouvementMatiere.create({ data: { cabinetId, clientId: agence.id, articleId: art.id, date: new Date(Date.UTC(annee, mois, 10)), sens, quantite: q, valeurUnitaire: v, affectation: aff, piece: `${sens === "ENTREE" ? "BE" : "BS"}-${mois + 1}` } });
  }
  return 2;
}


/** Un GIE, une coopérative et un entreprenant fictifs, avec leurs registres. */
async function installerFormes(cabinetId: string, annee: number) {
  const client = (companyName: string, formeJuridique: string, phone: string, city: string, extra: Record<string, unknown> = {}) => prismaSystem.client.create({ data: { cabinetId, type: "ENTREPRISE", companyName, formeJuridique, email: `contact@${formeJuridique.toLowerCase()}-demo.example`, phone, city, address: `${city}, Sénégal`, ...extra } });
  const gie = await client("GIE des Transformatrices de Mbour (fictif)", "GIE", "+221 77 000 9003", "Mbour");
  for (const [nom, quotePart] of [["Aïssatou Ndiaye (fictive)", 40], ["Coumba Sarr (fictive)", 35], ["Ndèye Fall (fictive)", 25]] as const) await prismaSystem.membreEntite.create({ data: { cabinetId, clientId: gie.id, nom, quotePart, dateEntree: new Date(Date.UTC(annee - 3, 0, 15)) } });
  const coop = await client("Coopérative Rizicole du Walo (fictive)", "SCOOPS", "+221 77 000 9004", "Richard-Toll");
  for (const [nom, parts, lib] of [["Moussa Diallo (fictif)", 20, 20], ["Abdou Ba (fictif)", 15, 10], ["Fatou Sow (fictive)", 10, 10], ["Groupement de Ndombo (fictif)", 30, 30]] as const) await prismaSystem.membreEntite.create({ data: { cabinetId, clientId: coop.id, nom, qualite: nom.startsWith("Groupement") ? "PERSONNE_MORALE" : "PERSONNE_PHYSIQUE", parts, valeurPart: 10_000, partsLiberees: lib, dateEntree: new Date(Date.UTC(annee - 2, 2, 1)) } });
  const ent = await client("Alimentation Khady Diop (fictive)", "ENTREPRENANT", "+221 77 000 9005", "Pikine", { fiscalRegime: "CGU", activiteCgu: "NEGOCE", type: "PARTICULIER", firstName: "Khady", lastName: "Diop" });
  for (let mois = 0; mois < 11; mois++) {
    await prismaSystem.mouvementEntreprenant.create({ data: { cabinetId, clientId: ent.id, date: new Date(Date.UTC(annee, mois, 28)), sens: "RECETTE", libelle: "Ventes du mois", montant: 3_200_000 + mois * 60_000, mode: mois % 2 ? "MOBILE" : "ESPECES" } });
    await prismaSystem.mouvementEntreprenant.create({ data: { cabinetId, clientId: ent.id, date: new Date(Date.UTC(annee, mois, 5)), sens: "ACHAT", libelle: "Achat de marchandises", montant: 2_500_000 + mois * 40_000, mode: "ESPECES", piece: `F-${mois + 1}` } });
  }
  return 3;
}
