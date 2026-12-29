import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { debutJourUtc } from "@/lib/secretariat/serveur";
import { nomsClients } from "@/lib/cac/serveur";

// GET : registre des dépôts — en retard, à faire dans les 30 jours, déposés sans accusé, déposés avec accusé.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const aujourdHui = debutJourUtc();
  const dans30 = new Date(aujourdHui.getTime() + 31 * 86_400_000);
  const depuis = new Date(aujourdHui.getTime() - 200 * 86_400_000);
  const decl = await prisma.taxDeclaration.findMany({
    where: { cabinetId: session.cabinetId, OR: [{ status: { in: ["DRAFT", "PENDING", "REJECTED"] }, dueDate: { lt: dans30 } }, { status: { in: ["SUBMITTED", "VALIDATED"] }, dueDate: { gte: depuis } }] },
    select: { id: true, type: true, period: true, status: true, dueDate: true, submittedDate: true, amount: true, reference: true, paymentReference: true, paidAt: true, clientId: true, accuseDepot: true },
    orderBy: { dueDate: "asc" }, take: 2000,
  });
  const noms = await nomsClients(session.cabinetId, decl.map((d) => d.clientId));
  const lignes = decl.map((d) => {
    const depose = ["SUBMITTED", "VALIDATED"].includes(d.status);
    const accuse = d.accuseDepot && typeof d.accuseDepot === "object" ? (d.accuseDepot as { nom?: string; empreinte?: string; ajouteLe?: string }) : null;
    const etat = !depose ? (d.dueDate < aujourdHui ? "EN_RETARD" : "A_FAIRE") : accuse || d.reference ? "PROUVE" : "SANS_ACCUSE";
    return { ...d, accuseDepot: undefined, accuse: accuse ? { nom: accuse.nom, empreinte: accuse.empreinte, ajouteLe: accuse.ajouteLe } : null, client: noms.get(d.clientId) ?? "Client", etat };
  });
  const compte = (e: string) => lignes.filter((l) => l.etat === e).length;
  return NextResponse.json({ lignes, synthese: { enRetard: compte("EN_RETARD"), aFaire: compte("A_FAIRE"), sansAccuse: compte("SANS_ACCUSE"), prouves: compte("PROUVE") } });
}
