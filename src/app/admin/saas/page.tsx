import { redirect } from "next/navigation";

// L'ancienne console SaaS (barème d'offres périmé, gestes non tracés) est retirée : tout passe par le back-office.
export default function AncienneConsoleSaas() {
  redirect("/backoffice");
}
