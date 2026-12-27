import { redirect } from "next/navigation";

// ─────────────────────────────────────────────────────────────────────────────
// Cette page présentait des « connecteurs » Senelec, Sonatel, CIE… affichés
// comme connectés, avec un nombre de factures récupérées et des relances
// WhatsApp simulées : aucun de ces raccordements n'existe. Les vrais outils
// sont la liste des pièces à réclamer (demandes aux clients par le portail,
// l'e-mail ou WhatsApp) et la réception des factures transmises par e-mail.
// ─────────────────────────────────────────────────────────────────────────────
export default function ConnecteursFacturesRedirect() {
  redirect("/comptabilite/pieces-a-reclamer");
}
