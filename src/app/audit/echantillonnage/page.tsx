"use client";

import { useEffect, useMemo, useState } from "react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { appel, champ, fcfa, Pastille, Tuile } from "@/components/financement/ui";
import { evaluerAttributs, evaluerMonetaire, tailleAttributs, tailleMonetaire, tirageAleatoire, tirageMonetaire, tirageSystematique, type Element } from "@/lib/audit/echantillonnage";
import { toast } from "@/lib/toast";

type Mode = "MONETAIRE" | "ATTRIBUTS";
type Mission = { id: string; titre: string; client: string };

/** « référence ; montant » par ligne (séparateur ; , ou tabulation), en-tête ignoré. */
function lirePopulation(texte: string): Element[] {
  return texte.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const c = l.split(/[;\t]|,(?=\s*-?\d)/);
    const montant = Number((c[c.length - 1] ?? "").replace(/\s/g, "").replace(",", "."));
    return { ref: (c.length > 1 ? c.slice(0, -1).join(" ") : l).trim().slice(0, 200), montant };
  }).filter((x) => Number.isFinite(x.montant));
}

export default function EchantillonnagePage() {
  const [mode, setMode] = useState<Mode>("MONETAIRE");
  const [confiance, setConfiance] = useState(95);
  const [tolerable, setTolerable] = useState("");
  const [attendue, setAttendue] = useState("0");
  const [population, setPopulation] = useState("");
  const [graine, setGraine] = useState(() => Math.floor(Date.now() % 1_000_000));
  const [methode, setMethode] = useState<"MONETARY" | "RANDOM" | "SYSTEMATIC">("MONETARY");
  const [anomaliesTxt, setAnomaliesTxt] = useState("");
  const [deviations, setDeviations] = useState(0);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [missionId, setMissionId] = useState("");
  const [procedure, setProcedure] = useState("");
  useEffect(() => { appel<{ missions: Mission[] }>("/api/audit/methode").then((r) => setMissions(r.missions)).catch(() => {}); }, []);

  const elements = useMemo(() => lirePopulation(population), [population]);
  const valeur = elements.reduce((s, e) => s + Math.abs(e.montant), 0);
  const conf = confiance / 100;
  const taille = mode === "MONETAIRE"
    ? tailleMonetaire({ valeurPopulation: valeur, anomalieTolerable: Number(tolerable) || 0, anomalieAttendue: Number(attendue) || 0, confiance: conf })
    : tailleAttributs({ tauxTolerable: (Number(tolerable) || 0) / 100, tauxAttendu: (Number(attendue) || 0) / 100, confiance: conf, population: elements.length || undefined });
  const n = "taille" in taille ? taille.taille : 0;
  const tirage = (() => {
    if (!n || !elements.length) return null;
    if (mode === "MONETAIRE" && methode === "MONETARY") { const t = tirageMonetaire(elements, n, graine); return { intervalle: t.intervalle, depart: t.depart, liste: t.selection }; }
    const idx = methode === "SYSTEMATIC" ? tirageSystematique(elements.length, n, graine) : tirageAleatoire(elements.length, n, graine);
    return { intervalle: valeur / n, depart: 0, liste: idx.map((i) => ({ ...elements[i], index: i, cle: false })) };
  })();

  const evaluation = (() => {
    if (!tirage) return null;
    if (mode === "ATTRIBUTS") return { type: "A" as const, r: evaluerAttributs({ taille: tirage.liste.length, deviations, confiance: conf, tauxTolerable: (Number(tolerable) || 0) / 100 }) };
    const anomalies = anomaliesTxt.split(/\r?\n/).map((l) => l.split(/[;\t]/)).filter((c) => c.length >= 2).map((c) => { const ref = c[0].trim(); const el = tirage.liste.find((x) => x.ref === ref); return { ref, valeurComptable: el?.montant ?? Number(c[1]), valeurAuditee: Number(c[c.length - 1].replace(/\s/g, "").replace(",", ".")) }; }).filter((a) => Number.isFinite(a.valeurAuditee) && Number.isFinite(a.valeurComptable));
    return { type: "M" as const, nb: anomalies.length, r: evaluerMonetaire({ anomalies, intervalle: tirage.intervalle, confiance: conf, anomalieTolerable: Number(tolerable) || 0 }) };
  })();

  const enregistrer = async () => {
    if (!missionId || !tirage || !procedure.trim()) return toast.error("Choisissez la mission, la référence de procédure et effectuez le tirage.");
    const refs = [...new Set(tirage.liste.map((x) => x.ref))];
    const exceptions = mode === "ATTRIBUTS" ? deviations : evaluation?.type === "M" ? evaluation.nb : 0;
    const param = mode === "MONETAIRE" ? `unités monétaires, confiance ${confiance} %, anomalie tolérable ${fcfa(Number(tolerable))}, attendue ${fcfa(Number(attendue))}, intervalle ${fcfa(tirage.intervalle)}` : `attributs, confiance ${confiance} %, taux tolérable ${tolerable} %, attendu ${attendue} %`;
    try {
      await appel("/api/audit/samples", { method: "POST", body: JSON.stringify({
        missionId, procedureReference: procedure, method: methode, populationSize: elements.length, sampleSize: refs.length, selectedItems: refs,
        populationDescription: `${elements.length} éléments pour ${fcfa(valeur)} — ${param} — graine ${graine} (tirage reproductible).`,
        exceptionsCount: exceptions, exceptionDetails: exceptions ? (mode === "ATTRIBUTS" ? `${deviations} déviation(s) constatée(s).` : anomaliesTxt.slice(0, 4000)) : null,
        conclusion: evaluation ? (evaluation.r.acceptable ? (exceptions ? "EXCEPTION" : "NO_EXCEPTION") : "EXCEPTION") : "PENDING",
      }) });
      toast.success("Échantillon enregistré au dossier ; il attend la revue indépendante.");
    } catch (x) { toast.error(x instanceof Error ? x.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Audit" titre="Échantillonnage (ISA 530)" description="Taille d'échantillon calculée, tirage reproductible à partir d'une graine, évaluation et extrapolation. En unités monétaires pour les tests de détail, par attributs pour les tests des contrôles. Les éléments dont le montant dépasse l'intervalle sont tous sélectionnés." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="apix-card space-y-3 p-5">
          <div className="flex gap-2">{(["MONETAIRE", "ATTRIBUTS"] as Mode[]).map((m) => <button key={m} onClick={() => { setMode(m); setMethode(m === "MONETAIRE" ? "MONETARY" : "RANDOM"); }} className={`rounded-lg px-3 py-1.5 text-sm ${mode === m ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{m === "MONETAIRE" ? "Test de détail (unités monétaires)" : "Test des contrôles (attributs)"}</button>)}</div>
          <div className="grid grid-cols-3 gap-2">
            <label className="block text-sm font-medium">Confiance (%)<select className={champ} value={confiance} onChange={(e) => setConfiance(Number(e.target.value))}>{[80, 90, 95, 99].map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
            <label className="block text-sm font-medium">{mode === "MONETAIRE" ? "Anomalie tolérable (FCFA)" : "Taux tolérable (%)"}<input className={champ} inputMode="decimal" value={tolerable} onChange={(e) => setTolerable(e.target.value)} /></label>
            <label className="block text-sm font-medium">{mode === "MONETAIRE" ? "Anomalie attendue (FCFA)" : "Taux attendu (%)"}<input className={champ} inputMode="decimal" value={attendue} onChange={(e) => setAttendue(e.target.value)} /></label>
          </div>
          <label className="block text-sm font-medium">Population : une ligne par élément, « référence ; montant »<textarea className={`${champ} font-mono text-xs`} rows={8} value={population} onChange={(e) => setPopulation(e.target.value)} placeholder={"FAC-0001;1250000\nFAC-0002;380000"} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-medium">Méthode de tirage<select className={champ} value={methode} onChange={(e) => setMethode(e.target.value as typeof methode)}>{mode === "MONETAIRE" && <option value="MONETARY">Unités monétaires</option>}<option value="RANDOM">Aléatoire</option><option value="SYSTEMATIC">Systématique</option></select></label>
            <label className="block text-sm font-medium">Graine du tirage<input type="number" className={champ} value={graine} onChange={(e) => setGraine(Number(e.target.value) || 0)} /></label>
          </div>
          <p className="text-xs text-muted-foreground">Conservez la graine : la même population et la même graine redonnent exactement le même échantillon.</p>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Tuile libelle="Population" valeur={`${elements.length} éléments`} aide={fcfa(valeur)} />
            <Tuile libelle="Taille de l'échantillon" valeur={"taille" in taille ? taille.taille : "—"} aide={"erreur" in taille ? taille.erreur : mode === "MONETAIRE" && "intervalle" in taille ? `Intervalle ${fcfa(taille.intervalle)}` : "deviationsAdmises" in taille ? `${taille.deviationsAdmises} déviation(s) admise(s)` : undefined} />
          </div>
          {tirage && (
            <div className="apix-card max-h-72 overflow-y-auto p-3">
              <p className="mb-2 text-sm font-medium">{tirage.liste.length} élément(s) sélectionné(s){mode === "MONETAIRE" && methode === "MONETARY" ? ` — départ ${fcfa(tirage.depart)}` : ""}</p>
              <ul className="space-y-0.5 font-mono text-xs">{tirage.liste.map((x, i) => <li key={i} className="flex justify-between gap-2"><span>{x.ref}</span><span>{fcfa(x.montant)} {x.cle && <Pastille ton="bleu">clé</Pastille>}</span></li>)}</ul>
            </div>
          )}
          {tirage && (
            <div className="apix-card space-y-2 p-4">
              <p className="text-sm font-semibold">Évaluation</p>
              {mode === "ATTRIBUTS" ? <label className="block text-sm">Déviations constatées<input type="number" min={0} className={champ} value={deviations} onChange={(e) => setDeviations(Number(e.target.value) || 0)} /></label>
                : <label className="block text-sm">Anomalies : « référence ; valeur auditée » par ligne<textarea className={`${champ} font-mono text-xs`} rows={3} value={anomaliesTxt} onChange={(e) => setAnomaliesTxt(e.target.value)} /></label>}
              {evaluation?.type === "M" && <p className="text-sm">Anomalie extrapolée {fcfa(evaluation.r.extrapolee)} · borne supérieure {fcfa(evaluation.r.borneSuperieure)} — <Pastille ton={evaluation.r.acceptable ? "vert" : "rouge"}>{evaluation.r.acceptable ? "sous l'anomalie tolérable" : "au-delà de l'anomalie tolérable"}</Pastille></p>}
              {evaluation?.type === "A" && <p className="text-sm">Taux observé {(evaluation.r.tauxObserve * 100).toFixed(1)} % · taux maximal {(evaluation.r.tauxMaximal * 100).toFixed(1)} % — <Pastille ton={evaluation.r.acceptable ? "vert" : "rouge"}>{evaluation.r.acceptable ? "contrôle fiable" : "contrôle non fiable"}</Pastille></p>}
              {evaluation && !evaluation.r.acceptable && <p className="text-xs text-amber-700 dark:text-amber-300">{mode === "MONETAIRE" ? "Étendre les tests, demander la correction ou apprécier l'incidence (ISA 530 §14, ISA 450)." : "Ne pas s'appuyer sur ce contrôle : relever le risque lié au contrôle et étendre les procédures de substance."}</p>}
            </div>
          )}
          <div className="apix-card grid gap-2 p-4 sm:grid-cols-2">
            <select className={champ} value={missionId} onChange={(e) => setMissionId(e.target.value)}><option value="">Mission d&apos;audit…</option>{missions.map((m) => <option key={m.id} value={m.id}>{m.titre} — {m.client}</option>)}</select>
            <input className={champ} value={procedure} onChange={(e) => setProcedure(e.target.value)} placeholder="Référence de la procédure (ex. PRG-CLIENTS-1)" />
            <button onClick={enregistrer} className="apix-btn rounded-lg px-3 py-2 text-sm sm:col-span-2">Enregistrer au dossier de la mission</button>
          </div>
        </div>
      </div>
    </div>
  );
}
