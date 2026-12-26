import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireStaff } from "@/lib/api-auth";
import { lignesVirement } from "@/lib/payroll/virements-serveur";
import { csvMobileMoney, montantEnLettres, type OptionsCsv } from "@/lib/payroll/virements";

const slug = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();

/**
 * Virements d'une période : JSON (écran, lettre d'ordre de virement), fichier banque (xlsx ou csv),
 * fichier de paiement de masse Mobile Money par opérateur (colonnes réglables). Aucun virement n'est émis.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const d = await lignesVirement(session.cabinetId, id);
  if (!d) return NextResponse.json({ error: "Période introuvable." }, { status: 404 });
  const q = new URL(req.url).searchParams;
  const format = q.get("format");
  const motif = `Salaire ${d.periode.periodName}`;
  const base = `virements-${slug(d.client.nom)}-${slug(d.periode.periodName)}`;
  const aVerser = d.lignes.filter((l) => l.montant > 0 && l.paiementStatut !== "PAYE");

  if (format === "csv-mobile") {
    const operateur = q.get("operateur") ?? "WAVE";
    const colonnes = (q.get("cols") ?? "telephone,montant,nom,reference").split(",").filter((c): c is OptionsCsv["colonnes"][number] => ["telephone", "montant", "nom", "reference"].includes(c));
    const o: OptionsCsv = { separateur: q.get("sep") === "," ? "," : q.get("sep") === "tab" ? "\t" : ";", telephone: (["INTERNATIONAL", "SANS_PLUS", "NATIONAL"].includes(q.get("tel") ?? "") ? q.get("tel") : "INTERNATIONAL") as OptionsCsv["telephone"], entete: q.get("entete") !== "0", colonnes: colonnes.length ? colonnes : ["telephone", "montant"] };
    const lignes = aVerser.filter((l) => l.mode === operateur && l.mobile).map((l) => ({ nom: l.nom, telephone: l.mobile, montant: l.montant, reference: motif }));
    if (!lignes.length) return NextResponse.json({ error: "Aucun salarié à payer par cet opérateur." }, { status: 404 });
    return new NextResponse("\ufeff" + csvMobileMoney(lignes, d.client.country, o), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${base}-${slug(operateur)}.csv"` } });
  }
  if (format === "xlsx" || format === "csv-banque") {
    const banque = q.get("banque");
    const lignes = aVerser.filter((l) => l.mode === "VIREMENT" && (!banque || l.banque === banque)).map((l, i) => ({ "N°": i + 1, Bénéficiaire: l.nom, Banque: l.banque, "IBAN / RIB": l.rib.replace(/\s/g, ""), Montant: l.montant, Motif: motif, Contrôle: l.controle.ok ? "OK" : l.controle.message ?? "" }));
    if (!lignes.length) return NextResponse.json({ error: "Aucun virement bancaire à émettre." }, { status: 404 });
    if (format === "csv-banque") {
      const cols = Object.keys(lignes[0]);
      const csv = [cols.join(";"), ...lignes.map((l) => cols.map((c) => String((l as Record<string, unknown>)[c]).replace(/;/g, ",")).join(";"))].join("\r\n");
      return new NextResponse("\ufeff" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${base}${banque ? `-${slug(banque)}` : ""}.csv"` } });
    }
    const total = lignes.reduce((s, l) => s + l.Montant, 0);
    const ws = XLSX.utils.json_to_sheet([...lignes, { "N°": "", Bénéficiaire: "TOTAL", Banque: "", "IBAN / RIB": "", Montant: total, Motif: montantEnLettres(total), Contrôle: "" } as never]);
    ws["!cols"] = [{ wch: 5 }, { wch: 30 }, { wch: 20 }, { wch: 32 }, { wch: 14 }, { wch: 40 }, { wch: 40 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Virements");
    return new NextResponse(new Uint8Array(XLSX.write(wb, { type: "buffer", bookType: "xlsx" })), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${base}${banque ? `-${slug(banque)}` : ""}.xlsx"` } });
  }
  return NextResponse.json({ ...d, totalEnLettres: montantEnLettres(d.lignes.filter((l) => l.mode === "VIREMENT").reduce((s, l) => s + l.montant, 0)) });
}
