import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { contenuSigne } from "@/lib/signature/serveur";

// Le signataire lit le document avant de signer (et après, pour le garder).
type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return NextResponse.json({ error: "Lien invalide." }, { status: 404 });
  const d = await prismaSystem.demandeSignature.findUnique({ where: { token }, select: { documentId: true, texte: true, cabinetId: true, statut: true } });
  if (!d || d.statut === "ANNULEE") return NextResponse.json({ error: "Document indisponible." }, { status: 404 });
  const c = await contenuSigne(d);
  if (!c) return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  const nom = c.nom.replace(/[^\w.\- ]+/g, "_");
  return new NextResponse(new Uint8Array(c.contenu), {
    headers: {
      "Content-Type": c.mimeType,
      "Content-Disposition": `inline; filename="${nom}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
