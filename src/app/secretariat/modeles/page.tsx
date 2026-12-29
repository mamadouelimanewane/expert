"use client";

import { useEffect, useState } from "react";
import { Copy, Printer, Save } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, Pastille, SelecteurClient, type ClientCourt } from "@/components/financement/ui";
import { copier } from "@/components/secretariat/ui";
import { toast } from "@/lib/toast";

type Modele = { id?: string; cle?: string; titre: string; categorie: string; corps: string };
type Reponse = { fournis: Modele[]; propres: Modele[]; clients: ClientCourt[] };
const VARIABLES = ["{{cabinet.nom}}", "{{cabinet.adresse}}", "{{ville}}", "{{date}}", "{{client.nom}}", "{{client.adresse}}", "{{client.forme}}", "{{client.identifiant}}", "{{client.civilite}}", "{{expert}}"];

export default function ModelesPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [choix, setChoix] = useState<Modele | null>(null);
  const [clientId, setClientId] = useState("");
  const [texte, setTexte] = useState("");
  const [aCompleter, setACompleter] = useState<string[]>([]);
  const [nouveau, setNouveau] = useState<Modele | null>(null);
  const charger = () => appel<Reponse>("/api/secretariat/modeles").then(setD).catch((e) => toast.error(e.message));
  useEffect(() => { charger(); }, []);

  const generer = async () => {
    if (!choix || !clientId) return toast.error("Choisissez un modèle et un dossier client.");
    try {
      const r = await appel<{ texte: string; aCompleter: string[] }>("/api/secretariat/modeles/generer", { method: "POST", body: JSON.stringify({ clientId, modele: choix.id ? { id: choix.id } : { fourni: choix.cle } }) });
      setTexte(r.texte); setACompleter(r.aCompleter);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const consigner = async () => {
    if (/\[\[[^\]]+\]\]/.test(texte)) return toast.error("Complétez d'abord les champs entre [[ ]].");
    try { const r = await appel<{ numero: number }>("/api/secretariat/modeles/generer", { method: "POST", body: JSON.stringify({ clientId, modele: { fourni: "x" }, enregistrer: { texte, objet: choix?.titre ?? "Courrier" } }) }); toast.success(`Consigné au registre du courrier sous le n° ${r.numero}.`); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const imprimer = () => {
    const w = window.open("", "_blank");
    if (!w) return toast.error("Autorisez les fenêtres pour imprimer.");
    w.document.title = choix?.titre ?? "Courrier";
    const pre = w.document.createElement("pre");
    pre.style.cssText = "font-family: Georgia, serif; font-size: 12pt; white-space: pre-wrap; margin: 2.5cm;";
    pre.textContent = texte;
    w.document.body.appendChild(pre); w.print();
  };
  const sauver = async () => {
    if (!nouveau) return;
    try {
      if (nouveau.id) await appel(`/api/secretariat/modeles/${nouveau.id}`, { method: "PUT", body: JSON.stringify({ titre: nouveau.titre, categorie: nouveau.categorie, corps: nouveau.corps }) });
      else await appel("/api/secretariat/modeles", { method: "POST", body: JSON.stringify(nouveau) });
      toast.success("Modèle enregistré."); setNouveau(null); charger();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const supprimer = async (id: string) => {
    if (!window.confirm("Supprimer ce modèle du cabinet ?")) return;
    try { await appel(`/api/secretariat/modeles/${id}`, { method: "DELETE" }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Secrétariat" titre="Modèles de courriers" description="Choisissez un modèle et un dossier : nom, adresse, forme juridique et identifiant fiscal du client se remplissent seuls. Ce qui reste à compléter apparaît entre [[ ]]. Les modèles fournis sont des trames à adapter ; ils ne remplacent pas l'avis de l'expert." actions={<button onClick={() => setNouveau({ titre: "", categorie: "CLIENT", corps: "" })} className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Nouveau modèle</button>} />
      {nouveau && (
        <div className="apix-card mb-6 space-y-3 p-5">
          <div className="grid gap-3 sm:grid-cols-3"><label className="block text-sm font-medium sm:col-span-2">Titre<input className={champ} value={nouveau.titre} onChange={(e) => setNouveau({ ...nouveau, titre: e.target.value })} /></label><label className="block text-sm font-medium">Catégorie<select className={champ} value={nouveau.categorie} onChange={(e) => setNouveau({ ...nouveau, categorie: e.target.value })}>{["CLIENT", "ADMINISTRATION", "ATTESTATION", "JURIDIQUE", "AUTRE"].map((c) => <option key={c}>{c}</option>)}</select></label></div>
          <textarea className={`${champ} font-mono`} rows={12} value={nouveau.corps} onChange={(e) => setNouveau({ ...nouveau, corps: e.target.value })} />
          <p className="text-xs text-muted-foreground">Variables : {VARIABLES.join(" ")} — champs libres : [[à compléter]]</p>
          <div className="flex gap-2"><button onClick={sauver} className="apix-btn rounded-lg px-3 py-2 text-sm">Enregistrer</button><button onClick={() => setNouveau(null)} className="apix-btn-secondary rounded-lg px-3 py-2 text-sm">Annuler</button></div>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <aside className="space-y-2">
          {[...d.propres.map((m) => ({ ...m, propre: true })), ...d.fournis.map((m) => ({ ...m, propre: false }))].map((m) => (
            <div key={m.id ?? m.cle} className={`apix-card cursor-pointer p-3 ${choix === m || (choix?.id && choix.id === m.id) || (choix?.cle && choix.cle === m.cle) ? "border-primary" : ""}`} onClick={() => { setChoix(m); setTexte(""); }}>
              <p className="text-sm font-medium">{m.titre}</p>
              <div className="mt-1 flex items-center gap-2"><Pastille ton={m.propre ? "bleu" : "gris"}>{m.propre ? "Cabinet" : "Fourni"}</Pastille><span className="text-xs text-muted-foreground">{m.categorie}</span>
                {m.propre && m.id && <><button onClick={(e) => { e.stopPropagation(); setNouveau(m); }} className="ml-auto text-xs text-primary">Modifier</button><button onClick={(e) => { e.stopPropagation(); supprimer(m.id!); }} className="text-xs text-rose-600">Supprimer</button></>}
                {!m.propre && <button onClick={(e) => { e.stopPropagation(); setNouveau({ titre: `${m.titre} (cabinet)`, categorie: m.categorie, corps: m.corps }); }} className="ml-auto text-xs text-primary">Adapter</button>}
              </div>
            </div>
          ))}
        </aside>
        <section className="apix-card space-y-3 p-5">
          <div className="grid gap-3 sm:grid-cols-[2fr_auto] sm:items-end">
            <SelecteurClient clients={d.clients} valeur={clientId} onChange={setClientId} />
            <button onClick={generer} disabled={!choix || !clientId} className="apix-btn rounded-lg px-4 py-2 text-sm">Préparer le courrier</button>
          </div>
          {!choix && <p className="text-sm text-muted-foreground">Choisissez un modèle à gauche.</p>}
          {texte && (
            <>
              {aCompleter.length > 0 && <p className="text-sm text-amber-700 dark:text-amber-300">À compléter : {aCompleter.join(", ")}</p>}
              <textarea className={`${champ} font-serif`} rows={22} value={texte} onChange={(e) => setTexte(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button onClick={() => copier(texte)} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Copy className="h-4 w-4" />Copier</button>
                <button onClick={imprimer} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Printer className="h-4 w-4" />Imprimer</button>
                <button onClick={consigner} className="apix-btn inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm"><Save className="h-4 w-4" />Consigner au registre</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
