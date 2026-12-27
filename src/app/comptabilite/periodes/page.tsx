import { versOngletJournal } from "@/lib/navigation/raccourci-journal";

// Verrouillage des périodes et clôture.
export default async function Raccourci({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  return versOngletJournal("periodes-cloture", searchParams);
}
