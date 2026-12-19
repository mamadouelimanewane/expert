import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { normaliserDateISO } from "@/lib/validation";
import { notesAnnexes, NOTES_SYCEBNL } from "@/lib/ebnl/notes";
import type { LigneBudget } from "@/lib/ebnl/regles";

// Notes annexes SYCEBNL d'une association pour un exercice : notes chiffrées et notes rédigées.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const annee = Number(u.searchParams.get("annee")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [ecritures, textes, projets] = await Promise.all([
    prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, clientId, status: { not: "REJECTED" } }, select: { date: true, libelle: true, debitCompte: true, creditCompte: true, montant: true, projetId: true }, take: 100000 }),
    prisma.noteAnnexeEbnl.findMany({ where: { clientId, exercice: annee } }),
    prisma.projetFinance.findMany({ where: { clientId }, select: { id: true, code: true, intitule: true, lignes: true } }),
  ]);
  const e = ecritures.map((x) => ({ ...x, date: normaliserDateISO(x.date) ?? x.date }));
  // Note 35 : un projet par ligne, budget du projet contre dépenses de l'exercice (engagements saisis sur le budget).
  const budget = projets.map((p) => {
    const lignes = (p.lignes as (LigneBudget & { engage?: number })[]) ?? [];
    const decaissement = e.filter((x) => x.projetId === p.id && x.date.startsWith(String(annee)) && /^[26]/.test(x.debitCompte)).reduce((t, x) => t + x.montant, 0);
    return { code: p.code, libelle: p.intitule, budget: lignes.reduce((t, l) => t + l.montant, 0), decaissement: Math.round(decaissement), engagement: Math.round(lignes.reduce((t, l) => t + (l.engage ?? 0), 0)) };
  });
  return NextResponse.json({ annee, notes: notesAnnexes(e, annee, Object.fromEntries(textes.map((t) => [t.numero, t.texte])), budget) });
}

const schema = z.object({ clientId: z.string().min(1), annee: z.number().int().min(2000).max(2100), numero: z.string().refine((n) => NOTES_SYCEBNL.some((d) => d.numero === n && d.type === "TEXTE"), "Cette note n'est pas une note rédigée."), texte: z.string().max(8000) });

export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, annee, numero, texte } = p.data;
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const existante = await prisma.noteAnnexeEbnl.findFirst({ where: { clientId, exercice: annee, numero }, select: { id: true } });
  if (existante) await prisma.noteAnnexeEbnl.update({ where: { id: existante.id }, data: { texte } });
  else await prisma.noteAnnexeEbnl.create({ data: { clientId, exercice: annee, numero, texte, cabinetId: session.cabinetId } });
  return NextResponse.json({ ok: true });
}
