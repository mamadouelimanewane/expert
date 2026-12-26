"use client";

import { useEffect, useState } from "react";
import { appel, bouton, champ, EnteteRH, Message } from "@/components/rh/ui";
import type { ParametresRH, TypeAbsence } from "@/lib/rh/parametres";

type Membre = { id: string; name: string; email: string; role: string };
type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
const JOURS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const CATEGORIES: [string, string][] = [["PRODUCTION", "Production"], ["CONSEIL", "Conseil"], ["AUDIT", "Audit"], ["DEPLACEMENT", "Déplacement"], ["REUNION", "Réunion"], ["AUTRE", "Autre"]];

function Bloc({ titre, aide, children }: { titre: string; aide?: string; children: React.ReactNode }) {
  return <section className="space-y-3 rounded-2xl border border-border bg-card p-5"><div><h2 className="font-bold">{titre}</h2>{aide && <p className="text-xs text-muted-foreground">{aide}</p>}</div>{children}</section>;
}

export default function ParametresRHPage() {
  const [p, setP] = useState<ParametresRH | null>(null);
  const [personnel, setPersonnel] = useState<Membre[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [suggestion, setSuggestion] = useState<{ taux: number | null; note: string } | null>(null);
  const [msg, setMsg] = useState<{ t: string; type: "erreur" | "ok" } | null>(null);
  const [feries, setFeries] = useState("");
  const [portefeuilleDe, setPortefeuilleDe] = useState("");
  const [filtre, setFiltre] = useState("");

  useEffect(() => {
    void (async () => {
      const r = await appel<{ direction: boolean; parametres: ParametresRH; personnel: Membre[]; suggestion: { taux: number | null; note: string } }>("/api/rh/parametres");
      if (!r.ok || !r.data.direction) { setMsg({ t: r.data.error ?? "Paramètres réservés à la direction du cabinet.", type: "erreur" }); return; }
      setP(r.data.parametres); setPersonnel(r.data.personnel); setSuggestion(r.data.suggestion); setFeries(r.data.parametres.joursFeries.join("\n"));
      const c = await fetch("/api/clients?limit=1000&isActive=true").then((x) => x.json()).catch(() => ({}));
      setClients(c.clients ?? c.data ?? []);
    })();
  }, []);
  if (!p) return <main className="mx-auto max-w-5xl space-y-5 p-6"><EnteteRH titre="Paramètres RH" sousTitre="Chargement…" />{msg && <Message texte={msg.t} type={msg.type} />}</main>;

  const maj = (patch: Partial<ParametresRH>) => setP({ ...p, ...patch });
  const nom = (m: Membre) => m.name || m.email;
  const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ");
  const parUser = (cle: "objectifsHeures" | "tauxVente" | "partsAssocies" | "prelevementsMensuels", id: string, v: string) => {
    const copie = { ...p[cle] }; if (v === "") delete copie[id]; else copie[id] = Number(v); maj({ [cle]: copie } as Partial<ParametresRH>);
  };
  const majType = (i: number, patch: Partial<TypeAbsence>) => maj({ typesAbsence: p.typesAbsence.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const enregistrer = async () => {
    const dates = feries.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    const mauvaises = dates.filter((x) => !/^\d{4}-\d{2}-\d{2}$/.test(x));
    if (mauvaises.length) { setMsg({ t: `Jours fériés au format AAAA-MM-JJ : ${mauvaises.join(", ")}`, type: "erreur" }); return; }
    const r = await appel<{ parametres: ParametresRH }>("/api/rh/parametres", "PUT", { ...p, joursFeries: dates });
    setMsg(r.ok ? { t: "Paramètres enregistrés.", type: "ok" } : { t: r.data.error ?? "Enregistrement impossible.", type: "erreur" });
    if (r.ok) setP(r.data.parametres);
  };
  const associes = personnel.filter((m) => p.associes.includes(m.id));
  const portefeuille = new Set(p.portefeuilles[portefeuilleDe] ?? []);
  const basculerClient = (id: string) => { const s = new Set(portefeuille); if (s.has(id)) s.delete(id); else s.add(id); maj({ portefeuilles: { ...p.portefeuilles, [portefeuilleDe]: [...s] } }); };

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-6">
      <EnteteRH titre="Paramètres RH" sousTitre="Tout est réglable : direction, temps, congés, portefeuilles, associés et comptabilisation de la paie." />
      {msg && <Message texte={msg.t} type={msg.type} />}

      <Bloc titre="Direction et validation" aide="Les associés (et les administrateurs) voient les salaires, les coûts et les rémunérations ; les autres collaborateurs ne voient que leurs propres données.">
        <div className="grid gap-2 md:grid-cols-3">{personnel.map((m) => <label key={m.id} className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={p.associes.includes(m.id)} onChange={(e) => maj({ associes: e.target.checked ? [...p.associes, m.id] : p.associes.filter((x) => x !== m.id) })} />{nom(m)}</label>)}</div>
        <label className="block text-xs font-semibold text-muted-foreground">Qui valide les congés ?<select className={`${champ} mt-1 max-w-sm`} value={p.validationConges} onChange={(e) => maj({ validationConges: e.target.value as ParametresRH["validationConges"] })}><option value="ASSOCIE">Un associé ou un administrateur</option><option value="ADMIN">Un administrateur uniquement</option><option value="RESPONSABLE">Le responsable désigné (ou la direction)</option></select></label>
        {p.validationConges === "RESPONSABLE" && <div className="grid gap-2 md:grid-cols-2">{personnel.map((m) => <label key={m.id} className="text-xs font-semibold text-muted-foreground">Responsable de {nom(m)}<select className={`${champ} mt-1`} value={p.responsables[m.id] ?? ""} onChange={(e) => { const r = { ...p.responsables }; if (e.target.value) r[m.id] = e.target.value; else delete r[m.id]; maj({ responsables: r }); }}><option value="">—</option>{personnel.filter((x) => x.id !== m.id).map((x) => <option key={x.id} value={x.id}>{nom(x)}</option>)}</select></label>)}</div>}
      </Bloc>

      <Bloc titre="Temps et coûts" aide="Heures disponibles par an pour le coût horaire réel ; catégories de temps comptées comme facturables ; objectifs annuels et taux de vente par personne.">
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-xs font-semibold text-muted-foreground">Heures disponibles par an<input type="number" className={`${champ} mt-1 w-40`} value={p.heuresAnnuellesDisponibles} onChange={(e) => maj({ heuresAnnuellesDisponibles: Number(e.target.value) })} /></label>
          <div className="flex flex-wrap gap-3 text-sm">{CATEGORIES.map(([c, l]) => <label key={c} className="inline-flex items-center gap-1"><input type="checkbox" checked={p.categoriesFacturables.includes(c)} onChange={(e) => maj({ categoriesFacturables: e.target.checked ? [...p.categoriesFacturables, c] : p.categoriesFacturables.filter((x) => x !== c) })} />{l}</label>)}</div>
        </div>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Collaborateur</th><th className="py-1">Objectif annuel d&apos;heures facturables</th><th className="py-1">Taux de vente horaire</th></tr></thead>
          <tbody>{personnel.map((m) => <tr key={m.id} className="border-t border-border"><td className="py-1">{nom(m)}</td><td className="py-1"><input type="number" className={`${champ} w-40`} value={p.objectifsHeures[m.id] ?? ""} onChange={(e) => parUser("objectifsHeures", m.id, e.target.value)} /></td><td className="py-1"><input type="number" className={`${champ} w-40`} value={p.tauxVente[m.id] ?? ""} onChange={(e) => parUser("tauxVente", m.id, e.target.value)} /></td></tr>)}</tbody>
        </table>
      </Bloc>

      <Bloc titre="Congés" aide={suggestion?.note}>
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-xs font-semibold text-muted-foreground">Jours acquis par mois de service<input type="number" step="0.1" className={`${champ} mt-1 w-40`} value={p.joursCongesParMois ?? ""} placeholder="à fixer" onChange={(e) => maj({ joursCongesParMois: e.target.value === "" ? null : Number(e.target.value) })} /></label>
          <label className="text-xs font-semibold text-muted-foreground">Début du compteur (reprise des soldes)<input type="date" className={`${champ} mt-1`} value={p.debutCompteurConges ?? ""} onChange={(e) => maj({ debutCompteurConges: e.target.value || null })} /></label>
          <div className="text-sm"><p className="text-xs font-semibold text-muted-foreground">Jours décomptés</p><div className="mt-1 flex gap-2">{JOURS.map((j, i) => <label key={j} className="inline-flex items-center gap-1"><input type="checkbox" checked={p.joursOuvrables.includes(i)} onChange={(e) => maj({ joursOuvrables: e.target.checked ? [...p.joursOuvrables, i].sort() : p.joursOuvrables.filter((x) => x !== i) })} />{j}</label>)}</div></div>
        </div>
        <label className="block text-xs font-semibold text-muted-foreground">Jours fériés (un par ligne, AAAA-MM-JJ ; les fêtes religieuses varient chaque année : à mettre à jour)<textarea rows={4} className={`${champ} mt-1 font-mono`} value={feries} onChange={(e) => setFeries(e.target.value)} /></label>
        <div>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">Types d&apos;absence</p>
          <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th>Code</th><th>Libellé</th><th>Décompté des congés</th><th>Payé</th><th>Justificatif</th><th /></tr></thead>
            <tbody>{p.typesAbsence.map((t, i) => (
              <tr key={i} className="border-t border-border">
                <td className="py-1"><input className={`${champ} w-28`} value={t.code} onChange={(e) => majType(i, { code: e.target.value.toUpperCase() })} /></td>
                <td className="py-1"><input className={champ} value={t.libelle} onChange={(e) => majType(i, { libelle: e.target.value })} /></td>
                <td className="text-center"><input type="checkbox" checked={t.decompteConges} onChange={(e) => majType(i, { decompteConges: e.target.checked })} /></td>
                <td className="text-center"><input type="checkbox" checked={t.paye} onChange={(e) => majType(i, { paye: e.target.checked })} /></td>
                <td className="text-center"><input type="checkbox" checked={t.justificatif} onChange={(e) => majType(i, { justificatif: e.target.checked })} /></td>
                <td><button className="text-xs text-red-700" onClick={() => maj({ typesAbsence: p.typesAbsence.filter((_, j) => j !== i) })}>Retirer</button></td>
              </tr>
            ))}</tbody>
          </table>
          <button className="mt-2 text-xs font-bold text-primary" onClick={() => maj({ typesAbsence: [...p.typesAbsence, { code: `TYPE${p.typesAbsence.length + 1}`, libelle: "Nouveau type", decompteConges: false, paye: true, justificatif: false }] })}>+ Ajouter un type</button>
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">Périodes bloquées (clôtures, déclarations…) : les demandes restent possibles mais sont signalées au valideur</p>
          {p.periodesBloquees.map((b, i) => (
            <div key={i} className="mb-2 flex flex-wrap gap-2">
              <input type="date" className={`${champ} w-40`} value={b.debut} onChange={(e) => maj({ periodesBloquees: p.periodesBloquees.map((x, j) => (j === i ? { ...x, debut: e.target.value } : x)) })} />
              <input type="date" className={`${champ} w-40`} value={b.fin} onChange={(e) => maj({ periodesBloquees: p.periodesBloquees.map((x, j) => (j === i ? { ...x, fin: e.target.value } : x)) })} />
              <input className={`${champ} flex-1`} placeholder="Motif" value={b.motif} onChange={(e) => maj({ periodesBloquees: p.periodesBloquees.map((x, j) => (j === i ? { ...x, motif: e.target.value } : x)) })} />
              <button className="text-xs text-red-700" onClick={() => maj({ periodesBloquees: p.periodesBloquees.filter((_, j) => j !== i) })}>Retirer</button>
            </div>
          ))}
          <button className="text-xs font-bold text-primary" onClick={() => { const a = new Date().toISOString().slice(0, 10); maj({ periodesBloquees: [...p.periodesBloquees, { debut: a, fin: a, motif: "" }] }); }}>+ Ajouter une période</button>
        </div>
      </Bloc>

      <Bloc titre="Associés : parts et prélèvements" aide="Utilisés par les régimes de répartition du résultat (clé « parts ») et pour déduire les avances déjà perçues.">
        {!associes.length ? <p className="text-sm text-muted-foreground">Cochez d&apos;abord les associés dans « Direction et validation ».</p> : (
          <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Associé</th><th className="py-1">Parts (ou %)</th><th className="py-1">Prélèvement mensuel habituel</th></tr></thead>
            <tbody>{associes.map((m) => <tr key={m.id} className="border-t border-border"><td className="py-1">{nom(m)}</td><td className="py-1"><input type="number" className={`${champ} w-40`} value={p.partsAssocies[m.id] ?? ""} onChange={(e) => parUser("partsAssocies", m.id, e.target.value)} /></td><td className="py-1"><input type="number" className={`${champ} w-48`} value={p.prelevementsMensuels[m.id] ?? ""} onChange={(e) => parUser("prelevementsMensuels", m.id, e.target.value)} /></td></tr>)}</tbody>
          </table>
        )}
      </Bloc>

      <Bloc titre="Portefeuilles de clients" aide="Clients suivis ou apportés par chaque personne : base des indicateurs « honoraires facturés / encaissés du portefeuille » et « nouveaux clients ».">
        <select className={`${champ} max-w-sm`} value={portefeuilleDe} onChange={(e) => setPortefeuilleDe(e.target.value)}><option value="">Choisir un collaborateur…</option>{personnel.map((m) => <option key={m.id} value={m.id}>{nom(m)} ({(p.portefeuilles[m.id] ?? []).length} clients)</option>)}</select>
        {portefeuilleDe && (<>
          <input className={`${champ} max-w-sm`} placeholder="Filtrer les clients" value={filtre} onChange={(e) => setFiltre(e.target.value)} />
          <div className="grid max-h-72 gap-1 overflow-y-auto rounded-lg border border-border p-2 md:grid-cols-2">{clients.filter((c) => nomClient(c).toLowerCase().includes(filtre.toLowerCase())).map((c) => <label key={c.id} className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={portefeuille.has(c.id)} onChange={() => basculerClient(c.id)} />{nomClient(c)}</label>)}</div>
        </>)}
      </Bloc>

      <Bloc titre="Comptabilisation de la paie du cabinet" aide="Comptes utilisés pour l'écriture de paie du dossier interne (passée en brouillon, à valider).">
        <div className="grid gap-3 md:grid-cols-3">{([["salaires", "Salaires bruts"], ["chargesSociales", "Charges sociales patronales"], ["organismesSociaux", "Organismes sociaux"], ["impots", "Impôts retenus"], ["netAPayer", "Rémunérations dues"], ["journal", "Journal"]] as const).map(([k, l]) => <label key={k} className="text-xs font-semibold text-muted-foreground">{l}<input className={`${champ} mt-1`} value={p.comptesPaie[k]} onChange={(e) => maj({ comptesPaie: { ...p.comptesPaie, [k]: e.target.value } })} /></label>)}</div>
      </Bloc>

      <div className="sticky bottom-4 flex justify-end"><button className={`${bouton} shadow-lg`} onClick={() => void enregistrer()}>Enregistrer les paramètres</button></div>
    </main>
  );
}
