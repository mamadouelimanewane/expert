"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertTriangle, Building2, Check } from "lucide-react";
import { toast } from "@/lib/toast";
import { champ, dateFr, json } from "@/components/secteur-public/outils";
import { Membres } from "@/components/formes/Membres";
import { Affectation } from "@/components/formes/Affectation";
import { Entreprenant } from "@/components/formes/Entreprenant";
import { confirmer } from "@/components/ui/Confirmation";

type Fiche = { libelle: string; famille: string; texte: string; referentiel: string; imposition: string; membres: "AUCUN" | "QUOTE_PART" | "PARTS"; affectation: string; obligations: string[] };
type Client = { id: string; nom: string; forme: string | null; formeSaisie: string | null; fiscalRegime: string; optionIS: boolean; dateOptionIS: string | null; activiteCgu: string | null; maisonMere: string | null; dateCreation: string | null; referentiel: string; imposition: { regime: string; libelle: string }; succursale: { echeance: string; jours: number; depasse: boolean; proche: boolean } | null };
type Onglet = "fiche" | "membres" | "affectation" | "entreprenant";
const REGIMES = { REEL_NORMAL: "Réel normal", REEL_SIMPLIFIE: "Réel simplifié", CGU: "Contribution globale unique (CGU)", CME: "CME", MICRO_ENTREPRISE: "Micro-entreprise" } as const;

export default function FormesJuridiquesPage() {
  const { data: session } = useSession();
  const role = String((session?.user as { role?: string } | undefined)?.role ?? "");
  const [catalogue, setCatalogue] = useState<Record<string, Fiche>>({});
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [onglet, setOnglet] = useState<Onglet>("fiche");
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const charger = () => json("/api/formes/clients").then((d) => { setCatalogue(d.catalogue); setClients(d.clients); }).catch(() => {});
  useEffect(() => { charger(); }, []);
  const c = clients.find((x) => x.id === clientId);
  const fiche = c?.forme ? catalogue[c.forme] : null;
  const maj = async (data: Record<string, unknown>) => { try { await json("/api/formes/clients", { method: "PATCH", body: JSON.stringify({ clientId, ...data }) }); await charger(); toast.success("Enregistré"); } catch (e) { toast.error((e as Error).message); } };

  const personnePhysique = c?.forme === "EI" || c?.forme === "ENTREPRENANT";
  const onglets: [Onglet, string][] = [["fiche", "Forme et obligations"]];
  if (fiche && fiche.membres !== "AUCUN") onglets.push(["membres", fiche.membres === "QUOTE_PART" ? "Membres et quotes-parts" : c?.forme?.startsWith("SCOOP") || c?.forme === "COOPCA" ? "Coopérateurs et parts" : "Associés et parts"]);
  if (fiche && (fiche.affectation === "QUOTE_PART" || fiche.affectation === "RISTOURNE")) onglets.push(["affectation", fiche.affectation === "RISTOURNE" ? "Excédent et ristournes" : "Répartition du résultat"]);
  if (personnePhysique || c?.fiscalRegime === "CGU") onglets.push(["entreprenant", "Registre et CGU"]);
  const actif = onglets.some(([o]) => o === onglet) ? onglet : "fiche";
  const parForme = Object.entries(catalogue).map(([code, f]) => ({ code, f, n: clients.filter((x) => x.forme === code).length })).filter((x) => x.n > 0);
  const sansForme = clients.filter((x) => !x.forme).length;
  const familles = [...new Set(Object.values(catalogue).map((f) => f.famille))];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Building2 /> Formes juridiques et régimes</h1>
        <p className="page-subtitle">La forme juridique de chaque client décide de son référentiel, de son imposition et de ses obligations : sociétés, GIE, coopératives, sociétés civiles, entreprenants, succursales. Registres des membres, répartition du résultat, ristournes et CGU.</p>
      </div>

      <div className="apix-card flex flex-wrap items-end gap-4 p-4">
        <label className="text-sm font-medium">Client
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={`${champ} mt-1 block min-w-72`}>
            <option value="">Vue d&apos;ensemble</option>
            {familles.map((fam) => { const l = clients.filter((x) => x.forme && catalogue[x.forme]?.famille === fam); return l.length ? <optgroup key={fam} label={fam}>{l.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</optgroup> : null; })}
            {sansForme > 0 && <optgroup label="Forme non renseignée">{clients.filter((x) => !x.forme).map((x) => <option key={x.id} value={x.id}>{x.nom}{x.formeSaisie ? ` (${x.formeSaisie})` : ""}</option>)}</optgroup>}
          </select>
        </label>
        <label className="text-sm font-medium">Exercice<input type="number" value={exercice} onChange={(e) => setExercice(Number(e.target.value) || new Date().getFullYear())} className={`${champ} mt-1 block w-28`} /></label>
        {c && <label className="text-sm font-medium">Forme juridique
          <select value={c.forme ?? ""} onChange={(e) => maj({ forme: e.target.value || null })} className={`${champ} mt-1 block`}>
            <option value="">Non renseignée</option>
            {familles.map((fam) => <optgroup key={fam} label={fam}>{Object.entries(catalogue).filter(([, f]) => f.famille === fam).map(([k, f]) => <option key={k} value={k}>{f.libelle}</option>)}</optgroup>)}
          </select></label>}
      </div>

      {!c && <div className="space-y-4">
        <div className="apix-card overflow-x-auto p-5">
          <p className="mb-3 font-semibold">Vos clients par forme juridique</p>
          <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Forme</th><th className="p-2">Famille</th><th className="p-2">Référentiel</th><th className="p-2 text-right">Clients</th></tr></thead>
            <tbody>{parForme.map(({ code, f, n }) => <tr key={code} className="border-b border-border"><td className="p-2 font-semibold">{f.libelle}</td><td className="p-2">{f.famille}</td><td className="p-2">{f.referentiel}</td><td className="p-2 text-right">{n}</td></tr>)}</tbody></table>
          {sansForme > 0 && <p className="mt-3 flex items-center gap-1 text-sm text-[#B45309]"><AlertTriangle size={14} /> {sansForme} client(s) sans forme juridique reconnue : choisissez-les ci-dessus pour la renseigner.</p>}
        </div>
        {clients.filter((x) => x.succursale && (x.succursale.depasse || x.succursale.proche)).map((x) => <p key={x.id} className="flex items-center gap-1 text-sm text-[#B91C1C]"><AlertTriangle size={14} /> {x.nom} : délai d&apos;apport de la succursale {x.succursale!.depasse ? "dépassé" : `dans ${x.succursale!.jours} jours`} ({dateFr(x.succursale!.echeance)}).</p>)}
      </div>}

      {c && <div className="flex flex-wrap gap-2">{onglets.map(([o, l]) => <button key={o} onClick={() => setOnglet(o)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${actif === o ? "bg-primary text-[#FFFFFF]" : "border border-border"}`}>{l}</button>)}</div>}

      {c && actif === "fiche" && (!fiche ? <p className="apix-card p-6 text-sm text-muted-foreground">Choisissez la forme juridique de ce client{c.formeSaisie ? ` (saisie actuelle : « ${c.formeSaisie} »)` : ""}.</p> : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="apix-card space-y-3 p-5 text-sm lg:col-span-2">
            <p className="text-lg font-bold">{fiche.libelle}</p>
            <p className="text-muted-foreground">{fiche.famille} · {fiche.texte} · référentiel {fiche.referentiel}</p>
            <p><b>Imposition :</b> {c.imposition.libelle}</p>
            <p className="font-semibold">Obligations à suivre</p>
            <ul className="space-y-1">{fiche.obligations.map((o) => <li key={o} className="flex items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[#006B3F]" /> {o}</li>)}</ul>
            <div className="flex flex-wrap gap-3 pt-2 text-xs">
              {fiche.referentiel === "SYCEBNL" && <Link href="/ebnl" className="underline">Ouvrir l&apos;espace Associations & ONG</Link>}
              {["SA", "SAS", "SASU", "SARL", "SUARL", "GIE"].includes(c.forme!) && <Link href="/cac" className="underline">Vérifier l&apos;obligation de commissaire aux comptes</Link>}
              <Link href="/legal/ag-generator" className="underline">Préparer l&apos;assemblée</Link>
            </div>
          </div>
          <div className="apix-card space-y-3 p-5 text-sm">
            <label className="block font-medium">Régime fiscal
              <select value={c.fiscalRegime} onChange={(e) => maj({ fiscalRegime: e.target.value })} className={`${champ} mt-1 block w-full`}>{Object.entries(REGIMES).filter(([k]) => k !== "CGU" || personnePhysique).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            {(c.fiscalRegime === "CGU" || personnePhysique) && <label className="block font-medium">Activité (taux de la CGU)
              <select value={c.activiteCgu ?? "NEGOCE"} onChange={(e) => maj({ activiteCgu: e.target.value })} className={`${champ} mt-1 block w-full`}><option value="NEGOCE">Livraisons de biens (2 %)</option><option value="SERVICES">Prestations de services (5 %)</option></select>
            </label>}
            {(fiche.imposition === "TRANSPARENCE" || c.forme === "SUARL") && <div className="space-y-2 rounded-lg border border-border p-3">
              <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={c.optionIS} onChange={async (e) => (!e.target.checked && !(await confirmer("L'option pour l'IS est en principe irrévocable. La retirer seulement pour corriger une erreur de saisie ?")) ? null : maj({ optionIS: e.target.checked }))} /> Option pour l&apos;impôt sur les sociétés</label>
              {c.optionIS && <label className="block">Date de notification<input type="date" value={c.dateOptionIS?.slice(0, 10) ?? ""} onChange={(e) => maj({ dateOptionIS: e.target.value || null })} className={`${champ} mt-1 block w-full`} /></label>}
              <p className="text-xs text-muted-foreground">À notifier avant la fin du quatrième mois de l&apos;exercice ; définitive et irrévocable (CGI, art. 4).</p>
            </div>}
            {c.forme === "SUCCURSALE" && <div className="space-y-2 rounded-lg border border-border p-3">
              <label className="block">Société mère<input defaultValue={c.maisonMere ?? ""} onBlur={(e) => e.target.value !== (c.maisonMere ?? "") && maj({ maisonMere: e.target.value || null })} className={`${champ} mt-1 block w-full`} /></label>
              <label className="block">Date de création de la succursale<input type="date" value={c.dateCreation?.slice(0, 10) ?? ""} onChange={(e) => maj({ dateCreation: e.target.value || null })} className={`${champ} mt-1 block w-full`} /></label>
              {c.succursale && <p className={`text-xs font-semibold ${c.succursale.depasse ? "text-[#B91C1C]" : c.succursale.proche ? "text-[#B45309]" : ""}`}>Apport à une société de droit local au plus tard le {dateFr(c.succursale.echeance)}{c.succursale.depasse ? " : délai dépassé, vérifier la dispense éventuelle" : ` (${c.succursale.jours} jours)`}.</p>}
            </div>}
          </div>
        </div>
      ))}

      {c && fiche && actif === "membres" && fiche.membres !== "AUCUN" && <Membres clientId={c.id} mode={fiche.membres} libelle={fiche.membres === "QUOTE_PART" ? "Membres" : "Porteurs de parts"} />}
      {c && actif === "affectation" && <Affectation clientId={c.id} nom={c.nom} exercice={exercice} role={role} />}
      {c && actif === "entreprenant" && <Entreprenant clientId={c.id} exercice={exercice} />}
    </div>
  );
}
