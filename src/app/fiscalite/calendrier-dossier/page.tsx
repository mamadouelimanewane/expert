import { versOngletJournal } from "@/lib/navigation/raccourci-journal";

// Calendrier fiscal du dossier relié au suivi des déclarations et à la liasse.
export default async function Raccourci({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  return versOngletJournal("calendrier-fiscal-liasse", searchParams);
}
