import { prismaSystem } from "@/lib/prisma";
import { cleTentative, dureeVerrouMinutes, masquerAdresse } from "./regles";
import { surveillerEchec, surveillerExport } from "./surveillance-plateforme";
import { consommerCodeSecours, dechiffrer, verifierTotp } from "./totp";

// Contrôles de connexion côté serveur : verrouillage progressif, double
// authentification et journal des événements de sécurité.

export async function journaliser(type: string, email: string, extra: { cabinetId?: string | null; userId?: string | null; ip?: string | null } = {}) {
  try {
    await prismaSystem.evenementSecurite.create({ data: { type, adresse: masquerAdresse(email), cabinetId: extra.cabinetId ?? null, userId: extra.userId ?? null, ip: extra.ip ?? null } });
    if (type === "ECHEC" || type === "VERROU" || type === "2FA_ECHEC") await surveillerEchec(extra.cabinetId ?? null, extra.ip ?? null);
    if (type === "EXPORT_COMPLET") await surveillerExport(extra.cabinetId ?? null);
  } catch (e) { console.error("Journal de sécurité :", e); }
}

/** Minutes restantes de verrouillage pour cette adresse (0 si libre). */
export async function verrouRestant(email: string): Promise<number> {
  const t = await prismaSystem.tentativeConnexion.findUnique({ where: { cle: cleTentative(email) } });
  if (!t?.verrouJusqua) return 0;
  const ms = t.verrouJusqua.getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 60_000) : 0;
}

export async function noterEchec(email: string, ip?: string | null, cabinetId?: string | null, userId?: string | null) {
  const cle = cleTentative(email);
  const t = await prismaSystem.tentativeConnexion.upsert({ where: { cle }, create: { cle, echecs: 1 }, update: { echecs: { increment: 1 }, derniereAt: new Date() } });
  const minutes = dureeVerrouMinutes(t.echecs);
  if (minutes > 0) {
    await prismaSystem.tentativeConnexion.update({ where: { cle }, data: { verrouJusqua: new Date(Date.now() + minutes * 60_000) } });
    await journaliser("VERROU", email, { ip, cabinetId, userId });
  } else {
    await journaliser("ECHEC", email, { ip, cabinetId, userId });
  }
}

export async function effacerEchecs(email: string) {
  await prismaSystem.tentativeConnexion.deleteMany({ where: { cle: cleTentative(email) } });
}

/** Vérifie le second facteur ; renvoie true si accepté (met à jour l'anti-rejeu ou consomme le code de secours). */
export async function verifierSecondFacteur(user: { id: string; totpSecret: string | null; totpDernierPas: number | null; totpCodesSecours: string[]; email: string; cabinetId: string | null }, code: string, ip?: string | null): Promise<boolean> {
  if (!user.totpSecret) return false;
  const pas = verifierTotp(dechiffrer(user.totpSecret), code, Date.now(), user.totpDernierPas);
  if (pas != null) {
    await prismaSystem.user.update({ where: { id: user.id }, data: { totpDernierPas: pas } });
    return true;
  }
  const restants = consommerCodeSecours(user.totpCodesSecours, code);
  if (restants) {
    await prismaSystem.user.update({ where: { id: user.id }, data: { totpCodesSecours: restants } });
    await journaliser("CODE_SECOURS", user.email, { ip, cabinetId: user.cabinetId, userId: user.id });
    return true;
  }
  return false;
}
