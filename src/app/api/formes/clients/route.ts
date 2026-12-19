import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { codeForme, CODES_FORMES, FORMES_JURIDIQUES, impositionEffective, echeanceSuccursale } from "@/lib/formes/catalogue";

const nom = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";

// Forme juridique, régime fiscal et ce qu'ils déclenchent, pour chaque client.
export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clients = await prisma.client.findMany({ select: { id: true, companyName: true, firstName: true, lastName: true, type: true, formeJuridique: true, fiscalRegime: true, optionIS: true, dateOptionIS: true, activiteCgu: true, maisonMere: true, dateCreation: true, referentiel: true }, orderBy: { companyName: "asc" }, take: 2000 });
  return NextResponse.json({
    catalogue: FORMES_JURIDIQUES,
    clients: clients.map((c) => {
      const code = codeForme(c.formeJuridique) ?? (c.type === "ASSOCIATION" ? "ASSOCIATION" : null);
      return { id: c.id, nom: nom(c), type: c.type, forme: code, formeSaisie: c.formeJuridique, fiscalRegime: c.fiscalRegime, optionIS: c.optionIS, dateOptionIS: c.dateOptionIS, activiteCgu: c.activiteCgu, maisonMere: c.maisonMere, dateCreation: c.dateCreation, referentiel: c.referentiel, imposition: impositionEffective(code, c.optionIS), succursale: code === "SUCCURSALE" ? echeanceSuccursale(c.dateCreation) : null };
    }),
  });
}

const schema = z.object({
  clientId: z.string().min(1), forme: z.string().refine((f) => CODES_FORMES.includes(f), "Forme juridique inconnue.").nullable().optional(),
  fiscalRegime: z.enum(["REEL_NORMAL", "REEL_SIMPLIFIE", "CME", "MICRO_ENTREPRISE", "CGU"]).optional(),
  optionIS: z.boolean().optional(), dateOptionIS: z.string().nullable().optional(), activiteCgu: z.enum(["NEGOCE", "SERVICES"]).nullable().optional(),
  maisonMere: z.string().trim().max(200).nullable().optional(), dateCreation: z.string().nullable().optional(),
});

export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, forme, dateOptionIS, dateCreation, ...rest } = p.data;
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true, type: true, formeJuridique: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const formeFinale = forme === undefined ? codeForme(client.formeJuridique) : forme;
  // La CGU est réservée aux personnes physiques (CGI, art. 135).
  if (rest.fiscalRegime === "CGU" && formeFinale && !["EI", "ENTREPRENANT"].includes(formeFinale)) return NextResponse.json({ error: "La CGU est réservée aux personnes physiques : choisissez entreprise individuelle ou entreprenant." }, { status: 400 });
  const data: Record<string, unknown> = { ...rest };
  if (forme !== undefined) {
    data.formeJuridique = forme;
    if (forme) data.referentiel = FORMES_JURIDIQUES[forme].referentiel;
    if (forme === "ASSOCIATION") data.type = "ASSOCIATION";
    else if (forme && client.type === "ASSOCIATION") data.type = "ENTREPRISE";
  }
  if (dateOptionIS !== undefined) data.dateOptionIS = dateOptionIS ? new Date(dateOptionIS) : null;
  if (dateCreation !== undefined) data.dateCreation = dateCreation ? new Date(dateCreation) : null;
  await prisma.client.updateMany({ where: { id: clientId, cabinetId: session.cabinetId }, data });
  return NextResponse.json({ ok: true });
}
