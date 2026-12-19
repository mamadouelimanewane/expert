import { NextResponse } from "next/server";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { bilan, compteDeResultat, eligibiliteSMT, soldes } from "@/lib/ebnl/sycebnl";
import { normaliserDateISO } from "@/lib/validation";
import { tableauFlux } from "@/lib/ebnl/tft";

// États financiers SYCEBNL (associations) calculés à partir des écritures de l'exercice.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const annee = Number(u.searchParams.get("annee")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { companyName: true, referentiel: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const toutes = (await prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, clientId, status: { not: "REJECTED" } }, select: { date: true, libelle: true, debitCompte: true, creditCompte: true, montant: true }, take: 100000 }))
    .map((e) => ({ ...e, date: normaliserDateISO(e.date) ?? e.date }));
  const lignes = toutes.filter((e) => e.date.startsWith(String(annee)));
  const s = soldes(lignes);
  const b = bilan(s);
  // Tableau des flux, contrôlé contre la trésorerie nette du bilan (BX − DX).
  const tft = tableauFlux(toutes, annee);
  const tresorerieBilan = Math.round((b.actif.find((l) => l.ref === "BX")?.net ?? 0) - (b.passif.find((l) => l.ref === "DX")?.net ?? 0));
  const zg = tft.lignes.find((l) => l.ref === "ZG")!.montant;
  return NextResponse.json({ client: client.companyName, referentiel: client.referentiel, annee, nbEcritures: lignes.length, bilan: b, compteDeResultat: compteDeResultat(s), smt: eligibiliteSMT(s), tft: { ...tft, tresorerieBilan, ecartBilan: zg - tresorerieBilan } });
}
