import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { controlerEcriture, periodeDe, type Ligne } from "./journal";
import { JOURNAUX_PAR_DEFAUT } from "./plan";
import { parametresEffectifs } from "./parametres";

export const ligneSchema = z.object({
  compte: z.string().trim(), libelle: z.string().trim().max(200).optional(), debit: z.number().min(0).default(0), credit: z.number().min(0).default(0),
  tiersId: z.string().regex(/^[a-f0-9]{24}$/i).nullable().optional(), echeance: z.string().regex(/^\d{4}-\d{2}-\d{2}/).nullable().optional(),
  ventilation: z.array(z.object({ sectionId: z.string().regex(/^[a-f0-9]{24}$/i), pct: z.number().min(0).max(100) })).max(10).nullable().optional(),
  devise: z.string().regex(/^[A-Z]{3}$/).nullable().optional(), montantDevise: z.number().positive().nullable().optional(), cours: z.number().positive().nullable().optional(),
});

/** Exercice d'une date : celui défini pour le dossier qui la contient (décalé, long, court), sinon l'année civile. */
export async function exerciceDeDate(clientId: string, date: Date): Promise<number> {
  const ex = await prisma.exerciceComptable.findFirst({ where: { clientId, debut: { lte: date }, fin: { gte: date } }, select: { code: true } });
  return ex?.code ?? date.getUTCFullYear();
}

/** Bornes d'un exercice : celles définies pour le dossier, sinon l'année civile. */
export async function bornesExercice(clientId: string, code: number): Promise<{ debut: Date; fin: Date; mois: string[] }> {
  const ex = await prisma.exerciceComptable.findFirst({ where: { clientId, code }, select: { debut: true, fin: true } });
  const debut = ex?.debut ?? new Date(Date.UTC(code, 0, 1)), fin = ex?.fin ?? new Date(Date.UTC(code, 11, 31));
  const mois: string[] = [];
  for (let d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), 1)); d <= fin; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) mois.push(d.toISOString().slice(0, 7));
  return { debut, fin, mois };
}

/** Contrôles qui demandent la base : tiers et sections du dossier, compatibilité tiers/compte. */
export async function controlerReferences(clientId: string, lignes: Ligne[]): Promise<string[]> {
  const err: string[] = [];
  const parametres = await prisma.parametresCompta.findFirst({ where: { clientId }, select: { planStrict: true } });
  if (parametres?.planStrict) {
    const connus = new Set((await prisma.compteDossier.findMany({ where: { clientId, actif: true, numero: { in: [...new Set(lignes.map((l) => l.compte))] } }, select: { numero: true } })).map((c) => c.numero));
    lignes.forEach((l, i) => { if (!connus.has(l.compte)) err.push(`Ligne ${i + 1} : le compte ${l.compte} n'existe pas dans le plan du dossier (plan strict).`); });
  }
  const tiersIds = [...new Set(lignes.map((l) => l.tiersId).filter(Boolean))] as string[];
  const sectionIds = [...new Set(lignes.flatMap((l) => (l.ventilation ?? []).map((v) => v.sectionId)))];
  const [tiers, sections] = await Promise.all([
    tiersIds.length ? prisma.tiersComptable.findMany({ where: { clientId, id: { in: tiersIds } }, select: { id: true, compteCollectif: true, nom: true } }) : [],
    sectionIds.length ? prisma.sectionAnalytique.findMany({ where: { clientId, id: { in: sectionIds } }, select: { id: true, axe: true } }) : [],
  ]);
  lignes.forEach((l, i) => {
    if (l.tiersId) {
      const t = tiers.find((x) => x.id === l.tiersId);
      if (!t) err.push(`Ligne ${i + 1} : tiers inconnu pour ce dossier.`);
      else if (l.compte.slice(0, 2) !== t.compteCollectif.slice(0, 2)) err.push(`Ligne ${i + 1} : ${t.nom} se rattache au compte ${t.compteCollectif}, pas au ${l.compte}.`);
    }
  });
  if (sections.length !== sectionIds.length) err.push("Section analytique inconnue pour ce dossier.");
  else lignes.forEach((l, i) => {
    const parAxe = new Map<string, number>();
    for (const v of l.ventilation ?? []) { const axe = sections.find((x) => x.id === v.sectionId)!.axe; parAxe.set(axe, (parAxe.get(axe) ?? 0) + (Number(v.pct) || 0)); }
    for (const [axe, t] of parAxe) if (Math.round(t * 100) !== 10000) err.push(`Ligne ${i + 1} : la ventilation sur l'axe ${axe} doit totaliser 100 % (${Math.round(t * 100) / 100} %).`);
  });
  return err;
}

/** Données d'une ligne telles qu'enregistrées. */
export const donneesLigne = (l: Ligne, base: { cabinetId: string | null; clientId: string; ecritureId: string; exercice: number; date: Date; libelle: string }) => ({
  cabinetId: base.cabinetId, clientId: base.clientId, ecritureId: base.ecritureId, exercice: base.exercice, date: base.date,
  compte: l.compte, libelle: (l.libelle || base.libelle).trim(), debit: Number(l.debit) || 0, credit: Number(l.credit) || 0,
  tiersId: l.tiersId || null, echeance: l.echeance ? new Date(l.echeance) : null, ventilation: l.ventilation?.length ? l.ventilation : undefined,
  devise: l.devise || null, montantDevise: l.devise ? Number(l.montantDevise) : null, cours: l.devise ? Number(l.cours) : null,
});

export async function assurerJournaux(clientId: string, cabinetId: string | null) {
  const existants = await prisma.journalComptable.findMany({ where: { clientId } });
  const manquants = JOURNAUX_PAR_DEFAUT.filter((j) => !existants.some((e) => e.code === j.code));
  for (const j of manquants) await prisma.journalComptable.create({ data: { ...j, clientId, cabinetId } }).catch(() => {});
  return manquants.length ? prisma.journalComptable.findMany({ where: { clientId }, orderBy: { code: "asc" } }) : existants.sort((a, b) => a.code.localeCompare(b.code));
}

export const periodesVerrouillees = async (clientId: string) => (await prisma.periodeVerrouillee.findMany({ where: { clientId }, select: { periode: true } })).map((p) => p.periode);

/** Crée une écriture (brouillon ou validée) après contrôle ; renvoie les anomalies le cas échéant. */
export async function creerEcriture(p: { clientId: string; cabinetId: string | null; journal: string; date: string | Date; piece?: string | null; libelle: string; lignes: Ligne[]; valider?: boolean; userId?: string; origine?: string; contrepasseeDe?: string | null; documentId?: string | null; sourceModule?: string | null; aExtourner?: boolean; extourneDe?: string | null; etablissementId?: string | null }): Promise<{ erreurs: string[]; ecriture?: undefined } | { ecriture: { id: string }; erreurs?: undefined }> {
  const [journaux, verrous] = await Promise.all([assurerJournaux(p.clientId, p.cabinetId), periodesVerrouillees(p.clientId)]);
  const erreurs = controlerEcriture(p, verrous, journaux.map((j) => j.code));
  if (!erreurs.length) erreurs.push(...(await controlerReferences(p.clientId, p.lignes)));
  if (erreurs.length) return { erreurs };
  const date = new Date(p.date), exercice = await exerciceDeDate(p.clientId, date);
  const e = await prisma.ecritureComptable.create({ data: { cabinetId: p.cabinetId, clientId: p.clientId, journal: p.journal, exercice, date, periode: periodeDe(date), piece: p.piece || null, libelle: p.libelle.trim(), origine: p.origine ?? "SAISIE", contrepasseeDe: p.contrepasseeDe ?? null, documentId: p.documentId ?? null, sourceModule: p.sourceModule ?? null, aExtourner: !!p.aExtourner, extourneDe: p.extourneDe ?? null, etablissementId: p.etablissementId ?? null } });
  await tracerHistorique(e.id, p.clientId, p.cabinetId, p.origine === "CONTREPASSATION" ? "CONTREPASSATION" : p.origine === "EXTOURNE" ? "EXTOURNE" : "CREATION", p.userId, { journal: p.journal, origine: p.origine ?? "SAISIE", lignes: p.lignes.length, total: Math.round(p.lignes.reduce((t, l) => t + (Number(l.debit) || 0), 0) * 100) / 100 });
  await prisma.ligneEcriture.createMany({ data: p.lignes.map((l) => donneesLigne(l, { cabinetId: p.cabinetId, clientId: p.clientId, ecritureId: e.id, exercice, date, libelle: p.libelle })) });
  if (p.valider) await validerEcriture(e.id, p.userId);
  return { ecriture: e };
}

/** Validation : numéro continu par dossier, journal et exercice ; l'écriture devient intangible. */
export async function validerEcriture(id: string, userId?: string) {
  const e = await prisma.ecritureComptable.findFirst({ where: { id } });
  if (!e) return { erreur: "Écriture introuvable." };
  if (e.statut === "VALIDEE") return { erreur: "Écriture déjà validée." };
  if ((await periodesVerrouillees(e.clientId)).includes(e.periode)) return { erreur: `La période ${e.periode} est verrouillée.` };
  // Validation conditionnelle (seulement si encore en brouillon) puis numérotation ; en cas de validations
  // simultanées sur le même journal, la plus récente reprend le numéro suivant : la séquence reste continue et unique.
  const verrou = await prisma.ecritureComptable.updateMany({ where: { id, statut: "BROUILLON" }, data: { statut: "VALIDEE", valideeLe: new Date(), valideeParId: userId ?? null } });
  if (!verrou.count) return { erreur: "Écriture déjà validée." };
  let numero = 0;
  for (let essai = 0; essai < 5; essai++) {
    const dernier = await prisma.ecritureComptable.findFirst({ where: { clientId: e.clientId, journal: e.journal, exercice: e.exercice, statut: "VALIDEE", numero: { not: null }, id: { not: id } }, orderBy: { numero: "desc" }, select: { numero: true } });
    numero = (dernier?.numero ?? 0) + 1;
    await prisma.ecritureComptable.update({ where: { id }, data: { numero } });
    const memes = await prisma.ecritureComptable.findMany({ where: { clientId: e.clientId, journal: e.journal, exercice: e.exercice, numero }, select: { id: true, valideeLe: true }, orderBy: [{ valideeLe: "asc" }, { id: "asc" }] });
    if (memes.length === 1 || memes[0].id === id) break;
  }
  await prisma.ligneEcriture.updateMany({ where: { ecritureId: id }, data: { validee: true } });
  await tracerHistorique(id, e.clientId, e.cabinetId, "VALIDATION", userId, { numero: `${e.journal}${numero}` });
  return { numero };
}

/** Paramètres comptables effectifs d'un dossier (valeurs enregistrées, sinon valeurs par défaut). */
export async function chargerParametres(clientId: string) {
  const [p, c] = await Promise.all([prisma.parametresCompta.findFirst({ where: { clientId } }), prisma.client.findFirst({ where: { id: clientId }, select: { country: true, formeJuridique: true } })]);
  return parametresEffectifs(p, c?.country, c?.formeJuridique);
}

/** Piste d'audit d'une écriture (jamais bloquante). */
export async function tracerHistorique(ecritureId: string, clientId: string, cabinetId: string | null, action: string, parId?: string | null, detail?: object) {
  await prisma.historiqueEcriture.create({ data: { ecritureId, clientId, cabinetId, action, parId: parId ?? null, detail: detail ?? undefined } }).catch(() => {});
}
