import { prismaSystem } from "@/lib/prisma";
import { isObjectId } from "@/lib/tenant-security";
import type { OutilMcp } from "@/lib/mcp/protocole";

// ─────────────────────────────────────────────────────────────────────────────
// Outils MCP de Cabinet 360 : LECTURE SEULE, limités au cabinet de la clé.
//
// La requête MCP n'a pas de session NextAuth : le client Prisma cloisonné par
// en-têtes ne s'applique pas. Chaque requête passe donc par le client système
// avec un filtre `cabinetId` EXPLICITE, fixé par la clé d'API et jamais par
// l'appelant. Aucun outil n'écrit en base.
// ─────────────────────────────────────────────────────────────────────────────

const nomClient = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) =>
  c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "(sans nom)";

const limite = (v: unknown, defaut: number, max: number) => {
  const n = typeof v === "number" && Number.isInteger(v) ? v : defaut;
  return Math.min(Math.max(n, 1), max);
};

export function outilsCabinet(cabinetId: string): OutilMcp[] {
  if (!isObjectId(cabinetId)) throw new Error("Cabinet invalide.");

  const dossierDuCabinet = async (clientId: unknown) => {
    if (!isObjectId(clientId)) throw new Error("clientId invalide : utilisez un identifiant renvoyé par lister_dossiers.");
    const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true } });
    if (!client) throw new Error("Dossier introuvable dans ce cabinet.");
    return client;
  };

  return [
    {
      nom: "lister_dossiers",
      titre: "Lister les dossiers clients",
      description: "Liste les dossiers clients du cabinet (raison sociale, NINEA, pays, régime fiscal, assujettissement à la TVA). Filtre optionnel par nom.",
      schema: { type: "object", properties: { recherche: { type: "string", description: "Partie du nom ou de la raison sociale" }, limite: { type: "integer", description: "Nombre maximum de dossiers (1 à 100, défaut 50)" } }, additionalProperties: false },
      executer: async (a) => {
        const q = typeof a.recherche === "string" ? a.recherche.trim() : "";
        const clients = await prismaSystem.client.findMany({
          where: {
            cabinetId,
            ...(q ? { OR: [{ companyName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }] } : {}),
          },
          select: { id: true, companyName: true, firstName: true, lastName: true, ninea: true, country: true, fiscalRegime: true, subjectToTva: true, sector: true },
          orderBy: { companyName: "asc" },
          take: limite(a.limite, 50, 100),
        });
        return { nombre: clients.length, dossiers: clients.map((c) => ({ clientId: c.id, nom: nomClient(c), ninea: c.ninea, pays: c.country, regimeFiscal: c.fiscalRegime, assujettiTva: c.subjectToTva, secteur: c.sector })) };
      },
    },
    {
      nom: "balance_dossier",
      titre: "Balance générale d'un dossier",
      description: "Renvoie la balance générale importée d'un dossier pour une période de clôture (AAAA-MM), ou la plus récente : comptes, débits, crédits, totaux et contrôle d'équilibre.",
      schema: { type: "object", properties: { clientId: { type: "string", description: "Identifiant du dossier (lister_dossiers)" }, periode: { type: "string", description: "Mois de clôture AAAA-MM ; vide = la plus récente" } }, required: ["clientId"], additionalProperties: false },
      executer: async (a) => {
        const client = await dossierDuCabinet(a.clientId);
        const periode = typeof a.periode === "string" && /^\d{4}-\d{2}$/.test(a.periode) ? a.periode : null;
        const balance = await prismaSystem.balanceImportee.findFirst({
          where: { clientId: client.id, cabinetId, ...(periode ? { periode } : {}) },
          orderBy: { periode: "desc" },
          select: { periode: true, lignes: true, nbLignes: true, totalDebit: true, totalCredit: true, equilibree: true, updatedAt: true },
        });
        if (!balance) return { dossier: nomClient(client), balance: null, message: periode ? `Aucune balance pour ${periode}.` : "Aucune balance importée pour ce dossier." };
        return { dossier: nomClient(client), periode: balance.periode, nbComptes: balance.nbLignes, totalDebit: balance.totalDebit, totalCredit: balance.totalCredit, equilibree: balance.equilibree, misAJour: balance.updatedAt, comptes: balance.lignes };
      },
    },
    {
      nom: "factures",
      titre: "Factures d'honoraires",
      description: "Liste les factures d'honoraires du cabinet, filtrables par statut ou par dossier, avec les montants encaissés et à encaisser.",
      schema: { type: "object", properties: { statut: { type: "string", enum: ["DRAFT", "SENT", "PAID", "OVERDUE", "CANCELLED"], description: "Statut de facture" }, clientId: { type: "string", description: "Identifiant du dossier" }, limite: { type: "integer", description: "1 à 100, défaut 50" } }, additionalProperties: false },
      executer: async (a) => {
        if (a.clientId !== undefined) await dossierDuCabinet(a.clientId);
        const where = { cabinetId, ...(typeof a.statut === "string" ? { status: a.statut as "DRAFT" } : {}), ...(typeof a.clientId === "string" ? { clientId: a.clientId } : {}) };
        const factures = await prismaSystem.invoice.findMany({
          where,
          select: { invoiceNumber: true, issueDate: true, dueDate: true, status: true, subtotal: true, taxAmount: true, total: true, client: { select: { companyName: true, firstName: true, lastName: true } } },
          orderBy: { issueDate: "desc" },
          take: limite(a.limite, 50, 100),
        });
        const aEncaisser = factures.filter((f) => f.status === "SENT" || f.status === "OVERDUE").reduce((s, f) => s + f.total, 0);
        return {
          nombre: factures.length,
          totalAEncaisserFCFA: Math.round(aEncaisser),
          factures: factures.map((f) => ({ numero: f.invoiceNumber, client: nomClient(f.client), emise: f.issueDate, echeance: f.dueDate, statut: f.status, totalHT: f.subtotal, tva: f.taxAmount, totalTTC: f.total })),
        };
      },
    },
    {
      nom: "ecritures_a_valider",
      titre: "Écritures proposées en attente de validation",
      description: "Liste les écritures proposées automatiquement (WhatsApp, mobile money, pièces) qui attendent la validation de l'expert, avec le compte proposé, l'indice de la règle d'imputation et sa justification.",
      schema: { type: "object", properties: { clientId: { type: "string", description: "Identifiant du dossier" }, limite: { type: "integer", description: "1 à 100, défaut 50" } }, additionalProperties: false },
      executer: async (a) => {
        if (a.clientId !== undefined) await dossierDuCabinet(a.clientId);
        const lignes = await prismaSystem.tpeJournal.findMany({
          where: { cabinetId, status: "PENDING", ...(typeof a.clientId === "string" ? { clientId: a.clientId } : {}) },
          select: { date: true, libelle: true, montant: true, debitCompte: true, debitIntitule: true, creditCompte: true, creditIntitule: true, confidenceScore: true, imputationNote: true, source: true, businessName: true },
          orderBy: { createdAt: "desc" },
          take: limite(a.limite, 50, 100),
        });
        return {
          nombre: lignes.length,
          ecritures: lignes.map((l) => ({ date: l.date, entreprise: l.businessName, libelle: l.libelle, montantFCFA: l.montant, debit: `${l.debitCompte} ${l.debitIntitule}`, credit: `${l.creditCompte} ${l.creditIntitule}`, indiceRegle: l.confidenceScore, justification: l.imputationNote, source: l.source })),
        };
      },
    },
    {
      nom: "echeances_fiscales",
      titre: "Échéances fiscales à venir",
      description: "Liste les déclarations fiscales non déposées dont l'échéance tombe dans les N prochains jours (défaut 30), avec le dossier, le type et la période.",
      schema: { type: "object", properties: { jours: { type: "integer", description: "Horizon en jours (1 à 180, défaut 30)" } }, additionalProperties: false },
      executer: async (a) => {
        const jours = limite(a.jours, 30, 180);
        const maintenant = new Date();
        const fin = new Date(maintenant.getTime() + jours * 86_400_000);
        const decl = await prismaSystem.taxDeclaration.findMany({
          where: { cabinetId, submittedDate: null, dueDate: { lte: fin } },
          select: { type: true, period: true, dueDate: true, status: true, amount: true, client: { select: { companyName: true, firstName: true, lastName: true } } },
          orderBy: { dueDate: "asc" },
          take: 100,
        });
        return {
          horizonJours: jours,
          nombre: decl.length,
          echeances: decl.map((d) => ({ dossier: nomClient(d.client), type: d.type, periode: d.period, echeance: d.dueDate, enRetard: d.dueDate < maintenant, statut: d.status, montantFCFA: d.amount })),
        };
      },
    },
    {
      nom: "synthese_dossier",
      titre: "Synthèse d'un dossier",
      description: "Vue complète d'un dossier : activité mensuelle (ventes, charges), écritures à valider, missions, déclarations, demandes ouvertes au client, honoraires impayés, dernière clôture mensuelle, dernières réunions et messages.",
      schema: { type: "object", properties: { clientId: { type: "string", description: "Identifiant renvoyé par lister_dossiers" } }, required: ["clientId"], additionalProperties: false },
      executer: async (a) => {
        const client = await dossierDuCabinet(a.clientId);
        const { contexteDossier } = await import("@/lib/ia/contexte-dossier");
        return contexteDossier(cabinetId, client.id);
      },
    },
    {
      nom: "priorites_cabinet",
      titre: "Priorités du cabinet",
      description: "Ce qui presse, tous dossiers confondus : déclarations des 15 prochains jours, demandes au client en retard, honoraires en retard, écritures à valider par dossier.",
      schema: { type: "object", properties: {}, additionalProperties: false },
      executer: async () => {
        const { contexteCabinet } = await import("@/lib/ia/contexte-dossier");
        return contexteCabinet(cabinetId);
      },
    },
    {
      nom: "demandes_client",
      titre: "Demandes au client",
      description: "Liste de demandes (PBC) d'un dossier : titre, statut (envoyée, à revoir, reçue, validée), échéance, relances.",
      schema: { type: "object", properties: { clientId: { type: "string" }, ouvertesSeulement: { type: "boolean", description: "Défaut : true" } }, required: ["clientId"], additionalProperties: false },
      executer: async (a) => {
        const client = await dossierDuCabinet(a.clientId);
        const demandes = await prismaSystem.clientRequest.findMany({
          where: { cabinetId, clientId: client.id, ...(a.ouvertesSeulement === false ? {} : { statut: { not: "TRAITEE" } }) },
          select: { titre: true, details: true, categorie: true, statut: true, echeance: true, relances: true },
          orderBy: { echeance: "asc" }, take: 200,
        });
        return { dossier: nomClient(client), nombre: demandes.length, demandes: demandes.map((d) => ({ ...d, titre: d.titre ?? d.details.slice(0, 120) })) };
      },
    },
    {
      nom: "analyse_dossier",
      titre: "Analyse chiffrée d'un dossier",
      description: "Faits chiffrés (identifiants F1, F2…) et constats calculés par l'agent analyste à partir des écritures validées : chiffre d'affaires, charges, résultat et trésorerie du dernier mois, évolutions, délais clients et fournisseurs, comptes d'attente, caisse, échéances. Calcul direct, sans IA.",
      schema: { type: "object", properties: { clientId: { type: "string", description: "Identifiant renvoyé par lister_dossiers" } }, required: ["clientId"], additionalProperties: false },
      executer: async (a) => {
        const client = await dossierDuCabinet(a.clientId);
        const { analyserUnDossier } = await import("@/lib/agents/equipe-serveur");
        const r = await analyserUnDossier({ cabinetId, clientId: client.id, redaction: false, enregistrer: false });
        return r ? { dossier: r.client, moisDeReference: r.reference, faits: r.faits, constats: r.constats, serieMensuelle: r.serie } : { dossier: nomClient(client), message: "Analyse impossible." };
      },
    },
    {
      nom: "rapports_agents",
      titre: "Derniers rapports des agents",
      description: "Derniers rapports de l'agent analyste et de l'agent planificateur pour un dossier (ou pour tout le cabinet si clientId est vide) : note rédigée, vérification des chiffres, scénarios de trésorerie et décision retenue.",
      schema: { type: "object", properties: { clientId: { type: "string", description: "Facultatif : limiter à un dossier" }, nombre: { type: "number", description: "Défaut : 5, au plus 20" } }, additionalProperties: false },
      executer: async (a) => {
        const clientId = typeof a.clientId === "string" && a.clientId ? (await dossierDuCabinet(a.clientId)).id : undefined;
        const nombre = Math.min(20, Math.max(1, Number(a.nombre) || 5));
        const runs = await prismaSystem.agentRun.findMany({ where: { cabinetId, type: { in: ["ANALYSTE", "PLANIFICATEUR", "ANALYSTE_PORTEFEUILLE"] }, ...(clientId ? { clientId } : {}) }, orderBy: { createdAt: "desc" }, take: nombre, select: { type: true, periode: true, statut: true, createdAt: true, resultat: true } });
        return { nombre: runs.length, rapports: runs };
      },
    },
    {
      nom: "signaux_portefeuille",
      titre: "Signaux du portefeuille",
      description: "Points d'attention calculés sur tous les dossiers à partir du dernier mois complet : trésorerie en baisse, TVA collectée anormale, client qui ne répond plus, pertes sur six mois. Chaque signal cite ses chiffres. Calcul direct, sans IA.",
      schema: { type: "object", properties: {}, additionalProperties: false },
      executer: async () => {
        const { signauxPortefeuille } = await import("@/lib/portefeuille/signaux-serveur");
        const s = await signauxPortefeuille(cabinetId);
        return { nombre: s.length, signaux: s.map(({ clientId, client, nature, titre, detail }) => ({ clientId, client, nature, titre, detail })) };
      },
    },
    {
      nom: "cloture_continue",
      titre: "Clôture en continu",
      description: "État « prêt à clôturer » de chaque dossier pour le mois en cours : avancement, contrôles restant à faire, écritures proposées par l'agent en attente de validation.",
      schema: { type: "object", properties: {}, additionalProperties: false },
      executer: async () => {
        const { etatsClotureContinue } = await import("@/lib/cloture/continue-serveur");
        const { synthese } = await import("@/lib/cloture/continue");
        const etats = await etatsClotureContinue(cabinetId);
        return { synthese: synthese(etats), dossiers: etats };
      },
    },
  ];
}
