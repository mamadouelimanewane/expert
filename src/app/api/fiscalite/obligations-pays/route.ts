import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { obligationsPourPays } from "@/lib/ohada/obligations-fiscales";
import { getRegimeTVA } from "@/lib/ohada/tva-uemoa-multi-pays";
import { PAYS_OHADA } from "@/lib/plateforme/couverture";
import { erreurZod } from "@/lib/cac/serveur";

// Obligations fiscales et sociales d'un pays : référentiel intégré (avec texte de référence) et ajouts du cabinet.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const pays = (new URL(req.url).searchParams.get("pays") ?? "SN").toUpperCase();
  const ajouts = await prisma.obligationPays.findMany({ where: { cabinetId: session.cabinetId, pays }, orderBy: { jourEcheance: "asc" } });
  return NextResponse.json({ pays, listePays: PAYS_OHADA, integrees: obligationsPourPays(pays), tva: getRegimeTVA(pays) ?? null, ajouts });
}

const corps = z.object({ pays: z.string().regex(/^[A-Z]{2}$/), titre: z.string().trim().min(3).max(200), categorie: z.enum(["TVA", "IS", "SOCIAL", "BIC", "RAS", "AUTRE"]), periodicite: z.enum(["MENSUELLE", "TRIMESTRIELLE", "ANNUELLE"]), jourEcheance: z.number().int().min(1).max(31), moisEcheance: z.number().int().min(1).max(12).nullable().optional(), reference: z.string().trim().min(3).max(300) });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if (p.data.periodicite === "ANNUELLE" && !p.data.moisEcheance) return NextResponse.json({ error: "Indiquez le mois d'échéance d'une obligation annuelle." }, { status: 400 });
  const o = await prisma.obligationPays.create({ data: { ...p.data, moisEcheance: p.data.moisEcheance ?? null, cabinetId: session.cabinetId } });
  return NextResponse.json({ obligation: o }, { status: 201 });
}
