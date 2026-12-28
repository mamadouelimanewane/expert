"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Hash, Lock, MessageSquare, Building2, Plus, Send, Paperclip, X, Loader2, Search, CornerDownRight,
  Pencil, Trash2, SmilePlus, StickyNote, Archive, Users, FileText, ChevronLeft, Video, Sparkles, ListChecks, MessageSquareText,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { EMOJIS_REACTION } from "@/lib/messagerie/regles";
import { FenetreVisio, rejoindreVisio, type AccesVisio } from "@/components/visio/FenetreVisio";
import { confirmer } from "@/components/ui/Confirmation";

// ─────────────────────────────────────────────────────────────────────────────
// Messagerie du cabinet : canaux d'équipe, messages directs et conversations
// clients (partagées avec le portail). Rafraîchissement automatique toutes les
// 4 secondes sur la conversation ouverte, 15 secondes sur la liste.
// ─────────────────────────────────────────────────────────────────────────────

type Canal = { id: string; type: "EQUIPE" | "DIRECT" | "CLIENT"; nom: string; description: string | null; prive: boolean; membresIds: string[]; clientId: string | null; createdById: string | null; dernierMessageAt: string; dernierApercu: string | null; nonLus: number };
type Membre = { id: string; nom: string; role: string };
type PJ = { documentId: string; nom: string; mimeType: string; taille: number };
type Message = { id: string; auteurType: "STAFF" | "CLIENT" | "SYSTEME"; auteurId: string | null; auteurNom: string; contenu: string; supprime: boolean; parentId: string | null; nbReponses: number; mentionsIds: string[]; interne: boolean; piecesJointes: PJ[]; reactions: Record<string, string[]>; modifie: boolean; createdAt: string; visio?: { salle: string } | null };

const initiales = (nom: string) => nom.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("") || "?";
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const jour = (iso: string) => {
  const d = new Date(iso); const auj = new Date(); const hier = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === auj.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === hier.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};
const taille = (o: number) => (o > 1_048_576 ? `${(o / 1_048_576).toFixed(1)} Mo` : `${Math.max(1, Math.round(o / 1024))} Ko`);
const COULEURS = ["#006B3F", "#1E3A5F", "#7F1D1D", "#9A4A0B", "#3B2F63", "#0F5257", "#55601A"];
const couleur = (s: string) => COULEURS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COULEURS.length];

function fusionner(actuels: Message[], nouveaux: Message[]): Message[] {
  const parId = new Map(actuels.map((m) => [m.id, m]));
  for (const n of nouveaux) parId.set(n.id, n);
  return [...parId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function Texte({ contenu, equipe, moi }: { contenu: string; equipe: Membre[]; moi: string }) {
  const noms = equipe.map((m) => m.nom).filter(Boolean).sort((a, b) => b.length - a.length);
  const motif = new RegExp(`(https?://[^\\s]+|@(?:tous|canal|${noms.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") || "\\u0000"}|[\\p{L}]+))`, "giu");
  const morceaux = contenu.split(motif);
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
      {morceaux.map((m, i) => {
        if (/^https?:\/\//.test(m)) return <a key={i} href={m} target="_blank" rel="noopener noreferrer" className="text-primary underline break-all">{m}</a>;
        if (m.startsWith("@") && i % 2 === 1) {
          const vise = equipe.find((x) => `@${x.nom}`.toLowerCase() === m.toLowerCase() || `@${x.nom.split(" ")[0]}`.toLowerCase() === m.toLowerCase());
          return <span key={i} className={cn("rounded px-0.5 font-semibold", vise?.id === moi || /^@(tous|canal)$/i.test(m) ? "bg-amber-200 text-[#78350F]" : "bg-primary/10 text-primary")}>{m}</span>;
        }
        return <span key={i}>{m}</span>;
      })}
    </p>
  );
}

function Composeur({ canal, equipe, parentId, onEnvoye, placeholder, brouillon }: { canal: Canal; equipe: Membre[]; parentId?: string; onEnvoye: (m: Message) => void; placeholder: string; brouillon?: { texte: string; n: number } | null }) {
  const [texte, setTexte] = useState("");
  // Brouillon proposé par l'assistant : il remplace la saisie, à relire avant l'envoi.
  useEffect(() => { if (brouillon?.texte) setTexte(brouillon.texte); }, [brouillon]);
  const [pjs, setPjs] = useState<PJ[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [televersement, setTeleversement] = useState(false);
  const [interne, setInterne] = useState(false);
  const [suggestions, setSuggestions] = useState<Membre[]>([]);
  const zone = useRef<HTMLTextAreaElement>(null);
  const fichier = useRef<HTMLInputElement>(null);

  const surSaisie = (v: string) => {
    setTexte(v);
    const pos = zone.current?.selectionStart ?? v.length;
    const avant = v.slice(0, pos);
    const m = avant.match(/(^|\s)@([\p{L}\s]{0,20})$/u);
    if (m) {
      const q = m[2].toLowerCase().trim();
      const liste = [{ id: "tous", nom: "tous", role: "" }, ...equipe].filter((x) => x.nom.toLowerCase().includes(q)).slice(0, 6);
      setSuggestions(liste);
    } else setSuggestions([]);
  };
  const choisir = (m: Membre) => {
    const pos = zone.current?.selectionStart ?? texte.length;
    const avant = texte.slice(0, pos).replace(/@([\p{L}\s]{0,20})$/u, `@${m.nom} `);
    setTexte(avant + texte.slice(pos)); setSuggestions([]); zone.current?.focus();
  };

  const televerser = async (fichiers: FileList | null) => {
    if (!fichiers?.length) return;
    setTeleversement(true);
    for (const f of Array.from(fichiers).slice(0, 10 - pjs.length)) {
      const fd = new FormData(); fd.append("canalId", canal.id); fd.append("file", f);
      const r = await fetch("/api/messagerie/fichiers", { method: "POST", body: fd });
      const j = await r.json();
      if (r.ok) setPjs((p) => [...p, j.pieceJointe]); else toast.error(`${f.name} : ${j.error ?? "refusé"}`);
    }
    setTeleversement(false);
    if (fichier.current) fichier.current.value = "";
  };

  const envoyer = async () => {
    if ((!texte.trim() && pjs.length === 0) || envoi) return;
    setEnvoi(true);
    try {
      const r = await fetch(`/api/messagerie/canaux/${canal.id}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contenu: texte, parentId, interne, piecesJointes: pjs }),
      });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Envoi impossible"); return; }
      onEnvoye(j.message); setTexte(""); setPjs([]);
    } finally { setEnvoi(false); }
  };

  return (
    <div className={cn("relative rounded-xl border bg-card p-2", interne ? "border-amber-400 bg-amber-50" : "border-border")}>
      {suggestions.length > 0 && (
        <ul className="absolute bottom-full left-2 mb-1 w-64 overflow-hidden rounded-lg border border-border bg-card shadow-lg z-10">
          {suggestions.map((s) => (
            <li key={s.id}><button onMouseDown={(e) => { e.preventDefault(); choisir(s); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
              <span className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-[#FFFFFF]" style={{ background: couleur(s.nom) }}>{s.id === "tous" ? "@" : initiales(s.nom)}</span>
              {s.id === "tous" ? "tous — prévenir tout le canal" : s.nom}
            </button></li>
          ))}
        </ul>
      )}
      {pjs.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {pjs.map((p) => (
            <span key={p.documentId} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs">
              <FileText className="h-3 w-3" />{p.nom}<button onClick={() => setPjs((x) => x.filter((y) => y.documentId !== p.documentId))}><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
      )}
      <textarea ref={zone} value={texte} rows={2} placeholder={interne ? "Note interne — invisible du client" : placeholder}
        onChange={(e) => surSaisie(e.target.value)}
        onKeyDown={(e) => {
          if (suggestions.length && (e.key === "Enter" || e.key === "Tab")) { e.preventDefault(); choisir(suggestions[0]); return; }
          if (e.key === "Escape") setSuggestions([]);
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); }
        }}
        className="w-full resize-none bg-transparent px-2 py-1 text-sm text-foreground outline-none" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <input ref={fichier} type="file" multiple className="hidden" onChange={(e) => televerser(e.target.files)} />
          <button onClick={() => fichier.current?.click()} disabled={televersement} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted" title="Joindre des fichiers (20 Mo max.)">
            {televersement ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
          </button>
          {canal.type === "CLIENT" && (
            <button onClick={() => setInterne((x) => !x)} className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold", interne ? "bg-amber-200 text-[#78350F]" : "text-muted-foreground hover:bg-muted")} title="Visible seulement par le cabinet">
              <StickyNote className="h-3.5 w-3.5" />Note interne
            </button>
          )}
          <span className="hidden sm:inline text-[11px] text-muted-foreground">Entrée pour envoyer · Maj+Entrée pour aller à la ligne · @ pour mentionner</span>
        </div>
        <button onClick={envoyer} disabled={envoi || (!texte.trim() && !pjs.length)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-[#FFFFFF] disabled:opacity-40">
          {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Envoyer
        </button>
      </div>
    </div>
  );
}

function LigneMessage({ m, precedent, moi, equipe, onFil, onMaj, dansFil, onVisio }: { m: Message; precedent?: Message; moi: string; equipe: Membre[]; onFil?: (m: Message) => void; onMaj: (m: Message | null, id: string) => void; dansFil?: boolean; onVisio?: (m: Message) => void }) {
  const [edition, setEdition] = useState<string | null>(null);
  const [emojis, setEmojis] = useState(false);
  const groupe = precedent && precedent.auteurNom === m.auteurNom && precedent.interne === m.interne && !precedent.supprime && Date.parse(m.createdAt) - Date.parse(precedent.createdAt) < 5 * 60_000;
  const client = m.auteurType === "CLIENT";

  const reagir = async (e: string) => {
    setEmojis(false);
    const r = await fetch(`/api/messagerie/messages/${m.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reaction: e }) });
    if (r.ok) onMaj((await r.json()).message, m.id);
  };
  const modifier = async () => {
    const r = await fetch(`/api/messagerie/messages/${m.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contenu: edition }) });
    const j = await r.json();
    if (r.ok) { onMaj(j.message, m.id); setEdition(null); } else toast.error(j.error || "Modification impossible");
  };
  const supprimer = async () => {
    if (!(await confirmer("Supprimer ce message ?"))) return;
    const r = await fetch(`/api/messagerie/messages/${m.id}`, { method: "DELETE" });
    if (r.ok) onMaj({ ...m, supprime: true, contenu: "", piecesJointes: [] }, m.id);
  };

  return (
    <div className={cn("group relative flex gap-3 px-4 py-1 hover:bg-muted/40", !groupe && "mt-3", m.interne && "bg-amber-50 hover:bg-amber-100/60")}>
      <div className="w-9 shrink-0">
        {!groupe && <span className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-[#FFFFFF]" style={{ background: client ? "#C2410C" : couleur(m.auteurNom) }}>{client ? <Building2 className="h-4 w-4" /> : initiales(m.auteurNom)}</span>}
      </div>
      <div className="min-w-0 flex-1">
        {!groupe && (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-sm font-bold text-foreground">{m.auteurNom}</span>
            {client && <span className="rounded bg-orange-100 px-1.5 text-[10px] font-bold uppercase text-[#9A3412]">Client</span>}
            {m.interne && <span className="rounded bg-amber-200 px-1.5 text-[10px] font-bold uppercase text-[#78350F]">Note interne</span>}
            <span className="text-[11px] text-muted-foreground">{heure(m.createdAt)}</span>
          </div>
        )}
        {m.supprime ? <p className="text-sm italic text-muted-foreground">Message supprimé</p> : edition !== null ? (
          <div className="mt-1 space-y-1">
            <textarea value={edition} onChange={(e) => setEdition(e.target.value)} rows={3} className="w-full rounded-lg border border-border bg-card p-2 text-sm text-foreground" />
            <div className="flex gap-2 text-xs"><button onClick={modifier} className="rounded bg-primary px-2 py-1 font-semibold text-[#FFFFFF]">Enregistrer</button><button onClick={() => setEdition(null)} className="px-2 py-1">Annuler</button></div>
          </div>
        ) : (
          <>
            <Texte contenu={m.contenu} equipe={equipe} moi={moi} />
            {m.modifie && <span className="text-[10px] text-muted-foreground">(modifié)</span>}
          </>
        )}
        {m.visio && onVisio && (
          <button onClick={() => onVisio(m)} className="mt-1.5 inline-flex items-center gap-2 rounded-lg bg-[#006B3F] px-3 py-2 text-sm font-semibold text-[#FFFFFF] hover:opacity-90">
            <Video className="h-4 w-4" />Rejoindre la visio
          </button>
        )}
        {m.piecesJointes.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {m.piecesJointes.map((p) => (
              <a key={p.documentId} href={`/api/documents/${p.documentId}/fichier`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs hover:border-primary">
                {p.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/documents/${p.documentId}/fichier`} alt={p.nom} className="h-16 w-16 rounded object-cover" />
                ) : <FileText className="h-5 w-5 text-primary" />}
                <span><span className="block max-w-[200px] truncate font-semibold text-foreground">{p.nom}</span><span className="text-muted-foreground">{taille(p.taille)}</span></span>
              </a>
            ))}
          </div>
        )}
        {Object.keys(m.reactions).length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {Object.entries(m.reactions).map(([e, ids]) => (
              <button key={e} onClick={() => reagir(e)} title={ids.map((id) => equipe.find((x) => x.id === id)?.nom ?? "?").join(", ")}
                className={cn("rounded-full border px-2 py-0.5 text-xs", ids.includes(moi) ? "border-primary bg-primary/10" : "border-border bg-card")}>{e} {ids.length}</button>
            ))}
          </div>
        )}
        {!dansFil && m.nbReponses > 0 && onFil && (
          <button onClick={() => onFil(m)} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"><CornerDownRight className="h-3.5 w-3.5" />{m.nbReponses} réponse{m.nbReponses > 1 ? "s" : ""}</button>
        )}
      </div>
      {!m.supprime && edition === null && (
        <div className="absolute -top-3 right-4 hidden items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 shadow-sm group-hover:flex">
          <div className="relative">
            <button onClick={() => setEmojis((x) => !x)} className="rounded p-1 hover:bg-muted" title="Réagir"><SmilePlus className="h-4 w-4 text-muted-foreground" /></button>
            {emojis && <div className="absolute right-0 top-full z-10 mt-1 flex gap-0.5 rounded-lg border border-border bg-card p-1 shadow-lg">{EMOJIS_REACTION.map((e) => <button key={e} onClick={() => reagir(e)} className="rounded p-1 text-base hover:bg-muted">{e}</button>)}</div>}
          </div>
          {!dansFil && onFil && <button onClick={() => onFil(m)} className="rounded p-1 hover:bg-muted" title="Répondre dans un fil"><CornerDownRight className="h-4 w-4 text-muted-foreground" /></button>}
          {m.auteurId === moi && <button onClick={() => setEdition(m.contenu)} className="rounded p-1 hover:bg-muted" title="Modifier"><Pencil className="h-4 w-4 text-muted-foreground" /></button>}
          {m.auteurId === moi && <button onClick={supprimer} className="rounded p-1 hover:bg-muted" title="Supprimer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>}
        </div>
      )}
    </div>
  );
}

function Messagerie() {
  const router = useRouter();
  const params = useSearchParams();
  const [moi, setMoi] = useState<Membre | null>(null);
  const [canaux, setCanaux] = useState<Canal[]>([]);
  const [equipe, setEquipe] = useState<Membre[]>([]);
  const [actifId, setActifId] = useState<string | null>(params.get("canal"));
  const [messages, setMessages] = useState<Message[]>([]);
  const [plusAnciens, setPlusAnciens] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [fil, setFil] = useState<Message | null>(null);
  const [reponses, setReponses] = useState<Message[]>([]);
  const [recherche, setRecherche] = useState("");
  const [creation, setCreation] = useState<null | "EQUIPE" | "DIRECT" | "CLIENT">(null);
  const [visio, setVisio] = useState<AccesVisio | null>(null);
  const [lancement, setLancement] = useState(false);
  const [assistant, setAssistant] = useState<null | { type: "resume"; texte: string } | { type: "tache"; tache: TacheProposee; missions: { id: string; title: string }[] }>(null);
  const [assistantMenu, setAssistantMenu] = useState(false);
  const [assistantEnCours, setAssistantEnCours] = useState(false);
  const [brouillon, setBrouillon] = useState<{ texte: string; n: number } | null>(null);
  // Un brouillon appartient à la conversation où il a été demandé.
  useEffect(() => { setBrouillon(null); setAssistant(null); setAssistantMenu(false); }, [actifId]);
  const curseur = useRef<string | null>(null);
  const bas = useRef<HTMLDivElement>(null);
  const collerEnBas = useRef(true);

  const chargerListe = useCallback(async () => {
    const r = await fetch("/api/messagerie/canaux");
    if (!r.ok) return;
    const j = await r.json();
    setMoi(j.moi); setCanaux(j.canaux); setEquipe(j.equipe);
    setActifId((a) => a ?? j.canaux[0]?.id ?? null);
  }, []);
  useEffect(() => { chargerListe(); const t = setInterval(chargerListe, 15_000); return () => clearInterval(t); }, [chargerListe]);

  const actif = canaux.find((c) => c.id === actifId) ?? null;

  // Ouverture d'une conversation.
  useEffect(() => {
    if (!actifId) return;
    let annule = false;
    setChargement(true); setMessages([]); setFil(null); curseur.current = null; collerEnBas.current = true;
    fetch(`/api/messagerie/canaux/${actifId}/messages`).then((r) => r.json()).then((j) => {
      if (annule || !j.messages) return;
      setMessages(j.messages); setPlusAnciens(j.plusAnciens); curseur.current = j.serveurAt;
      setCanaux((cs) => cs.map((c) => (c.id === actifId ? { ...c, nonLus: 0 } : c)));
    }).finally(() => !annule && setChargement(false));
    router.replace(`/messagerie?canal=${actifId}`, { scroll: false });
    return () => { annule = true; };
  }, [actifId, router]);

  // Rafraîchissement de la conversation ouverte (et du fil).
  useEffect(() => {
    if (!actifId) return;
    const t = setInterval(async () => {
      if (!curseur.current || document.hidden) return;
      const r = await fetch(`/api/messagerie/canaux/${actifId}/messages?apres=${encodeURIComponent(curseur.current)}`);
      if (!r.ok) return;
      const j = await r.json();
      curseur.current = j.serveurAt;
      if (!j.messages.length) return;
      const principaux = j.messages.filter((m: Message) => !m.parentId);
      setMessages((ms) => fusionner(ms, principaux));
      setFil((f) => (f ? principaux.find((m: Message) => m.id === f.id) ?? f : f));
      setReponses((rs) => (fil ? fusionner(rs, j.messages.filter((m: Message) => m.parentId === fil.id)) : rs));
    }, 4000);
    return () => clearInterval(t);
  }, [actifId, fil]);

  useEffect(() => { if (collerEnBas.current) bas.current?.scrollIntoView({ block: "end" }); }, [messages]);

  const ouvrirFil = async (m: Message) => {
    setFil(m); setReponses([]);
    const r = await fetch(`/api/messagerie/canaux/${actifId}/messages?fil=${m.id}`);
    if (r.ok) setReponses((await r.json()).messages);
  };
  const plusAncien = async () => {
    if (!messages.length) return;
    collerEnBas.current = false;
    const r = await fetch(`/api/messagerie/canaux/${actifId}/messages?avant=${encodeURIComponent(messages[0].createdAt)}`);
    if (r.ok) { const j = await r.json(); setMessages((ms) => fusionner(ms, j.messages)); setPlusAnciens(j.plusAnciens); }
  };
  const majMessage = (m: Message | null, id: string) => {
    if (!m) return;
    setMessages((ms) => ms.map((x) => (x.id === id ? m : x)));
    setReponses((rs) => rs.map((x) => (x.id === id ? m : x)));
    if (fil?.id === id) setFil(m);
  };
  const archiver = async () => {
    if (!actif || !(await confirmer(`Archiver « ${actif.nom} » ? La conversation disparaîtra de la liste.`))) return;
    const r = await fetch(`/api/messagerie/canaux/${actif.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archive: true }) });
    const j = await r.json();
    if (!r.ok) { toast.error(j.error || "Archivage impossible"); return; }
    setActifId(null); chargerListe();
  };

  const demanderAssistant = async (action: "resumer" | "repondre" | "tache") => {
    if (!actif) return;
    setAssistantMenu(false); setAssistantEnCours(true);
    try {
      const r = await fetch(`/api/messagerie/canaux/${actif.id}/assistant`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Assistant indisponible"); return; }
      if (action === "repondre") { setBrouillon((b) => ({ texte: j.texte, n: (b?.n ?? 0) + 1 })); toast.info("Brouillon placé dans la zone de saisie : relisez-le avant d'envoyer."); }
      else if (action === "resumer") setAssistant({ type: "resume", texte: j.texte });
      else setAssistant({ type: "tache", tache: j.tache, missions: j.missions ?? [] });
    } finally { setAssistantEnCours(false); }
  };

  const lancerVisio = async () => {
    if (!actif || lancement) return;
    setLancement(true);
    const erreur = await rejoindreVisio(async () => {
      const r = await fetch(`/api/messagerie/canaux/${actif.id}/visio`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Visio impossible"); return null; }
      collerEnBas.current = true;
      setMessages((ms) => fusionner(ms, [j.message]));
      return j.acces;
    }, setVisio);
    if (erreur) toast.error(erreur);
    setLancement(false);
  };
  const rejoindre = async (m: Message) => {
    const erreur = await rejoindreVisio(async () => {
      const r = await fetch(`/api/messagerie/visio?message=${m.id}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { toast.error(j.error || "Visio introuvable"); return null; }
      return j.acces;
    }, setVisio);
    if (erreur) toast.error(erreur);
  };

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return q ? messages.filter((m) => m.contenu.toLowerCase().includes(q) || m.auteurNom.toLowerCase().includes(q)) : messages;
  }, [messages, recherche]);

  const sections: { titre: string; type: Canal["type"]; icone: typeof Hash }[] = [
    { titre: "Canaux", type: "EQUIPE", icone: Hash },
    { titre: "Messages directs", type: "DIRECT", icone: MessageSquare },
    { titre: "Clients", type: "CLIENT", icone: Building2 },
  ];

  return (
    <div className="relative flex h-[calc(100dvh-9rem)] min-h-[520px] overflow-hidden rounded-2xl border border-border bg-background">
      {/* Liste des conversations */}
      <aside className={cn("w-full md:w-72 shrink-0 flex-col border-r border-border bg-card", actif ? "hidden md:flex" : "flex")}>
        <div className="border-b border-border px-4 py-3"><h2 className="text-base font-bold text-foreground">Messagerie</h2><p className="text-[11px] text-muted-foreground">Équipe, messages directs et clients</p></div>
        <div className="flex-1 overflow-y-auto py-2">
          {sections.map((s) => (
            <div key={s.type} className="mb-3">
              <div className="flex items-center justify-between px-4 py-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{s.titre}</span>
                <button onClick={() => setCreation(s.type)} className="rounded p-0.5 text-muted-foreground hover:bg-muted" title="Nouvelle conversation"><Plus className="h-4 w-4" /></button>
              </div>
              {canaux.filter((c) => c.type === s.type).map((c) => {
                const Icone = c.type === "EQUIPE" ? (c.prive ? Lock : Hash) : s.icone;
                return (
                  <button key={c.id} onClick={() => setActifId(c.id)} className={cn("flex w-full items-center gap-2 px-4 py-1.5 text-left text-sm", c.id === actifId ? "bg-primary/10 font-semibold text-primary" : "text-foreground hover:bg-muted")}>
                    <Icone className="h-4 w-4 shrink-0 opacity-70" />
                    <span className={cn("min-w-0 flex-1 truncate", c.nonLus > 0 && "font-bold")}>{c.nom}</span>
                    {c.nonLus > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-[#FFFFFF]">{c.nonLus > 99 ? "99+" : c.nonLus}</span>}
                  </button>
                );
              })}
              {canaux.filter((c) => c.type === s.type).length === 0 && <p className="px-4 py-1 text-xs text-muted-foreground">{s.type === "CLIENT" ? "Aucune conversation client" : s.type === "DIRECT" ? "Aucun message direct" : "—"}</p>}
            </div>
          ))}
        </div>
      </aside>

      {/* Conversation */}
      <section className={cn("min-w-0 flex-1 flex-col", actif ? "flex" : "hidden md:flex")}>
        {!actif ? (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Choisissez une conversation.</div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-border px-4 py-2.5">
              <button onClick={() => setActifId(null)} className="md:hidden"><ChevronLeft className="h-5 w-5" /></button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-bold text-foreground">
                  {actif.type === "EQUIPE" ? (actif.prive ? <Lock className="h-4 w-4" /> : <Hash className="h-4 w-4" />) : actif.type === "CLIENT" ? <Building2 className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
                  <span className="truncate">{actif.nom}</span>
                </div>
                <p className="truncate text-[11px] text-muted-foreground">
                  {actif.type === "CLIENT" ? "Conversation partagée avec le client sur son portail — les notes internes restent au cabinet"
                    : actif.type === "DIRECT" ? `${actif.membresIds.length} participant(s)`
                    : actif.description || (actif.prive ? `Canal privé · ${actif.membresIds.length} membre(s)` : "Canal ouvert à tout le cabinet")}
                </p>
              </div>
              <div className="relative hidden sm:block">
                <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher ici" className="w-44 rounded-lg border border-border bg-card py-1.5 pl-7 pr-2 text-xs text-foreground" />
              </div>
              <div className="relative">
                <button onClick={() => setAssistantMenu((x) => !x)} disabled={assistantEnCours} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:border-primary disabled:opacity-50" title="Assistant IA">
                  {assistantEnCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-primary" />}<span className="hidden sm:inline">Assistant</span>
                </button>
                {assistantMenu && (
                  <div className="absolute right-0 top-full z-20 mt-1 w-60 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
                    {([["resumer", "Résumer la conversation", MessageSquareText], ["repondre", "Proposer une réponse", Pencil], ["tache", "Créer une tâche", ListChecks]] as const).map(([a, l, I]) => (
                      <button key={a} onClick={() => demanderAssistant(a)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"><I className="h-4 w-4 text-muted-foreground" />{l}</button>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={lancerVisio} disabled={lancement} className="inline-flex items-center gap-1.5 rounded-lg bg-[#006B3F] px-2.5 py-1.5 text-xs font-semibold text-[#FFFFFF] disabled:opacity-50" title={actif.type === "CLIENT" ? "Lancer une visio avec le client" : "Lancer une visio"}>
                {lancement ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}<span className="hidden sm:inline">Visio</span>
              </button>
              {actif.type === "CLIENT" && actif.clientId && <a href={`/clients/${actif.clientId}`} className="rounded-lg border border-border px-2 py-1.5 text-xs font-semibold hover:border-primary">Fiche client</a>}
              {(actif.createdById === moi?.id || moi?.role === "ADMIN" || actif.type === "DIRECT") && actif.nom !== "général" && (
                <button onClick={archiver} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted" title="Archiver"><Archive className="h-4 w-4" /></button>
              )}
            </header>
            <div className="flex-1 overflow-y-auto pb-4" onScroll={(e) => { const el = e.currentTarget; collerEnBas.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
              {plusAnciens && !recherche && <div className="py-3 text-center"><button onClick={plusAncien} className="text-xs font-semibold text-primary hover:underline">Messages plus anciens</button></div>}
              {chargement && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}
              {!chargement && visibles.length === 0 && (
                <div className="px-6 py-16 text-center text-sm text-muted-foreground">
                  {recherche ? "Aucun message ne correspond." : actif.type === "CLIENT" ? "Aucun échange avec ce client. Votre premier message apparaîtra sur son portail." : "Aucun message. Lancez la conversation."}
                </div>
              )}
              {visibles.map((m, i) => (
                <div key={m.id}>
                  {(i === 0 || jour(visibles[i - 1].createdAt) !== jour(m.createdAt)) && (
                    <div className="my-3 flex items-center gap-3 px-4"><div className="h-px flex-1 bg-border" /><span className="text-[11px] font-semibold capitalize text-muted-foreground">{jour(m.createdAt)}</span><div className="h-px flex-1 bg-border" /></div>
                  )}
                  <LigneMessage m={m} precedent={visibles[i - 1]} moi={moi?.id ?? ""} equipe={equipe} onFil={ouvrirFil} onMaj={majMessage} onVisio={rejoindre} />
                </div>
              ))}
              <div ref={bas} />
            </div>
            <div className="border-t border-border p-3">
              <Composeur key={actif.id} canal={actif} equipe={equipe} brouillon={brouillon} onEnvoye={(m) => { collerEnBas.current = true; setMessages((ms) => fusionner(ms, [m])); }}
                placeholder={actif.type === "CLIENT" ? `Écrire à ${actif.nom}` : actif.type === "DIRECT" ? `Écrire à ${actif.nom}` : `Écrire dans #${actif.nom}`} />
            </div>
          </>
        )}
      </section>

      {/* Fil de discussion */}
      {fil && actif && (
        <aside className="absolute inset-0 z-30 flex flex-col bg-card md:static md:z-auto md:w-96 md:border-l md:border-border">
          <header className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="font-bold text-foreground">Fil de discussion</span>
            <button onClick={() => setFil(null)} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
          </header>
          <div className="flex-1 overflow-y-auto pb-3">
            <LigneMessage m={fil} moi={moi?.id ?? ""} equipe={equipe} onMaj={majMessage} dansFil />
            <div className="my-2 flex items-center gap-3 px-4"><div className="h-px flex-1 bg-border" /><span className="text-[11px] text-muted-foreground">{reponses.length} réponse(s)</span><div className="h-px flex-1 bg-border" /></div>
            {reponses.map((r, i) => <LigneMessage key={r.id} m={r} precedent={reponses[i - 1]} moi={moi?.id ?? ""} equipe={equipe} onMaj={majMessage} dansFil />)}
          </div>
          <div className="border-t border-border p-3">
            <Composeur key={fil.id} canal={actif} equipe={equipe} parentId={fil.id} placeholder="Répondre dans le fil"
              onEnvoye={(m) => { setReponses((rs) => fusionner(rs, [m])); setMessages((ms) => ms.map((x) => (x.id === fil.id ? { ...x, nbReponses: x.nbReponses + 1 } : x))); }} />
          </div>
        </aside>
      )}

      {visio && <FenetreVisio acces={visio} fermer={() => setVisio(null)} />}
      {assistant && actif && <PanneauAssistant etat={assistant} canalId={actif.id} fermer={() => setAssistant(null)} onTacheCreee={() => setAssistant(null)} />}
      {creation && <NouvelleConversation type={creation} equipe={equipe} moi={moi?.id ?? ""} fermer={() => setCreation(null)} ouvrir={(id) => { setCreation(null); chargerListe().then(() => setActifId(id)); }} />}
    </div>
  );
}

type TacheProposee = { titre: string; description: string; echeance: string | null; priorite: number };

function PanneauAssistant({ etat, canalId, fermer, onTacheCreee }: { etat: { type: "resume"; texte: string } | { type: "tache"; tache: TacheProposee; missions: { id: string; title: string }[] }; canalId: string; fermer: () => void; onTacheCreee: () => void }) {
  const [tache, setTache] = useState<TacheProposee | null>(etat.type === "tache" ? etat.tache : null);
  const [missionId, setMissionId] = useState(etat.type === "tache" ? etat.missions[0]?.id ?? "" : "");
  const [envoi, setEnvoi] = useState(false);
  const creer = async () => {
    if (!tache || !missionId) return;
    setEnvoi(true);
    try {
      const r = await fetch(`/api/messagerie/canaux/${canalId}/assistant`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "creer-tache", missionId, tache }) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Création impossible"); return; }
      toast.success("Tâche créée dans la mission"); onTacheCreee();
    } finally { setEnvoi(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#00000066] p-4" onClick={fermer}>
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 font-bold text-foreground"><Sparkles className="h-4 w-4 text-primary" />{etat.type === "resume" ? "Résumé de la conversation" : "Tâche proposée"}</span>
          <button onClick={fermer} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        {etat.type === "resume" ? (
          <div className="mt-3 whitespace-pre-wrap text-sm text-foreground leading-relaxed">{etat.texte}</div>
        ) : tache && (
          <div className="mt-3 space-y-2 text-sm">
            <input value={tache.titre} onChange={(e) => setTache({ ...tache, titre: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2 font-semibold" />
            <textarea value={tache.description} onChange={(e) => setTache({ ...tache, description: e.target.value })} rows={4} className="w-full rounded-lg border border-border bg-background p-2" />
            <div className="flex flex-wrap gap-2">
              <label className="text-xs text-muted-foreground">Échéance<br /><input type="date" value={tache.echeance ?? ""} onChange={(e) => setTache({ ...tache, echeance: e.target.value || null })} className="mt-1 rounded-lg border border-border bg-background px-2 py-1.5 text-sm" /></label>
              <label className="text-xs text-muted-foreground">Priorité<br /><select value={tache.priorite} onChange={(e) => setTache({ ...tache, priorite: Number(e.target.value) })} className="mt-1 rounded-lg border border-border bg-background px-2 py-1.5 text-sm">{[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
              <label className="flex-1 text-xs text-muted-foreground">Mission<br />
                {etat.missions.length ? <select value={missionId} onChange={(e) => setMissionId(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm">{etat.missions.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select>
                  : <span className="mt-1 block text-[#B45309]">Aucune mission ouverte : créez-en une pour ce dossier.</span>}
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={fermer} className="rounded-lg border border-border px-3 py-1.5 text-sm">Annuler</button>
              <button onClick={creer} disabled={envoi || !missionId || tache.titre.trim().length < 3} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-[#FFFFFF] disabled:opacity-40">{envoi && <Loader2 className="h-4 w-4 animate-spin" />}Créer la tâche</button>
            </div>
          </div>
        )}
        <p className="mt-3 text-[11px] text-muted-foreground">Proposition de l&apos;IA : relisez-la avant de vous en servir.</p>
      </div>
    </div>
  );
}

function NouvelleConversation({ type, equipe, moi, fermer, ouvrir }: { type: "EQUIPE" | "DIRECT" | "CLIENT"; equipe: Membre[]; moi: string; fermer: () => void; ouvrir: (id: string) => void }) {
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [prive, setPrive] = useState(false);
  const [membres, setMembres] = useState<string[]>([]);
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [q, setQ] = useState("");
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (type !== "CLIENT") return;
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {});
  }, [type]);

  const creer = async (corps: Record<string, unknown>) => {
    setEnvoi(true);
    try {
      const r = await fetch("/api/messagerie/canaux", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const j = await r.json();
      if (r.ok || j.canalId) ouvrir(j.canalId); else toast.error(j.error || "Création impossible");
    } finally { setEnvoi(false); }
  };

  const collegues = equipe.filter((m) => m.id !== moi && m.nom.toLowerCase().includes(q.toLowerCase()));
  const champ = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={fermer}>
      <div className="w-full max-w-md space-y-3 rounded-2xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-foreground">{type === "EQUIPE" ? "Nouveau canal" : type === "DIRECT" ? "Nouveau message direct" : "Conversation avec un client"}</h3>
          <button onClick={fermer}><X className="h-4 w-4" /></button>
        </div>
        {type === "EQUIPE" && (
          <>
            <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom du canal (ex. fiscal, clôture-2026)" className={champ} />
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="À quoi sert ce canal ? (facultatif)" className={champ} />
            <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" checked={prive} onChange={(e) => setPrive(e.target.checked)} />Canal privé (membres choisis uniquement)</label>
          </>
        )}
        {(type === "DIRECT" || (type === "EQUIPE" && prive)) && (
          <>
            <div className="relative"><Users className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un collègue" className={cn(champ, "pl-8")} /></div>
            <ul className="max-h-56 overflow-y-auto rounded-lg border border-border">
              {collegues.map((m) => (
                <li key={m.id}><label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                  <input type="checkbox" checked={membres.includes(m.id)} onChange={() => setMembres((x) => (x.includes(m.id) ? x.filter((y) => y !== m.id) : [...x, m.id]))} />
                  <span className="text-foreground">{m.nom}</span><span className="text-[11px] text-muted-foreground">{m.role.toLowerCase()}</span>
                </label></li>
              ))}
              {collegues.length === 0 && <li className="px-3 py-2 text-xs text-muted-foreground">Aucun autre collaborateur actif dans le cabinet.</li>}
            </ul>
          </>
        )}
        {type === "CLIENT" && (
          <>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un client" className={champ} />
            <ul className="max-h-64 overflow-y-auto rounded-lg border border-border">
              {clients.filter((c) => c.nom.toLowerCase().includes(q.toLowerCase())).slice(0, 50).map((c) => (
                <li key={c.id}><button disabled={envoi} onClick={() => creer({ type: "CLIENT", clientId: c.id })} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-foreground hover:bg-muted"><Building2 className="h-4 w-4 text-muted-foreground" />{c.nom}</button></li>
              ))}
            </ul>
            <p className="text-[11px] text-muted-foreground">Le client voit cette conversation dans l&apos;onglet Messages de son portail. Pensez à lui transmettre son lien d&apos;accès.</p>
          </>
        )}
        {type !== "CLIENT" && (
          <button disabled={envoi || (type === "DIRECT" ? membres.length === 0 : !nom.trim())}
            onClick={() => creer(type === "DIRECT" ? { type, membresIds: membres } : { type, nom, description, prive, membresIds: membres })}
            className="w-full rounded-lg bg-primary py-2.5 text-sm font-bold text-[#FFFFFF] disabled:opacity-40">
            {envoi ? "Création…" : type === "DIRECT" ? "Ouvrir la conversation" : "Créer le canal"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function PageMessagerie() {
  return <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>}><Messagerie /></Suspense>;
}
