import { prismaSystem } from "@/lib/prisma";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { urlPortailClient } from "@/lib/portail/lien";
import { lienWhatsApp, normaliserTelephoneSN } from "./pieces-manquantes";
import { balanceAgee, delaiMoyenPaiement, joursDeRetard, messageRecouvrement, relanceAFaire, type FactureDue, type Suivi } from "./recouvrement";

export async function tableauRecouvrement(cabinetId: string, maintenant = new Date()) {
  const [ouvertes, payees, suivis] = await Promise.all([
    prismaSystem.invoice.findMany({ where: { cabinetId, status: { in: ["SENT", "OVERDUE"] } }, select: { id: true, clientId: true, invoiceNumber: true, dueDate: true, total: true, issueDate: true }, orderBy: { dueDate: "asc" }, take: 5000 }),
    prismaSystem.invoice.findMany({ where: { cabinetId, status: "PAID", paidDate: { gte: new Date(maintenant.getTime() - 365 * 86_400_000) } }, select: { issueDate: true, paidDate: true }, take: 5000 }),
    prismaSystem.suiviRecouvrement.findMany({ where: { cabinetId }, take: 10000 }),
  ]);
  const ids = [...new Set(ouvertes.map((f) => f.clientId))];
  const [clients, cabinet] = await Promise.all([
    prismaSystem.client.findMany({ where: { cabinetId, id: { in: ids } }, select: { id: true, companyName: true, firstName: true, lastName: true, email: true, phone: true, portalEnabled: true, portalToken: true } }),
    prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { nom: true, raisonSociale: true } }),
  ]);
  const nomCabinet = cabinet?.raisonSociale || cabinet?.nom || "Votre cabinet comptable";
  const suiviDe = new Map(suivis.map((s) => [s.invoiceId, s]));
  const parClient = clients.map((c) => {
    const factures = ouvertes.filter((f) => f.clientId === c.id);
    const nom = c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Client";
    const lignes = factures.map((f) => { const s = suiviDe.get(f.id); return { ...f, jours: maintenant > f.dueDate ? joursDeRetard(f.dueDate, maintenant) : 0, echue: maintenant > f.dueDate, niveauAtteint: s?.niveau ?? 0, derniereRelance: s?.derniereRelance ?? null, promesseLe: s?.promesseLe ?? null, note: s?.note ?? null, aFaire: relanceAFaire(f, s ? { niveau: s.niveau, derniereRelance: s.derniereRelance, promesseLe: s.promesseLe } : undefined, maintenant) }; });
    return { clientId: c.id, nom, email: c.email && /.+@.+\..+/.test(c.email) ? c.email : null, telephone: normaliserTelephoneSN(c.phone), lienPaiement: c.portalEnabled && c.portalToken ? urlPortailClient(c.portalToken) : null, balance: balanceAgee(factures, maintenant), factures: lignes };
  }).sort((a, b) => (b.balance.total - b.balance.aEchoir) - (a.balance.total - a.balance.aEchoir));
  return { nomCabinet, parClient, global: balanceAgee(ouvertes, maintenant), delaiMoyen: delaiMoyenPaiement(payees) };
}

/** Message et destinataires pour relancer un client sur ses factures échues au niveau donné (le plus haut dû par défaut). */
export async function preparerRelance(cabinetId: string, clientId: string, invoiceIds: string[] | null, maintenant = new Date()) {
  const t = await tableauRecouvrement(cabinetId, maintenant);
  const c = t.parClient.find((x) => x.clientId === clientId);
  if (!c) return null;
  const factures = c.factures.filter((f) => f.echue && (!invoiceIds || invoiceIds.includes(f.id)));
  if (!factures.length) return null;
  const niveau = Math.max(...factures.map((f) => Math.min(4, Math.max(f.aFaire ?? 0, f.niveauAtteint + 1, 1))));
  const { sujet, texte } = messageRecouvrement({ niveau, nomClient: c.nom, nomCabinet: t.nomCabinet, factures: factures as FactureDue[], lienPaiement: c.lienPaiement, maintenant });
  return { client: c, factures, niveau, sujet, texte, lienWhatsApp: c.telephone ? lienWhatsApp(c.telephone, texte) : null };
}

export async function tracerRelance(cabinetId: string, clientId: string, factureIds: string[], niveau: number, maintenant = new Date()) {
  for (const invoiceId of factureIds) {
    await prismaSystem.suiviRecouvrement.upsert({ where: { invoiceId }, create: { cabinetId, clientId, invoiceId, niveau, derniereRelance: maintenant }, update: { niveau, derniereRelance: maintenant } });
  }
  await prismaSystem.invoice.updateMany({ where: { cabinetId, id: { in: factureIds }, status: "SENT", dueDate: { lt: maintenant } }, data: { status: "OVERDUE" } });
}

/** Tâche quotidienne : relances d'honoraires automatiques par e-mail (niveaux 1 à 3) pour les cabinets qui l'ont activé. */
export async function relancesHonorairesAutomatiques(maintenant = new Date()) {
  if (!isEmailSendConfigured()) return { envoyees: 0, raison: "e-mail non configuré" };
  const reglages = await prismaSystem.reglageRappels.findMany({ where: { relanceHonorairesAuto: true }, take: 500 });
  let envoyees = 0;
  for (const r of reglages) {
    const t = await tableauRecouvrement(r.cabinetId, maintenant);
    for (const c of t.parClient) {
      const dues = c.factures.filter((f) => f.aFaire && f.aFaire <= 3);
      if (!dues.length || !c.email) continue;
      const niveau = Math.max(...dues.map((f) => f.aFaire!));
      const { sujet, texte } = messageRecouvrement({ niveau, nomClient: c.nom, nomCabinet: t.nomCabinet, factures: dues as FactureDue[], lienPaiement: c.lienPaiement, maintenant });
      try { await sendEmail({ to: c.email, subject: sujet, text: texte }); await tracerRelance(r.cabinetId, c.clientId, dues.map((f) => f.id), niveau, maintenant); envoyees++; } catch { /* suivant */ }
    }
  }
  return { cabinets: reglages.length, envoyees };
}
export type { Suivi };
