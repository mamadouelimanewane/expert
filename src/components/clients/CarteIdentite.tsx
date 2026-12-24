import Link from "next/link";
import { codeForme, FORMES_JURIDIQUES, impositionEffective } from "@/lib/formes/catalogue";

const TYPES_PUBLICS: Record<string, string> = { ETABLISSEMENT_PUBLIC: "Établissement public", AGENCE: "Agence ou structure assimilée", SOCIETE_NATIONALE: "Société nationale", SPPM: "Société à participation publique majoritaire" };
const REGIMES: Record<string, string> = { REEL_NORMAL: "Réel normal", REEL_SIMPLIFIE: "Réel simplifié", CME: "CME", MICRO_ENTREPRISE: "Micro-entreprise", CGU: "Contribution globale unique" };

export type IdentiteClient = { type: string; fiscalRegime: string; formeJuridique?: string | null; referentiel?: string | null; secteurPublic?: string | null; tutelle?: string | null; optionIS?: boolean | null };

// Carte d'identité du dossier : forme, imposition, référentiel, régime, statut public, avec un lien vers chaque espace.
export function CarteIdentite({ c }: { c: IdentiteClient }) {
  const code = codeForme(c.formeJuridique) ?? (c.type === "ASSOCIATION" ? "ASSOCIATION" : null);
  const forme = code ? FORMES_JURIDIQUES[code] : null;
  const imp = impositionEffective(code, !!c.optionIS);
  const ref = c.referentiel ?? forme?.referentiel ?? "SYSCOHADA";
  const cases: { label: string; valeur: string; lien?: string; alerte?: boolean }[] = [
    { label: "Forme juridique", valeur: forme?.libelle ?? (c.formeJuridique ? `${c.formeJuridique} (non reconnue)` : "Non renseignée"), lien: "/formes-juridiques", alerte: !forme },
    { label: "Imposition", valeur: imp.libelle, lien: "/formes-juridiques" },
    { label: "Régime fiscal", valeur: REGIMES[c.fiscalRegime] ?? c.fiscalRegime },
    { label: "Référentiel comptable", valeur: ref === "SYCEBNL" ? "SYCEBNL (entité à but non lucratif)" : "SYSCOHADA révisé", lien: ref === "SYCEBNL" ? "/ebnl" : undefined },
  ];
  if (c.secteurPublic) cases.push({ label: "Secteur public", valeur: `${TYPES_PUBLICS[c.secteurPublic] ?? c.secteurPublic}${c.tutelle ? ` · tutelle : ${c.tutelle}` : ""}`, lien: "/secteur-public" });
  return (
    <div className="apix-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Carte d'identité du dossier">
      {cases.map((x) => (
        <div key={x.label} className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{x.label}</p>
          <p className={`text-sm font-semibold ${x.alerte ? "text-[#B45309]" : ""}`}>{x.valeur}</p>
          {x.lien && <Link href={x.lien} className="text-xs text-primary underline">Ouvrir l&apos;espace</Link>}
        </div>
      ))}
    </div>
  );
}
