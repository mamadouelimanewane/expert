import prisma from "@/lib/prisma";
import type { ProfilFiscal } from "@/lib/fiscalite/alertes-loi-finances";

// Accès aux données partagé par les écrans de financement et de fiscalité (client tenant, cabinet explicite).

export const OBJECT_ID = /^[0-9a-f]{24}$/i;

export const nomClient = (c: { companyName?: string | null; firstName?: string | null; lastName?: string | null }) =>
  c.companyName?.trim() || [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || "Client";

/** Client du cabinet, ou null s'il n'existe pas ou n'appartient pas au cabinet. */
export async function clientDuCabinet(cabinetId: string | null | undefined, clientId: string) {
  if (!cabinetId || !OBJECT_ID.test(clientId)) return null;
  return prisma.client.findFirst({
    where: { id: clientId, cabinetId },
    select: { id: true, companyName: true, firstName: true, lastName: true, country: true, type: true, sector: true, formeJuridique: true, referentiel: true, fiscalRegime: true, subjectToTva: true, cacExterne: true, ficheJuridique: true, ninea: true, ifu: true },
  });
}

type ClientProfil = NonNullable<Awaited<ReturnType<typeof clientDuCabinet>>>;

export function profilFiscal(c: ClientProfil): ProfilFiscal {
  const fiche = (c.ficheJuridique && typeof c.ficheJuridique === "object" ? c.ficheJuridique : {}) as { regimeParticulier?: ProfilFiscal["regimeParticulier"] };
  return {
    id: c.id, nom: nomClient(c), pays: (c.country || "").toUpperCase(), type: c.type, secteur: c.sector, formeJuridique: c.formeJuridique,
    referentiel: c.referentiel, fiscalRegime: c.fiscalRegime, subjectToTva: c.subjectToTva, cacExterne: c.cacExterne,
    regimeParticulier: fiche.regimeParticulier ?? null,
  };
}

/** Profils fiscaux de tous les clients actifs du cabinet. */
export async function profilsDuCabinet(cabinetId: string): Promise<ProfilFiscal[]> {
  const clients = await prisma.client.findMany({
    where: { cabinetId, isActive: true },
    select: { id: true, companyName: true, firstName: true, lastName: true, country: true, type: true, sector: true, formeJuridique: true, referentiel: true, fiscalRegime: true, subjectToTva: true, cacExterne: true, ficheJuridique: true, ninea: true, ifu: true },
    take: 5000,
  });
  return clients.map(profilFiscal);
}

/** Liste courte des clients pour les sélecteurs. */
export async function listeClients(cabinetId: string) {
  const c = await prisma.client.findMany({ where: { cabinetId, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true, country: true }, orderBy: { companyName: "asc" }, take: 5000 });
  return c.map((x) => ({ id: x.id, nom: nomClient(x), pays: (x.country || "").toUpperCase() }));
}
