import { redirect } from "next/navigation";

// Raccourcis vers un onglet du journal comptable : ces fonctions vivent dans
// le journal (choix du dossier, de l'exercice) mais doivent se trouver depuis
// le menu et la recherche. Le dossier et l'exercice éventuels sont transmis.
export async function versOngletJournal(onglet: string, searchParams?: Promise<Record<string, string | string[] | undefined>>): Promise<never> {
  const p = (await searchParams) ?? {};
  const q = new URLSearchParams({ onglet });
  for (const k of ["clientId", "exercice"]) { const v = p[k]; if (typeof v === "string" && /^[\w-]{1,40}$/.test(v)) q.set(k, v); }
  redirect(`/comptabilite/journal?${q.toString()}`);
}
