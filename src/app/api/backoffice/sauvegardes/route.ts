import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { cleSauvegarde, etatSauvegardes } from "@/lib/plateforme/sauvegarde";
import { lancerSauvegarde, restaurerCabinet, testerRestauration } from "@/lib/plateforme/sauvegarde-serveur";
import { journalOperateur } from "@/lib/securite/journal-operateur";

// Onglet Sauvegardes du back-office.
export const maxDuration = 300;
const ID = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET() {
  const { denied } = await requireOperateur({ lecture: true });
  if (denied) return denied;
  const [sauvegardes, derniere, tests] = await Promise.all([
    prismaSystem.sauvegarde.findMany({ where: { statut: { not: "SUPPRIMEE" } }, orderBy: { debut: "desc" }, take: 60, select: { id: true, type: true, statut: true, destination: true, debut: true, fin: true, documents: true, octets: true, erreur: true, declencheePar: true, testeLe: true, testResultat: true, conserverJusqua: true, collections: true } }),
    prismaSystem.sauvegarde.findFirst({ where: { statut: "REUSSIE" }, orderBy: { debut: "desc" }, select: { debut: true } }),
    prismaSystem.controlePlateforme.findMany({ where: { type: "RESTAURATION" }, orderBy: { createdAt: "desc" }, take: 12 }),
  ]);
  const cle = cleSauvegarde();
  return NextResponse.json({
    etat: etatSauvegardes(derniere?.debut ?? null),
    configuration: { destinationSeparee: !!process.env.BACKUP_DATABASE_URL, cleDediee: cle?.origine === "dediee", cle: cle?.empreinte ?? null, cron: !!process.env.CRON_SECRET },
    sauvegardes: sauvegardes.map((s) => ({ ...s, collections: Array.isArray(s.collections) ? (s.collections as { nom: string; documents: number }[]).map((c) => ({ nom: c.nom, documents: c.documents })) : [] })),
    tests,
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("lancer") }),
  z.object({ action: z.literal("tester"), sauvegardeId: ID.optional() }),
  z.object({ action: z.literal("restaurer"), sauvegardeId: ID, cabinetId: ID, apercu: z.boolean(), confirmation: z.string().optional(), collections: z.array(z.string().max(80)).max(200).optional() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const b = p.data, op = session.email;
  try {
    if (b.action === "lancer") {
      const r = await lancerSauvegarde("MANUELLE", op);
      await journalOperateur(op, "SAUVEGARDE_MANUELLE", JSON.stringify(r));
      return r.statut === "REUSSIE"
        ? NextResponse.json({ ok: true, message: `Sauvegarde réussie : ${r.collections} collections, ${r.documents} documents.` })
        : NextResponse.json({ error: `Sauvegarde en échec : ${r.erreur}` }, { status: 500 });
    }
    if (b.action === "tester") {
      const r = await testerRestauration(b.sauvegardeId);
      await journalOperateur(op, "TEST_RESTAURATION", JSON.stringify({ ok: r.ok, verifiees: r.verifiees, ecarts: r.ecarts.length }));
      return NextResponse.json({ ok: r.ok, message: r.ok ? `Test réussi : ${r.verifiees} collections relues, ${r.documents} documents ; restauration réelle ${r.restaurationReelle}.` : `Test avec ${r.ecarts.length} écart(s)${r.incomplet ? " (interrompu)" : ""} : ${r.ecarts.slice(0, 3).join(" ; ")}` });
    }
    const cab = await prismaSystem.cabinet.findUnique({ where: { id: b.cabinetId }, select: { slug: true, nom: true } });
    if (!b.apercu) {
      if (!cab) return NextResponse.json({ error: "Le cabinet n'existe plus : restaurez d'abord la fiche du cabinet en choisissant la collection « Cabinet » seule, en aperçu puis en restauration." }, { status: 409 });
      if (b.confirmation !== cab.slug) return NextResponse.json({ error: "Pour confirmer, saisissez exactement l'identifiant du cabinet." }, { status: 400 });
    }
    const r = await restaurerCabinet(b.sauvegardeId, b.cabinetId, { apercu: b.apercu, collections: b.collections });
    if (!b.apercu) await journalOperateur(op, "RESTAURATION_CABINET", `${r.restaures} document(s) réinséré(s) depuis la sauvegarde du ${r.sauvegarde.toISOString()}`, b.cabinetId);
    return NextResponse.json({ ok: true, resultat: r, message: b.apercu ? `${r.absents} document(s) de ce cabinet sont dans la sauvegarde mais absents aujourd'hui.` : `${r.restaures} document(s) réinséré(s). Rien n'a été écrasé.` });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur." }, { status: 500 });
  }
}
