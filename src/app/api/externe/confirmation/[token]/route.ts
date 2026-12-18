import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { stockerPiece } from "@/lib/stockage-pieces";
import { empreinte } from "@/lib/signature/regles";
import { ipDe } from "@/lib/signature/serveur";
import { issueReponse, TYPES_CONFIRMATION, type TypeConfirmation } from "@/lib/audit/confirmations";

// Réponse du tiers circularisé (banque, client, fournisseur, avocat), sans
// compte : le jeton identifie la demande. La réponse est scellée par son
// empreinte et arrive directement au cabinet.

type Ctx = { params: Promise<{ token: string }> };
const TAILLE_MAX = 10 * 1024 * 1024;
const TYPES = /^(application\/pdf|image\/(jpeg|png|webp)|text\/csv|application\/vnd\.ms-excel|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet)$/;

async function trouver(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return prismaSystem.demandeConfirmation.findUnique({ where: { token } });
}

export async function GET(_req: Request, { params }: Ctx) {
  const { token } = await params;
  const d = await trouver(token);
  if (!d || d.statut === "ANNULEE" || d.statut === "A_ENVOYER") return NextResponse.json({ error: "Lien de confirmation invalide ou retiré." }, { status: 404 });
  const [cabinet, client] = await Promise.all([
    d.cabinetId ? prismaSystem.cabinet.findUnique({ where: { id: d.cabinetId }, select: { nom: true, raisonSociale: true } }) : null,
    prismaSystem.client.findFirst({ where: { id: d.clientId, cabinetId: d.cabinetId }, select: { companyName: true, firstName: true, lastName: true } }),
  ]);
  const t = TYPES_CONFIRMATION[d.type as TypeConfirmation] ?? TYPES_CONFIRMATION.AUTRE;
  return NextResponse.json({
    cabinet: cabinet?.raisonSociale || cabinet?.nom || "Cabinet",
    entite: client?.companyName || [client?.firstName, client?.lastName].filter(Boolean).join(" ") || "Entité auditée",
    tiers: d.tiersNom, type: t.libelle, objet: t.objet, dateArrete: d.dateArrete, soldeAttendu: d.soldeAttendu, message: d.message,
    repondue: d.statut === "CONFIRMEE" || d.statut === "ECART", reponseAt: d.reponseAt,
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { token } = await params;
  const d = await trouver(token);
  if (!d || d.statut !== "ENVOYEE") return NextResponse.json({ error: d && (d.statut === "CONFIRMEE" || d.statut === "ECART") ? "Vous avez déjà répondu à cette demande." : "Lien de confirmation invalide." }, { status: 409 });
  if (Number(req.headers.get("content-length")) > TAILLE_MAX * 2) return NextResponse.json({ error: "Envoi trop volumineux." }, { status: 413 });
  const form = await req.formData();
  const accord = form.get("accord") === "oui";
  const montantBrut = String(form.get("solde") ?? "").replace(/\s/g, "").replace(",", ".");
  const soldeConfirme = montantBrut === "" ? (accord ? d.soldeAttendu : null) : Number(montantBrut);
  if (soldeConfirme !== null && !Number.isFinite(soldeConfirme)) return NextResponse.json({ error: "Montant illisible." }, { status: 400 });
  const nom = String(form.get("nom") ?? "").trim().slice(0, 120);
  const fonction = String(form.get("fonction") ?? "").trim().slice(0, 120);
  const commentaire = String(form.get("commentaire") ?? "").trim().slice(0, 4000);
  if (nom.length < 3) return NextResponse.json({ error: "Indiquez votre nom." }, { status: 400 });
  if (!accord && soldeConfirme === null && !commentaire) return NextResponse.json({ error: "Indiquez le solde que vous constatez ou expliquez l'écart." }, { status: 400 });

  let documentId: string | null = null;
  const fichier = form.get("fichier");
  if (fichier instanceof File && fichier.size > 0) {
    if (fichier.size > TAILLE_MAX) return NextResponse.json({ error: "Fichier trop volumineux (10 Mo maximum)." }, { status: 400 });
    if (!TYPES.test(fichier.type)) return NextResponse.json({ error: "Format non accepté (PDF, image, Excel, CSV)." }, { status: 400 });
    const uploader = await prismaSystem.user.findFirst({ where: { cabinetId: d.cabinetId, role: "ADMIN", isActive: true }, select: { id: true } })
      ?? await prismaSystem.user.findFirst({ where: { cabinetId: d.cabinetId, isActive: true }, select: { id: true } });
    if (uploader) {
      const contenu = Buffer.from(await fichier.arrayBuffer());
      const nomFichier = `${Date.now()}-confirmation-${(fichier.name || "reponse").replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 120)}`;
      const s = await stockerPiece(contenu, nomFichier, fichier.type, { originalName: fichier.name, clientId: d.clientId, cabinetId: d.cabinetId, source: "CONFIRMATION_EXTERNE" });
      const doc = await prismaSystem.document.create({
        data: { cabinetId: d.cabinetId, clientId: d.clientId, fileName: nomFichier, originalName: `Confirmation ${d.tiersNom} — ${fichier.name}`.slice(0, 200), fileSize: fichier.size, mimeType: fichier.type,
          storageKey: s.support === "gridfs" ? s.cle : null, fileUrl: "", type: "AUTRE", status: "UPLOADED", uploadedById: uploader.id },
      });
      documentId = doc.id;
    }
  }
  const statut = issueReponse(d.soldeAttendu, soldeConfirme, !accord);
  const reponseAt = new Date();
  const ip = ipDe(req);
  const sceau = empreinte(JSON.stringify({ id: d.id, accord, soldeConfirme, commentaire, nom, fonction, documentId, reponseAt: reponseAt.toISOString(), ip }));
  const r = await prismaSystem.demandeConfirmation.updateMany({
    where: { id: d.id, statut: "ENVOYEE" },
    data: { statut, soldeConfirme, commentaire: commentaire || null, reponseNom: nom, reponseFonction: fonction || null, reponseIp: ip, reponseAt, documentId, empreinteReponse: sceau },
  });
  if (r.count !== 1) return NextResponse.json({ error: "Réponse déjà enregistrée." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
