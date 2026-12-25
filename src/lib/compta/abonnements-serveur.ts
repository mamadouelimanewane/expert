import { prismaSystem } from "@/lib/prisma";
import { appliquerModele, type LigneModele } from "./saisie-guidee";
import { controlerEcriture, periodeDe } from "./journal";
import { moisAGenerer } from "./abonnements";

/** Génère en brouillon les écritures d'abonnement échues (tâche quotidienne ou bouton). Idempotent par mois. */
export async function genererAbonnements(maintenant = new Date(), filtre?: { cabinetId: string; clientId?: string }) {
  const abonnements = await prismaSystem.abonnementEcriture.findMany({ where: { actif: true, ...(filtre ? { cabinetId: filtre.cabinetId, ...(filtre.clientId ? { clientId: filtre.clientId } : {}) } : {}) }, take: 2000 });
  let creees = 0; const erreurs: string[] = [];
  for (const a of abonnements) {
    const modele = await prismaSystem.modeleEcriture.findFirst({ where: { id: a.modeleId, cabinetId: a.cabinetId } });
    if (!modele) continue;
    const [journaux, verrous, exercices] = await Promise.all([
      prismaSystem.journalComptable.findMany({ where: { clientId: a.clientId }, select: { code: true } }),
      prismaSystem.periodeVerrouillee.findMany({ where: { clientId: a.clientId }, select: { periode: true } }),
      prismaSystem.exerciceComptable.findMany({ where: { clientId: a.clientId } }),
    ]);
    for (const mois of moisAGenerer(a, maintenant)) {
      const cle = `ABO:${a.id}:${mois}`;
      if (await prismaSystem.ecritureComptable.findFirst({ where: { clientId: a.clientId, sourceModule: cle }, select: { id: true } })) { await prismaSystem.abonnementEcriture.update({ where: { id: a.id }, data: { dernierMois: mois } }); continue; }
      const [an, mo] = mois.split("-").map(Number);
      const date = new Date(Date.UTC(an, mo - 1, Math.min(a.jour, new Date(Date.UTC(an, mo, 0)).getUTCDate())));
      const lignes = appliquerModele(modele.lignes as LigneModele[], a.montant);
      const libelle = `${modele.libelle} — ${mois}`;
      const err = controlerEcriture({ date, libelle, journal: modele.journal, lignes }, verrous.map((v) => v.periode), journaux.map((j) => j.code));
      if (err.length) { erreurs.push(`${modele.nom} ${mois} : ${err[0]}`); break; }
      const exercice = exercices.find((x) => x.debut <= date && x.fin >= date)?.code ?? date.getUTCFullYear();
      const e = await prismaSystem.ecritureComptable.create({ data: { cabinetId: a.cabinetId, clientId: a.clientId, journal: modele.journal, exercice, date, periode: periodeDe(date), piece: null, libelle, origine: "ABONNEMENT", sourceModule: cle } });
      await prismaSystem.ligneEcriture.createMany({ data: lignes.map((l) => ({ cabinetId: a.cabinetId, clientId: a.clientId, ecritureId: e.id, exercice, date, compte: l.compte, libelle: (l.libelle || libelle).trim(), debit: l.debit, credit: l.credit })) });
      await prismaSystem.historiqueEcriture.create({ data: { cabinetId: a.cabinetId, clientId: a.clientId, ecritureId: e.id, action: "CREATION", detail: { origine: "ABONNEMENT", abonnement: a.id, mois } } }).catch(() => {});
      await prismaSystem.abonnementEcriture.update({ where: { id: a.id }, data: { dernierMois: mois } });
      creees++;
    }
  }
  return { abonnements: abonnements.length, creees, erreurs: erreurs.slice(0, 20) };
}
