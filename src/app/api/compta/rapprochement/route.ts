import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { etatRapprochement, proposerRapprochements } from "@/lib/compta/rapprochement";
import { proposerEcritureBancaire } from "@/lib/banque/releve-bancaire";
import { chargerParametres, creerEcriture } from "@/lib/compta/serveur";
import { lignesDepuisRegle, regleApplicable } from "@/lib/compta/regles-bancaires";

// Rapprochement entre les relevés importés (/comptabilite/releves-bancaires) et le journal comptable.
async function donnees(clientId: string, compte: string, periode: string) {
  const debut = new Date(`${periode}-01T00:00:00Z`), fin = new Date(Date.UTC(Number(periode.slice(0, 4)), Number(periode.slice(5, 7)), 1));
  const [releves, lignes, liens] = await Promise.all([
    prisma.ligneReleveBancaire.findMany({ where: { clientId, compteBanque: compte, date: { gte: debut, lt: fin } }, select: { id: true, date: true, libelle: true, montant: true, sens: true }, orderBy: { date: "asc" }, take: 5000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, compte, date: { gte: debut, lt: fin } }, select: { id: true, date: true, libelle: true, debit: true, credit: true, validee: true }, orderBy: { date: "asc" }, take: 5000 }),
    prisma.rapprochementJournal.findMany({ where: { clientId }, select: { id: true, ligneReleveId: true, ligneEcritureId: true, auto: true }, take: 20000 }),
  ]);
  const idsR = new Set(releves.map((r) => r.id)), idsJ = new Set(lignes.map((l) => l.id));
  const liensP = liens.filter((l) => idsR.has(l.ligneReleveId) || idsJ.has(l.ligneEcritureId));
  return { releves, lignes, liens: liensP };
}

export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), periode = u.searchParams.get("periode") ?? "";
  if (!clientId || !OBJECT_ID.test(clientId) || !/^\d{4}-\d{2}$/.test(periode)) return NextResponse.json({ error: "clientId et periode (AAAA-MM) requis." }, { status: 400 });
  const comptes = (await prisma.ligneReleveBancaire.findMany({ where: { clientId }, select: { compteBanque: true, banque: true }, distinct: ["compteBanque"], take: 20 }));
  const compte = u.searchParams.get("compte") || comptes[0]?.compteBanque || "521100";
  const { releves, lignes, liens } = await donnees(clientId, compte, periode);
  const etat = etatRapprochement(releves, lignes, new Set(liens.map((l) => l.ligneReleveId)), new Set(liens.map((l) => l.ligneEcritureId)));
  const regles = await prisma.regleBancaire.findMany({ where: { OR: [{ clientId }, { clientId: null }], actif: true } });
  const affectations = Object.fromEntries(releves.map((r) => { const g = regleApplicable(r, regles); return [r.id, g ? { compte: g.compte, regle: g.motif } : { compte: proposerEcritureBancaire({ date: "", libelle: r.libelle, reference: "", montant: r.montant, sens: r.sens as "IN" | "OUT" }, { numero: compte, intitule: "" })[r.sens === "IN" ? "credit" : "debit"].numero, regle: null }]; }));
  return NextResponse.json({ compte, comptes, releves, lignes, liens, affectations, etat: { ...etat, nonPointesJournal: etat.nonPointesJournal.length, nonPointesReleve: etat.nonPointesReleve.length } });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("auto"), clientId: zId, compte: z.string(), periode: z.string().regex(/^\d{4}-\d{2}$/) }),
  z.object({ action: z.literal("pointer"), clientId: zId, ligneReleveId: zId, ligneEcritureId: zId }),
  z.object({ action: z.literal("depointer"), clientId: zId, lienId: zId }),
  z.object({ action: z.literal("creer"), clientId: zId, ligneReleveIds: z.array(zId).min(1).max(200) }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.action === "auto") {
    const { releves, lignes, liens } = await donnees(b.clientId, b.compte, b.periode);
    const pR = new Set(liens.map((l) => l.ligneReleveId)), pJ = new Set(liens.map((l) => l.ligneEcritureId));
    const props = proposerRapprochements(releves.filter((r) => !pR.has(r.id)), lignes.filter((l) => !pJ.has(l.id)));
    if (props.length) await prisma.rapprochementJournal.createMany({ data: props.map((x) => ({ clientId: b.clientId, cabinetId: session.cabinetId, ligneReleveId: x.ligneReleveId, ligneEcritureId: x.ligneEcritureId, auto: true, parId: session.id })) });
    return NextResponse.json({ rapproches: props.length });
  }
  if (b.action === "pointer") {
    const [r, l] = await Promise.all([prisma.ligneReleveBancaire.findFirst({ where: { id: b.ligneReleveId, clientId: b.clientId } }), prisma.ligneEcriture.findFirst({ where: { id: b.ligneEcritureId, clientId: b.clientId } })]);
    if (!r || !l) return NextResponse.json({ error: "Lignes introuvables." }, { status: 404 });
    if (Math.round((r.sens === "IN" ? l.debit - l.credit : l.credit - l.debit) * 100) !== Math.round(r.montant * 100)) return NextResponse.json({ error: "Montants ou sens différents : rapprochement refusé." }, { status: 400 });
    try { await prisma.rapprochementJournal.create({ data: { clientId: b.clientId, cabinetId: session.cabinetId, ligneReleveId: r.id, ligneEcritureId: l.id, parId: session.id } }); }
    catch { return NextResponse.json({ error: "L'une des lignes est déjà rapprochée." }, { status: 409 }); }
    return NextResponse.json({ ok: true });
  }
  if (b.action === "depointer") {
    await prisma.rapprochementJournal.deleteMany({ where: { id: b.lienId, clientId: b.clientId } });
    return NextResponse.json({ ok: true });
  }
  // Créer en brouillon, dans le journal BQ, l'écriture des lignes de relevé absentes du journal (frais, agios…).
  const releves = await prisma.ligneReleveBancaire.findMany({ where: { id: { in: b.ligneReleveIds }, clientId: b.clientId } });
  const deja = new Set((await prisma.rapprochementJournal.findMany({ where: { ligneReleveId: { in: releves.map((r) => r.id) } }, select: { ligneReleveId: true } })).map((x) => x.ligneReleveId));
  let creees = 0; const erreurs: string[] = [];
  const regles = await prisma.regleBancaire.findMany({ where: { OR: [{ clientId: b.clientId }, { clientId: null }], actif: true } });
  const { comptes: cpt } = await chargerParametres(b.clientId);
  for (const r of releves.filter((x) => !deja.has(x.id))) {
    const g = regleApplicable(r, regles);
    if (g) {
      const res = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, journal: "BQ", date: r.date, piece: null, libelle: (g.libelle || r.libelle).slice(0, 200), origine: "RELEVE", lignes: lignesDepuisRegle(g, r, r.compteBanque, { deductible: cpt.tvaDeductible, collectee: cpt.tvaCollectee }) });
      if (res.erreurs) { erreurs.push(`${r.libelle} : ${res.erreurs[0]}`); continue; }
      await prisma.regleBancaire.update({ where: { id: g.id }, data: { utilisations: { increment: 1 } } });
      const ligne = await prisma.ligneEcriture.findFirst({ where: { ecritureId: res.ecriture.id, compte: r.compteBanque }, select: { id: true } });
      if (ligne) await prisma.rapprochementJournal.create({ data: { clientId: b.clientId, cabinetId: session.cabinetId, ligneReleveId: r.id, ligneEcritureId: ligne.id, parId: session.id } }).catch(() => {});
      creees++;
      continue;
    }
    const e = proposerEcritureBancaire({ date: r.date.toISOString().slice(0, 10), libelle: r.libelle, reference: r.empreinte.slice(0, 20), montant: r.montant, sens: r.sens as "IN" | "OUT" }, { numero: r.compteBanque, intitule: `Banque ${r.banque}` });
    const res = await creerEcriture({ clientId: b.clientId, cabinetId: session.cabinetId, journal: "BQ", date: e.date, piece: null, libelle: e.libelle.slice(0, 200), origine: "RELEVE", lignes: [{ compte: e.debit.numero, libelle: e.libelle.slice(0, 200), debit: e.montant, credit: 0 }, { compte: e.credit.numero, libelle: e.libelle.slice(0, 200), debit: 0, credit: e.montant }] });
    if (res.erreurs) { erreurs.push(`${r.libelle} : ${res.erreurs[0]}`); continue; }
    const ligne = await prisma.ligneEcriture.findFirst({ where: { ecritureId: res.ecriture.id, compte: r.compteBanque }, select: { id: true } });
    if (ligne) await prisma.rapprochementJournal.create({ data: { clientId: b.clientId, cabinetId: session.cabinetId, ligneReleveId: r.id, ligneEcritureId: ligne.id, parId: session.id } }).catch(() => {});
    creees++;
  }
  return NextResponse.json({ creees, erreurs: erreurs.slice(0, 20) });
}
