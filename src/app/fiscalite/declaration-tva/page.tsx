import { versOngletJournal } from "@/lib/navigation/raccourci-journal";

// Projet de déclaration de TVA du mois et d'IS de l'exercice, calculé sur les écritures validées.
export default async function Raccourci({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  return versOngletJournal("declarations-etats", searchParams);
}
