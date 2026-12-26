// Liaison paie → comptabilité côté serveur : chaque écriture porte une clé (sourceModule) qui empêche de la passer
// deux fois et part en brouillon pour revue par l'expert.
import prisma from "@/lib/prisma";
import { chargerParametres, creerEcriture } from "./serveur";
import { prochainCodeTiers } from "./tiers";
import { compteTresorerie, ecritureAvance, ecritureReglement, ecritureReversement, ecritureSalaires, groupesReglement, journalDe, lireParametresPaie, type BulletinPaie, type PosteSocial } from "./paie-compta";

type Session = { id: string; cabinetId: string | null };

export async function contextePaieCompta(clientId: string) {
  const [parametres, p] = await Promise.all([chargerParametres(clientId), prisma.parametresCompta.findFirst({ where: { clientId }, select: { paie: true } })]);
  return { comptes: parametres.comptes, cp: lireParametresPaie(p?.paie) };
}

export async function cleExiste(clientId: string, cle: string) {
  return !!(await prisma.ecritureComptable.findFirst({ where: { clientId, sourceModule: cle }, select: { id: true } }));
}

/** Compte de tiers « salarié » par salarié du dossier (créé au besoin, rattaché au compte du personnel). */
export async function tiersSalaries(session: Session, clientId: string, employes: { id: string; nom: string }[], collectif: string) {
  const existants = await prisma.tiersComptable.findMany({ where: { clientId, type: "SALARIE" }, select: { id: true, code: true, nom: true } });
  const tous = await prisma.tiersComptable.findMany({ where: { clientId }, select: { code: true } });
  const codes = tous.map((t) => t.code);
  const res: Record<string, string> = {};
  for (const e of employes) {
    let t = existants.find((x) => x.nom.trim().toLowerCase() === e.nom.trim().toLowerCase());
    if (!t) {
      const code = prochainCodeTiers("SALARIE", codes);
      codes.push(code);
      t = await prisma.tiersComptable.create({ data: { cabinetId: session.cabinetId, clientId, type: "SALARIE", code, nom: e.nom, compteCollectif: collectif }, select: { id: true, code: true, nom: true } });
      existants.push(t);
    }
    res[e.id] = t.id;
  }
  return res;
}

async function bulletinsPeriode(clientId: string, periodId: string) {
  return prisma.payrollPeriod.findFirst({
    where: { id: periodId, clientId },
    select: { id: true, periodName: true, mois: true, status: true, payslips: { select: { id: true, employeeId: true, country: true, grossSalary: true, netSalary: true, taxes: true, employeeSocials: true, employerSocials: true, detail: true, retenues: true, netAPayer: true, paiementStatut: true, paiementLe: true, reglementEcritureId: true, employee: { select: { firstName: true, lastName: true, modePaiement: true } } } } },
  });
}
const enBulletin = (p: NonNullable<Awaited<ReturnType<typeof bulletinsPeriode>>>["payslips"][number]): BulletinPaie => ({ id: p.id, employeeId: p.employeeId, nom: `${p.employee.firstName} ${p.employee.lastName}`.trim(), country: p.country, grossSalary: p.grossSalary, netSalary: p.netSalary, taxes: p.taxes, employeeSocials: p.employeeSocials, employerSocials: p.employerSocials, detail: p.detail as Record<string, number> | null, retenues: p.retenues, netAPayer: p.netAPayer });

/** Date par défaut de l'écriture de salaires : dernier jour du mois de paie. */
export const finDeMois = (mois: string | null) => (mois ? new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)) : new Date());

export async function apercuSalaires(clientId: string, periodId: string) {
  const per = await bulletinsPeriode(clientId, periodId);
  if (!per) return null;
  const { comptes, cp } = await contextePaieCompta(clientId);
  return { periode: per, ecriture: ecritureSalaires(per.payslips.map(enBulletin), per.periodName, comptes, cp) };
}

export async function genererSalaires(session: Session, clientId: string, periodId: string, date?: string | Date) {
  const per = await bulletinsPeriode(clientId, periodId);
  if (!per || !["VALIDATED", "PAID"].includes(per.status)) return { erreur: "Période de paie validée introuvable.", statut: 404 };
  const cle = `PAIE:${per.id}`;
  if (await cleExiste(clientId, cle)) return { erreur: "Écriture de salaires déjà passée pour cette période.", statut: 409 };
  const { comptes, cp } = await contextePaieCompta(clientId);
  const bulletins = per.payslips.map(enBulletin);
  const tiers = cp.parSalarie ? await tiersSalaries(session, clientId, bulletins.map((b) => ({ id: b.employeeId, nom: b.nom })), comptes.personnel) : {};
  const e = ecritureSalaires(bulletins, per.periodName, comptes, cp, tiers);
  const r = await creerEcriture({ clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE", journal: "OD", date: date ?? finDeMois(per.mois), piece: `PAIE-${per.mois ?? per.periodName}`.slice(0, 60), libelle: `Salaires ${per.periodName}`, lignes: e.lignes, sourceModule: cle });
  return r.erreurs ? { erreur: r.erreurs.join(" "), statut: 400 } : { ecriture: r.ecriture, avertissements: e.avertissements };
}

/** Règlements des bulletins marqués réglés et pas encore comptabilisés : une écriture par date et trésorerie. */
export async function genererReglements(session: Session, clientId: string, periodId: string) {
  const per = await bulletinsPeriode(clientId, periodId);
  if (!per) return { erreur: "Période introuvable.", statut: 404 };
  if (await cleExiste(clientId, `PAIE_PAIEMENT:${per.id}`)) return { erreur: "Le paiement global de cette période a déjà été comptabilisé.", statut: 409 };
  const { comptes, cp } = await contextePaieCompta(clientId);
  const payes = per.payslips.filter((p) => p.paiementStatut === "PAYE" && !p.reglementEcritureId).map((p) => ({ id: p.id, employeeId: p.employeeId, nom: `${p.employee.firstName} ${p.employee.lastName}`.trim(), montant: Math.round(p.netAPayer ?? p.netSalary), mode: p.employee.modePaiement, date: p.paiementLe ?? new Date() }));
  if (!payes.length) return { erreur: "Aucun règlement de salaire à comptabiliser (bulletins réglés déjà passés, ou aucun bulletin marqué réglé).", statut: 400 };
  const tiers = cp.parSalarie ? await tiersSalaries(session, clientId, payes.map((p) => ({ id: p.employeeId, nom: p.nom })), comptes.personnel) : {};
  const creees: string[] = [], erreurs: string[] = [];
  for (const g of groupesReglement(payes, comptes, cp)) {
    const r = await creerEcriture({ clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE", journal: journalDe(g.compte), date: g.date, piece: `SAL-${per.mois ?? ""}`.slice(0, 60), libelle: `Paiement des salaires ${per.periodName}`, lignes: ecritureReglement(g, per.periodName, comptes, cp, tiers), sourceModule: `PAIE_REGL:${per.id}:${g.date}:${g.compte}:${Date.now().toString(36)}` });
    if (r.erreurs) { erreurs.push(`${g.date} (${g.compte}) : ${r.erreurs[0]}`); continue; }
    await prisma.payslip.updateMany({ where: { id: { in: g.lignes.map((l) => l.id) } }, data: { reglementEcritureId: r.ecriture.id } });
    creees.push(r.ecriture.id);
  }
  return { creees: creees.length, erreurs };
}

export async function genererAvance(session: Session, avanceId: string, date: string, compte?: string) {
  const a = await prisma.avanceSalaire.findFirst({ where: { id: avanceId, cabinetId: session.cabinetId ?? "" } });
  if (!a) return { erreur: "Avance introuvable.", statut: 404 };
  if (a.ecritureId || (await cleExiste(a.clientId, `AVANCE:${a.id}`))) return { erreur: "Versement déjà comptabilisé.", statut: 409 };
  const e = await prisma.employee.findFirst({ where: { id: a.employeeId }, select: { firstName: true, lastName: true, modePaiement: true } });
  const { comptes, cp } = await contextePaieCompta(a.clientId);
  const modeVers = a.modeVersement === "Espèces" ? "ESPECES" : ["Wave", "Orange Money", "Free Money"].includes(a.modeVersement ?? "") ? "WAVE" : a.modeVersement ? "VIREMENT" : e?.modePaiement ?? null;
  const treso = compte || compteTresorerie(modeVers, comptes, cp);
  const r = await creerEcriture({ clientId: a.clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE", journal: journalDe(treso), date, piece: `AV-${a.id.slice(-6)}`, libelle: `${a.libelle} ${e?.firstName ?? ""} ${e?.lastName ?? ""}`.trim(), lignes: ecritureAvance({ libelle: a.libelle, montant: a.montant, nom: `${e?.firstName ?? ""} ${e?.lastName ?? ""}`.trim() }, treso, cp), sourceModule: `AVANCE:${a.id}` });
  if (r.erreurs) return { erreur: r.erreurs.join(" "), statut: 400 };
  await prisma.avanceSalaire.update({ where: { id: a.id }, data: { ecritureId: r.ecriture.id } });
  return { ecriture: r.ecriture };
}

export async function genererReversement(session: Session, clientId: string, periodId: string, poste: PosteSocial | "IMPOTS", libelle: string, montant: number, date: string, compte?: string) {
  const per = await prisma.payrollPeriod.findFirst({ where: { id: periodId, clientId }, select: { id: true, periodName: true } });
  if (!per) return { erreur: "Période introuvable.", statut: 404 };
  const cle = `REVERS:${per.id}:${poste}`;
  if (await cleExiste(clientId, cle)) return { erreur: "Reversement déjà comptabilisé pour cet organisme et cette période.", statut: 409 };
  const { comptes, cp } = await contextePaieCompta(clientId);
  const treso = compte || comptes.banque;
  const lib = `${libelle} ${per.periodName}`.slice(0, 200);
  const r = await creerEcriture({ clientId, cabinetId: session.cabinetId, userId: session.id, origine: "MODULE", journal: journalDe(treso), date, piece: `DECL-${per.periodName}`.slice(0, 60), libelle: lib, lignes: ecritureReversement(poste, lib, montant, treso, comptes, cp), sourceModule: cle });
  return r.erreurs ? { erreur: r.erreurs.join(" "), statut: 400 } : { ecriture: r.ecriture };
}
