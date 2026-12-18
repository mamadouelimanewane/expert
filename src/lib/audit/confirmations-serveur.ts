import { prismaSystem } from "@/lib/prisma";
import { sendEmail } from "@/lib/email-send";
import { urlPublique } from "@/lib/signature/serveur";
import { relanceDue, texteDemande, type TypeConfirmation } from "./confirmations";

type Demande = { id: string; cabinetId: string | null; clientId: string; type: string; tiersEmail: string; dateArrete: Date; soldeAttendu: number | null; message: string | null; token: string };

export async function envoyerDemandeConfirmation(d: Demande, relance = false) {
  const [cabinet, client] = await Promise.all([
    d.cabinetId ? prismaSystem.cabinet.findUnique({ where: { id: d.cabinetId }, select: { nom: true, raisonSociale: true } }) : null,
    prismaSystem.client.findFirst({ where: { id: d.clientId, cabinetId: d.cabinetId }, select: { companyName: true, firstName: true, lastName: true } }),
  ]);
  const entite = client?.companyName || [client?.firstName, client?.lastName].filter(Boolean).join(" ") || "l'entité auditée";
  const t = texteDemande({
    type: d.type as TypeConfirmation, cabinet: cabinet?.raisonSociale || cabinet?.nom || "Le cabinet", entite,
    dateArrete: d.dateArrete.toISOString(), soldeAttendu: d.soldeAttendu, message: d.message, lien: urlPublique(`/externe/confirmation/${d.token}`),
  });
  await sendEmail({ to: d.tiersEmail, subject: relance ? `Relance — ${t.sujet}` : t.sujet, text: t.corps });
}

/** Relances automatiques (tâche quotidienne). */
export async function relancerConfirmations(maintenant = new Date()) {
  const ouvertes = await prismaSystem.demandeConfirmation.findMany({ where: { statut: "ENVOYEE" }, take: 500 });
  let relancees = 0;
  for (const d of ouvertes) {
    if (!relanceDue(d, maintenant)) continue;
    try {
      await envoyerDemandeConfirmation(d, true);
      await prismaSystem.demandeConfirmation.update({ where: { id: d.id }, data: { relances: { increment: 1 }, derniereRelanceAt: maintenant } });
      relancees++;
    } catch { /* e-mail non configuré ou refusé : on réessaiera demain */ }
  }
  return relancees;
}
