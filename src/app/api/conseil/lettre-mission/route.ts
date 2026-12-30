import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { erreurZod } from "@/lib/cac/serveur";
import { clientDuCabinet } from "@/lib/financement/serveur";

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), texte: z.string().trim().min(50).max(60000), honorairesHT: z.number().min(0).max(1e12).nullable() });

// POST : enregistre la lettre de mission de conseil en brouillon, dans les lettres de mission du cabinet (signature ensuite).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if (!(await clientDuCabinet(session.cabinetId, p.data.clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (/\[\[[^\]]+\]\]/.test(p.data.texte)) return NextResponse.json({ error: "Complétez les mentions entre [[ ]] avant d'enregistrer la lettre." }, { status: 400 });
  const annee = new Date().getFullYear();
  const derniere = await prisma.engagementLetter.findFirst({ where: { cabinetId: session.cabinetId, reference: { startsWith: `LM-${annee}-` } }, orderBy: { reference: "desc" }, select: { reference: true } });
  const base = Number(derniere?.reference.split("-").pop()) || 0;
  for (let t = 0; t < 5; t++) {
    try {
      const l = await prisma.engagementLetter.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, reference: `LM-${annee}-${String(base + 1 + t).padStart(3, "0")}`, scope: p.data.texte, fees: p.data.honorairesHT, status: "BROUILLON", createdById: session.id } });
      return NextResponse.json({ id: l.id, reference: l.reference }, { status: 201 });
    } catch (e) { if ((e as { code?: string })?.code !== "P2002") throw e; }
  }
  return NextResponse.json({ error: "Référence de lettre indisponible, réessayez." }, { status: 409 });
}
