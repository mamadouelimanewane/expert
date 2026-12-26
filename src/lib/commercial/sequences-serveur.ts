import { prismaSystem } from "@/lib/prisma";
import { isEmailSendConfigured } from "@/lib/email-send";
import { SLUGS_DEMO } from "@/lib/demo/jeu-demo";
import { etapeSequenceDue } from "./pilotage";
import { destinataire, envoyerMessage } from "./pilotage-serveur";

// Séquence d'accueil des nouveaux cabinets (J+1, J+3, J+7, 3 jours avant la
// fin de l'essai). Inactive tant qu'un opérateur ne l'a pas activée.

export const CLE_SEQUENCE = "sequenceAccueil";

export async function sequenceActive(): Promise<boolean> {
  const p = await prismaSystem.parametrePlateforme.findUnique({ where: { cle: CLE_SEQUENCE } });
  return (p?.valeur as { active?: boolean } | null)?.active === true;
}

export async function sequenceAccueil(maintenant = new Date()) {
  if (!(await sequenceActive())) return { active: false };
  if (!isEmailSendConfigured()) return { active: true, envoyes: 0, raison: "e-mail non configuré" };
  const cabinets = await prismaSystem.cabinet.findMany({
    where: { statut: { in: ["TRIAL", "ACTIVE"] }, createdAt: { gte: new Date(maintenant.getTime() - 45 * 86_400_000) }, marketingDesinscritLe: null, sequenceAccueilEtape: { lt: 4 } },
    select: { id: true, slug: true, pays: true, createdAt: true, trialExpiresAt: true, statut: true, sequenceAccueilEtape: true },
  });
  let envoyes = 0;
  for (const c of cabinets) {
    if (SLUGS_DEMO.has(c.slug)) continue;
    const e = etapeSequenceDue(c.createdAt, c.statut === "TRIAL" ? c.trialExpiresAt : null, c.sequenceAccueilEtape, maintenant);
    if (!e) continue;
    const d = await destinataire({ cabinetId: c.id });
    if (!d) continue;
    try {
      await envoyerMessage(d, e.objet, e.texte(c.pays), { type: "SEQUENCE", envoyePar: "séquence d'accueil" });
      await prismaSystem.cabinet.update({ where: { id: c.id }, data: { sequenceAccueilEtape: e.etape } });
      envoyes++;
    } catch (err) { console.error("Séquence d'accueil :", err); }
  }
  return { active: true, envoyes };
}
