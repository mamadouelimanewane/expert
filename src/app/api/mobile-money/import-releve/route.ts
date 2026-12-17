import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { ensureAccountingPeriodOpen } from "@/lib/accounting-period-lock";
import { appliquerMemoire, cleLibelle } from "@/lib/imputation/memoire";
import { memoiresDuDossier } from "@/lib/imputation/serveur";
import { proposerEcritures, type Operateur, type TransactionMM } from "@/lib/mobile-money/releve";

// Import d'un relevé Wave / Orange Money déjà lu côté navigateur.
// Les transactions sont dédoublonnées par référence opérateur (un même relevé
// importé deux fois n'ajoute rien), puis chaque transaction nouvelle produit
// ses écritures proposées en statut PENDING : rien n'entre en comptabilité
// sans la validation d'un collaborateur.

const LIBELLE_OPERATEUR: Record<Operateur, string> = { WAVE: "Wave", ORANGE_MONEY: "Orange Money" };
const MAX_TRANSACTIONS = 2000;

function transactionValide(x: unknown): x is TransactionMM {
  if (!x || typeof x !== "object") return false;
  const t = x as Record<string, unknown>;
  return typeof t.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.date)
    && typeof t.reference === "string" && t.reference.trim().length > 0 && t.reference.length <= 100
    && typeof t.libelle === "string" && t.libelle.length <= 300
    && typeof t.contrepartie === "string" && t.contrepartie.length <= 200
    && (t.sens === "IN" || t.sens === "OUT")
    && typeof t.montant === "number" && Number.isFinite(t.montant) && t.montant > 0 && t.montant < 1e11
    && typeof t.frais === "number" && Number.isFinite(t.frais) && t.frais >= 0 && t.frais < t.montant + 1e6;
}

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  const { clientId, operateur, transactions } = body;
  if (typeof clientId !== "string" || !/^[a-f0-9]{24}$/i.test(clientId)) return NextResponse.json({ error: "Choisissez le dossier client." }, { status: 400 });
  if (operateur !== "WAVE" && operateur !== "ORANGE_MONEY") return NextResponse.json({ error: "Opérateur inconnu : Wave ou Orange Money." }, { status: 400 });
  if (!Array.isArray(transactions) || transactions.length === 0 || transactions.length > MAX_TRANSACTIONS) {
    return NextResponse.json({ error: `Entre 1 et ${MAX_TRANSACTIONS} transactions par import.` }, { status: 400 });
  }
  const invalides = transactions.map((t, i) => (transactionValide(t) ? null : i + 1)).filter((n): n is number => n !== null);
  if (invalides.length) return NextResponse.json({ error: "Transactions illisibles : aucun import effectué.", lignes: invalides.slice(0, 50) }, { status: 400 });

  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId } });
  if (!client) return NextResponse.json({ error: "Dossier client introuvable." }, { status: 404 });

  const op = operateur as Operateur;
  const operatorLabel = LIBELLE_OPERATEUR[op];
  const liste = transactions as TransactionMM[];

  // Doublons dans le fichier lui-même, puis déjà en base.
  const vues = new Set<string>();
  const uniques = liste.filter((t) => (vues.has(t.reference) ? false : (vues.add(t.reference), true)));
  const existantes = await prisma.mobileMoneyTransaction.findMany({
    where: { cabinetId: session.cabinetId, operator: operatorLabel, reference: { in: uniques.map((t) => t.reference) } },
    select: { reference: true },
  });
  const dejaImportees = new Set(existantes.map((e: { reference: string }) => e.reference));
  const nouvelles = uniques.filter((t) => !dejaImportees.has(t.reference));

  // Périodes verrouillées : on refuse tout plutôt que d'importer à moitié.
  const periodes = [...new Set(nouvelles.map((t) => t.date.slice(0, 7)))];
  for (const p of periodes) {
    const etat = await ensureAccountingPeriodOpen(client.id, p);
    if (!etat.open) return NextResponse.json({ error: `Période ${p} verrouillée : aucun import effectué.` }, { status: 409 });
  }

  if (nouvelles.length === 0) {
    return NextResponse.json({ importees: 0, doublons: liste.length, ecritures: 0, piecesAReclamer: 0 });
  }

  // Ce que le cabinet a déjà validé sur ce dossier impute directement les libellés connus.
  const memoires = await memoiresDuDossier(session.cabinetId!, client.id);
  const ecritures = nouvelles.flatMap((t) => proposerEcritures(t, op).map((e) => {
    if (e.reference.endsWith("-frais")) return { e: { ...e, memoire: false }, t };
    const sens = t.sens === "IN" ? "entree" : "sortie";
    return { e: appliquerMemoire(e, sens, memoires.get(`${sens}|${cleLibelle(e.libelle)}`)), t };
  }));
  const businessName = client.companyName || "Commerçant";

  await prisma.mobileMoneyTransaction.createMany({
    data: nouvelles.map((t) => ({
      cabinetId: session.cabinetId,
      operator: operatorLabel,
      reference: t.reference,
      senderName: t.contrepartie.split(" · ")[0] || null,
      senderPhone: t.contrepartie.split(" · ")[1] || "",
      amount: t.montant,
      type: t.sens,
      status: "PENDING",
      transactionDate: new Date(`${t.date}T12:00:00Z`),
      clientId: client.id,
    })),
  });

  await prisma.tpeJournal.createMany({
    data: ecritures.map(({ e, t }) => ({
      cabinetId: session.cabinetId,
      periode: e.date.slice(0, 7),
      businessName,
      date: e.date,
      libelle: e.libelle,
      entree: e.montant,
      sortie: e.montant,
      source: "MOBILE_MONEY",
      rawContent: `${operatorLabel} ${t.reference} · ${t.sens === "IN" ? "entrée" : "sortie"} ${t.montant} XOF${t.frais ? ` · frais ${t.frais}` : ""}`,
      confidenceScore: e.indice,
      imputationNote: `${e.justification}${e.pieceAttendue ? " [PIÈCE À RÉCLAMER]" : ""}`,
      debitCompte: e.debit.numero,
      debitIntitule: e.debit.intitule,
      creditCompte: e.credit.numero,
      creditIntitule: e.credit.intitule,
      montant: e.montant,
      status: "PENDING",
      clientId: client.id,
    })),
  });

  const piecesAReclamer = ecritures.filter(({ e }) => e.pieceAttendue).length;
  const parMemoire = ecritures.filter(({ e }) => e.memoire).length;
  await AuditService.log({
    action: "IMPORT_RELEVE_MOBILE_MONEY",
    entity: "MobileMoneyTransaction",
    entityId: client.id,
    details: JSON.stringify({ operateur: operatorLabel, importees: nouvelles.length, doublons: liste.length - nouvelles.length, ecritures: ecritures.length, piecesAReclamer }),
  }).catch(() => undefined);

  return NextResponse.json({ importees: nouvelles.length, doublons: liste.length - nouvelles.length, ecritures: ecritures.length, piecesAReclamer, parMemoire });
}
