import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { controlerEcriture, periodeDe, type Ligne } from "./journal";
import { JOURNAUX_PAR_DEFAUT } from "./plan";

export const ligneSchema = z.object({ compte: z.string().trim(), libelle: z.string().trim().max(200).optional(), debit: z.number().min(0).default(0), credit: z.number().min(0).default(0) });

export async function assurerJournaux(clientId: string, cabinetId: string | null) {
  const existants = await prisma.journalComptable.findMany({ where: { clientId } });
  const manquants = JOURNAUX_PAR_DEFAUT.filter((j) => !existants.some((e) => e.code === j.code));
  for (const j of manquants) await prisma.journalComptable.create({ data: { ...j, clientId, cabinetId } }).catch(() => {});
  return manquants.length ? prisma.journalComptable.findMany({ where: { clientId }, orderBy: { code: "asc" } }) : existants.sort((a, b) => a.code.localeCompare(b.code));
}

export const periodesVerrouillees = async (clientId: string) => (await prisma.periodeVerrouillee.findMany({ where: { clientId }, select: { periode: true } })).map((p) => p.periode);

/** Crée une écriture (brouillon ou validée) après contrôle ; renvoie les anomalies le cas échéant. */
export async function creerEcriture(p: { clientId: string; cabinetId: string | null; journal: string; date: string | Date; piece?: string | null; libelle: string; lignes: Ligne[]; valider?: boolean; userId?: string; origine?: string; contrepasseeDe?: string | null }): Promise<{ erreurs: string[]; ecriture?: undefined } | { ecriture: { id: string }; erreurs?: undefined }> {
  const [journaux, verrous] = await Promise.all([assurerJournaux(p.clientId, p.cabinetId), periodesVerrouillees(p.clientId)]);
  const erreurs = controlerEcriture(p, verrous, journaux.map((j) => j.code));
  if (erreurs.length) return { erreurs };
  const date = new Date(p.date), exercice = date.getUTCFullYear();
  const e = await prisma.ecritureComptable.create({ data: { cabinetId: p.cabinetId, clientId: p.clientId, journal: p.journal, exercice, date, periode: periodeDe(date), piece: p.piece || null, libelle: p.libelle.trim(), origine: p.origine ?? "SAISIE", contrepasseeDe: p.contrepasseeDe ?? null } });
  await prisma.ligneEcriture.createMany({ data: p.lignes.map((l) => ({ cabinetId: p.cabinetId, clientId: p.clientId, ecritureId: e.id, exercice, date, compte: l.compte, libelle: (l.libelle || p.libelle).trim(), debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 })) });
  if (p.valider) await validerEcriture(e.id, p.userId);
  return { ecriture: e };
}

/** Validation : numéro continu par dossier, journal et exercice ; l'écriture devient intangible. */
export async function validerEcriture(id: string, userId?: string) {
  const e = await prisma.ecritureComptable.findFirst({ where: { id } });
  if (!e) return { erreur: "Écriture introuvable." };
  if (e.statut === "VALIDEE") return { erreur: "Écriture déjà validée." };
  if ((await periodesVerrouillees(e.clientId)).includes(e.periode)) return { erreur: `La période ${e.periode} est verrouillée.` };
  const dernier = await prisma.ecritureComptable.findFirst({ where: { clientId: e.clientId, journal: e.journal, exercice: e.exercice, statut: "VALIDEE" }, orderBy: { numero: "desc" }, select: { numero: true } });
  const numero = (dernier?.numero ?? 0) + 1;
  await prisma.ecritureComptable.update({ where: { id }, data: { statut: "VALIDEE", numero, valideeLe: new Date(), valideeParId: userId ?? null } });
  await prisma.ligneEcriture.updateMany({ where: { ecritureId: id }, data: { validee: true } });
  return { numero };
}
