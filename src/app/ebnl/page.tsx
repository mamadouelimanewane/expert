"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Download, HandCoins, HeartHandshake, Plus, Printer, Save } from "lucide-react";
import { toast } from "@/lib/toast";
import { EtatsEbnl } from "@/components/ebnl/EtatsEbnl";
import { FiscaliteEbnl } from "@/components/ebnl/FiscaliteEbnl";

type Client = { id: string; nom: string; type: string; referentiel: string };
type Ligne = { rubrique: string; libelle: string; montant: number; engage?: number };
type Projet = { id: string; code: string; intitule: string; bailleur: string; devise: string; tauxChange: number; montantConvention: number; statut: string; lignes: Ligne[]; compteTresorerie?: string | null; dateDebut: string | null; dateFin: string | null };
type Suivi = { suivi: { rubrique: string; libelle: string; budget: number; realise: number; reste: number; taux: number; depassement: boolean }[]; horsBudget: { rubrique: string; montant: number }[]; total: { budget: number; realise: number; reste: number; taux: number } };
type Ecr = { id: string; date: string; libelle: string; montant: number; debitCompte: string; debitIntitule: string; rubrique?: string | null };
type Detail = { projet: Projet; suivi: Suivi; fonds: { recus: number; employes: number; aReporter: number }; ecritures: Ecr[]; aAffecter: Ecr[]; enDevise: { budget: number; realise: number } };
type Don = { id: string; numero: number; date: string; donateur: string; qualite: string; origine: string; nature: string; montant: number; devise: string; affecte: boolean; objet: string | null };

const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const json = (u: string, o?: RequestInit) => fetch(u, { ...o, headers: { "Content-Type": "application/json" } }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Erreur"); return d; });

export default function EbnlPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [onglet, setOnglet] = useState<"projets" | "dons" | "etats" | "fiscalite">("projets");
  const [projets, setProjets] = useState<Projet[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [dons, setDons] = useState<{ dons: Don[]; alertes: { niveau: string; message: string }[]; total: number } | null>(null);
  const [nouveau, setNouveau] = useState({ code: "", intitule: "", bailleur: "", devise: "XOF", tauxChange: "1", montantConvention: "" });
  const [don, setDon] = useState({ date: new Date().toISOString().slice(0, 10), donateur: "", qualite: "PERSONNE_PHYSIQUE", origine: "LOCALE", nature: "VIREMENT", montant: "", devise: "XOF", projetId: "", objet: "" });
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [rubriqueChoisie, setRubriqueChoisie] = useState("");

  useEffect(() => { json("/api/ebnl/clients").then((d) => setClients(d.clients)).catch(() => {}); }, []);
  const client = clients.find((c) => c.id === clientId);
  const chargerProjets = useCallback(() => { if (clientId) json(`/api/ebnl/projets?clientId=${clientId}`).then((d) => setProjets(d.projets)).catch((e) => toast.error(e.message)); }, [clientId]);
  const chargerDons = useCallback(() => { if (clientId) json(`/api/ebnl/dons?clientId=${clientId}`).then(setDons).catch((e) => toast.error(e.message)); }, [clientId]);
  const ouvrir = (id: string) => json(`/api/ebnl/projets/${id}`).then((d) => { setDetail(d); setChoix(new Set()); setRubriqueChoisie(d.projet.lignes[0]?.rubrique ?? ""); }).catch((e) => toast.error(e.message));
  useEffect(() => { setDetail(null); chargerProjets(); chargerDons(); }, [chargerProjets, chargerDons]);

  const basculer = async (ref: string) => {
    try { await json("/api/ebnl/clients", { method: "PATCH", body: JSON.stringify({ clientId, referentiel: ref }) }); setClients(clients.map((c) => (c.id === clientId ? { ...c, referentiel: ref } : c))); toast.success(`Référentiel : ${ref}`); } catch (e) { toast.error((e as Error).message); }
  };
  const creerProjet = async () => {
    try { await json("/api/ebnl/projets", { method: "POST", body: JSON.stringify({ clientId, ...nouveau, tauxChange: Number(nouveau.tauxChange) || 1, montantConvention: Number(nouveau.montantConvention) || 0 }) }); setNouveau({ code: "", intitule: "", bailleur: "", devise: "XOF", tauxChange: "1", montantConvention: "" }); chargerProjets(); toast.success("Projet créé avec des rubriques types à ajuster."); } catch (e) { toast.error((e as Error).message); }
  };
  const enregistrerBudget = async () => {
    if (!detail) return;
    try { await json(`/api/ebnl/projets/${detail.projet.id}`, { method: "PATCH", body: JSON.stringify({ lignes: detail.projet.lignes, compteTresorerie: detail.projet.compteTresorerie ?? null }) }); toast.success("Budget enregistré"); ouvrir(detail.projet.id); } catch (e) { toast.error((e as Error).message); }
  };
  const affecter = async () => {
    if (!detail || !choix.size) return;
    try { const r = await json("/api/ebnl/affecter", { method: "POST", body: JSON.stringify({ ecritureIds: [...choix], projetId: detail.projet.id, rubrique: rubriqueChoisie }) }); toast.success(`${r.affectees} écriture(s) rattachée(s)`); ouvrir(detail.projet.id); } catch (e) { toast.error((e as Error).message); }
  };
  const ajouterDon = async () => {
    try { await json("/api/ebnl/dons", { method: "POST", body: JSON.stringify({ clientId, ...don, montant: Number(don.montant), projetId: don.projetId || null }) }); setDon({ ...don, donateur: "", montant: "", objet: "" }); chargerDons(); toast.success("Don inscrit au registre"); } catch (e) { toast.error((e as Error).message); }
  };
  const setLigne = (i: number, k: keyof Ligne, v: string) => detail && setDetail({ ...detail, projet: { ...detail.projet, lignes: detail.projet.lignes.map((l, j) => (j === i ? { ...l, [k]: k === "montant" || k === "engage" ? Number(v) || 0 : v } : l)) } });

  const champ = "rounded-lg border border-border bg-background px-3 py-2 text-sm";
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><HeartHandshake /> Associations, ONG et projets (SYCEBNL)</h1>
        <p className="page-subtitle">Pour les clients tenus selon le système comptable OHADA des entités à but non lucratif : projets et conventions de financement, budget contre réalisé par rubrique, fonds affectés, registre des donateurs et points de vigilance.</p>
      </div>

      <div className="apix-card flex flex-wrap items-end gap-4 p-4">
        <label className="text-sm font-medium">Client
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={`${champ} mt-1 block min-w-72`}>
            <option value="">Choisir un client…</option>
            <optgroup label="Tenus en SYCEBNL">{clients.filter((c) => c.referentiel === "SYCEBNL").map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</optgroup>
            <optgroup label="Associations et autres clients">{clients.filter((c) => c.referentiel !== "SYCEBNL").sort((a, b) => (a.type === "ASSOCIATION" ? -1 : 1) - (b.type === "ASSOCIATION" ? -1 : 1)).map((c) => <option key={c.id} value={c.id}>{c.nom}{c.type === "ASSOCIATION" ? " (association)" : ""}</option>)}</optgroup>
          </select>
        </label>
        {client && (
          <div className="text-sm">Référentiel : <b>{client.referentiel}</b>{" "}
            <button onClick={() => basculer(client.referentiel === "SYCEBNL" ? "SYSCOHADA" : "SYCEBNL")} className="ml-2 rounded-lg border border-border px-3 py-1.5 text-xs">{client.referentiel === "SYCEBNL" ? "Repasser en SYSCOHADA" : "Passer ce client en SYCEBNL"}</button>
          </div>
        )}
        {client && <div className="ml-auto flex gap-2">{(["projets", "dons", "etats", "fiscalite"] as const).map((o) => <button key={o} onClick={() => setOnglet(o)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${onglet === o ? "bg-primary text-[#FFFFFF]" : "border border-border"}`}>{{ projets: "Projets et budgets", dons: "Registre des donateurs", etats: "États financiers", fiscalite: "Fiscalité" }[o]}</button>)}</div>}
      </div>

      {client && onglet === "projets" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <div className="apix-card divide-y divide-border">
              {projets.length === 0 && <p className="p-4 text-sm text-muted-foreground">Aucun projet pour ce client.</p>}
              {projets.map((p) => <button key={p.id} onClick={() => ouvrir(p.id)} className={`block w-full p-4 text-left text-sm hover:bg-muted/40 ${detail?.projet.id === p.id ? "bg-muted/60" : ""}`}><b>{p.code}</b> · {p.intitule}<br /><span className="text-xs text-muted-foreground">{p.bailleur} · {p.devise} · {p.statut === "CLOTURE" ? "clôturé" : "en cours"}</span></button>)}
            </div>
            <div className="apix-card space-y-2 p-4 text-sm">
              <p className="font-semibold">Nouveau projet ou convention</p>
              <input placeholder="Code (ex. PRJ-EAU-2027)" value={nouveau.code} onChange={(e) => setNouveau({ ...nouveau, code: e.target.value })} className={`${champ} w-full`} />
              <input placeholder="Intitulé" value={nouveau.intitule} onChange={(e) => setNouveau({ ...nouveau, intitule: e.target.value })} className={`${champ} w-full`} />
              <input placeholder="Bailleur" value={nouveau.bailleur} onChange={(e) => setNouveau({ ...nouveau, bailleur: e.target.value })} className={`${champ} w-full`} />
              <div className="flex gap-2"><input placeholder="Devise" value={nouveau.devise} onChange={(e) => setNouveau({ ...nouveau, devise: e.target.value.toUpperCase().slice(0, 3) })} className={`${champ} w-20`} /><input placeholder="1 unité = … FCFA" value={nouveau.tauxChange} onChange={(e) => setNouveau({ ...nouveau, tauxChange: e.target.value })} className={`${champ} flex-1`} /></div>
              <input placeholder="Montant de la convention (devise)" value={nouveau.montantConvention} onChange={(e) => setNouveau({ ...nouveau, montantConvention: e.target.value })} className={`${champ} w-full`} />
              <button onClick={creerProjet} disabled={!nouveau.code || !nouveau.intitule || !nouveau.bailleur} className="apix-btn-primary inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14} /> Créer</button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-2">
            {!detail ? <p className="apix-card p-6 text-sm text-muted-foreground">Choisissez ou créez un projet.</p> : (
              <>
                <div className="apix-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><p className="text-lg font-bold">{detail.projet.code} · {detail.projet.intitule}</p><p className="text-sm text-muted-foreground">{detail.projet.bailleur} · convention {f(detail.projet.montantConvention)} {detail.projet.devise}{detail.projet.devise !== "XOF" ? ` (1 ${detail.projet.devise} = ${detail.projet.tauxChange} FCFA)` : ""}</p></div>
                    <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Printer size={14} /> Rapport au bailleur</button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
                    <div><p className="text-xs text-muted-foreground">Budget</p><p className="text-lg font-bold">{f(detail.suivi.total.budget)} F</p></div>
                    <div><p className="text-xs text-muted-foreground">Réalisé</p><p className="text-lg font-bold">{f(detail.suivi.total.realise)} F</p><p className="text-xs">{Math.round(detail.suivi.total.taux * 100)} %{detail.projet.devise !== "XOF" ? ` · ${f(detail.enDevise.realise)} ${detail.projet.devise}` : ""}</p></div>
                    <div><p className="text-xs text-muted-foreground">Fonds affectés reçus</p><p className="text-lg font-bold">{f(detail.fonds.recus)} F</p></div>
                    <div><p className="text-xs text-muted-foreground">À reporter</p><p className={`text-lg font-bold ${detail.fonds.aReporter < 0 ? "text-[#B91C1C]" : ""}`}>{f(detail.fonds.aReporter)} F</p>{detail.fonds.aReporter < 0 && <p className="text-xs text-[#B91C1C]">Dépenses supérieures aux fonds reçus</p>}</div>
                  </div>
                </div>

                <div className="apix-card overflow-x-auto p-5">
                  <p className="mb-3 font-semibold">Budget contre réalisé, par rubrique</p>
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">Code</th><th className="p-2">Rubrique</th><th className="p-2 text-right">Budget (F)</th><th className="p-2 text-right">Engagé non payé</th><th className="p-2 text-right">Réalisé</th><th className="p-2 text-right">Reste</th><th className="p-2 text-right">Taux</th></tr></thead>
                    <tbody>{detail.projet.lignes.map((l, i) => { const s = detail.suivi.suivi.find((x) => x.rubrique === l.rubrique); return (
                      <tr key={i} className="border-b border-border">
                        <td className="p-2"><input value={l.rubrique} onChange={(e) => setLigne(i, "rubrique", e.target.value.toUpperCase())} className={`${champ} w-24`} /></td>
                        <td className="p-2"><input value={l.libelle} onChange={(e) => setLigne(i, "libelle", e.target.value)} className={`${champ} w-full`} /></td>
                        <td className="p-2 text-right"><input value={l.montant || ""} onChange={(e) => setLigne(i, "montant", e.target.value)} className={`${champ} w-32 text-right`} /></td>
                        <td className="p-2 text-right"><input value={l.engage || ""} onChange={(e) => setLigne(i, "engage", e.target.value)} placeholder="0" className={`${champ} w-28 text-right`} aria-label={`Engagements non payés ${l.rubrique}`} /></td>
                        <td className="p-2 text-right">{f(s?.realise ?? 0)}</td>
                        <td className={`p-2 text-right ${s?.depassement ? "font-bold text-[#B91C1C]" : ""}`}>{f(s?.reste ?? l.montant)}</td>
                        <td className="p-2 text-right">{s?.depassement ? <span className="text-[#B91C1C]">Dépassé · {Math.round((s?.taux ?? 0) * 100)} %</span> : `${Math.round((s?.taux ?? 0) * 100)} %`}</td>
                      </tr>); })}</tbody>
                  </table>
                  {detail.suivi.horsBudget.length > 0 && <p className="mt-3 flex items-center gap-1 text-xs text-[#B45309]"><AlertTriangle size={13} /> Dépenses rattachées hors des rubriques du budget : {detail.suivi.horsBudget.map((h) => `${h.rubrique} (${f(h.montant)} F)`).join(", ")}.</p>}
                  <label className="mt-3 flex flex-wrap items-center gap-2 text-xs">Compte bancaire dédié au projet (pour le contrôle des fonds disponibles)
                    <input value={detail.projet.compteTresorerie ?? ""} onChange={(e) => setDetail({ ...detail, projet: { ...detail.projet, compteTresorerie: e.target.value.trim() } })} placeholder="ex. 5211" className={`${champ} w-28`} /></label>
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => detail && setDetail({ ...detail, projet: { ...detail.projet, lignes: [...detail.projet.lignes, { rubrique: "", libelle: "", montant: 0 }] } })} className="rounded-lg border border-border px-3 py-1.5 text-xs">Ajouter une rubrique</button>
                    <button onClick={enregistrerBudget} className="apix-btn-primary inline-flex items-center gap-1 text-xs"><Save size={13} /> Enregistrer le budget</button>
                  </div>
                </div>

                <div className="apix-card p-5">
                  <p className="font-semibold">Rattacher des dépenses au projet</p>
                  <p className="mb-3 text-xs text-muted-foreground">Écritures de charges du client non encore rattachées à un projet. Le rattachement ne change ni les comptes ni les montants.</p>
                  {detail.aAffecter.length === 0 ? <p className="text-sm text-muted-foreground">Aucune dépense en attente de rattachement.</p> : (
                    <>
                      <div className="max-h-72 overflow-auto rounded border border-border">
                        <table className="w-full text-xs"><tbody>{detail.aAffecter.map((e) => <tr key={e.id} className="border-b border-border"><td className="p-2"><input type="checkbox" checked={choix.has(e.id)} onChange={(ev) => { const n = new Set(choix); if (ev.target.checked) n.add(e.id); else n.delete(e.id); setChoix(n); }} aria-label={`Choisir ${e.libelle}`} /></td><td className="p-2">{e.date}</td><td className="p-2">{e.libelle}</td><td className="p-2">{e.debitCompte} {e.debitIntitule}</td><td className="p-2 text-right">{f(e.montant)}</td></tr>)}</tbody></table>
                      </div>
                      <div className="mt-3 flex items-center gap-2 text-sm">
                        <span>{choix.size} choisie(s) → rubrique</span>
                        <select value={rubriqueChoisie} onChange={(e) => setRubriqueChoisie(e.target.value)} className={champ}>{detail.projet.lignes.map((l) => <option key={l.rubrique} value={l.rubrique}>{l.rubrique} · {l.libelle}</option>)}</select>
                        <button onClick={affecter} disabled={!choix.size} className="apix-btn-primary text-xs disabled:opacity-50">Rattacher</button>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {client && onglet === "etats" && <EtatsEbnl clientId={clientId} />}
      {client && onglet === "fiscalite" && <FiscaliteEbnl clientId={clientId} />}

      {client && onglet === "dons" && (
        <div className="space-y-4">
          {dons?.alertes.length ? <div className="apix-card border-amber-300 bg-amber-50 p-4 text-sm text-[#78350F]"><p className="mb-1 flex items-center gap-1 font-semibold"><AlertTriangle size={15} /> Points de vigilance</p><ul className="list-disc pl-5">{dons.alertes.map((a, i) => <li key={i}>{a.niveau === "ELEVE" ? <b>Élevé : </b> : "Moyen : "}{a.message}</li>)}</ul></div> : null}
          <div className="apix-card space-y-3 p-4 text-sm">
            <p className="flex items-center gap-1 font-semibold"><HandCoins size={16} /> Inscrire un don ou une subvention</p>
            <div className="grid gap-2 md:grid-cols-4">
              <input type="date" value={don.date} onChange={(e) => setDon({ ...don, date: e.target.value })} className={champ} aria-label="Date" />
              <input placeholder="Donateur ou bailleur" value={don.donateur} onChange={(e) => setDon({ ...don, donateur: e.target.value })} className={champ} />
              <select value={don.qualite} onChange={(e) => setDon({ ...don, qualite: e.target.value })} className={champ} aria-label="Qualité"><option value="PERSONNE_PHYSIQUE">Personne physique</option><option value="PERSONNE_MORALE">Personne morale</option><option value="ANONYME">Anonyme</option></select>
              <select value={don.origine} onChange={(e) => setDon({ ...don, origine: e.target.value })} className={champ} aria-label="Origine"><option value="LOCALE">Origine locale</option><option value="ETRANGERE">Origine étrangère</option></select>
              <select value={don.nature} onChange={(e) => setDon({ ...don, nature: e.target.value })} className={champ} aria-label="Nature"><option value="VIREMENT">Virement</option><option value="ESPECES">Espèces</option><option value="CHEQUE">Chèque</option><option value="MOBILE">Mobile money</option><option value="NATURE">En nature</option></select>
              <div className="flex gap-2"><input placeholder="Montant" value={don.montant} onChange={(e) => setDon({ ...don, montant: e.target.value })} className={`${champ} flex-1`} /><input value={don.devise} onChange={(e) => setDon({ ...don, devise: e.target.value.toUpperCase().slice(0, 3) })} className={`${champ} w-20`} aria-label="Devise" /></div>
              <select value={don.projetId} onChange={(e) => setDon({ ...don, projetId: e.target.value })} className={champ} aria-label="Affectation"><option value="">Non affecté (fonds libres)</option>{projets.map((p) => <option key={p.id} value={p.id}>Affecté : {p.code}</option>)}</select>
              <input placeholder="Objet (facultatif)" value={don.objet} onChange={(e) => setDon({ ...don, objet: e.target.value })} className={champ} />
            </div>
            <button onClick={ajouterDon} disabled={!don.donateur || !don.montant} className="apix-btn-primary disabled:opacity-50">Inscrire au registre</button>
          </div>
          <div className="apix-card overflow-x-auto p-4">
            <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Registre des donateurs · {dons?.dons.length ?? 0} ligne(s) · {f(dons?.total ?? 0)} FCFA</p><a href={`/api/ebnl/dons?clientId=${clientId}&format=csv`} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs"><Download size={13} /> Exporter (Excel)</a></div>
            <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="p-2">N°</th><th className="p-2">Date</th><th className="p-2">Donateur</th><th className="p-2">Origine</th><th className="p-2">Nature</th><th className="p-2 text-right">Montant</th><th className="p-2">Affectation</th><th className="p-2"></th></tr></thead>
              <tbody>{dons?.dons.map((d) => <tr key={d.id} className="border-b border-border"><td className="p-2">{d.numero}</td><td className="p-2">{new Date(d.date).toLocaleDateString("fr-FR")}</td><td className="p-2">{d.donateur}</td><td className="p-2">{d.origine === "ETRANGERE" ? "Étrangère" : "Locale"}</td><td className="p-2">{d.nature.toLowerCase()}</td><td className="p-2 text-right">{f(d.montant)} {d.devise}</td><td className="p-2">{d.affecte ? "Affecté" : "Libre"}</td><td className="p-2"><a href={`/ebnl/recu/${d.id}`} target="_blank" className="text-xs font-semibold text-primary underline">Reçu</a></td></tr>)}</tbody></table>
            <p className="mt-3 text-xs text-muted-foreground">Le registre est numéroté sans interruption : une erreur se corrige par une nouvelle ligne, jamais par une suppression. Les règles fiscales propres aux associations et ONG (exonérations, reçus fiscaux) sont à confirmer avec le cabinet.</p>
          </div>
        </div>
      )}
    </div>
  );
}
