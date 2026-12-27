import { versOngletJournal } from "@/lib/navigation/raccourci-journal";

// Grand livre et lettrage des comptes de tiers.
export default async function Raccourci({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  return versOngletJournal("grand-livre-lettrage", searchParams);
}
