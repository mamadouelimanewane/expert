import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { zId } from "@/lib/compta/ids";
import { aNouveauxDepuisBalance, ecrituresDepuisExport, lireCsv, tiersDepuisFichier, typeDeCollectif } from "@/lib/compta/import-journal";
import { assurerJournaux, creerEcriture } from "@/lib/compta/serveur";

export const maxDuration = 300;

// Reprise d'un dossier : fichier d'écritures (FEC, Sage, Odoo, générique) en brouillons, ou balance d'ouverture en à-nouveaux.
// apercu: true → rien n'est écrit, on renvoie ce qui serait importé.
const schema = z.object({ clientId: zId, type: z.enum(["ECRITURES", "OUVERTURE", "TIERS"]), contenu: z.string().min(10).max(6_000_000), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), apercu: z.boolean().default(true) });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, type, contenu, apercu } = p.data;
  if (!(await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const table = lireCsv(contenu);

  if (type === "TIERS") {
    const r = tiersDepuisFichier(table);
    if (!r.ok) return NextResponse.json({ error: r.raison }, { status: 400 });
    const existants = new Set((await prisma.tiersComptable.findMany({ where: { clientId }, select: { code: true } })).map((t) => t.code));
    const nouveaux = r.tiers.filter((t) => !existants.has(t.code));
    if (apercu) return NextResponse.json({ apercu: true, tiers: r.tiers.length, nouveaux: nouveaux.length, dejaPresents: r.tiers.length - nouveaux.length, exemples: nouveaux.slice(0, 5), rejets: r.rejets });
    if (nouveaux.length) await prisma.tiersComptable.createMany({ data: nouveaux.map((t) => ({ ...t, delaiPaiementJours: t.delaiPaiementJours ?? 30, clientId, cabinetId: session.cabinetId })) });
    return NextResponse.json({ importes: nouveaux.length, dejaPresents: r.tiers.length - nouveaux.length, rejets: r.rejets });
  }

  if (type === "OUVERTURE") {
    if (!p.data.date) return NextResponse.json({ error: "Date d'ouverture requise." }, { status: 400 });
    const r = aNouveauxDepuisBalance(table);
    if (!r.ok) return NextResponse.json({ error: r.raison }, { status: 400 });
    const td = r.lignes.reduce((s, l) => s + l.debit, 0), tc = r.lignes.reduce((s, l) => s + l.credit, 0);
    const ecart = Math.round((td - tc) * 100) / 100;
    if (apercu) return NextResponse.json({ apercu: true, comptes: r.lignes.length, ignores: r.ignores, totalDebit: td, totalCredit: tc, ecart });
    if (ecart) return NextResponse.json({ error: `Les comptes de bilan ne s'équilibrent pas (écart ${ecart}) : vérifiez que le résultat de l'exercice précédent figure en 13x.` }, { status: 400 });
    const exercice = Number(p.data.date.slice(0, 4));
    if (await prisma.ecritureComptable.findFirst({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })) return NextResponse.json({ error: "Des à-nouveaux existent déjà pour cet exercice." }, { status: 409 });
    const res = await creerEcriture({ clientId, cabinetId: session.cabinetId, journal: "AN", date: p.data.date, piece: "OUVERTURE", libelle: "À-nouveaux repris de l'ancien logiciel", lignes: r.lignes, userId: session.id, origine: "A_NOUVEAUX" });
    return res.erreurs ? NextResponse.json({ error: res.erreurs.join(" ") }, { status: 400 }) : NextResponse.json({ importees: 1, comptes: r.lignes.length });
  }

  const r = ecrituresDepuisExport(table);
  if (!r.ok) return NextResponse.json({ error: r.raison }, { status: 400 });
  const journauxFichier = [...new Set(r.ecritures.map((e) => e.journal))];
  if (apercu) return NextResponse.json({ apercu: true, source: r.source, ecritures: r.ecritures.length, lignes: r.ecritures.reduce((s, e) => s + e.lignes.length, 0), journaux: journauxFichier, premiere: r.ecritures[0]?.date, derniere: r.ecritures.at(-1)?.date, rejets: r.rejets, desequilibrees: r.desequilibrees.slice(0, 30), nbDesequilibrees: r.desequilibrees.length });
  if (r.ecritures.length > 3000) return NextResponse.json({ error: `${r.ecritures.length} écritures : importez par tranches de 3 000 au plus (un fichier par trimestre, par exemple).` }, { status: 413 });

  const existants = await assurerJournaux(clientId, session.cabinetId);
  for (const code of journauxFichier.filter((c) => !existants.some((j) => j.code === c))) {
    await prisma.journalComptable.create({ data: { clientId, cabinetId: session.cabinetId, code, libelle: `Journal ${code} (repris)` } }).catch(() => {});
  }
  const deja = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, origine: "IMPORT" }, select: { journal: true, piece: true, date: true }, take: 100000 })).map((e) => `${e.journal}|${e.piece}|${e.date.toISOString().slice(0, 10)}`));
  // Comptes de tiers du fichier : rattachés aux tiers du dossier par leur code, créés s'ils manquent.
  const codes = new Map<string, { nom: string; compte: string }>();
  for (const e of r.ecritures) for (const l of e.lignes) if (l.tiersCode && !codes.has(l.tiersCode)) codes.set(l.tiersCode, { nom: l.tiersNom || l.tiersCode, compte: l.compte });
  let tiersCrees = 0;
  const idsTiers = new Map<string, string>();
  if (codes.size) {
    const connus = await prisma.tiersComptable.findMany({ where: { clientId, code: { in: [...codes.keys()] } }, select: { id: true, code: true } });
    for (const t of connus) idsTiers.set(t.code, t.id);
    for (const [code, v] of codes) {
      if (idsTiers.has(code)) continue;
      const t = await prisma.tiersComptable.create({ data: { clientId, cabinetId: session.cabinetId, code, nom: v.nom, type: typeDeCollectif(v.compte), compteCollectif: v.compte } }).catch(() => null);
      if (t) { idsTiers.set(code, t.id); tiersCrees++; }
    }
    for (const e of r.ecritures) for (const l of e.lignes) if (l.tiersCode) { l.tiersId = idsTiers.get(l.tiersCode) ?? null; delete l.tiersCode; delete l.tiersNom; }
  }
  const desequilibrees = new Set(r.desequilibrees);
  let importees = 0, doublons = 0; const erreurs: string[] = [];
  for (const e of r.ecritures) {
    if (desequilibrees.has(`${e.journal} ${e.piece || e.date}`)) continue;
    if (deja.has(`${e.journal}|${e.piece || null}|${e.date}`)) { doublons++; continue; }
    const res = await creerEcriture({ clientId, cabinetId: session.cabinetId, journal: e.journal, date: e.date, piece: e.piece || null, libelle: e.libelle, lignes: e.lignes, userId: session.id, origine: "IMPORT" });
    if (res.erreurs) { if (erreurs.length < 30) erreurs.push(`${e.journal} ${e.piece || e.date} : ${res.erreurs[0]}`); } else importees++;
  }
  return NextResponse.json({ importees, doublons, desequilibreesIgnorees: desequilibrees.size, tiersCrees, erreurs });
}
