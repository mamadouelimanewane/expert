import { versOngletJournal } from "@/lib/navigation/raccourci-journal";

// Écritures récurrentes (abonnements : loyers, contrats, échéances) : dans la saisie du journal.
export default async function Raccourci({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  return versOngletJournal("saisie", searchParams);
}
