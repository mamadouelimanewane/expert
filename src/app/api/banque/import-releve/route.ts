import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { ensureAccountingPeriodOpen } from "@/lib/accounting-period-lock";
import { appliquerMemoire, cleLibelle } from "@/lib/imputation/memoire";
import { memoiresDuDossier } from "@/lib/imputation/serveur";
import { compteBanqueParDefaut, empreintesLignes, proposerEcritureBancaire, type LigneBanque } from "@/lib/banque/releve-bancaire";

// Import d'un relevé bancaire d'un dossier (lu dans le navigateur, MT940 ou
// CSV/Excel). Dédoublonnage par empreinte de ligne, refus total si une
// période est verrouillée, écritures en attente de validation.

const MAX = 5000;

function ligneValide(x: unknown): x is LigneBanque {
  if (!x || typeof x !== "object") return false;
  const l = x as Record<string, unknown>;
  return typeof l.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(l.date)
    && typeof l.libelle === "string" && l.libelle.length <= 300
    && typeof l.reference === "string" && l.reference.length <= 100
    && (l.sens === "IN" || l.sens === "OUT")
    && typeof l.montant === "number" && Number.isFinite(l.montant) && l.montant > 0 && l.montant < 1e12;
}

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  const { clientId, banque, compte, lignes } = body;
  if (typeof clientId !== "string" || !/^[a-f0-9]{24}$/i.test(clientId)) return NextResponse.json({ error: "Choisissez le dossier client." }, { status: 400 });
  const nomBanque = typeof banque === "string" && banque.trim() ? banque.trim().slice(0, 60) : "";
  if (!nomBanque) return NextResponse.json({ error: "Indiquez la banque." }, { status: 400 });
  const numero = typeof compte === "string" && /^52\d{2,6}$/.test(compte.trim()) ? compte.trim() : "521100";
  if (!Array.isArray(lignes) || lignes.length === 0 || lignes.length > MAX) return NextResponse.json({ error: `Entre 1 et ${MAX} lignes par import.` }, { status: 400 });
  const invalides = lignes.map((l, i) => (ligneValide(l) ? null : i + 1)).filter((n): n is number => n !== null);
  if (invalides.length) return NextResponse.json({ error: "Lignes illisibles : aucun import effectué.", lignes: invalides.slice(0, 50) }, { status: 400 });

  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId } });
  if (!client) return NextResponse.json({ error: "Dossier client introuvable." }, { status: 404 });

  const liste = lignes as LigneBanque[];
  const empreintes = empreintesLignes(liste);
  const existantes = await prisma.ligneReleveBancaire.findMany({
    where: { cabinetId: session.cabinetId, clientId, empreinte: { in: empreintes } },
    select: { empreinte: true },
  });
  const deja = new Set(existantes.map((e) => e.empreinte));
  const nouvelles = liste.map((l, i) => ({ l, e: empreintes[i] })).filter((x) => !deja.has(x.e));

  for (const p of [...new Set(nouvelles.map((x) => x.l.date.slice(0, 7)))]) {
    const etat = await ensureAccountingPeriodOpen(client.id, p);
    if (!etat.open) return NextResponse.json({ error: `Période ${p} verrouillée : aucun import effectué.` }, { status: 409 });
  }
  if (!nouvelles.length) return NextResponse.json({ importees: 0, doublons: liste.length, ecritures: 0, piecesAReclamer: 0, parMemoire: 0 });

  const compteBanque = { ...compteBanqueParDefaut(nomBanque), numero };
  const memoires = await memoiresDuDossier(session.cabinetId!, client.id);
  const ecritures = nouvelles.map(({ l }) => {
    const sens = l.sens === "IN" ? "entree" : "sortie";
    return { l, e: appliquerMemoire(proposerEcritureBancaire(l, compteBanque), sens, memoires.get(`${sens}|${cleLibelle(l.libelle)}`)) };
  });

  await prisma.ligneReleveBancaire.createMany({
    data: nouvelles.map(({ l, e }) => ({
      cabinetId: session.cabinetId, clientId: client.id, compteBanque: numero, banque: nomBanque, empreinte: e,
      date: new Date(`${l.date}T12:00:00Z`), libelle: l.libelle, montant: l.montant, sens: l.sens,
    })),
  });
  await prisma.tpeJournal.createMany({
    data: ecritures.map(({ l, e }) => ({
      cabinetId: session.cabinetId,
      periode: e.date.slice(0, 7),
      businessName: client.companyName || "Client",
      date: e.date,
      libelle: e.libelle,
      // Même convention que les autres imports : montant au débit et au crédit (écriture équilibrée).
      entree: e.montant,
      sortie: e.montant,
      source: "RELEVE_BANCAIRE",
      rawContent: `${nomBanque} ${l.reference || ""} · ${l.sens === "IN" ? "crédit" : "débit"} ${l.montant} XOF`.trim(),
      confidenceScore: e.indice,
      imputationNote: `${e.justification}${e.pieceAttendue ? " [PIÈCE À RÉCLAMER]" : ""}`,
      debitCompte: e.debit.numero, debitIntitule: e.debit.intitule,
      creditCompte: e.credit.numero, creditIntitule: e.credit.intitule,
      montant: e.montant,
      status: "PENDING",
      clientId: client.id,
    })),
  });
  const parMemoire = ecritures.filter((x) => x.e.memoire).length;
  const piecesAReclamer = ecritures.filter((x) => x.e.pieceAttendue).length;
  await AuditService.log({ action: "IMPORT_RELEVE_BANCAIRE", entity: "CLIENT", entityId: client.id, details: `Relevé ${nomBanque} : ${nouvelles.length} ligne(s) importée(s), ${liste.length - nouvelles.length} doublon(s), ${parMemoire} imputée(s) par la mémoire du cabinet` });
  return NextResponse.json({ importees: nouvelles.length, doublons: liste.length - nouvelles.length, ecritures: ecritures.length, piecesAReclamer, parMemoire });
}
