import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { creneauValide } from "@/lib/secretariat/rdv";
import { creneauxDuCabinet, reglageRdv } from "@/lib/secretariat/rdv-serveur";

// Prise de rendez-vous par le client depuis son portail : créneaux libres, réservation, rendez-vous à venir.

export async function GET(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const reglage = await reglageRdv(owner.cabinetId);
    const aVenir = await prismaSystem.meeting.findMany({ where: { cabinetId: owner.cabinetId, clientId: owner.id, status: "PLANIFIE", startTime: { gte: new Date() } }, orderBy: { startTime: "asc" }, take: 10, select: { id: true, title: true, startTime: true, endTime: true, location: true, objetRdv: true } });
    if (!reglage.actif || !reglage.organisateurId) return NextResponse.json({ actif: false, aVenir });
    const creneaux = await creneauxDuCabinet(owner.cabinetId, reglage);
    return NextResponse.json({ actif: true, dureeMinutes: reglage.dureeMinutes, lieu: reglage.lieu, objets: reglage.objets, creneaux, aVenir });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}

const corps = z.object({ debut: z.string().datetime(), objet: z.string().max(30), precision: z.string().trim().max(1000).optional() });

export async function POST(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const p = corps.safeParse(await req.json().catch(() => null));
    if (!p.success) return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
    const reglage = await reglageRdv(owner.cabinetId);
    if (!reglage.actif || !reglage.organisateurId) return NextResponse.json({ error: "La prise de rendez-vous en ligne n'est pas ouverte." }, { status: 403 });
    const objet = reglage.objets.find((o) => o.cle === p.data.objet);
    if (!objet) return NextResponse.json({ error: "Objet du rendez-vous inconnu." }, { status: 400 });
    // Deux rendez-vous en ligne à venir au plus par client, pour éviter les réservations en rafale.
    const dejaPris = await prismaSystem.meeting.count({ where: { cabinetId: owner.cabinetId, clientId: owner.id, origine: "PORTAIL", status: "PLANIFIE", startTime: { gte: new Date() } } });
    if (dejaPris >= 2) return NextResponse.json({ error: "Vous avez déjà des rendez-vous à venir : contactez le cabinet pour en ajouter." }, { status: 409 });
    const libres = await creneauxDuCabinet(owner.cabinetId, reglage);
    if (!creneauValide(p.data.debut, libres)) return NextResponse.json({ error: "Ce créneau vient d'être pris : choisissez-en un autre." }, { status: 409 });
    const client = await prismaSystem.client.findFirst({ where: { id: owner.id, cabinetId: owner.cabinetId }, select: { companyName: true, firstName: true, lastName: true } });
    const nom = client?.companyName || [client?.firstName, client?.lastName].filter(Boolean).join(" ") || "Client";
    const debut = new Date(p.data.debut);
    const m = await prismaSystem.meeting.create({ data: {
      cabinetId: owner.cabinetId, title: `${objet.libelle} — ${nom}`, description: p.data.precision || null, type: "PRESENTIEL", status: "PLANIFIE",
      startTime: debut, endTime: new Date(debut.getTime() + reglage.dureeMinutes * 60_000), location: reglage.lieu || null,
      clientId: owner.id, organizerId: reglage.organisateurId, origine: "PORTAIL", objetRdv: objet.cle,
      notes: objet.documents.length ? `Documents demandés au client : ${objet.documents.join(", ")}` : null,
    }, select: { id: true, startTime: true, endTime: true } });
    await prismaSystem.notification.create({ data: { cabinetId: owner.cabinetId, userId: reglage.organisateurId, title: "Rendez-vous pris en ligne", message: `${nom} : ${objet.libelle}, le ${debut.toLocaleDateString("fr-FR", { timeZone: "UTC" })} à ${debut.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}`, type: "INFO", lien: "/secretariat/rendez-vous" } }).catch(() => {});
    return NextResponse.json({ ok: true, rendezVous: m, documents: objet.documents }, { status: 201 });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}
