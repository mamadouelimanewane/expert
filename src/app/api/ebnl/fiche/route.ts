import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { controleFiscal, SOURCES, type FicheFiscale } from "@/lib/ebnl/fiscalite-sn";

const STATUTS = ["ASSOCIATION_DECLAREE", "ONG_AGREEE", "RUP", "FONDATION_RUP", "AUTRE"];
const date = (v: unknown) => (typeof v === "string" && v ? new Date(v) : null);

// Fiche fiscale d'une association / ONG et contrôle des règles sénégalaises.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const fiche = await prisma.ficheEbnl.findFirst({ where: { clientId } });
  const f: FicheFiscale = fiche ?? { statut: "ASSOCIATION_DECLAREE" };
  return NextResponse.json({ fiche, controle: controleFiscal(f), sources: SOURCES });
}

export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clientId = String(b.clientId ?? "");
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const data = {
    statut: STATUTS.includes(String(b.statut)) ? String(b.statut) : "ASSOCIATION_DECLAREE",
    dateDeclaration: date(b.dateDeclaration), dateAgrement: date(b.dateAgrement), numeroAgrement: typeof b.numeroAgrement === "string" ? b.numeroAgrement.slice(0, 80) : null,
    arreteDons: b.arreteDons === true, programmeDebut: date(b.programmeDebut), programmeFin: date(b.programmeFin), activitesLucratives: b.activitesLucratives === true,
  };
  const existant = await prisma.ficheEbnl.findFirst({ where: { clientId }, select: { id: true } });
  const fiche = existant ? await prisma.ficheEbnl.update({ where: { id: existant.id }, data }) : await prisma.ficheEbnl.create({ data: { ...data, clientId, cabinetId: session.cabinetId } });
  return NextResponse.json({ fiche, controle: controleFiscal(fiche) });
}
