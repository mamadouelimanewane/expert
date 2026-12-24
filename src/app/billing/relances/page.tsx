import { redirect } from "next/navigation";

// L'ancien écran de relances est remplacé par le recouvrement des honoraires
// (balance âgée, relances graduées, promesses, paiement en ligne).
export default function RelancesRedirect() {
  redirect("/billing/recouvrement");
}
