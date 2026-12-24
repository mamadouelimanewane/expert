import { prismaSystem } from "@/lib/prisma";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { urlPortailClient } from "@/lib/portail/lien";
import { messageSynthese, syntheseMensuelle } from "./synthese-mensuelle";

export const moisEcoule = (maintenant = new Date()) => { const m = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - 1, 1)); return `${m.getUTCFullYear()}-${String(m.getUTCMonth() + 1).padStart(2, "0")}`; };

/** Synthèses du mois pour les dossiers d'un cabinet tenus dans le journal comptable. */
export async function synthesesDuCabinet(cabinetId: string, mois: string, clientId?: string) {
  const repere = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0));
  const exercicesDecales = await prismaSystem.exerciceComptable.findMany({ where: { cabinetId, debut: { lte: repere }, fin: { gte: repere } }, select: { clientId: true, code: true } });
  const exerciceDe = (cid: string) => exercicesDecales.find((x) => x.clientId === cid)?.code ?? repere.getUTCFullYear();
  const exercice = repere.getUTCFullYear();
  const dossiers = await prismaSystem.ligneEcriture.findMany({ where: { cabinetId, exercice: { in: [...new Set([exercice, ...exercicesDecales.map((x) => x.code)])] }, validee: true, ...(clientId ? { clientId } : {}) }, select: { clientId: true }, distinct: ["clientId"], take: 1000 });
  if (!dossiers.length) return [];
  const [clients, cabinet, envois] = await Promise.all([
    prismaSystem.client.findMany({ where: { cabinetId, id: { in: dossiers.map((d) => d.clientId) }, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true, email: true, portalEnabled: true, portalToken: true } }),
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true } }),
    prismaSystem.rappelClient.findMany({ where: { cabinetId, canal: "SYNTHESE", objets: { has: `SYNTHESE:${mois}` } }, select: { clientId: true, createdAt: true } }),
  ]);
  const nomCabinet = cabinet?.raisonSociale || cabinet?.nom || "Votre cabinet comptable";
  const res = [];
  for (const c of clients) {
    const lignes = await prismaSystem.ligneEcriture.findMany({ where: { cabinetId, clientId: c.id, exercice: exerciceDe(c.id), validee: true }, select: { compte: true, debit: true, credit: true, date: true }, take: 200000 });
    const s = syntheseMensuelle(lignes, mois);
    const nom = c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Madame, Monsieur";
    const { sujet, texte } = messageSynthese({ nomClient: nom, nomCabinet, s, lienPortail: c.portalEnabled && c.portalToken ? urlPortailClient(c.portalToken) : null });
    res.push({ clientId: c.id, nom, email: c.email && /.+@.+\..+/.test(c.email) ? c.email : null, synthese: s, sujet, texte, envoyeeLe: envois.find((e) => e.clientId === c.id)?.createdAt ?? null });
  }
  return res;
}

export async function envoyerSynthese(cabinetId: string, d: { clientId: string; email: string | null; sujet: string; texte: string }, mois: string, auto: boolean, parId?: string) {
  if (!d.email) throw new Error("Adresse e-mail du client absente.");
  await sendEmail({ to: d.email, subject: d.sujet, text: d.texte });
  await prismaSystem.rappelClient.create({ data: { cabinetId, clientId: d.clientId, canal: "SYNTHESE", auto, objets: [`SYNTHESE:${mois}`], parId: parId ?? null } });
}

/** Le 5 du mois : synthèse du mois écoulé aux clients des cabinets qui l'ont activée, si le mois a des écritures validées. */
export async function synthesesAutomatiques(maintenant = new Date()) {
  if (maintenant.getUTCDate() !== 5 || !isEmailSendConfigured()) return { envoyees: 0 };
  const mois = moisEcoule(maintenant);
  const reglages = await prismaSystem.reglageRappels.findMany({ where: { syntheseMensuelle: true }, take: 500 });
  let envoyees = 0;
  for (const r of reglages) {
    for (const d of await synthesesDuCabinet(r.cabinetId, mois)) {
      if (d.envoyeeLe || !d.email || !d.synthese.ecritures) continue;
      try { await envoyerSynthese(r.cabinetId, d, mois, true); envoyees++; } catch { /* suivant */ }
    }
  }
  return { mois, envoyees };
}
