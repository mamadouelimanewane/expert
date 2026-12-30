"use client";

import { useEffect, useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { champ, Pastille, SelecteurClient, Tuile, Vide } from "@/components/financement/ui";
import { copier } from "@/components/secretariat/ui";
import { useCollection, uid } from "@/components/travail/collection";
import { controlesModeles, controleVide, etatProcessus, lettreFaiblesses, PROCESSUS, type Controle, type Faiblesse } from "@/lib/audit/controle-interne";

type Processus = { processus: string; exercice: number; description: string | null; controles: Controle[] | null; faiblesses: Faiblesse[] | null };

export default function ControleInternePage() {
  const [clientId, setClientId] = useState("");
  const [exercice, setExercice] = useState(new Date().getUTCFullYear() - 1);
  const { d, creer, maj, supprimer } = useCollection<Processus>("/api/audit/controle-interne", { clientId, exercice });
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [lettre, setLettre] = useState<string | null>(null);
  useEffect(() => { if (!clientId && d?.clients[0]) setClientId(d.clients[0].id); }, [d, clientId]);

  const ajouter = async (processus: string) => {
    if (!clientId) return;
    const id = await creer({ clientId, exercice, processus, description: "", controles: controlesModeles(processus), faiblesses: [] });
    if (id) setOuvert(id);
  };
  const produireLettre = () => {
    if (!d) return;
    const faiblesses = d.elements.flatMap((p) => (p.faiblesses ?? []).map((f) => ({ ...f, processus: p.processus })));
    setLettre(lettreFaiblesses({ cabinet: d.cabinet, client: d.clients.find((c) => c.id === clientId)?.nom ?? "", exercice, faiblesses, date: new Date() }));
  };

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const presents = new Set(d.elements.map((p) => p.processus));
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Audit" titre="Contrôle interne et contrôles informatiques" description="Pour chaque processus : description, contrôles clés, test de cheminement, puis tests des contrôles sur lesquels vous comptez vous appuyer. Les contrôles défaillants deviennent des faiblesses, à communiquer par écrit (ISA 265) : les faiblesses importantes aux organes de gouvernance, les autres à la direction." actions={<button onClick={produireLettre} className="apix-btn rounded-lg px-3 py-2 text-sm">Lettre des faiblesses</button>} />
      <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-[3fr_1fr]"><SelecteurClient clients={d.clients} valeur={clientId} onChange={setClientId} /><label className="block text-sm font-medium">Exercice<input type="number" className={champ} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label></div>
      <div className="mb-4 flex flex-wrap gap-2">{Object.entries(PROCESSUS).filter(([k]) => !presents.has(k)).map(([k, p]) => <button key={k} disabled={!clientId} onClick={() => ajouter(k)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Plus className="h-3 w-3" />{p.libelle}</button>)}</div>
      {lettre !== null && (
        <div className="apix-card mb-6 space-y-2 p-4">
          <textarea className={`${champ} font-serif`} rows={16} value={lettre} onChange={(e) => setLettre(e.target.value)} />
          <div className="flex gap-2"><button onClick={() => copier(lettre)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Copy className="h-4 w-4" />Copier</button><button onClick={() => setLettre(null)} className="apix-btn-secondary rounded-lg px-3 py-1.5 text-sm">Fermer</button></div>
        </div>
      )}
      {d.elements.length === 0 ? <Vide>Aucun processus documenté pour ce client et cet exercice : ajoutez-en un ci-dessus.</Vide> : (
        <div className="space-y-3">
          {d.elements.map((p) => <CarteProcessus key={p.id} p={p} ouvert={ouvert === p.id} basculer={() => setOuvert(ouvert === p.id ? null : p.id)} enregistrer={(data) => maj(p.id, data, "Processus enregistré.")} supprimer={() => supprimer(p.id, "Supprimer ce processus et ses tests ?")} />)}
        </div>
      )}
    </div>
  );
}

function CarteProcessus({ p, ouvert, basculer, enregistrer, supprimer }: { p: Processus & { id: string }; ouvert: boolean; basculer: () => void; enregistrer: (d: object) => void; supprimer: () => void }) {
  const [desc, setDesc] = useState(p.description ?? "");
  const [ctl, setCtl] = useState<Controle[]>(p.controles ?? []);
  const [fai, setFai] = useState<Faiblesse[]>(p.faiblesses ?? []);
  const etat = etatProcessus(ctl, fai);
  const def = PROCESSUS[p.processus];
  const majC = (i: number, x: Partial<Controle>) => setCtl(ctl.map((c, j) => (j === i ? { ...c, ...x } : c)));
  const majF = (i: number, x: Partial<Faiblesse>) => setFai(fai.map((f, j) => (j === i ? { ...f, ...x } : f)));
  return (
    <div className="apix-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={basculer} className="text-left font-semibold">{def?.libelle ?? p.processus} {def?.informatique && <Pastille ton="bleu">informatique</Pastille>}</button>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Pastille>{etat.chemines}/{etat.total} cheminés</Pastille><Pastille ton={etat.defaillants ? "rouge" : etat.fiables ? "vert" : "gris"}>{etat.fiables} fiable(s) · {etat.defaillants} défaillant(s)</Pastille>
          <Pastille ton={etat.risqueControle === "ELEVE" ? "rouge" : etat.risqueControle === "FAIBLE" ? "vert" : "ambre"}>Risque lié au contrôle : {etat.risqueControle.toLowerCase()}</Pastille>
          <button onClick={supprimer} aria-label="Supprimer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
        </div>
      </div>
      {ouvert && (
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-medium">Description du processus (qui fait quoi, avec quel outil)<textarea className={champ} rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
          <div className="space-y-3">
            {ctl.map((c, i) => (
              <div key={c.id} className="rounded-lg border border-border p-3 text-sm">
                <div className="grid gap-2 md:grid-cols-2">
                  <input className={champ} value={c.risque} onChange={(e) => majC(i, { risque: e.target.value })} placeholder="Risque" />
                  <input className={champ} value={c.controle} onChange={(e) => majC(i, { controle: e.target.value })} placeholder="Contrôle" />
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-4">
                  <select className={champ} value={c.type} onChange={(e) => majC(i, { type: e.target.value as Controle["type"] })}><option value="PREVENTIF">Préventif</option><option value="DETECTIF">Détectif</option></select>
                  <select className={champ} value={c.nature} onChange={(e) => majC(i, { nature: e.target.value as Controle["nature"] })}><option value="MANUEL">Manuel</option><option value="SEMI">Semi-automatique</option><option value="AUTOMATIQUE">Automatique</option></select>
                  <input className={champ} value={c.frequence} onChange={(e) => majC(i, { frequence: e.target.value })} placeholder="Fréquence" />
                  <input className={champ} value={c.proprietaire} onChange={(e) => majC(i, { proprietaire: e.target.value })} placeholder="Responsable" />
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-[auto_1fr_2fr] md:items-center">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={c.cheminement.fait} onChange={(e) => majC(i, { cheminement: { ...c.cheminement, fait: e.target.checked, le: e.target.checked ? new Date().toISOString().slice(0, 10) : "" } })} />Cheminement</label>
                  <select className={champ} value={c.cheminement.conclusion} onChange={(e) => majC(i, { cheminement: { ...c.cheminement, conclusion: e.target.value as Controle["cheminement"]["conclusion"] } })}><option value="">—</option><option value="CONFORME">Conforme à la description</option><option value="NON_CONFORME">Non conforme</option></select>
                  <input className={champ} value={c.cheminement.commentaire} onChange={(e) => majC(i, { cheminement: { ...c.cheminement, commentaire: e.target.value } })} placeholder="Opération suivie, pièces examinées" />
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-[1fr_1fr_1fr_2fr_auto] md:items-center">
                  <input type="number" min={0} className={champ} value={c.test.taille} onChange={(e) => majC(i, { test: { ...c.test, taille: Number(e.target.value) } })} title="Taille de l'échantillon" placeholder="Taille" />
                  <input type="number" min={0} className={champ} value={c.test.deviations} onChange={(e) => majC(i, { test: { ...c.test, deviations: Number(e.target.value) } })} title="Déviations" placeholder="Déviations" />
                  <select className={champ} value={c.test.conclusion} onChange={(e) => majC(i, { test: { ...c.test, conclusion: e.target.value as Controle["test"]["conclusion"] } })}><option value="">Non testé</option><option value="FIABLE">Fiable</option><option value="NON_FIABLE">Non fiable</option></select>
                  <input className={champ} value={c.test.commentaire} onChange={(e) => majC(i, { test: { ...c.test, commentaire: e.target.value } })} placeholder="Référence du test (voir Échantillonnage)" />
                  <button onClick={() => setCtl(ctl.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
                </div>
              </div>
            ))}
            <button onClick={() => setCtl([...ctl, controleVide()])} className="inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Ajouter un contrôle</button>
          </div>
          <div className="space-y-2">
            <p className="font-medium">Faiblesses</p>
            {etat.suggestions.length > 0 && <button onClick={() => setFai([...fai, ...etat.suggestions])} className="apix-btn-secondary rounded-lg px-3 py-1.5 text-xs">Créer les {etat.suggestions.length} faiblesse(s) issues des contrôles défaillants</button>}
            {fai.map((f, i) => (
              <div key={f.id} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-2">
                <textarea className={champ} rows={2} value={f.constat} onChange={(e) => majF(i, { constat: e.target.value })} placeholder="Constat" />
                <textarea className={champ} rows={2} value={f.consequence} onChange={(e) => majF(i, { consequence: e.target.value })} placeholder="Conséquence possible" />
                <textarea className={champ} rows={2} value={f.recommandation} onChange={(e) => majF(i, { recommandation: e.target.value })} placeholder="Recommandation" />
                <textarea className={champ} rows={2} value={f.reponseDirection} onChange={(e) => majF(i, { reponseDirection: e.target.value })} placeholder="Réponse de la direction" />
                <div className="flex items-center gap-3 md:col-span-2"><select className="rounded-lg border border-border bg-background px-2 py-1 text-sm" value={f.gravite} onChange={(e) => majF(i, { gravite: e.target.value as Faiblesse["gravite"] })}><option value="AUTRE">Autre faiblesse (direction)</option><option value="SIGNIFICATIVE">Faiblesse importante (gouvernance)</option></select><button onClick={() => setFai(fai.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>
              </div>
            ))}
            <button onClick={() => setFai([...fai, { id: uid(), constat: "", consequence: "", recommandation: "", gravite: "AUTRE", reponseDirection: "" }])} className="inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Ajouter une faiblesse</button>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Tuile libelle="Contrôles" valeur={etat.total} /><Tuile libelle="Cheminés" valeur={etat.chemines} /><Tuile libelle="Testés" valeur={etat.testes} /><Tuile libelle="Faiblesses" valeur={fai.length} /></div>
          <button onClick={() => enregistrer({ description: desc, controles: ctl, faiblesses: fai })} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer le processus</button>
        </div>
      )}
    </div>
  );
}
