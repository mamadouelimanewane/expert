import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { COLONNES_JOURNAUX_SAGE, COLONNES_SAGE, encoderAnsi, lignesSage, NOTICE_SAGE, texteSage, typeJournalSage } from "@/lib/compta/export-sage";

export const maxDuration = 120;

// Export Sage 100 (format paramétrable) : écritures ou journaux, en texte (Windows-1252) ou en Excel.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  const format = u.searchParams.get("format") === "xlsx" ? "xlsx" : "txt";
  const contenu = u.searchParams.get("contenu") === "journaux" ? "journaux" : "ecritures";
  const journal = u.searchParams.get("journal");
  const avecBrouillons = u.searchParams.get("brouillons") === "1";
  const entete = u.searchParams.get("entete") !== "0";
  const formatDate = u.searchParams.get("date") === "JJ/MM/AAAA" ? "JJ/MM/AAAA" : "JJMMAA";
  const lg = Number(u.searchParams.get("longueur")) || null;
  if (!(await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });

  const journaux = await prisma.journalComptable.findMany({ where: { clientId }, orderBy: { code: "asc" } });
  let lignes: string[][], colonnes: readonly string[], nom: string;
  if (contenu === "journaux") {
    colonnes = COLONNES_JOURNAUX_SAGE;
    lignes = journaux.map((j) => [j.code, j.libelle.slice(0, 35), typeJournalSage(j.code, j.libelle)]);
    nom = `journaux-sage`;
  } else {
    const where = { clientId, exercice, ...(avecBrouillons ? {} : { statut: "VALIDEE" }), ...(journal ? { journal } : {}) };
    const ecritures = await prisma.ecritureComptable.findMany({ where, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, statut: true }, take: 100000 });
    if (!ecritures.length) return NextResponse.json({ error: `Aucune écriture ${avecBrouillons ? "" : "validée "}pour l'exercice ${exercice}${journal ? ` dans le journal ${journal}` : ""}.` }, { status: 404 });
    const ls = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, ecritureId: { in: ecritures.map((e) => e.id) } }, select: { ecritureId: true, compte: true, libelle: true, debit: true, credit: true, tiersId: true, echeance: true, lettrage: true }, take: 400000 });
    const tiers = await prisma.tiersComptable.findMany({ where: { clientId }, select: { id: true, code: true } });
    colonnes = COLONNES_SAGE;
    lignes = lignesSage(ecritures, ls, new Map(tiers.map((t) => [t.id, t.code])), { formatDate, longueurCompte: lg });
    nom = `ecritures-sage-${exercice}${journal ? `-${journal}` : ""}`;
  }

  if (format === "xlsx") {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([...(entete ? [[...colonnes]] : []), ...lignes]);
    ws["!cols"] = colonnes.map((c) => ({ wch: Math.max(12, c.length + 2) }));
    XLSX.utils.book_append_sheet(wb, ws, contenu === "journaux" ? "Journaux" : "Ecritures");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(NOTICE_SAGE.map((l) => [l])), "Lisez-moi");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${nom}.xlsx"` } });
  }
  return new NextResponse(Buffer.from(encoderAnsi(texteSage(lignes, entete ? colonnes : null))), { headers: { "Content-Type": "text/plain; charset=windows-1252", "Content-Disposition": `attachment; filename="${nom}.txt"` } });
}
