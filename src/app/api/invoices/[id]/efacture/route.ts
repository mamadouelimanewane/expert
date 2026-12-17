import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { empreinte, transmettre, verifierMentions, versUbl, type FactureEfacture } from "@/lib/efacture/senegal";

type Params = { params: Promise<{ id: string }> };

async function construire(cabinetId: string, id: string) {
  const inv = await prismaSystem.invoice.findFirst({
    where: { id, cabinetId },
    include: { client: { select: { companyName: true, firstName: true, lastName: true, email: true, phone: true, address: true, city: true, country: true, rccm: true, ninea: true, subjectToTva: true } } },
  });
  if (!inv) return null;
  const cab = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true, ninea: true, rccm: true, adresse: true, ville: true, pays: true, phone: true, email: true } });
  const lignes = (Array.isArray(inv.lines) ? inv.lines : []) as { designation?: string; quantity?: number; unitPrice?: number }[];
  const facture: FactureEfacture = {
    numero: inv.invoiceNumber, dateEmission: inv.issueDate.toISOString().slice(0, 10), dateEcheance: inv.dueDate.toISOString().slice(0, 10),
    emetteur: { nom: cab?.raisonSociale || cab?.nom || "", ninea: cab?.ninea, rccm: cab?.rccm, adresse: cab?.adresse, ville: cab?.ville, pays: cab?.pays || "SN", email: cab?.email, telephone: cab?.phone },
    client: { nom: inv.client.companyName || [inv.client.firstName, inv.client.lastName].filter(Boolean).join(" "), ninea: inv.client.ninea, rccm: inv.client.rccm, adresse: inv.client.address, ville: inv.client.city, pays: inv.client.country || "SN", email: inv.client.email, telephone: inv.client.phone, assujettiTva: inv.client.subjectToTva },
    lignes: lignes.length
      ? lignes.map((l) => ({ designation: l.designation ?? "", quantite: Number(l.quantity) || 0, prixUnitaireHT: Number(l.unitPrice) || 0 }))
      : [{ designation: inv.notes || "Honoraires", quantite: 1, prixUnitaireHT: inv.subtotal }],
    tauxTva: inv.taxRate, notes: inv.notes,
  };
  return { inv, facture };
}

// GET : contrôle des mentions, et ?format=xml pour télécharger la facture UBL.
export async function GET(req: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await construire(session.cabinetId, id);
  if (!r) return NextResponse.json({ error: "Facture introuvable." }, { status: 404 });
  const xml = versUbl(r.facture);
  if (new URL(req.url).searchParams.get("format") === "xml") {
    return new NextResponse(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Content-Disposition": `attachment; filename="${r.inv.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, "_")}.xml"` } });
  }
  return NextResponse.json({ verification: verifierMentions(r.facture), empreinte: empreinte(xml), etat: r.inv.efacture ?? null, plateformeConfiguree: !!process.env.DGID_EFACTURE_URL });
}

// POST : scelle la facture (empreinte) et la transmet si la plateforme officielle est configurée.
export async function POST(_req: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await construire(session.cabinetId, id);
  if (!r) return NextResponse.json({ error: "Facture introuvable." }, { status: 404 });
  if (r.inv.status === "DRAFT" || r.inv.status === "CANCELLED") return NextResponse.json({ error: "Émettez d'abord la facture (statut Envoyée)." }, { status: 409 });
  const verification = verifierMentions(r.facture);
  if (!verification.conforme) return NextResponse.json({ error: "Mentions obligatoires manquantes.", verification }, { status: 422 });
  const xml = versUbl(r.facture);
  const hash = empreinte(xml);
  const ancien = (r.inv.efacture ?? null) as { empreinte?: string; transmission?: { statut: string } } | null;
  if (ancien?.transmission?.statut === "TRANSMISE" && ancien.empreinte !== hash) {
    return NextResponse.json({ error: "Facture déjà transmise : toute modification passe par un avoir." }, { status: 409 });
  }
  const transmission = ancien?.transmission?.statut === "TRANSMISE" ? ancien.transmission : await transmettre(xml, hash);
  const etat = { format: "UBL-2.1", empreinte: hash, scelleeAt: new Date().toISOString(), avertissements: verification.avertissements, transmission };
  await prismaSystem.invoice.update({ where: { id: r.inv.id }, data: { efacture: etat } });
  await prismaSystem.auditLog.create({ data: { cabinetId: session.cabinetId, userId: session.id, action: "UPDATE", entity: "INVOICE", entityId: r.inv.id, details: `Facture électronique scellée (${hash.slice(0, 12)}…) — ${transmission.statut}` } }).catch(() => undefined);
  return NextResponse.json({ etat });
}
