import { NextRequest, NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { stockerPiece } from "@/lib/stockage-pieces";
import { controlerReponse } from "@/lib/demandes/modeles";

// Demandes du cabinet, côté client : la liste et la réponse (texte et fichiers).
// Chaque réponse passe un contrôle automatique ; un collaborateur valide ensuite.

const TAILLE_MAX = 15 * 1024 * 1024;
const TYPES = /^(application\/pdf|image\/(jpeg|png|webp)|text\/csv|application\/vnd\.ms-excel|application\/vnd\.openxmlformats-officedocument\.(spreadsheetml\.sheet|wordprocessingml\.document)|application\/vnd\.oasis\.opendocument\.spreadsheet)$/;
const VISIBLES = ["ENVOYEE", "A_REVOIR", "REPONSE_RECUE", "TRAITEE"];

export async function GET(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const demandes = await prismaSystem.clientRequest.findMany({
      where: { cabinetId: owner.cabinetId, clientId: owner.id, statut: { in: VISIBLES } },
      select: { id: true, titre: true, details: true, categorie: true, statut: true, echeance: true, reponseClient: true, motifRejet: true, documentIds: true, traiteeAt: true },
      orderBy: [{ echeance: "asc" }, { createdAt: "asc" }],
      take: 300,
    });
    return NextResponse.json({ demandes: demandes.map((d) => ({ ...d, nbFichiers: d.documentIds.length, documentIds: undefined })) });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}

export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length")) > TAILLE_MAX * 3) return NextResponse.json({ error: "Envoi trop volumineux." }, { status: 413 });
  try {
    const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
      const cabinetId: string = owner.cabinetId;
      const clientId: string = owner.id;
      const form = await req.formData();
      const demandeId = String(form.get("demandeId") ?? "");
      if (!/^[a-f0-9]{24}$/i.test(demandeId)) return NextResponse.json({ error: "Demande inconnue." }, { status: 400 });
      const demande = await prismaSystem.clientRequest.findFirst({ where: { id: demandeId, cabinetId, clientId, statut: { in: ["ENVOYEE", "A_REVOIR", "REPONSE_RECUE"] } } });
      if (!demande) return NextResponse.json({ error: "Cette demande n'attend plus de réponse." }, { status: 404 });
      const texte = String(form.get("texte") ?? "").trim().slice(0, 4000);
      const fichiers = form.getAll("fichiers").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 5);
      for (const f of fichiers) {
        if (f.size > TAILLE_MAX) return NextResponse.json({ error: `« ${f.name} » dépasse 15 Mo.` }, { status: 400 });
        if (!TYPES.test(f.type)) return NextResponse.json({ error: `« ${f.name} » : format non accepté (PDF, photo, Excel, CSV, Word).` }, { status: 400 });
      }
      if (!texte && !fichiers.length) return NextResponse.json({ error: "Écrivez une réponse ou joignez un fichier." }, { status: 400 });

      const admin = await prismaSystem.user.findFirst({ where: { cabinetId, role: "ADMIN", isActive: true }, select: { id: true } })
        ?? await prismaSystem.user.findFirst({ where: { cabinetId, isActive: true }, select: { id: true } });
      if (!admin) return NextResponse.json({ error: "Cabinet sans utilisateur actif." }, { status: 409 });

      const nouveaux: string[] = [];
      for (const f of fichiers) {
        const contenu = Buffer.from(await f.arrayBuffer());
        const nom = (f.name || "document").slice(0, 200);
        const fileName = `${Date.now()}-demande-${nom.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
        const stockage = await stockerPiece(contenu, fileName, f.type, { originalName: nom, clientId, cabinetId, source: "DEMANDE_CLIENT" });
        const doc = await prismaSystem.document.create({
          data: {
            cabinetId, clientId, fileName, originalName: nom, fileSize: f.size, mimeType: f.type,
            storageKey: stockage.support === "gridfs" ? stockage.cle : null, fileUrl: "",
            type: /releve/i.test(nom) ? "RELEVE_BANCAIRE" : "AUTRE", status: "UPLOADED", uploadedById: admin.id,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ocrData: { source: "DEMANDE_CLIENT", demandeId } as any,
          },
          select: { id: true },
        });
        await prismaSystem.document.update({ where: { id: doc.id }, data: { fileUrl: `/api/documents/${doc.id}/fichier` } });
        nouveaux.push(doc.id);
      }

      const spec = ((demande.controle ?? {}) as { spec?: { attendu?: "document" | "texte"; formats?: string[]; mots?: string[] } }).spec ?? { attendu: "document" as const };
      const controle = controlerReponse({ attendu: spec.attendu ?? "document", formats: spec.formats, mots: spec.mots }, { texte, fichiers: fichiers.map((f) => ({ nom: f.name, mimeType: f.type, taille: f.size })) });
      await prismaSystem.clientRequest.update({
        where: { id: demande.id },
        data: {
          statut: controle.conforme ? "REPONSE_RECUE" : "A_REVOIR",
          reponseClient: texte || demande.reponseClient,
          documentIds: [...demande.documentIds, ...nouveaux],
          motifRejet: controle.conforme ? null : controle.alertes.join(" "),
          controle: { spec, dernier: controle },
        },
      });
      return NextResponse.json({ ok: true, conforme: controle.conforme, alertes: controle.alertes });
    });
    return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
  } catch (e) {
    console.error("Réponse demande portail:", e);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
