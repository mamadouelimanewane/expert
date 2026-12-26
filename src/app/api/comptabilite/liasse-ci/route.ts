import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { bornesExercice } from "@/lib/compta/serveur";
import { calculerLiasseDossier } from "@/lib/ohada/liasse-serveur";
import { classeurSmtCI, type EmpruntCI, type ImmoCI } from "@/lib/ohada/ci-smt-classeur";
import { comptesImmobilisation } from "@/lib/compta/generateurs";
import { genererPlanAmortissement, type MethodeAmortissement } from "@/lib/amortissement";
import { amortissementALaSortie } from "@/lib/compta/immobilisations";

export const maxDuration = 60;

// GET : liasse du système minimal de trésorerie de Côte d'Ivoire (imprimé SMT de la DGI), en classeur Excel.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const l = await calculerLiasseDossier(clientId, exercice);
  if ("erreur" in l) return NextResponse.json({ error: l.erreur }, { status: l.statut });
  const [bN, bN1, lignes, an, immos, tiers] = await Promise.all([
    bornesExercice(clientId, exercice), bornesExercice(clientId, exercice - 1),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true, tiersId: true }, take: 400000 }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } }),
    prisma.fixedAsset.findMany({ where: { clientId }, take: 5000 }),
    prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, nom: true } }),
  ]);
  const aNouveaux = new Set(an.map((e) => e.id));
  const ouv = new Map<string, { numero: string; debit: number; credit: number }>();
  for (const x of lignes) if (aNouveaux.has(x.ecritureId)) { const o = ouv.get(x.compte) ?? { numero: x.compte, debit: 0, credit: 0 }; o.debit += x.debit; o.credit += x.credit; ouv.set(x.compte, o); }

  // Tableau 2 : registre des immobilisations présentes sur l'exercice.
  const annee = bN.fin.getUTCFullYear();
  const immobilisations: ImmoCI[] = immos.filter((i) => i.purchaseDate <= bN.fin && !(i.disposalDate && i.disposalDate < bN.debut)).map((i) => {
    const plan = i.usefulLifeYears ? genererPlanAmortissement({ valeurOrigine: i.value, dureeAnnees: i.usefulLifeYears, methode: (i.depreciationMethod as MethodeAmortissement) || "LINEAIRE", valeurResiduelle: i.residualValue, dateMiseEnService: i.serviceDate ?? i.purchaseDate }) : null;
    const amortOuverture = plan?.lignes.filter((x) => x.annee < annee).at(-1)?.cumul ?? 0;
    const sortie = !!(i.disposalDate && i.disposalDate <= bN.fin);
    const dotation = sortie ? amortissementALaSortie(i, i.disposalDate!).complementaire : plan?.lignes.find((x) => x.annee === annee)?.dotation ?? 0;
    return { compte: comptesImmobilisation(i.category).immo, designation: `${i.code} ${i.label}`.trim(), miseEnService: i.serviceDate ?? i.purchaseDate, taux: i.usefulLifeYears ? Math.round(10000 / i.usefulLifeYears) / 100 : null, brut: Math.round(i.value), amortOuverture: Math.round(amortOuverture), dotation: Math.round(dotation), sortie, prixCession: sortie ? i.disposalPrice ?? null : null };
  });

  // Tableau 3 : emprunts (comptes 16 et 17) par prêteur.
  const noms = new Map(tiers.map((t) => [t.id, t.nom]));
  const parPreteur = new Map<string, EmpruntCI>();
  for (const x of lignes) {
    if (!/^1[67]/.test(x.compte)) continue;
    const cle = x.tiersId ?? x.compte;
    const e = parPreteur.get(cle) ?? { preteur: (x.tiersId && noms.get(x.tiersId)) || `Compte ${x.compte}`, ouverture: 0, remboursements: 0, nouveaux: 0, cloture: 0 };
    if (aNouveaux.has(x.ecritureId)) e.ouverture += x.credit - x.debit; else { e.remboursements += x.debit; e.nouveaux += x.credit; }
    e.cloture = e.ouverture + e.nouveaux - e.remboursements;
    parPreteur.set(cle, e);
  }
  const emprunts = [...parPreteur.values()].filter((e) => Math.round(e.ouverture) || Math.round(e.cloture) || Math.round(e.remboursements)).map((e) => ({ ...e, ouverture: Math.round(e.ouverture), remboursements: Math.round(e.remboursements), nouveaux: Math.round(e.nouveaux), cloture: Math.round(e.cloture) }));

  const mois = Math.max(1, Math.round((bN.fin.getTime() - bN.debut.getTime()) / (30.44 * 86_400_000)));
  const { fichier, controles } = classeurSmtCI({
    id: { raisonSociale: l.identification.raisonSociale, adresse: l.identification.adresse, ncc: l.identification.nif, rccm: l.identification.rccm, formeJuridique: l.identification.formeJuridique, debut: bN.debut, fin: bN.fin, finPrecedent: l.comparatif ? bN1.fin : null, dureeMois: mois },
    balance: l.balance, ouverture: [...ouv.values()], immobilisations, emprunts,
  });
  return new NextResponse(new Uint8Array(fichier), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="smt-cote-d-ivoire-${exercice}.xlsx"`, "X-Alertes": encodeURIComponent(controles.join(" ")) } });
}
