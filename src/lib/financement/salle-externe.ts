import { prismaSystem } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { ajouterAuJournal, empreinteJeton, etatLien, ipMasquee, jetonBienForme, type EntreeJournal } from "@/lib/financement/salle-donnees";

// Accès sans compte à une salle de données : le jeton du lien est le seul secret (prismaSystem, cabinet explicite).

export async function ouvrirLien(jeton: string, ip: string | null) {
  if (!jetonBienForme(jeton)) return { erreur: "Lien invalide.", statut: 404 } as const;
  const lim = await rateLimit(`rl:salle:${ip ?? "?"}`, 60, 60, { repliMemoire: true });
  if (!lim.success) return { erreur: "Trop de demandes, réessayez dans une minute.", statut: 429 } as const;
  const lien = await prismaSystem.lienSalleDonnees.findUnique({ where: { jetonEmpreinte: empreinteJeton(jeton) } });
  if (!lien) return { erreur: "Lien invalide.", statut: 404 } as const;
  const etat = etatLien(lien, new Date());
  if (etat !== "ACTIF") return { erreur: etat === "EXPIRE" ? "Ce lien a expiré. Demandez-en un nouveau au cabinet." : "Ce lien a été retiré par le cabinet.", statut: 410 } as const;
  const salle = await prismaSystem.salleDonnees.findFirst({ where: { id: lien.salleId, cabinetId: lien.cabinetId } });
  if (!salle) return { erreur: "Salle fermée.", statut: 410 } as const;
  return { lien, salle } as const;
}

export async function journaliserAcces(lienId: string, journal: unknown, e: Omit<EntreeJournal, "le" | "ip">, ip: string | null) {
  await prismaSystem.lienSalleDonnees.update({ where: { id: lienId }, data: { journal: ajouterAuJournal(journal, { le: new Date().toISOString(), ip: ipMasquee(ip), ...e }) as object[], derniereVisiteLe: new Date() } });
}

export const ipRequete = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;
