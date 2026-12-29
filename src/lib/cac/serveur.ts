import prisma from "@/lib/prisma";
import { nomClient } from "@/lib/financement/serveur";

// Accès aux données communes aux écrans du commissariat aux comptes (client tenant, cabinet explicite).

/** Soldes par compte (débit positif) des lignes validées d'un exercice. */
export async function soldesExercice(clientId: string, exercice: number) {
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { compte: true, debit: true, credit: true }, take: 300000 });
  const m = new Map<string, number>();
  for (const l of lignes) m.set(l.compte, (m.get(l.compte) ?? 0) + (l.debit || 0) - (l.credit || 0));
  return [...m.entries()].map(([compte, solde]) => ({ compte, solde })).filter((s) => Math.abs(s.solde) >= 1);
}

/** Clients sous mandat actif du cabinet, avec le mandat. */
export async function clientsSousMandat(cabinetId: string) {
  const mandats = await prisma.mandatCac.findMany({ where: { cabinetId, statut: "ACTIF" }, select: { id: true, clientId: true, premierExercice: true, nbExercices: true, moisCloture: true, jourCloture: true, associeSignataire: true, honorairesAnnuels: true, statut: true }, take: 2000 });
  const clients = mandats.length ? await prisma.client.findMany({ where: { cabinetId, id: { in: [...new Set(mandats.map((m) => m.clientId))] } }, select: { id: true, companyName: true, firstName: true, lastName: true, formeJuridique: true } }) : [];
  const parId = new Map(clients.map((c) => [c.id, c]));
  return mandats.filter((m) => parId.has(m.clientId)).map((m) => ({ ...m, client: nomClient(parId.get(m.clientId)!), forme: parId.get(m.clientId)!.formeJuridique ?? null }));
}

export async function nomsClients(cabinetId: string, ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const c = await prisma.client.findMany({ where: { cabinetId, id: { in: [...new Set(ids)] } }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  return new Map(c.map((x) => [x.id, nomClient(x)]));
}

export const erreurZod = (e: { issues: { path: PropertyKey[]; message: string }[] }) => `${e.issues[0]?.path.join(".") || "données"} : ${e.issues[0]?.message ?? "invalide"}`;
