import { redirect } from "next/navigation";

/**
 * L'ancien écran générait des feuilles de travail fictives dans le navigateur.
 * Le dossier CAC de référence est maintenant celui alimenté par les missions,
 * diligences, échantillons et revues persistés du module Audit.
 */
export default function DossierCompletAuditRedirect() {
  redirect("/audit/missions");
}
