"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, BookOpenCheck, ExternalLink, Loader2, Plus, Send, Trash2, Upload } from "lucide-react";
import { toast } from "@/lib/toast";

// Assistant fiscal sourcé : le cabinet dépose ses textes de référence, pose
// ses questions, et chaque réponse cite le passage exact qui la fonde.

type Fraicheur = { statut: string; libelle: string };
type Texte = { id: string; titre: string; source: string; reference: string | null; url: string | null; updatedAt: string; caracteres: number; version?: string | null; fraicheur?: Fraicheur };
type Source = { numero: number; titre: string; source: string; reference: string | null; url: string | null; extrait: string; citee: boolean; version?: string | null; fraicheur?: Fraicheur };
const TON: Record<string, string> = { VERIFIE: "text-emerald-700", A_REVERIFIER: "text-amber-700", NON_VERIFIE: "text-slate-500" };
// Portails officiels où se procurer les textes en vigueur (le cabinet charge lui-même la version qu'il tient à jour).
const OFFICIELS: [string, string, string][] = [["OHADA", "Actes uniformes et jurisprudence de la CCJA", "https://www.ohada.org"], ["DGID Sénégal", "Code général des impôts, lois de finances, instructions", "https://www.dgid.sn"], ["DGI Côte d'Ivoire", "Code général des impôts, annexes fiscales, communiqués", "https://www.dgi.gouv.ci"]];
const LIB: Record<string, string> = { CGI: "Code général des impôts", LPF: "Livre des procédures fiscales", OHADA: "Acte uniforme OHADA", CONVENTION: "Convention fiscale", CIRCULAIRE: "Circulaire / instruction", LOI_FINANCES: "Loi de finances", DOCTRINE: "Doctrine", INTERNE: "Note interne", AUTRE: "Autre" };

export default function AssistantSourcePage() {
  const [textes, setTextes] = useState<Texte[]>([]);
  const [question, setQuestion] = useState("");
  const [reponse, setReponse] = useState<{ reponse: string; sources: Source[] } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [ajout, setAjout] = useState(false);
  const [f, setF] = useState({ titre: "", source: "CGI", reference: "", version: "", enVigueurDu: "", url: "", contenu: "" });
  const [peutVerifier, setPeutVerifier] = useState(false);
  const [fichier, setFichier] = useState<File | null>(null);

  const charger = useCallback(() => fetch("/api/fiscalite/textes").then((r) => r.json()).then((d) => { setTextes(d.textes ?? []); setPeutVerifier(!!d.peutVerifier); }).catch(() => {}), []);
  useEffect(() => { charger(); }, [charger]);

  const demander = async () => {
    setOccupe(true); setReponse(null);
    try {
      const r = await fetch("/api/fiscalite/assistant-source", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
      const d = await r.json();
      if (!r.ok) toast.error(d.error); else setReponse(d);
    } finally { setOccupe(false); }
  };
  const ajouter = async () => {
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    if (fichier) fd.append("fichier", fichier);
    setOccupe(true);
    try {
      const r = await fetch("/api/fiscalite/textes", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error); return; }
      toast.success(`Texte ajouté (${d.caracteres.toLocaleString("fr-FR")} caractères).`);
      setF({ titre: "", source: "CGI", reference: "", version: "", enVigueurDu: "", url: "", contenu: "" }); setFichier(null); setAjout(false); charger();
    } finally { setOccupe(false); }
  };
  const verifier = async (id: string) => {
    const r = await fetch(`/api/fiscalite/textes?id=${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verifier" }) });
    const d = await r.json();
    if (!r.ok) toast.error(d.error); else { toast.success("Texte marqué comme vérifié aujourd'hui."); charger(); }
  };
  const supprimer = async (id: string) => { await fetch(`/api/fiscalite/textes?id=${id}`, { method: "DELETE" }); charger(); };

  // Rend les [n] cliquables vers la source.
  const rendre = (t: string) => t.split(/(\[\d{1,2}\])/g).map((x, i) => /^\[\d+\]$/.test(x) ? <a key={i} href={`#source-${x.slice(1, -1)}`} className="font-bold text-primary">{x}</a> : <span key={i}>{x}</span>);
  const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="page-title flex items-center gap-2"><BookOpenCheck /> Assistant fiscal sourcé</h1>
        <p className="page-subtitle">Posez une question fiscale ou juridique : la réponse est rédigée uniquement à partir des textes de votre base (CGI, Actes uniformes, conventions, circulaires, notes internes), avec la citation exacte de chaque passage. Sans texte pertinent, l&apos;assistant le dit au lieu d&apos;inventer.</p>
      </div>

      <div className="apix-card p-4 space-y-3">
        <textarea value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} placeholder="Ex. Quel est le régime de retenue à la source sur les loyers versés par une société ?" className={champ} />
        <button onClick={demander} disabled={occupe || question.trim().length < 5 || !textes.length} className="apix-btn-primary inline-flex items-center gap-2 disabled:opacity-50">{occupe ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Rechercher et répondre</button>
        {!textes.length && <p className="text-sm text-[#B45309]">Ajoutez d&apos;abord au moins un texte à la base documentaire.</p>}
      </div>

      {reponse && (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="apix-card p-4 lg:col-span-3"><h2 className="font-semibold mb-2">Réponse</h2><div className="whitespace-pre-wrap text-sm leading-relaxed">{rendre(reponse.reponse)}</div></div>
          <div className="apix-card p-4 lg:col-span-2 space-y-3 max-h-[70vh] overflow-auto">
            <h2 className="font-semibold">Passages retrouvés</h2>
            {reponse.sources.map((s) => (
              <div key={s.numero} id={`source-${s.numero}`} className={`rounded-lg border p-2 text-xs ${s.citee ? "border-primary" : "border-border opacity-70"}`}>
                <p className="font-semibold">[{s.numero}] {s.titre}{s.reference ? ` — ${s.reference}` : ""}</p>
                <p className="text-muted-foreground">{LIB[s.source] ?? s.source}{s.version ? ` · ${s.version}` : ""}{s.url && <> · <a href={s.url} target="_blank" rel="noreferrer" className="underline">texte</a></>}</p>
                {s.fraicheur && <p className={`font-semibold ${TON[s.fraicheur.statut] ?? ""}`}>{s.fraicheur.libelle}</p>}
                <p className="mt-1 whitespace-pre-wrap">{s.extrait}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="apix-card p-4 space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-semibold">Base documentaire du cabinet ({textes.length})</h2><button onClick={() => setAjout(!ajout)} className="inline-flex items-center gap-1 text-sm font-semibold"><Plus size={14} /> Ajouter un texte</button></div>
        {ajout && (
          <div className="grid gap-2 md:grid-cols-2 rounded-lg border border-border p-3">
            <input placeholder="Titre (ex. CGI Sénégal, version 2026)" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} className={champ} />
            <select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} className={champ}>{Object.entries(LIB).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input placeholder="Référence (articles couverts)" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} className={champ} />
            <input placeholder="Version (ex. Loi de finances 2026)" value={f.version} onChange={(e) => setF({ ...f, version: e.target.value })} className={champ} />
            <label className="text-xs text-muted-foreground">En vigueur depuis le<input type="date" value={f.enVigueurDu} onChange={(e) => setF({ ...f, enVigueurDu: e.target.value })} className={`${champ} mt-1`} /></label>
            <input placeholder="Lien vers la source officielle (facultatif)" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} className={champ} />
            <textarea placeholder="Collez le texte ici… ou joignez un PDF texte / .txt" rows={5} value={f.contenu} onChange={(e) => setF({ ...f, contenu: e.target.value })} className={`${champ} md:col-span-2`} />
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold"><Upload size={14} /> {fichier ? fichier.name : "Joindre un PDF ou un .txt"}<input type="file" accept=".pdf,.txt,.md" className="hidden" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} /></label>
            <button onClick={ajouter} disabled={occupe} className="apix-btn-primary md:justify-self-end">Ajouter à la base</button>
          </div>
        )}
        <table className="w-full text-sm">
          <tbody>{textes.map((t) => (
            <tr key={t.id} className="border-t border-border"><td className="py-2"><p className="font-medium">{t.titre}</p><p className="text-xs text-muted-foreground">{LIB[t.source] ?? t.source}{t.version ? ` · ${t.version}` : ""}{t.reference ? ` · ${t.reference}` : ""} · {t.caracteres.toLocaleString("fr-FR")} caractères · mis à jour le {new Date(t.updatedAt).toLocaleDateString("fr-FR")}</p>{t.fraicheur && <p className={`text-xs font-semibold ${TON[t.fraicheur.statut] ?? ""}`}>{t.fraicheur.libelle}</p>}</td>
              <td className="whitespace-nowrap text-right">{peutVerifier && t.fraicheur?.statut !== "VERIFIE" && <button type="button" onClick={() => verifier(t.id)} title="J'atteste que ce texte est la version en vigueur" className="mr-1 inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-semibold"><BadgeCheck size={13} /> Vérifié</button>}<button type="button" onClick={() => supprimer(t.id)} className="p-1 text-[#991B1B]"><Trash2 size={14} /></button></td></tr>
          ))}</tbody>
        </table>
        <div className="rounded-lg bg-muted/50 p-3 text-xs">
          <p className="font-semibold">Où trouver les textes officiels</p>
          <ul className="mt-1 space-y-0.5">{OFFICIELS.map(([n, d, u]) => <li key={u}><a href={u} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold underline">{n} <ExternalLink size={11} /></a> — {d}</li>)}</ul>
        </div>
        <p className="text-xs text-muted-foreground">Tenez la base à jour après chaque loi de finances : l&apos;assistant cite ce que contient la base, pas les textes en vigueur qu&apos;il ignorerait.</p>
      </div>
    </div>
  );
}
