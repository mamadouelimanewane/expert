import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { lireFiche } from "@/lib/clients/fiche-juridique";
import { classeurDeclarationCI, manquantsDeclaration } from "@/lib/clients/declarations-ci";

type Params = { params: Promise<{ id: string }> };

// GET ?type=DFE|DFC : contenu de la déclaration fiscale d'existence ou de cessation, prérempli. Imprimé de la DGI de
// Côte d'Ivoire ; pour les autres pays, même structure en modèle provisoire, avec l'en-tête et l'identifiant du pays.
export async function GET(req: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant client invalide" }, { status: 400 });
  const type = new URL(req.url).searchParams.get("type");
  if (type !== "DFE" && type !== "DFC") return NextResponse.json({ error: "type DFE ou DFC attendu." }, { status: 400 });
  const [c, cab] = await Promise.all([
    prisma.client.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { country: true, companyName: true, firstName: true, lastName: true, formeJuridique: true, rccm: true, ninea: true, ifu: true, nif: true, address: true, city: true, phone: true, email: true, fiscalRegime: true, ficheJuridique: true } }),
    session.cabinetId ? prisma.cabinet.findFirst({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true, ninea: true, adresse: true, ville: true, email: true, phone: true } }) : null,
  ]);
  if (!c) return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  const f = lireFiche(c.ficheJuridique);
  const client = {
    raisonSociale: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" "), formeJuridique: c.formeJuridique ?? "", rccm: c.rccm ?? "",
    ncc: (c.country === "SN" ? c.ninea || c.nif || c.ifu : c.ifu || c.nif || c.ninea) || "", adresse: c.address ?? "", ville: c.city ?? "", telephone: c.phone ?? "", email: c.email ?? "", regimeFiscal: c.fiscalRegime,
  };
  const cabinet = { nom: cab?.raisonSociale || cab?.nom || "", ncc: cab?.ninea ?? "", adresse: [cab?.adresse, cab?.ville].filter(Boolean).join(", "), email: cab?.email ?? "", telephone: cab?.phone ?? "" };
  const fichier = classeurDeclarationCI(type, client, f, cabinet, c.country);
  const manquants = manquantsDeclaration(client, f, type, c.country);
  return new NextResponse(new Uint8Array(fichier), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${type === "DFE" ? "declaration-existence" : "declaration-cessation"}.xlsx"`, "X-Manquants": encodeURIComponent(manquants.join(", ")), "X-Provisoire": c.country === "CI" ? "0" : "1" } });
}
