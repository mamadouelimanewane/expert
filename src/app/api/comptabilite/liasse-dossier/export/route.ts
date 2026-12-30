import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { calculerLiasseDossier } from "@/lib/ohada/liasse-serveur";
import { exportCSV, lignesExport } from "@/lib/ohada/export-structure";
import { AuditService } from "@/lib/audit";

export const maxDuration = 60;

// GET ?clientId&exercice&format=csv|json : export structuré des états (format de travail, non officiel).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const r = await calculerLiasseDossier(clientId, exercice);
  if ("erreur" in r) return NextResponse.json({ error: r.erreur }, { status: r.statut });
  await AuditService.log({ action: "EXPORT", entity: "LIASSE", entityId: clientId, details: `Export structuré des états ${exercice} par ${session.name ?? "le cabinet"}` }).catch(() => undefined);
  const bloquants = r.concordance.filter((c) => !c.ok).map((c) => c.regle);
  if (u.searchParams.get("format") === "json") {
    return NextResponse.json({ format: "cabinet360.etats.v1", officiel: false, identification: r.identification, controlesNonSatisfaits: bloquants, lignes: lignesExport(r.etats), liasse: r.liasse });
  }
  const nom = `etats-${r.identification.raisonSociale.replace(/[^a-zA-Z0-9]+/g, "-").slice(0, 40)}-${exercice}.csv`;
  return new NextResponse(exportCSV(r.identification, r.etats), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nom}"`, "X-Controles-Non-Satisfaits": String(bloquants.length) } });
}
