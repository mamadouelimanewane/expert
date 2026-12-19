import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prismaSystem } from "@/lib/prisma";
import { TENANT_PRISMA_MODELS } from "@/lib/tenant-models";
import { CLIENTS, DOMAINE_DEMO, EQUIPE, NOM_DEMO, SLUG_DEMO, ecrituresAssociation, ecrituresClient, hasard, libellePeriode } from "./jeu-demo";
import { creerJeton, lienDefinition } from "@/lib/securite/jetons-compte";

type Delegue = { deleteMany: (a: unknown) => Promise<{ count: number }> };

// Installe (ou remet à zéro) le cabinet de démonstration, isolé de tous les autres.
// Seul le cabinet portant le slug de démonstration peut être vidé par cette fonction.
export async function installerDemo(presentateur: { email: string; firstName: string; lastName: string }) {
  const annee = new Date().getFullYear() - (new Date().getMonth() < 2 ? 1 : 0);
  let cabinet = await prismaSystem.cabinet.findUnique({ where: { slug: SLUG_DEMO } });
  if (cabinet) {
    if (cabinet.slug !== SLUG_DEMO) throw new Error("Garde-fou : cabinet inattendu.");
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
    cabinet = await prismaSystem.cabinet.create({ data: { slug: SLUG_DEMO, nom: NOM_DEMO, plan: "PREMIUM", statut: "ACTIVE", pays: "SN", raisonSociale: "Teranga Conseil & Audit SARL (fictif)", ville: "Dakar", adresse: "Avenue fictive, Plateau", maxDossiers: 100, maxCollaborateurs: 20 } });
  }
  const cabinetId = cabinet.id;
  const r = hasard();
  const mdp = await bcrypt.hash(randomBytes(24).toString("base64url"), 10);

  // Équipe fictive : comptes sans mot de passe connu (personne ne s'y connecte).
  const equipe = [];
  for (const p of EQUIPE) {
    const email = `${p.firstName}.${p.lastName}`.toLowerCase().normalize("NFD").replace(/[^a-z.]/g, "") + `@${DOMAINE_DEMO}`;
    equipe.push(await prismaSystem.user.create({ data: { email, firstName: p.firstName, lastName: p.lastName, role: p.role, password: mdp, cabinetId, isActive: true, costRate: p.role === "COLLABORATOR" ? 9000 : 20000 } }));
  }
  // Compte du présentateur, rattaché au cabinet de démonstration : mot de passe choisi via un lien.
  const emailPres = presentateur.email.trim().toLowerCase();
  const existant = await prismaSystem.user.findUnique({ where: { email: emailPres } });
  if (existant && existant.cabinetId !== cabinetId) throw new Error("Cette adresse appartient déjà à un compte d'un autre cabinet : utilisez une adresse dédiée à la démonstration.");
  const pres = existant ?? await prismaSystem.user.create({ data: { email: emailPres, firstName: presentateur.firstName, lastName: presentateur.lastName, role: "ADMIN", password: mdp, cabinetId, isActive: false } });
  const [awa, ousmane, mariama, ibrahima] = equipe;

  let nEcritures = 0, nFactures = 0;
  for (const [i, c] of CLIENTS.entries()) {
    const slug = c.nom.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "").slice(0, 18);
    const client = await prismaSystem.client.create({ data: { cabinetId, type: c.type, companyName: c.nom, email: `contact@${slug}.example`, phone: `+221 77 000 ${String(1000 + i).slice(-4)}`, city: c.ville, fiscalRegime: c.regime, address: `${c.ville}, Sénégal`, referentiel: c.type === "ASSOCIATION" ? "SYCEBNL" : "SYSCOHADA" } });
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

    const debut = new Date(Date.UTC(annee, 0, 2));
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
  const jeton = await creerJeton(pres.id, "INVITATION");
  return { cabinetId, clients: CLIENTS.length, equipe: equipe.length, ecritures: nEcritures, factures: nFactures, lienPresentateur: lienDefinition(jeton), presentateur: emailPres };
}
