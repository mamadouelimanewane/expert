import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { bornesExercice, creerEcriture } from "@/lib/compta/serveur";
import { tableauImmobilisations } from "@/lib/compta/immobilisations";
import { comptesImmobilisation } from "@/lib/compta/generateurs";
import { valeurNetteComptable, type MethodeAmortissement } from "@/lib/amortissement";
import { ajustementDepreciationImmo, compteDepreciationImmo, controlerComposants, ecritureReevaluation, rapprochementRegistre } from "@/lib/compta/cloture-avancee";

export const maxDuration = 60;
const r2 = (n: number) => Math.round(n * 100) / 100;
type Immo = Awaited<ReturnType<typeof prisma.fixedAsset.findMany>>[number];

const vnc = (i: Immo, date: Date) => i.usefulLifeYears ? valeurNetteComptable({ valeurOrigine: i.value, dureeAnnees: i.usefulLifeYears, methode: (i.depreciationMethod as MethodeAmortissement) || "LINEAIRE", valeurResiduelle: i.residualValue, dateMiseEnService: i.serviceDate ?? i.purchaseDate }, date).vnc : i.value;

/** Dépréciation déjà comptabilisée sur une immobilisation (écritures DEPIMMO, brouillons compris). */
async function depreciationComptabilisee(clientId: string, i: Immo) {
  const e = await prisma.ecritureComptable.findMany({ where: { clientId, sourceModule: { startsWith: `DEPIMMO:${i.id}:` } }, select: { id: true } });
  if (!e.length) return 0;
  const c29 = compteDepreciationImmo(comptesImmobilisation(i.category).immo);
  const l = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: e.map((x) => x.id) }, compte: c29 }, select: { debit: true, credit: true } });
  return r2(l.reduce((s, x) => s + x.credit - x.debit, 0));
}

// GET : registre avec composants, réévaluations et dépréciations ; rapprochement registre / comptabilité.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [immos, bornes, lignes] = await Promise.all([
    prisma.fixedAsset.findMany({ where: { clientId }, orderBy: { code: "asc" }, take: 5000 }),
    bornesExercice(clientId, exercice),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { startsWith: "2" } }, select: { compte: true, debit: true, credit: true }, take: 200000 }),
  ]);
  const tableau = tableauImmobilisations(immos, bornes.debut, bornes.fin);
  const liste = await Promise.all(immos.filter((i) => i.status !== "DISPOSED").map(async (i) => ({
    id: i.id, code: i.code, label: i.label, category: i.category, compte: comptesImmobilisation(i.category).immo, value: i.value, usefulLifeYears: i.usefulLifeYears, parentId: i.parentId,
    vnc: r2(vnc(i, bornes.fin)), depreciation: await depreciationComptabilisee(clientId, i), reevaluations: (i.reevaluations as unknown[]) ?? [],
    composants: immos.filter((c) => c.parentId === i.id).length,
  })));
  return NextResponse.json({ exercice, immobilisations: liste, rapprochement: rapprochementRegistre(tableau, lignes) });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("decomposer"), clientId: zId, immoId: zId, composants: z.array(z.object({ libelle: z.string().trim().min(1).max(80), valeur: z.number().positive(), dureeAnnees: z.number().int().min(1).max(100) })).min(1).max(10) }),
  z.object({ action: z.literal("reevaluer"), clientId: zId, immoId: zId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), valeurActuelle: z.number().positive(), dureeResiduelle: z.number().int().min(1).max(100) }),
  z.object({ action: z.literal("deprecier"), clientId: zId, immoId: zId, exercice: z.number().int(), valeurActuelle: z.number().min(0) }),
]);

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  const i = await prisma.fixedAsset.findFirst({ where: { id: b.immoId, clientId: b.clientId } });
  if (!i) return NextResponse.json({ error: "Immobilisation introuvable." }, { status: 404 });
  if (i.status === "DISPOSED") return NextResponse.json({ error: "Immobilisation sortie de l'actif." }, { status: 409 });

  if (b.action === "decomposer") {
    // La décomposition se fait avant toute dotation : ensuite, les amortissements passés ne correspondraient plus au plan.
    const debut = (i.serviceDate ?? i.purchaseDate).getUTCFullYear();
    const dotations = await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: { in: Array.from({ length: 60 }, (_, k) => `DOTATIONS:${debut + k}`) } }, select: { sourceModule: true } });
    if (dotations) return NextResponse.json({ error: `Des dotations ont déjà été passées (${dotations.sourceModule?.split(":")[1]}) : décomposez avant la première dotation, ou corrigez par une écriture de régularisation.` }, { status: 409 });
    if (i.parentId) return NextResponse.json({ error: "Un composant ne se décompose pas à nouveau." }, { status: 400 });
    const erreur = controlerComposants(i.value, b.composants);
    if (erreur) return NextResponse.json({ error: erreur }, { status: 400 });
    const total = r2(b.composants.reduce((s, c) => s + c.valeur, 0));
    const crees = [];
    for (const [k, c] of b.composants.entries()) {
      crees.push(await prisma.fixedAsset.create({ data: { cabinetId: i.cabinetId, clientId: i.clientId, code: `${i.code}-C${k + 1}`, label: `${i.label} — ${c.libelle}`.slice(0, 120), category: i.category, purchaseDate: i.purchaseDate, serviceDate: i.serviceDate, value: c.valeur, usefulLifeYears: c.dureeAnnees, depreciationMethod: i.depreciationMethod, residualValue: 0, status: i.status, location: i.location, supplier: i.supplier, parentId: i.id } }));
    }
    await prisma.fixedAsset.update({ where: { id: i.id }, data: { value: r2(i.value - total), label: i.label.includes("(structure)") ? i.label : `${i.label} (structure)`.slice(0, 120) } });
    return NextResponse.json({ composants: crees.length, structure: r2(i.value - total) }, { status: 201 });
  }

  const compteImmo = comptesImmobilisation(i.category).immo;
  if (b.action === "reevaluer") {
    const date = new Date(`${b.date}T00:00:00Z`);
    const v = r2(vnc(i, date));
    const ecart = r2(b.valeurActuelle - v);
    if (ecart <= 0) return NextResponse.json({ error: `La valeur actuelle doit dépasser la valeur nette comptable (${v.toLocaleString("fr-FR")}) : une baisse de valeur se traite par une dépréciation.` }, { status: 400 });
    const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date, piece: `REEV-${i.code}`, libelle: `Réévaluation ${i.code} ${i.label}`.slice(0, 200), sourceModule: `REEV:${i.id}:${b.date}`, origine: "MODULE", lignes: ecritureReevaluation(compteImmo, ecart, `${i.code} ${i.label}`) });
    if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
    // L'écart est amorti sur la durée résiduelle, comme un composant mis en service à la date de réévaluation : le plan d'origine reste inchangé.
    const n = await prisma.fixedAsset.count({ where: { parentId: i.id } });
    await prisma.fixedAsset.create({ data: { cabinetId: i.cabinetId, clientId: i.clientId, code: `${i.code}-R${n + 1}`, label: `${i.label} — écart de réévaluation ${b.date}`.slice(0, 120), category: i.category, purchaseDate: date, serviceDate: date, value: ecart, usefulLifeYears: b.dureeResiduelle, depreciationMethod: "LINEAIRE", residualValue: 0, status: i.status, parentId: i.id } });
    const historique = [...(((i.reevaluations as unknown[]) ?? []) as object[]), { date: b.date, vnc: v, valeurActuelle: b.valeurActuelle, ecart, ecritureId: r.ecriture.id }];
    await prisma.fixedAsset.update({ where: { id: i.id }, data: { reevaluations: historique } });
    return NextResponse.json({ ecart, ecriture: r.ecriture }, { status: 201 });
  }

  // Test de dépréciation à la clôture.
  const cle = `DEPIMMO:${i.id}:${b.exercice}`;
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: b.clientId, sourceModule: cle }, select: { id: true } })) return NextResponse.json({ error: "Le test de dépréciation de cet exercice est déjà comptabilisé." }, { status: 409 });
  const { fin } = await bornesExercice(b.clientId, b.exercice);
  const existante = await depreciationComptabilisee(b.clientId, i);
  const a = ajustementDepreciationImmo({ compteImmo, libelle: `${i.code} ${i.label}`, vnc: r2(vnc(i, fin)), valeurActuelle: b.valeurActuelle, depreciationExistante: existante });
  if (!a.lignes.length) return NextResponse.json({ error: "La dépréciation comptabilisée correspond déjà à la valeur actuelle." }, { status: 400 });
  const r = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, userId: session.id, journal: "OD", date: fin, piece: `DEPIMMO-${b.exercice}`, libelle: `${a.ecart > 0 ? "Dépréciation" : "Reprise de dépréciation"} ${i.code} ${i.label}`.slice(0, 200), sourceModule: cle, origine: "MODULE", lignes: a.lignes });
  if (r.erreurs) return NextResponse.json({ error: r.erreurs.join(" ") }, { status: 400 });
  await prisma.fixedAsset.update({ where: { id: i.id }, data: { depreciationCumulee: a.cible } });
  return NextResponse.json({ ecart: a.ecart, cible: a.cible, ecriture: r.ecriture }, { status: 201 });
}
