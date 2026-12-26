import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { bornesExercice } from "@/lib/compta/serveur";
import { notesSyscohada, variationCapitauxPropres, type LigneAnnexe } from "@/lib/compta/annexe-syscohada";
import { syntheseEngagements, type Engagement } from "@/lib/compta/cloture-avancee";
import { isDeLExercice } from "@/lib/compta/fiscal-journal";
import { amortissementALaSortie } from "@/lib/compta/immobilisations";

export const maxDuration = 60;

/** Lignes validées d'un exercice, avec le repère « à-nouveaux » et « affectation du résultat ». */
async function lignesAnnexe(clientId: string, exercice: number) {
  const [lignes, an, affectations] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { compte: true, debit: true, credit: true, ecritureId: true }, take: 400000 }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE", origine: "A_NOUVEAUX" }, select: { id: true } }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE", sourceModule: { startsWith: "AFFECTATION:" } }, select: { id: true } }),
  ]);
  const ids = new Set(an.map((e) => e.id)), aff = new Set(affectations.map((e) => e.id));
  return lignes.map((l) => ({ compte: l.compte, debit: l.debit, credit: l.credit, an: ids.has(l.ecritureId), affectation: aff.has(l.ecritureId) }));
}

// GET : notes annexes de l'exercice (calculées et rédigées), tableau de variation des capitaux propres, engagements.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [client, bornes, lignesN, lignesN1, saisies, engagements, cessions, exercicesPasses] = await Promise.all([
    prisma.client.findFirst({ where: { id: clientId }, select: { country: true, sector: true, fiscalRegime: true } }),
    bornesExercice(clientId, exercice),
    lignesAnnexe(clientId, exercice),
    lignesAnnexe(clientId, exercice - 1),
    prisma.noteAnnexeSaisie.findMany({ where: { clientId, exercice } }),
    prisma.engagementHorsBilan.findMany({ where: { clientId } }),
    prisma.fixedAsset.findMany({ where: { clientId, disposalDate: { not: null } } }),
    prisma.ligneEcriture.groupBy({ by: ["exercice"], where: { clientId, validee: true, exercice: { lt: exercice, gte: exercice - 5 } }, _count: { _all: true } }),
  ]);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const is = isDeLExercice(lignesN.filter((l) => !l.compte.startsWith("89")), { pays: client.country, secteur: client.sector, regime: client.fiscalRegime });
  // Historique (note 31) : chiffre d'affaires et résultat des exercices tenus dans l'application.
  const historique: { exercice: number; chiffreAffaires: number; resultat: number }[] = [];
  for (const ex of [...exercicesPasses.map((x) => x.exercice).sort(), exercice]) {
    const ls = ex === exercice ? lignesN : ex === exercice - 1 ? lignesN1 : await lignesAnnexe(clientId, ex);
    historique.push({ exercice: ex, chiffreAffaires: ls.filter((l) => l.compte.startsWith("70")).reduce((s, l) => s + l.credit - l.debit, 0), resultat: ls.filter((l) => /^[678]/.test(l.compte) && !l.an).reduce((s, l) => s + l.credit - l.debit, 0) });
  }
  const synthese = syntheseEngagements(engagements as Engagement[], bornes.fin);
  // Note 3D : cessions et mises au rebut de l'exercice, valeur comptable à la date de sortie.
  const plusMoinsValues = cessions.filter((c) => c.disposalDate && c.disposalDate >= bornes.debut && c.disposalDate <= bornes.fin)
    .map((c) => ({ libelle: `${c.code} ${c.label}`, prix: c.disposalPrice ?? 0, vnc: Math.round((c.value - amortissementALaSortie(c, c.disposalDate!).total) * 100) / 100 }));
  const notes = notesSyscohada(lignesN as LigneAnnexe[], lignesN1.length ? (lignesN1 as LigneAnnexe[]) : null, {
    impotExercice: is.simulation?.isDu ?? null, resultatFiscal: is.baseImposable, minimumApplique: is.simulation?.minimumApplique,
    plusMoinsValues: plusMoinsValues.length ? plusMoinsValues : undefined, historique,
  });
  const textes = Object.fromEntries(saisies.map((s) => [s.numero, s.texte]));
  // Notes 1 et 16C pré-remplies depuis les registres quand le cabinet n'a encore rien rédigé.
  if (!textes["1"] && synthese.suretes.length) textes["1"] = synthese.suretes.map((x) => `${x.libelle} : ${Math.round(x.montant).toLocaleString("fr-FR")}`).join("\n");
  return NextResponse.json({ exercice, bornes: { debut: bornes.debut, fin: bornes.fin }, notes, textes, capitauxPropres: variationCapitauxPropres(lignesN), engagements: synthese, comparatif: lignesN1.length > 0, ecritures: lignesN.length });
}

const schema = z.object({ clientId: zId, exercice: z.number().int().min(1990).max(2100), numero: z.string().regex(/^[0-9]{1,2}[A-Z]?( bis)?$/), texte: z.string().max(20000) });

// PUT : texte d'une note (déclarative ou commentaire d'une note calculée).
export async function PUT(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const existant = await prisma.noteAnnexeSaisie.findFirst({ where: { clientId: b.clientId, exercice: b.exercice, numero: b.numero }, select: { id: true } });
  if (existant) await prisma.noteAnnexeSaisie.update({ where: { id: existant.id }, data: { texte: b.texte, majParId: session.id } });
  else await prisma.noteAnnexeSaisie.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, exercice: b.exercice, numero: b.numero, texte: b.texte, majParId: session.id } });
  return NextResponse.json({ ok: true });
}
