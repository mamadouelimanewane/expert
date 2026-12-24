import { NextResponse } from "next/server";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { isWhatsAppConfigured, sendWhatsAppMessage } from "@/lib/whatsapp";
import { urlPortailClient } from "@/lib/portail/lien";
import {
  MARQUE_PIECE_A_RECLAMER, lienWhatsApp, messageRelance, normaliserTelephoneSN, noteApresReception, regrouperParClient, type LigneEnAttente,
} from "@/lib/relances/pieces-manquantes";

// GET  : pièces à réclamer, regroupées par client, avec le message prêt.
// POST : { action: "envoyer", clientId }  → relance via WhatsApp Business (si configuré)
//        { action: "recue", ids: [...] }  → pièces reçues, la marque est levée.
// Un envoi part uniquement sur clic d'un collaborateur : aucune relance automatique
// n'est émise sans action humaine.

type Dossier = { clientId: string; nom: string; telephone: string | null; message: string; lienWhatsApp: string | null; pieces: ReturnType<typeof regrouperParClient> extends Map<string, infer P> ? P : never; total: number };

async function construireDossiers(cabinetId: string): Promise<Dossier[]> {
  const lignes = (await prisma.tpeJournal.findMany({
    where: { cabinetId, status: "PENDING", imputationNote: { contains: MARQUE_PIECE_A_RECLAMER } },
    select: { id: true, clientId: true, date: true, libelle: true, montant: true, imputationNote: true },
    orderBy: { date: "asc" },
    take: 5000,
  })) as LigneEnAttente[];
  const groupes = regrouperParClient(lignes);
  if (groupes.size === 0) return [];
  const [clients, cabinet] = await Promise.all([
    prisma.client.findMany({ where: { cabinetId, id: { in: [...groupes.keys()] } }, select: { id: true, companyName: true, firstName: true, lastName: true, phone: true, portalEnabled: true, portalToken: true } }),
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true } }),
  ]);
  const nomCabinet = cabinet?.raisonSociale || cabinet?.nom || "Votre cabinet comptable";
  return clients.map((c: { id: string; companyName: string | null; firstName: string | null; lastName: string | null; phone: string; portalEnabled: boolean; portalToken: string | null }) => {
    const pieces = groupes.get(c.id) ?? [];
    const nom = c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Madame, Monsieur";
    const telephone = normaliserTelephoneSN(c.phone);
    const message = messageRelance({ nomClient: nom, nomCabinet, pieces, lienDepot: c.portalEnabled && c.portalToken ? urlPortailClient(c.portalToken) : null });
    return { clientId: c.id, nom, telephone, message, lienWhatsApp: telephone ? lienWhatsApp(telephone, message) : null, pieces, total: pieces.reduce((s, p) => s + p.montant, 0) };
  }).sort((a: Dossier, b: Dossier) => b.total - a.total);
}

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const dossiers = await construireDossiers(session.cabinetId);
  return NextResponse.json({ whatsappApi: isWhatsAppConfigured(), dossiers });
}

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const cabinetId = session.cabinetId;
  if (!cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  if (body?.action === "recue") {
    const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string" && /^[a-f0-9]{24}$/i.test(x)).slice(0, 500) : [];
    if (!ids.length) return NextResponse.json({ error: "Aucune pièce sélectionnée." }, { status: 400 });
    const lignes = await prisma.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, id: { in: ids } }, select: { id: true, imputationNote: true } });
    const maintenant = new Date();
    await Promise.all(lignes.map((l: { id: string; imputationNote: string | null }) =>
      prisma.tpeJournal.update({ where: { id: l.id }, data: { imputationNote: noteApresReception(l.imputationNote, maintenant) } })));
    await AuditService.log({ action: "PIECES_RECUES", entity: "TpeJournal", details: JSON.stringify({ nb: lignes.length }) }).catch(() => undefined);
    return NextResponse.json({ marquees: lignes.length });
  }

  if (body?.action === "envoyer") {
    const clientId = typeof body.clientId === "string" ? body.clientId : "";
    const dossier = (await construireDossiers(cabinetId)).find((d) => d.clientId === clientId);
    if (!dossier) return NextResponse.json({ error: "Aucune pièce à réclamer pour ce client." }, { status: 404 });
    if (!dossier.telephone) return NextResponse.json({ error: "Numéro du client absent ou invalide : complétez sa fiche." }, { status: 422 });
    if (!isWhatsAppConfigured()) {
      return NextResponse.json({ error: "WhatsApp Business n'est pas configuré : utilisez le bouton « Ouvrir dans WhatsApp ».", lienWhatsApp: dossier.lienWhatsApp }, { status: 503 });
    }
    try {
      const { messageId } = await sendWhatsAppMessage(dossier.telephone, dossier.message);
      await AuditService.log({ action: "RELANCE_PIECES_WHATSAPP", entity: "Client", entityId: clientId, details: JSON.stringify({ pieces: dossier.pieces.length, messageId }) }).catch(() => undefined);
      return NextResponse.json({ envoye: true, messageId });
    } catch (e) {
      // Hors fenêtre de 24 h, Meta exige un modèle de message approuvé : on le dit clairement.
      return NextResponse.json({ error: e instanceof Error ? e.message : "Envoi impossible.", lienWhatsApp: dossier.lienWhatsApp }, { status: 502 });
    }
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}
