import { versOngletJournal } from "@/lib/navigation/raccourci-journal";

// Balance générale et auxiliaire du dossier.
export default async function Raccourci({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  return versOngletJournal("balance", searchParams);
}
