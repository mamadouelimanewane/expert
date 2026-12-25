import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { rateLimitMemoire } from "@/lib/rate-limit";
import { empreintesLignes, type LigneBanque } from "@/lib/banque/releve-bancaire";
import { normaliserOperations, secretValide } from "@/lib/banque/connexion";
import { proposerRapprochements } from "@/lib/compta/rapprochement";

// Réception des opérations d'un compte connecté (agrégateur, banque, opérateur de monnaie électronique).
// Authentification : « Authorization: Bearer <secret> » propre à la connexion. Corps : { operations: [{ date, libelle, montant, sens?, reference? }] }.
// Les opérations rejoignent les relevés du dossier (sans doublon) puis sont rapprochées automatiquement du journal.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Connexion inconnue." }, { status: 404 });
  if (!rateLimitMemoire(`banque:${id}`, 60, 60_000).success) return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
  const c = await prismaSystem.connexionBancaire.findUnique({ where: { id } });
  const secret = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "") || null;
  if (!c || !c.actif || !secretValide(secret, c.secretHash)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const corps = await req.json().catch(() => null) as { operations?: unknown } | null;
  const { operations, rejets } = normaliserOperations(corps?.operations);
  if (!operations.length) return NextResponse.json({ recues: 0, rejets }, { status: rejets ? 400 : 200 });
  const lignes: LigneBanque[] = operations.map((o) => ({ date: o.date, libelle: o.libelle, montant: o.montant, sens: o.sens, reference: o.reference ?? "" }));
  const empreintes = empreintesLignes(lignes);
  const deja = new Set((await prismaSystem.ligneReleveBancaire.findMany({ where: { cabinetId: c.cabinetId, clientId: c.clientId, empreinte: { in: empreintes } }, select: { empreinte: true } })).map((e) => e.empreinte));
  const nouvelles = lignes.map((l, i) => ({ l, e: empreintes[i] })).filter((x) => !deja.has(x.e));
  if (nouvelles.length) await prismaSystem.ligneReleveBancaire.createMany({ data: nouvelles.map(({ l, e }) => ({ cabinetId: c.cabinetId, clientId: c.clientId, compteBanque: c.compteBanque, banque: c.banque, empreinte: e, date: new Date(`${l.date}T12:00:00Z`), libelle: l.libelle, montant: l.montant, sens: l.sens })) });
  // Rapprochement automatique des mois touchés.
  let rapprochees = 0;
  for (const mois of [...new Set(nouvelles.map((x) => x.l.date.slice(0, 7)))]) {
    const debut = new Date(`${mois}-01T00:00:00Z`), fin = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 1));
    const [releves, journal, liens] = await Promise.all([
      prismaSystem.ligneReleveBancaire.findMany({ where: { cabinetId: c.cabinetId, clientId: c.clientId, compteBanque: c.compteBanque, date: { gte: debut, lt: fin } }, select: { id: true, date: true, libelle: true, montant: true, sens: true } }),
      prismaSystem.ligneEcriture.findMany({ where: { cabinetId: c.cabinetId, clientId: c.clientId, compte: c.compteBanque, date: { gte: debut, lt: fin } }, select: { id: true, date: true, libelle: true, debit: true, credit: true } }),
      prismaSystem.rapprochementJournal.findMany({ where: { cabinetId: c.cabinetId, clientId: c.clientId }, select: { ligneReleveId: true, ligneEcritureId: true }, take: 50000 }),
    ]);
    const pR = new Set(liens.map((l) => l.ligneReleveId)), pJ = new Set(liens.map((l) => l.ligneEcritureId));
    const props = proposerRapprochements(releves.filter((r) => !pR.has(r.id)), journal.filter((j) => !pJ.has(j.id)));
    if (props.length) await prismaSystem.rapprochementJournal.createMany({ data: props.map((p) => ({ cabinetId: c.cabinetId, clientId: c.clientId, ligneReleveId: p.ligneReleveId, ligneEcritureId: p.ligneEcritureId, auto: true })) });
    rapprochees += props.length;
  }
  await prismaSystem.connexionBancaire.update({ where: { id: c.id }, data: { derniereReception: new Date(), operationsRecues: { increment: nouvelles.length } } });
  return NextResponse.json({ recues: nouvelles.length, doublons: lignes.length - nouvelles.length, rejets, rapprochees });
}
