import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { creerFactureSysteme } from "@/lib/facturation/numerotation";
import { empreinteAcceptation } from "@/lib/propositions/empreinte";
import { premiereEcheance, ajouterMois, totauxProposition, type LigneProposition } from "@/lib/propositions/regles";

type Params = { params: Promise<{ token: string }> };
const TYPE_MISSION = { ACCOUNTING: "TENUE_COMPTABLE", AUDIT: "AUDIT", LEGAL: "AUTRE", ADVISORY: "CONSEIL" } as const;

async function trouver(token: string) {
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return null;
  const p = await prismaSystem.proposal.findFirst({ where: { tokenPublic: token, status: { in: ["SENT", "SIGNED", "EXPIRED"] } } });
  if (!p?.cabinetId || !p.clientId) return null;
  const [cabinet, client] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: p.cabinetId }, select: { nom: true, raisonSociale: true, adresse: true, ville: true, email: true, phone: true, numeroOrdre: true } }),
    prismaSystem.client.findFirst({ where: { id: p.clientId, cabinetId: p.cabinetId }, select: { companyName: true, firstName: true, lastName: true } }),
  ]);
  if (!cabinet || !client) return null;
  const expiree = p.status === "SENT" && p.envoyeeAt && p.validiteJours && Date.now() > p.envoyeeAt.getTime() + p.validiteJours * 86_400_000;
  return { p, cabinet, client, expiree: !!expiree || p.status === "EXPIRED" };
}

// Lecture publique de la proposition (lien personnel envoyé au client).
export async function GET(_req: Request, { params }: Params) {
  const { token } = await params;
  const r = await trouver(token);
  if (!r) return NextResponse.json({ error: "Proposition introuvable." }, { status: 404 });
  const lignes = (r.p.lignes ?? []) as LigneProposition[];
  return NextResponse.json({
    titre: r.p.title, lignes, conditions: r.p.conditions, revalorisationPct: r.p.revalorisationPct,
    totaux: totauxProposition(lignes), statut: r.p.status, expiree: r.expiree, accepteeAt: r.p.accepteeAt, signataire: r.p.signataire,
    validiteJusquau: r.p.envoyeeAt && r.p.validiteJours ? new Date(r.p.envoyeeAt.getTime() + r.p.validiteJours * 86_400_000) : null,
    cabinet: r.cabinet, client: r.client.companyName || [r.client.firstName, r.client.lastName].filter(Boolean).join(" "),
  });
}

// Acceptation : { signataire, accepte: true } → lettre de mission signée, mission, abonnements, facture des prestations ponctuelles.
export async function POST(req: Request, { params }: Params) {
  const { token } = await params;
  const r = await trouver(token);
  if (!r) return NextResponse.json({ error: "Proposition introuvable." }, { status: 404 });
  if (r.p.status === "SIGNED") return NextResponse.json({ error: "Proposition déjà acceptée." }, { status: 409 });
  if (r.expiree) return NextResponse.json({ error: "Cette proposition a expiré : demandez une nouvelle proposition au cabinet." }, { status: 410 });
  const b = await req.json().catch(() => null) as { signataire?: string; accepte?: boolean } | null;
  const signataire = (b?.signataire ?? "").trim().slice(0, 120);
  if (!b?.accepte || signataire.length < 3) return NextResponse.json({ error: "Indiquez vos nom et qualité, et cochez l'acceptation." }, { status: 400 });

  const { p } = r;
  const cabinetId = p.cabinetId!;
  const clientId = p.clientId!;
  const maintenant = new Date();
  const lignes = (p.lignes ?? []) as LigneProposition[];
  const hash = empreinteAcceptation({ id: p.id, titre: p.title, lignes, conditions: p.conditions, signataire, at: maintenant.toISOString() });

  // Verrou optimiste : un seul passage de SENT à SIGNED.
  const verrou = await prismaSystem.proposal.updateMany({ where: { id: p.id, status: "SENT" }, data: { status: "SIGNED", accepteeAt: maintenant, signataire, signatureHash: hash } });
  if (verrou.count !== 1) return NextResponse.json({ error: "Proposition déjà traitée." }, { status: 409 });

  const auteur = p.expertId ?? (await prismaSystem.user.findFirst({ where: { cabinetId, role: "ADMIN", isActive: true }, select: { id: true } }))?.id;
  if (!auteur) return NextResponse.json({ error: "Cabinet sans utilisateur actif." }, { status: 409 });
  const totaux = totauxProposition(lignes);
  const mission = await prismaSystem.mission.create({
    data: {
      cabinetId, clientId, title: p.title, description: lignes.map((l) => `• ${l.designation}`).join("\n"),
      type: TYPE_MISSION[p.type as keyof typeof TYPE_MISSION] ?? "AUTRE", status: "IN_PROGRESS", startDate: maintenant, fixedPrice: totaux.premiereAnneeHT, createdById: auteur, assignedToId: p.expertId ?? null,
    },
    select: { id: true },
  });
  const reference = `LM-${maintenant.getUTCFullYear()}-${p.id.slice(-6).toUpperCase()}`;
  const lettre = await prismaSystem.engagementLetter.create({
    data: {
      cabinetId, clientId, missionId: mission.id, createdById: auteur, reference, status: "SIGNEE", signedAt: maintenant, signatoryName: signataire, signatureHash: hash, fees: totaux.premiereAnneeHT,
      scope: `${p.title}\n\n${lignes.map((l) => `• ${l.designation} — ${l.montantHT.toLocaleString("fr-FR")} FCFA HT ${l.frequence === "PONCTUEL" ? "(une fois)" : l.frequence.toLowerCase()}`).join("\n")}${p.conditions ? `\n\nConditions : ${p.conditions}` : ""}\n\nAcceptée en ligne le ${maintenant.toISOString()} par ${signataire}.`,
    },
    select: { id: true },
  });

  const debut = premiereEcheance(maintenant);
  const recurrentes = lignes.filter((l) => l.frequence !== "PONCTUEL");
  if (recurrentes.length) {
    await prismaSystem.facturationRecurrente.createMany({
      data: recurrentes.map((l) => ({
        cabinetId, clientId, proposalId: p.id, missionId: mission.id, libelle: l.designation, montantHT: l.montantHT, tauxTVA: 18,
        frequence: l.frequence, prochaineDate: debut, revalorisationPct: p.revalorisationPct ?? null,
        dateAnniversaire: p.revalorisationPct ? ajouterMois(debut, 12) : null, actif: true, derniereFactureId: null,
      })),
    });
  }
  const ponctuelles = lignes.filter((l) => l.frequence === "PONCTUEL");
  if (ponctuelles.length) {
    const ht = ponctuelles.reduce((s, l) => s + l.montantHT, 0);
    await creerFactureSysteme({
      clientId, status: "DRAFT", issueDate: maintenant, dueDate: new Date(maintenant.getTime() + 15 * 86_400_000),
      subtotal: ht, taxRate: 18, taxAmount: Math.round(ht * 0.18), total: ht + Math.round(ht * 0.18), notes: `Proposition acceptée — ${p.title}`,
      lines: ponctuelles.map((l) => ({ designation: l.designation, quantity: 1, unitPrice: l.montantHT, amount: l.montantHT })),
    }, cabinetId);
  }
  await prismaSystem.proposal.update({ where: { id: p.id }, data: { missionId: mission.id, engagementLetterId: lettre.id } });
  await prismaSystem.auditLog.create({ data: { cabinetId, action: "SIGN", entity: "PROPOSAL", entityId: p.id, details: `Proposition acceptée en ligne par ${signataire} — lettre ${reference}, ${recurrentes.length} abonnement(s)` } }).catch(() => undefined);
  return NextResponse.json({ ok: true, reference, empreinte: hash });
}
