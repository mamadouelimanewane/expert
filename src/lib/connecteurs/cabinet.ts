import { prismaSystem } from "@/lib/prisma";
import { chiffrer, dechiffrer } from "@/lib/securite/totp";
import type { ConfigFne } from "@/lib/efacture/cote-ivoire";

// Connecteurs externes d'un cabinet. Les secrets (clé FNE, clé PI-SPI) sont
// chiffrés au repos et ne sont jamais renvoyés au navigateur : seul un aperçu
// des quatre derniers caractères est montré.

export type ConnecteurFneStocke = { url: string; cleChiffree: string; apercu: string; pointDeVente: string; etablissement: string; mode: "TEST" | "PRODUCTION"; majLe: string; majPar?: string | null };
export type ConnecteurPiSpiStocke = { partenaire: string; url: string; cleChiffree: string; apercu: string; alias?: string | null; majLe: string; majPar?: string | null };
export type Connecteurs = { fne?: ConnecteurFneStocke; pispi?: ConnecteurPiSpiStocke };

export const apercuCle = (cle: string) => (cle.length > 4 ? `••••${cle.slice(-4)}` : "••••");

export function lireConnecteurs(brut: unknown): Connecteurs {
  return brut && typeof brut === "object" && !Array.isArray(brut) ? (brut as Connecteurs) : {};
}

export async function connecteursCabinet(cabinetId: string): Promise<Connecteurs> {
  const c = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { connecteurs: true } });
  return lireConnecteurs(c?.connecteurs);
}

export async function enregistrerConnecteurs(cabinetId: string, c: Connecteurs) {
  await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: { connecteurs: c as object } });
}

/** Configuration FNE prête à l'emploi (clé déchiffrée), ou null si absente ou illisible. */
export async function configFne(cabinetId: string): Promise<ConfigFne | null> {
  const fne = (await connecteursCabinet(cabinetId)).fne;
  if (!fne?.url || !fne.cleChiffree) return null;
  try {
    return { url: fne.url, cle: dechiffrer(fne.cleChiffree), pointDeVente: fne.pointDeVente, etablissement: fne.etablissement };
  } catch {
    return null;
  }
}

export const chiffrerCle = (cle: string) => chiffrer(cle);
export const dechiffrerCle = (paquet: string) => dechiffrer(paquet);

/** Vue publique (sans secret) des connecteurs. */
export function vuePublique(c: Connecteurs) {
  return {
    fne: c.fne ? { url: c.fne.url, apercu: c.fne.apercu, pointDeVente: c.fne.pointDeVente, etablissement: c.fne.etablissement, mode: c.fne.mode, majLe: c.fne.majLe } : null,
    pispi: c.pispi ? { partenaire: c.pispi.partenaire, url: c.pispi.url, apercu: c.pispi.apercu, alias: c.pispi.alias ?? null, majLe: c.pispi.majLe } : null,
  };
}
