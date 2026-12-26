// Accès aux données du personnel du cabinet : paramètres, dossier interne, indicateurs de rémunération.
import prisma from "@/lib/prisma";
import { lireParametresRH, tauxCongesSuggere, type ParametresRH } from "./parametres";
import type { Beneficiaire, Definition } from "./remuneration";
import { atteinteObjectifs, type ObjectifEval } from "./dossier";

export async function chargerParametres(cabinetId: string | null): Promise<ParametresRH> {
  const p = await prisma.parametresRH.findFirst({ where: { cabinetId: cabinetId ?? "" } });
  if (p) return lireParametresRH(p.parametres);
  const cab = await prisma.cabinet.findFirst({ where: { id: cabinetId ?? "" }, select: { pays: true } });
  return { ...lireParametresRH({}), joursCongesParMois: tauxCongesSuggere(cab?.pays ?? "SN").taux };
}

export async function enregistrerParametres(cabinetId: string | null, parametres: ParametresRH) {
  const existant = await prisma.parametresRH.findFirst({ where: { cabinetId: cabinetId ?? "" }, select: { id: true } });
  if (existant) await prisma.parametresRH.update({ where: { id: existant.id }, data: { parametres } });
  else await prisma.parametresRH.create({ data: { cabinetId: cabinetId ?? "", parametres } });
}

/** Direction du cabinet : administrateurs et associés déclarés. Seuls eux voient salaires et rémunérations de tous. */
export function estDirection(session: { id: string; role: string }, p: ParametresRH) {
  return session.role === "ADMIN" || p.associes.includes(session.id);
}

export async function personnelDuCabinet(cabinetId: string | null) {
  const users = await prisma.user.findMany({ where: { cabinetId: cabinetId ?? "", role: { in: ["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"] } }, select: { id: true, firstName: true, lastName: true, email: true, role: true, costRate: true }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], take: 500 });
  return users.map((u) => ({ id: u.id, name: [u.firstName, u.lastName].filter(Boolean).join(" ").trim(), email: u.email, role: u.role as string, costRate: u.costRate }));
}

/** Dossier interne (le cabinet en tant qu'employeur), créé à la demande. */
export async function dossierInterne(cabinetId: string | null, creer: boolean) {
  const p = await chargerParametres(cabinetId);
  if (p.dossierInterneId) {
    const c = await prisma.client.findFirst({ where: { id: p.dossierInterneId, cabinetId }, select: { id: true, companyName: true, country: true } });
    if (c) return c;
  }
  const deja = await prisma.client.findFirst({ where: { cabinetId, estCabinet: true }, select: { id: true, companyName: true, country: true } });
  if (deja) { await enregistrerParametres(cabinetId, { ...p, dossierInterneId: deja.id }); return deja; }
  if (!creer) return null;
  const cab = await prisma.cabinet.findFirst({ where: { id: cabinetId ?? "" }, select: { nom: true, raisonSociale: true, pays: true, email: true, phone: true, ninea: true, rccm: true } });
  const c = await prisma.client.create({ data: { cabinetId, estCabinet: true, companyName: `${cab?.raisonSociale || cab?.nom || "Cabinet"} (dossier interne)`, email: cab?.email || "cabinet@interne", phone: cab?.phone || "-", country: cab?.pays || "SN", ninea: cab?.ninea ?? null, rccm: cab?.rccm ?? null }, select: { id: true, companyName: true, country: true } });
  await enregistrerParametres(cabinetId, { ...p, dossierInterneId: c.id });
  return c;
}

const facturables = (p: ParametresRH) => new Set(p.categoriesFacturables);

/** Indicateurs de chaque bénéficiaire sur une période, à partir des temps, factures, bulletins et absences. */
export async function indicateursPeriode(cabinetId: string | null, p: ParametresRH, def: Definition, userIds: string[], debut: Date, fin: Date, manuels: Record<string, Record<string, number>>): Promise<{ beneficiaires: Beneficiaire[]; cabinet: { encaisse: number; facture: number } }> {
  const [users, temps, factures, salaries, absences, premieres] = await Promise.all([
    prisma.user.findMany({ where: { cabinetId: cabinetId ?? "", id: { in: userIds } }, select: { id: true, firstName: true, lastName: true, email: true } }),
    prisma.timeEntry.findMany({ where: { cabinetId, userId: { in: userIds }, date: { gte: debut, lte: fin } }, select: { userId: true, duration: true, category: true } }),
    prisma.invoice.findMany({ where: { cabinetId, status: { not: "CANCELLED" }, OR: [{ issueDate: { gte: debut, lte: fin } }, { paidDate: { gte: debut, lte: fin } }] }, select: { clientId: true, subtotal: true, issueDate: true, paidDate: true, status: true } }),
    prisma.employee.findMany({ where: { cabinetId, userId: { in: userIds } }, select: { id: true, userId: true, dateEmbauche: true, dateSortie: true, finPeriodeEssai: true } }),
    prisma.demandeConge.findMany({ where: { cabinetId, userId: { in: userIds }, statut: "VALIDEE", debut: { lte: fin }, fin: { gte: debut } }, select: { userId: true, jours: true } }),
    prisma.invoice.groupBy({ by: ["clientId"], where: { cabinetId, status: { not: "CANCELLED" } }, _min: { issueDate: true } }),
  ]);
  const [evaluations, formations] = await Promise.all([
    prisma.evaluationRH.findMany({ where: { cabinetId: cabinetId ?? "", userId: { in: userIds }, statut: { in: ["PARTAGEE", "ACCEPTEE"] }, periodeFin: { gte: debut, lte: new Date(fin.getTime() + 120 * 86400000) } }, orderBy: { periodeFin: "desc" }, select: { userId: true, noteGlobale: true, objectifs: true } }),
    prisma.formationRH.findMany({ where: { cabinetId: cabinetId ?? "", userId: { in: userIds }, statut: "REALISEE", fin: { gte: debut, lte: fin } }, select: { userId: true, heures: true } }),
  ]);
  const premiereFacture = new Map(premieres.map((x) => [x.clientId, x._min.issueDate]));
  const employes = new Map(salaries.filter((e) => e.userId).map((e) => [e.userId as string, e]));
  const bulletins = salaries.length ? await prisma.payslip.findMany({ where: { cabinetId, employeeId: { in: salaries.map((e) => e.id) }, createdAt: { gte: debut, lte: new Date(fin.getTime() + 40 * 86400000) } }, select: { employeeId: true, grossSalary: true, period: { select: { periodName: true } } } }) : [];
  const dans = (d: Date | null) => !!d && d >= debut && d <= fin;
  const fact = facturables(p);
  const encaisseCabinet = factures.filter((f) => f.status === "PAID" && dans(f.paidDate)).reduce((s, f) => s + f.subtotal, 0);
  const factureCabinet = factures.filter((f) => dans(f.issueDate)).reduce((s, f) => s + f.subtotal, 0);
  const dureePeriode = Math.max(1, fin.getTime() - debut.getTime());
  const beneficiaires = userIds.map((uid) => {
    const u = users.find((x) => x.id === uid);
    const t = temps.filter((x) => x.userId === uid);
    const total = t.reduce((s, x) => s + x.duration, 0);
    const factH = t.filter((x) => fact.has(x.category)).reduce((s, x) => s + x.duration, 0);
    const portefeuille = new Set(p.portefeuilles[uid] ?? []);
    const fp = factures.filter((f) => portefeuille.has(f.clientId));
    const e = employes.get(uid);
    const entree = e?.dateEmbauche ?? null, sortie = e?.dateSortie ?? null;
    const presDebut = entree && entree > debut ? entree : debut, presFin = sortie && sortie < fin ? sortie : fin;
    const presence = Math.max(0, Math.min(1, (presFin.getTime() - presDebut.getTime()) / dureePeriode));
    const prorataObjectif = (fin.getTime() - debut.getTime()) / (365.25 * 86400000);
    const objectif = (p.objectifsHeures[uid] ?? 0) * Math.min(1, prorataObjectif);
    const ind: Record<string, number> = {
      HEURES_TOTALES: total,
      HEURES_FACTURABLES: factH,
      TAUX_CHARGEABILITE: total ? Math.round((factH / total) * 1000) / 10 : 0,
      ATTEINTE_OBJECTIF_HEURES: objectif ? Math.round((factH / objectif) * 1000) / 10 : 0,
      PRODUCTION_VALORISEE: factH * (p.tauxVente[uid] ?? 0),
      HONORAIRES_FACTURES: fp.filter((f) => dans(f.issueDate)).reduce((s, f) => s + f.subtotal, 0),
      HONORAIRES_ENCAISSES: fp.filter((f) => f.status === "PAID" && dans(f.paidDate)).reduce((s, f) => s + f.subtotal, 0),
      CLIENTS_PORTEFEUILLE: portefeuille.size,
      NOUVEAUX_CLIENTS: [...portefeuille].filter((c) => dans(premiereFacture.get(c) ?? null)).length,
      SALAIRE_BRUT_PERIODE: e ? bulletins.filter((b) => b.employeeId === e.id).reduce((s, b) => s + b.grossSalary, 0) : 0,
      ANCIENNETE_ANNEES: entree ? Math.floor(((fin.getTime() - entree.getTime()) / (365.25 * 86400000)) * 10) / 10 : 0,
      JOURS_ABSENCE: absences.filter((a) => a.userId === uid).reduce((s, a) => s + a.jours, 0),
      PARTS_ASSOCIE: p.partsAssocies[uid] ?? 0,
      NOTE_EVALUATION: evaluations.find((x) => x.userId === uid)?.noteGlobale ?? 0,
      ATTEINTE_OBJECTIFS_EVALUATION: atteinteObjectifs(((evaluations.find((x) => x.userId === uid)?.objectifs ?? []) as ObjectifEval[])) ?? 0,
      HEURES_FORMATION: formations.filter((x) => x.userId === uid).reduce((t, x) => t + x.heures, 0),
    };
    for (const m of def.indicateursManuels) ind[`MANUEL:${m.cle}`] = Number(manuels[uid]?.[m.cle] ?? 0) || 0;
    const mois = Math.max(1, Math.round((fin.getTime() - debut.getTime()) / (30.44 * 86400000)));
    return { userId: uid, nom: [u?.firstName, u?.lastName].filter(Boolean).join(" ") || u?.email || uid, indicateurs: ind, presence: e ? presence : 1, enPeriodeEssai: !!e?.finPeriodeEssai && e.finPeriodeEssai > fin, prelevements: (p.prelevementsMensuels[uid] ?? 0) * mois };
  });
  return { beneficiaires, cabinet: { encaisse: encaisseCabinet, facture: factureCabinet } };
}

/** Bénéficiaires d'un régime selon sa définition. */
export async function beneficiairesDuPlan(cabinetId: string | null, p: ParametresRH, def: Definition, type: string) {
  const users = await personnelDuCabinet(cabinetId);
  if (type === "REPARTITION_ASSOCIES") return users.filter((u) => p.associes.includes(u.id)).map((u) => u.id);
  const b = def.beneficiaires;
  if (b.mode === "LISTE") return users.filter((u) => b.userIds.includes(u.id)).map((u) => u.id);
  if (b.mode === "ROLES") return users.filter((u) => b.roles.includes(u.role)).map((u) => u.id);
  if (b.mode === "ASSOCIES") return users.filter((u) => p.associes.includes(u.id)).map((u) => u.id);
  if (b.mode === "SALARIES") return users.filter((u) => !p.associes.includes(u.id)).map((u) => u.id);
  return users.map((u) => u.id);
}

/** Droits d'une session sur le dossier d'un collaborateur : direction, intéressé lui-même, responsable désigné ou maître de stage. */
export async function droitsSur(session: { id: string; role: string; cabinetId: string | null }, p: ParametresRH, userId: string) {
  const direction = estDirection(session, p);
  const soiMeme = session.id === userId;
  let encadrant = p.responsables[userId] === session.id;
  if (!encadrant && !direction && !soiMeme) {
    const e = await prisma.employee.findFirst({ where: { cabinetId: session.cabinetId ?? "", userId, maitreStageId: session.id }, select: { id: true } });
    encadrant = !!e;
  }
  const existe = await prisma.user.findFirst({ where: { id: userId, cabinetId: session.cabinetId ?? "" }, select: { id: true } });
  return { existe: !!existe, direction, soiMeme, encadrant, lecture: !!existe && (direction || soiMeme || encadrant), gestion: !!existe && (direction || encadrant) };
}
