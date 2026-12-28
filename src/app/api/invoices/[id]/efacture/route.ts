import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { empreinte, transmettre, verifierMentions, versUbl, type FactureEfacture } from "@/lib/efacture/senegal";
import { certifierAvoirFne, certifierFne, verifierFne, versPayloadFne, type EtatFne, type FactureFne, type MoyenPaiementFne } from "@/lib/efacture/cote-ivoire";
import { configFne, connecteursCabinet } from "@/lib/connecteurs/cabinet";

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
  const pays = (cab?.pays || "SN").toUpperCase();
  const fne: FactureFne = {
    numero: inv.invoiceNumber,
    client: { nom: facture.client.nom, ncc: inv.client.ninea, email: inv.client.email, telephone: inv.client.phone, pays: inv.client.country || "CI" },
    lignes: facture.lignes.map((l) => ({ designation: l.designation, quantite: l.quantite, prixUnitaireHT: l.prixUnitaireHT })),
    tauxTva: inv.taxRate,
    message: inv.notes ? inv.notes.slice(0, 200) : null,
  };
  return { inv, facture, pays, fne };
}

type EtatStocke = { format?: string; empreinte?: string; transmission?: { statut: string }; fne?: EtatFne; avoir?: EtatFne };
const MOYENS: MoyenPaiementFne[] = ["cash", "card", "check", "mobile-money", "transfer", "deferred"];

// GET : contrôle des mentions, et ?format=xml pour télécharger la facture UBL.
export async function GET(req: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await construire(session.cabinetId, id);
  if (!r) return NextResponse.json({ error: "Facture introuvable." }, { status: 404 });
  if (r.pays === "CI") {
    const exo = new URL(req.url).searchParams.get("exoneration");
    const fne = { ...r.fne, exoneration: exo === "CONVENTIONNELLE" || exo === "LEGALE" ? exo : null } as FactureFne;
    const conf = (await connecteursCabinet(session.cabinetId)).fne;
    return NextResponse.json({ regime: "FNE", verification: verifierFne(fne), etat: r.inv.efacture ?? null, plateformeConfiguree: !!conf, mode: conf?.mode ?? null });
  }
  const xml = versUbl(r.facture);
  if (new URL(req.url).searchParams.get("format") === "xml") {
    return new NextResponse(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Content-Disposition": `attachment; filename="${r.inv.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, "_")}.xml"` } });
  }
  return NextResponse.json({ regime: "UBL", verification: verifierMentions(r.facture), empreinte: empreinte(xml), etat: r.inv.efacture ?? null, plateformeConfiguree: !!process.env.DGID_EFACTURE_URL });
}

// POST : scelle la facture (empreinte) et la transmet si la plateforme officielle est configurée.
export async function POST(req: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await construire(session.cabinetId, id);
  if (!r) return NextResponse.json({ error: "Facture introuvable." }, { status: 404 });
  if (r.pays === "CI") return certifierCoteIvoire(req, session, r);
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

// Côte d'Ivoire : certification FNE (une seule fois par facture) ou avoir sur facture certifiée.
async function certifierCoteIvoire(req: Request, session: { id: string; cabinetId?: string | null }, r: NonNullable<Awaited<ReturnType<typeof construire>>>) {
  const cabinetId = session.cabinetId!;
  const b = (await req.json().catch(() => ({}))) as { action?: string; exoneration?: string; moyenPaiement?: string };
  const ancien = (r.inv.efacture ?? null) as EtatStocke | null;
  const config = await configFne(cabinetId);

  if (b.action === "avoir") {
    if (ancien?.fne?.statut !== "CERTIFIEE" || !ancien.fne.invoiceId) return NextResponse.json({ error: "La facture n'a pas été certifiée par la DGI : pas d'avoir FNE possible." }, { status: 409 });
    if (ancien.avoir?.statut === "CERTIFIEE") return NextResponse.json({ error: "Un avoir a déjà été certifié pour cette facture." }, { status: 409 });
    const ids = ancien.fne.itemIds ?? [];
    const items = ids.map((id, i) => ({ id, quantity: r.fne.lignes[i]?.quantite ?? 1 }));
    const avoir = await certifierAvoirFne(config, ancien.fne.invoiceId, items);
    const etat = { ...ancien, avoir };
    await prismaSystem.invoice.update({ where: { id: r.inv.id }, data: { efacture: etat } });
    await prismaSystem.auditLog.create({ data: { cabinetId, userId: session.id, action: "UPDATE", entity: "INVOICE", entityId: r.inv.id, details: `Avoir FNE — ${avoir.statut}${avoir.reference ? ` (${avoir.reference})` : ""}` } }).catch(() => undefined);
    return NextResponse.json({ etat }, { status: avoir.statut === "CERTIFIEE" ? 200 : 502 });
  }

  if (r.inv.status === "DRAFT" || r.inv.status === "CANCELLED") return NextResponse.json({ error: "Émettez d'abord la facture (statut Envoyée)." }, { status: 409 });
  if (ancien?.fne?.statut === "CERTIFIEE") return NextResponse.json({ error: "Facture déjà certifiée par la DGI : toute correction passe par un avoir." }, { status: 409 });
  const fne: FactureFne = {
    ...r.fne,
    exoneration: b.exoneration === "CONVENTIONNELLE" || b.exoneration === "LEGALE" ? b.exoneration : null,
    moyenPaiement: MOYENS.includes(b.moyenPaiement as MoyenPaiementFne) ? (b.moyenPaiement as MoyenPaiementFne) : "transfer",
  };
  const verification = verifierFne(fne);
  if (!verification.conforme) return NextResponse.json({ error: "Informations obligatoires manquantes.", verification }, { status: 422 });
  if (!config) return NextResponse.json({ error: "Connexion FNE non configurée : renseignez l'adresse et la clé dans Paramètres › Facture électronique et paiements." }, { status: 409 });
  const resultat = await certifierFne(config, versPayloadFne(fne, config));
  const etat = { format: "FNE-CI", fne: resultat, avertissements: verification.avertissements };
  if (resultat.statut === "CERTIFIEE" || !ancien?.fne) await prismaSystem.invoice.update({ where: { id: r.inv.id }, data: { efacture: etat } });
  await prismaSystem.auditLog.create({ data: { cabinetId, userId: session.id, action: "UPDATE", entity: "INVOICE", entityId: r.inv.id, details: `Certification FNE — ${resultat.statut}${resultat.reference ? ` (${resultat.reference})` : ""}` } }).catch(() => undefined);
  return NextResponse.json({ etat }, { status: resultat.statut === "CERTIFIEE" ? 200 : 502 });
}
