"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, CalendarCheck, ListTodo, Loader2, Mail, Send } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { RetenirRegle } from "@/components/ia/ReglesCabinet";

// ─────────────────────────────────────────────────────────────────────────────
// Collègue IA : un assistant qui connaît les dossiers du cabinet (écritures,
// échéances, demandes, réunions, messages) et répond comme un chef de mission.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Message = { role: "user" | "assistant"; texte: string };
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";

export default function CollegueIAPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [occupe, setOccupe] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients(d.clients ?? [])).catch(() => {});
  }, []);
  useEffect(() => { fin.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
  useEffect(() => { setMessages([]); }, [clientId]);

  const demander = async (mode: string, texte?: string) => {
    const q = (texte ?? question).trim();
    const libelle = q || { rdv: "Prépare mon rendez-vous avec ce client.", priorites: "Quelles sont mes priorités ?", email: "Rédige un point au client." }[mode] || "";
    if (!libelle) return;
    const historique = messages;
    setMessages((m) => [...m, { role: "user", texte: libelle }]);
    setQuestion(""); setOccupe(true);
    try {
      const r = await fetch("/api/ia/collegue", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, mode, clientId: clientId || undefined, historique }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Réponse impossible.");
      setMessages((m) => [...m, { role: "assistant", texte: d.reponse }]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
      setMessages((m) => m.slice(0, -1));
    } finally { setOccupe(false); }
  };

  const raccourcis = clientId
    ? [{ mode: "rdv", libelle: "Préparer le rendez-vous", icone: CalendarCheck }, { mode: "email", libelle: "Faire le point au client", icone: Mail }, { mode: "question", libelle: "Où en est la clôture ?", icone: ListTodo, texte: "Où en est ce dossier : clôture, écritures à valider, demandes en attente, déclarations à venir ?" }]
    : [{ mode: "priorites", libelle: "Mes priorités", icone: ListTodo }, { mode: "question", libelle: "Demandes en retard", icone: Mail, texte: "Quels clients sont en retard sur nos demandes, et que leur dire ?" }];

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col gap-4 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title flex items-center gap-2"><Bot className="h-6 w-6" /> Collègue IA</h1>
          <p className="page-subtitle">Il connaît vos dossiers : écritures, échéances, demandes, réunions et messages. Il répond à partir de vos données, sans inventer.</p>
        </div>
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="min-w-[240px] rounded-lg border bg-background px-3 py-2 text-sm">
          <option value="">Tout le cabinet</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}
        </select>
      </div>

      <div className="apix-card flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 && (
          <div className="py-10 text-center text-sm text-muted-foreground">
            <p>Posez une question {clientId ? "sur ce dossier" : "sur le cabinet"}, ou choisissez un raccourci.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {raccourcis.map((r) => <button key={r.libelle} onClick={() => demander(r.mode, r.texte)} className="flex items-center gap-2 rounded-full border px-4 py-2 hover:bg-muted"><r.icone className="h-4 w-4" />{r.libelle}</button>)}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={cn("max-w-3xl whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm", m.role === "user" ? "ml-auto bg-primary text-[#FFFFFF]" : "bg-muted")}>{m.texte}</div>
        ))}
        {occupe && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Le collègue IA consulte le dossier…</div>}
        <div ref={fin} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); demander("question"); }} className="flex gap-2">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={clientId ? "Ex. Pourquoi les charges ont-elles augmenté en novembre ?" : "Ex. Quelles déclarations tombent cette semaine ?"} className="flex-1 rounded-xl border bg-background px-4 py-3 text-sm" />
        <button disabled={occupe || !question.trim()} className="apix-btn-primary flex items-center gap-2"><Send className="h-4 w-4" />Envoyer</button>
      </form>
      <RetenirRegle />
    </div>
  );
}
