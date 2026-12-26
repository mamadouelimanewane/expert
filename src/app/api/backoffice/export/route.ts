import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { journalOperateur } from "@/lib/securite/journal-operateur";
import { offreDePlan } from "@/lib/saas/abonnement";

// Exports CSV du back-office (administrateurs seulement : données personnelles).
const cellule = (v: unknown) => {
  if (v === null || v === undefined) return "";
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  // Neutralise les formules à l'ouverture dans un tableur.
  const sur = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
};
const csv = (entetes: string[], lignes: unknown[][]) => "\uFEFF" + [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n");

export async function GET(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const type = new URL(req.url).searchParams.get("type") ?? "";
  let contenu: string;
  if (type === "cabinets") {
    const c = await prismaSystem.cabinet.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, nom: true, raisonSociale: true, slug: true, pays: true, email: true, phone: true, plan: true, statut: true, trialExpiresAt: true, abonnementFin: true, periodicite: true, maxCollaborateurs: true, createdAt: true, clotureLe: true } });
    contenu = csv(["Identifiant", "Nom", "Raison sociale", "Slug", "Pays", "E-mail", "Téléphone", "Offre", "Statut", "Fin d'essai", "Payé jusqu'au", "Périodicité", "Utilisateurs payés", "Créé le", "Clôturé le"], c.map((x) => [x.id, x.nom, x.raisonSociale, x.slug, x.pays, x.email, x.phone, offreDePlan(x.plan), x.statut, x.trialExpiresAt, x.abonnementFin, x.periodicite, x.maxCollaborateurs, x.createdAt, x.clotureLe]));
  } else if (type === "paiements") {
    const p = await prismaSystem.paiementAbonnement.findMany({ orderBy: { createdAt: "asc" } });
    contenu = csv(["Date", "Cabinet", "Offre", "Périodicité", "Utilisateurs", "Montant XOF", "Remise XOF", "Code promo", "Statut", "Mode", "N° reçu", "Référence", "Confirmé le", "Période du", "au"], p.map((x) => [x.createdAt, x.cabinetId, x.offre, x.periodicite, x.utilisateurs, x.montant, x.remise, x.codePromo, x.statut, x.modeReglement, x.numeroRecu, x.referenceExterne, x.confirmeAt, x.periodeDebut, x.periodeFin]));
  } else if (type === "utilisateurs") {
    const u = await prismaSystem.user.findMany({ where: { role: { not: "CLIENT" } }, orderBy: { createdAt: "asc" }, select: { cabinetId: true, firstName: true, lastName: true, email: true, role: true, isActive: true, totpActif: true, lastLoginAt: true, createdAt: true } });
    contenu = csv(["Cabinet", "Prénom", "Nom", "E-mail", "Rôle", "Actif", "Double authentification", "Dernière connexion", "Créé le"], u.map((x) => [x.cabinetId, x.firstName, x.lastName, x.email, x.role, x.isActive ? "oui" : "non", x.totpActif ? "oui" : "non", x.lastLoginAt, x.createdAt]));
  } else if (type === "tickets") {
    const t = await prismaSystem.ticketSupport.findMany({ orderBy: { createdAt: "asc" } });
    contenu = csv(["N°", "Cabinet", "Sujet", "Catégorie", "Priorité", "Statut", "Créé le", "1re réponse", "Résolu le", "Assigné à", "Satisfaction"], t.map((x) => [x.numero, x.cabinetId, x.sujet, x.categorie, x.priorite, x.statut, x.createdAt, x.premiereReponseLe, x.resoluLe, x.assigneA, x.satisfaction]));
  } else if (type === "prospects") {
    const d = await prismaSystem.demandeEssai.findMany({ orderBy: { createdAt: "asc" }, select: { name: true, email: true, cabinet: true, statut: true, source: true, createdAt: true, emailConfirmeLe: true, convertieLe: true, desinscritLe: true } });
    contenu = csv(["Nom", "E-mail", "Cabinet", "Statut", "Origine", "Demande le", "Adresse confirmée le", "Converti le", "Désinscrit le"], d.map((x) => [x.name, x.email, x.cabinet, x.statut, x.source, x.createdAt, x.emailConfirmeLe, x.convertieLe, x.desinscritLe]));
  } else {
    return new Response(JSON.stringify({ error: "Type d'export inconnu." }), { status: 400, headers: { "Content-Type": "application/json" } });
  }
  await journalOperateur(session.email, "EXPORT_CSV", type);
  return new Response(contenu, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="cabinet360-${type}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
