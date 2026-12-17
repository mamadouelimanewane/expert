import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

type Params = { params: Promise<{ id: string }> };

// Réception des comptages envoyés par les appareils (par lots, à la reprise du
// réseau). Chaque comptage porte un identifiant généré sur l'appareil : un lot
// renvoyé après une coupure n'est jamais compté deux fois.

const ETATS = ["BON", "USAGE", "HORS_SERVICE", "A_REBUTER"];

export async function POST(request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  const c = await prisma.campagneInventaire.findUnique({ where: { id }, select: { id: true, statut: true } });
  if (!c) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  if (c.statut === "CLOTUREE") return NextResponse.json({ error: "Campagne clôturée : plus de comptage possible." }, { status: 409 });

  const b = (await request.json().catch(() => null)) as { comptages?: unknown } | null;
  const lot = Array.isArray(b?.comptages) ? b!.comptages.slice(0, 500) : [];
  const valides = lot.flatMap((x) => {
    const o = x as Record<string, unknown>;
    const s = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
    const clientRef = s(o.clientRef, 64); const code = s(o.code, 120);
    const quantite = typeof o.quantite === "number" && Number.isFinite(o.quantite) && o.quantite >= 0 ? o.quantite : null;
    if (!clientRef || !code || quantite === null) return [];
    const quand = typeof o.compteLe === "string" && !Number.isNaN(Date.parse(o.compteLe)) ? new Date(o.compteLe) : new Date();
    return [{
      campagneId: c.id, clientRef, code, libelle: s(o.libelle), quantite, site: s(o.site, 120), emplacement: s(o.emplacement, 120),
      etat: ETATS.includes(String(o.etat)) ? String(o.etat) : "BON", equipe: o.equipe === "B" ? "B" : "A", commentaire: s(o.commentaire, 1000),
      photoDocumentId: typeof o.photoDocumentId === "string" && /^[a-f0-9]{24}$/i.test(o.photoDocumentId) ? o.photoDocumentId : null,
      compteur: session.name || "Collaborateur", compteurId: session.id, compteLe: quand > new Date() ? new Date() : quand,
    }];
  });
  if (!valides.length) return NextResponse.json({ recus: 0, ajoutes: 0, refs: [] });
  const existants = await prisma.comptageInventaire.findMany({ where: { campagneId: c.id, clientRef: { in: valides.map((v) => v.clientRef) } }, select: { clientRef: true } });
  const deja = new Set(existants.map((e: { clientRef: string }) => e.clientRef));
  const nouveaux = valides.filter((v) => !deja.has(v.clientRef));
  if (nouveaux.length) await prisma.comptageInventaire.createMany({ data: nouveaux });
  // Les références renvoyées permettent à l'appareil de vider sa file d'attente.
  return NextResponse.json({ recus: valides.length, ajoutes: nouveaux.length, refs: valides.map((v) => v.clientRef) });
}

export async function DELETE(request: Request, { params }: Params) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const ref = new URL(request.url).searchParams.get("comptage") ?? "";
  if (!/^[a-f0-9]{24}$/i.test(id) || !/^[a-f0-9]{24}$/i.test(ref)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const c = await prisma.campagneInventaire.findUnique({ where: { id }, select: { statut: true } });
  if (!c || c.statut === "CLOTUREE") return NextResponse.json({ error: "Campagne introuvable ou clôturée." }, { status: 409 });
  await prisma.comptageInventaire.deleteMany({ where: { id: ref, campagneId: id } });
  return NextResponse.json({ ok: true });
}
