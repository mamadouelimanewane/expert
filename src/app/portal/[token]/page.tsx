"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  Camera, FileText, Loader2, XCircle, Send, CheckCircle2, Clock, Calendar, MessageCircle,
  TrendingUp, TrendingDown, Inbox, Briefcase, Shield, PenLine, Home, Paperclip, Video, ListChecks, Receipt, CalendarCheck,
} from "lucide-react";
import { FenetreVisio, rejoindreVisio, type AccesVisio } from "@/components/visio/FenetreVisio";
import { DemandesPortail } from "@/components/portail/DemandesPortail";
import { FacturesPortail } from "@/components/portail/FacturesPortail";
import { AssistantPortail, InstallerPortail } from "@/components/portail/InstallerPortail";
import { enAttente, envoyerPiece, viderFile } from "@/lib/portail/envoi-photo";
import { TableauBordPortail } from "@/components/portail/TableauBordPortail";
import { RendezVousPortail } from "@/components/portail/RendezVousPortail";
import { PlanActionsPortail } from "@/components/portail/PlanActionsPortail";
import { SelecteurLangue } from "@/components/i18n/useLangue";
import { langueDuCookie, traduire, type Langue } from "@/lib/i18n/langues";

// ─────────────────────────────────────────────────────────────────────────────
// Portail client par segment (TPE, PME, grande entreprise).
// Les modules affichés et le vocabulaire viennent de la configuration choisie
// par le cabinet pour ce client (/api/portal/[token] → portail).
// Couleurs en hexadécimal explicite : le portail ne doit pas dépendre du thème
// de l'application interne.
// ─────────────────────────────────────────────────────────────────────────────

type Module = "depot_pieces" | "pieces_demandees" | "saisie" | "indicateurs" | "score" | "missions" | "echeances" | "documents" | "messagerie";
type Segment = "TPE" | "PME" | "GRANDE_ENTREPRISE";
type Libelles = { accueil: string; pieces: string; deposer: string; documents: string; missions: string; sousTitre: string };
type Piece = { id: string; date: string; libelle: string; montant: number };
type Donnees = {
  client: {
    companyName?: string; firstName?: string; lastName?: string; country: string; sector?: string; rccm?: string;
    healthScore?: number | null; rating?: string | null; portalCreatedAt?: string;
    tpeJournals: { id: string; date: string; libelle: string; entree: number; sortie: number; status: string }[];
    missions: { id: string; title: string; status: string; deadline?: string | null }[];
    declarations: { id: string; type: string; period: string; dueDate: string; amount?: number | null; status: string; submittedDate?: string | null }[];
    documents: { id: string; originalName?: string; fileName: string; fileUrl: string; createdAt: string }[];
  };
  portail: { segment: Segment; modules: Module[]; libelles: Libelles };
  piecesDemandees: Piece[];
  indicateurs: { mois: string; ventesMois: number; depensesMois: number; ventesAnnee: number; depensesAnnee: number } | null;
};

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
const dateFr = (d: string) => new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString("fr-FR", { timeZone: "UTC" });
const ACCENT: Record<Segment, string> = { TPE: "#C2410C", PME: "#006B3F", GRANDE_ENTREPRISE: "#1E3A5F" };
const NOM_SEGMENT: Record<Segment, string> = { TPE: "Espace commerçant", PME: "Espace PME", GRANDE_ENTREPRISE: "Espace entreprise" };

type Onglet = "accueil" | "chiffres" | "pieces" | "demandes" | "factures" | "saisie" | "echeances" | "rdv" | "actions" | "documents" | "messagerie";

export default function PortailClient() {
  const token = String(useParams()?.token ?? "");
  const [d, setD] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<Onglet>("accueil");
  const [demandesAFaire, setDemandesAFaire] = useState(0);
  const [facturesAPayer, setFacturesAPayer] = useState(0);
  const [rdvVisible, setRdvVisible] = useState(false);
  const [langue, setLangue] = useState<Langue>("fr");
  useEffect(() => { setLangue(langueDuCookie(document.cookie)); }, []);
  const [actionsVisibles, setActionsVisibles] = useState(0);

  const charger = useCallback(() => {
    fetch(`/api/portal/${token}`).then((r) => r.json()).then((j) => (j.error ? setErreur(j.error) : setD(j))).catch(() => setErreur("Impossible de charger le portail."));
    fetch(`/api/portal/demandes?token=${encodeURIComponent(token)}`).then((r) => r.json()).then((j) => setDemandesAFaire((j.demandes ?? []).filter((x: { statut: string }) => x.statut === "ENVOYEE" || x.statut === "A_REVOIR").length)).catch(() => {});
    fetch(`/api/portal/factures?token=${encodeURIComponent(token)}`).then((r) => r.json()).then((j) => setFacturesAPayer((j.factures ?? []).filter((x: { status: string }) => x.status !== "PAID").length)).catch(() => {});
    fetch(`/api/portal/rdv?token=${encodeURIComponent(token)}`).then((r) => r.json()).then((j) => setRdvVisible(Boolean(j.actif || j.aVenir?.length))).catch(() => {});
    fetch(`/api/portal/plan-actions?token=${encodeURIComponent(token)}`).then((r) => r.json()).then((j) => setActionsVisibles((j.actions ?? []).filter((x: { statut: string }) => x.statut !== "MISE_EN_OEUVRE").length || (j.actions?.length ? -1 : 0))).catch(() => {});
  }, [token]);
  useEffect(() => { if (token) charger(); }, [token, charger]);

  if (erreur) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-8">
        <div className="max-w-md w-full bg-[#FFFFFF] border border-[#FECACA] rounded-2xl p-10 text-center space-y-3">
          <XCircle className="w-14 h-14 text-[#DC2626] mx-auto" />
          <h2 className="text-xl font-bold text-[#0F172A]">Portail inaccessible</h2>
          <p className="text-[#475569] text-sm">{erreur}</p>
          <p className="text-[#64748B] text-xs">Contactez votre cabinet comptable pour obtenir un lien valide.</p>
        </div>
      </div>
    );
  }
  if (!d) {
    return <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center"><Loader2 className="w-10 h-10 text-[#006B3F] animate-spin" /></div>;
  }

  const { client, portail, piecesDemandees } = d;
  const m = new Set(portail.modules);
  const L = portail.libelles;
  const t = (x: string) => traduire(x, langue);
  const accent = ACCENT[portail.segment];
  const nom = client.companyName || `${client.firstName ?? ""} ${client.lastName ?? ""}`.trim() || "Client";
  const tpe = portail.segment === "TPE";

  const onglets: { id: Onglet; libelle: string; icone: typeof Home; visible: boolean; badge?: number }[] = [
    { id: "accueil", libelle: L.accueil, icone: Home, visible: true },
    { id: "chiffres", libelle: "Mes chiffres", icone: Calendar, visible: !tpe },
    { id: "pieces", libelle: tpe ? "Mes reçus" : L.pieces, icone: Inbox, visible: m.has("pieces_demandees") || m.has("depot_pieces"), badge: piecesDemandees.length },
    { id: "demandes", libelle: "Demandes", icone: ListChecks, visible: m.has("pieces_demandees"), badge: demandesAFaire },
    { id: "factures", libelle: "Honoraires", icone: Receipt, visible: true, badge: facturesAPayer },
    { id: "saisie", libelle: tpe ? "Mon cahier" : "Saisie", icone: PenLine, visible: m.has("saisie") },
    { id: "echeances", libelle: "Échéances", icone: Calendar, visible: m.has("echeances") },
    { id: "rdv", libelle: "Rendez-vous", icone: CalendarCheck, visible: rdvVisible },
    { id: "actions", libelle: "Plan d'actions", icone: ListChecks, visible: actionsVisibles !== 0, badge: Math.max(0, actionsVisibles) },
    { id: "documents", libelle: L.documents, icone: FileText, visible: m.has("documents") },
    { id: "messagerie", libelle: "Messages", icone: MessageCircle, visible: m.has("messagerie") },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header style={{ background: accent }}>
        <div className="max-w-5xl mx-auto px-5 py-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFFFFF] opacity-80">{NOM_SEGMENT[portail.segment]}</p>
            <h1 className="text-xl font-bold text-[#FFFFFF]">{nom}</h1>
            <p className="text-xs text-[#FFFFFF] opacity-80">{L.sousTitre}</p>
          </div>
          {m.has("score") && client.healthScore != null && (
            <div className="rounded-xl bg-[#FFFFFF] px-4 py-2 text-center">
              <p className="text-2xl font-bold tabular-nums" style={{ color: accent }}>{Math.round(client.healthScore)}</p>
              <p className="text-[10px] font-bold text-[#475569]">Santé financière{client.rating ? ` · ${client.rating}` : ""}</p>
            </div>
          )}
        </div>
      </header>

      <InstallerPortail token={token} accent={accent} />
      <nav className="max-w-5xl mx-auto px-5 mt-4 flex gap-1 overflow-x-auto">
        {onglets.filter((o) => o.visible).map((o) => (
          <button key={o.id} onClick={() => setOnglet(o.id)}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold border ${onglet === o.id ? "text-[#FFFFFF] border-transparent" : "bg-[#FFFFFF] text-[#334155] border-[#E2E8F0]"}`}
            style={onglet === o.id ? { background: accent } : undefined}>
            <o.icone className="w-4 h-4" />{t(o.libelle)}
            {!!o.badge && <span className="ml-1 rounded-full bg-[#F59E0B] px-1.5 text-[11px] font-bold text-[#FFFFFF]">{o.badge}</span>}
          </button>
        ))}
      </nav>

      <main className="max-w-5xl mx-auto px-5 py-6 space-y-5">
        {onglet === "accueil" && (
          <Accueil d={d} accent={accent} aller={setOnglet} />
        )}
        {onglet === "accueil" && portail.segment !== "TPE" && <AssistantPortail token={token} />}
        {onglet === "chiffres" && <TableauBordPortail token={token} accent={accent} />}
        {onglet === "pieces" && <Pieces token={token} d={d} accent={accent} rafraichir={charger} />}
        {onglet === "demandes" && <DemandesPortail token={token} accent={accent} onChange={setDemandesAFaire} />}
        {onglet === "factures" && <FacturesPortail token={token} accent={accent} onChange={setFacturesAPayer} />}
        {onglet === "saisie" && <Saisie token={token} tpe={tpe} accent={accent} lignes={client.tpeJournals} rafraichir={charger} />}
        {onglet === "echeances" && <Echeances declarations={client.declarations} />}
        {onglet === "rdv" && <RendezVousPortail token={token} accent={accent} />}
        {onglet === "actions" && <PlanActionsPortail token={token} accent={accent} />}
        {onglet === "documents" && <Documents documents={client.documents} />}
        {onglet === "messagerie" && <Messagerie token={token} accent={accent} />}
      </main>

      <footer className="border-t border-[#E2E8F0] py-5 text-center text-[11px] text-[#64748B]">
        <Shield className="inline w-3 h-3 mr-1" />{t("Accès personnel et confidentiel — ne transmettez pas ce lien. Cabinet 360.")}<span className="ml-3 inline-block align-middle"><SelecteurLangue /></span>
      </footer>
    </div>
  );
}

const carte = "rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5";
const titre = "text-sm font-bold text-[#0F172A] flex items-center gap-2";

function Accueil({ d, accent, aller }: { d: Donnees; accent: string; aller: (o: Onglet) => void }) {
  const { client, portail, piecesDemandees, indicateurs } = d;
  const m = new Set(portail.modules);
  const tpe = portail.segment === "TPE";
  const prochaines = client.declarations.filter((x) => !x.submittedDate && x.status !== "SUBMITTED" && x.status !== "VALIDATED").sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);

  return (
    <>
      {tpe && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {m.has("depot_pieces") && <GrosBouton accent={accent} icone={Camera} titre="Envoyer un reçu" texte="Prenez en photo une facture ou un reçu" onClick={() => aller("pieces")} />}
          {m.has("saisie") && <GrosBouton accent={accent} icone={PenLine} titre="Noter une vente ou une dépense" texte="En deux secondes, sans jargon" onClick={() => aller("saisie")} />}
          {m.has("messagerie") && <GrosBouton accent={accent} icone={MessageCircle} titre="Écrire au cabinet" texte="Une question ? On vous répond ici" onClick={() => aller("messagerie")} />}
        </div>
      )}

      {m.has("pieces_demandees") && piecesDemandees.length > 0 && (
        <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-5">
          <p className="font-bold text-[#92400E]">{tpe ? `Le cabinet attend ${piecesDemandees.length} reçu(s) de votre part` : `${piecesDemandees.length} pièce(s) demandée(s) par le cabinet`}</p>
          <p className="text-sm text-[#92400E] mt-1">{fcfa(piecesDemandees.reduce((s, p) => s + p.montant, 0))} de paiements à justifier.</p>
          <button onClick={() => aller("pieces")} className="mt-3 rounded-lg px-4 py-2 text-sm font-bold text-[#FFFFFF]" style={{ background: accent }}>Voir et envoyer</button>
        </div>
      )}

      {m.has("indicateurs") && indicateurs && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Chiffre libelle="Ventes du mois" valeur={indicateurs.ventesMois} icone={TrendingUp} couleur="#047857" />
          <Chiffre libelle="Dépenses du mois" valeur={indicateurs.depensesMois} icone={TrendingDown} couleur="#B91C1C" />
          <Chiffre libelle="Ventes de l'année" valeur={indicateurs.ventesAnnee} icone={TrendingUp} couleur="#047857" />
          <Chiffre libelle="Dépenses de l'année" valeur={indicateurs.depensesAnnee} icone={TrendingDown} couleur="#B91C1C" />
          <p className="col-span-2 lg:col-span-4 text-[11px] text-[#64748B]">Chiffres issus des écritures tenues par votre cabinet, y compris celles en cours de validation.</p>
        </div>
      )}

      {m.has("missions") && (
        <div className={carte}>
          <h3 className={titre}><Briefcase className="w-4 h-4" style={{ color: accent }} />{portail.libelles.missions}</h3>
          {client.missions.length === 0 ? <p className="mt-3 text-sm text-[#64748B]">Aucune mission en cours.</p> : (
            <ul className="mt-3 divide-y divide-[#F1F5F9]">
              {client.missions.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="font-medium">{x.title}</span>
                  <span className="text-xs text-[#475569] whitespace-nowrap">{x.status === "IN_PROGRESS" ? "En cours" : x.status === "PENDING_REVIEW" ? "En revue" : "Planifiée"}{x.deadline ? ` · avant le ${dateFr(x.deadline)}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {m.has("echeances") && (
        <div className={carte}>
          <h3 className={titre}><Calendar className="w-4 h-4" style={{ color: accent }} />Prochaines échéances</h3>
          {prochaines.length === 0 ? <p className="mt-3 text-sm text-[#64748B]">Aucune déclaration en attente enregistrée par le cabinet.</p> : (
            <ul className="mt-3 space-y-2">{prochaines.map((x) => <LigneEcheance key={x.id} x={x} />)}</ul>
          )}
        </div>
      )}
    </>
  );
}

function GrosBouton({ accent, icone: Icone, titre: t, texte, onClick }: { accent: string; icone: typeof Home; titre: string; texte: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="rounded-2xl border-2 bg-[#FFFFFF] p-5 text-left hover:shadow-md transition-shadow" style={{ borderColor: accent }}>
      <Icone className="w-8 h-8" style={{ color: accent }} />
      <p className="mt-3 text-base font-bold text-[#0F172A]">{t}</p>
      <p className="text-sm text-[#475569]">{texte}</p>
    </button>
  );
}

function Chiffre({ libelle, valeur, icone: Icone, couleur }: { libelle: string; valeur: number; icone: typeof Home; couleur: string }) {
  return (
    <div className={carte}>
      <Icone className="w-4 h-4" style={{ color: couleur }} />
      <p className="mt-2 text-lg font-bold tabular-nums text-[#0F172A]">{fcfa(valeur)}</p>
      <p className="text-xs text-[#475569]">{libelle}</p>
    </div>
  );
}

function LigneEcheance({ x }: { x: Donnees["client"]["declarations"][number] }) {
  const deposee = !!x.submittedDate || x.status === "SUBMITTED" || x.status === "VALIDATED";
  const depassee = !deposee && new Date(x.dueDate) < new Date();
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] px-3 py-2 text-sm">
      <span className="font-medium">{x.type} — {x.period}</span>
      <span className={`text-xs font-semibold whitespace-nowrap ${deposee ? "text-[#047857]" : depassee ? "text-[#B91C1C]" : "text-[#475569]"}`}>
        {deposee ? "Déposée" : `${depassee ? "Échue le" : "Avant le"} ${dateFr(x.dueDate)}`}{x.amount ? ` · ${fcfa(x.amount)}` : ""}
      </span>
    </li>
  );
}

function Pieces({ token, d, accent, rafraichir }: { token: string; d: Donnees; accent: string; rafraichir: () => void }) {
  const m = new Set(d.portail.modules);
  const tpe = d.portail.segment === "TPE";
  const [envoi, setEnvoi] = useState<string | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const cible = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const photo = useRef<HTMLInputElement>(null);

  const choisir = (pieceId: string | null) => { cible.current = pieceId; input.current?.click(); };
  const photographier = () => { cible.current = null; photo.current?.click(); };

  const [attente, setAttente] = useState(0);
  useEffect(() => {
    const vider = async () => {
      const r = await viderFile(token);
      setAttente(r.restantes);
      if (r.envoyees) { setMessages([`✓ ${r.envoyees} pièce(s) en attente envoyée(s) au retour du réseau`]); rafraichir(); }
    };
    void vider();
    window.addEventListener("online", vider);
    return () => window.removeEventListener("online", vider);
  }, [token, rafraichir]);

  const envoyer = async (fichiers: FileList | null) => {
    if (!fichiers?.length) return;
    const pieceId = cible.current;
    setEnvoi(pieceId ?? "libre");
    const res: string[] = [];
    for (const f of Array.from(fichiers).slice(0, 10)) {
      const r = await envoyerPiece(token, f, pieceId);
      res.push(`${r.statut === "envoye" ? "✓" : r.statut === "en_attente" ? "⏳" : "✗"} ${r.message}${r.demandeLevee ? " — demande réglée" : ""}`);
    }
    setMessages(res);
    setAttente((await enAttente(token)).length);
    setEnvoi(null);
    if (input.current) input.current.value = "";
    if (photo.current) photo.current.value = "";
    rafraichir();
  };

  return (
    <>
      <input ref={input} type="file" accept="image/*,application/pdf" capture={tpe ? "environment" : undefined} multiple={!tpe} className="hidden" onChange={(e) => envoyer(e.target.files)} />
      <input ref={photo} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => envoyer(e.target.files)} />
      {m.has("depot_pieces") && (
        <div className={carte}>
          <h3 className={titre}><Camera className="w-4 h-4" style={{ color: accent }} />{d.portail.libelles.deposer}</h3>
          <p className="mt-1 text-sm text-[#475569]">{tpe ? "Une photo nette, à plat, bien éclairée : c'est tout. Le cabinet la lit et vous prévient s'il manque quelque chose." : "Photos ou PDF, jusqu'à 10 fichiers à la fois (10 Mo chacun). La lecture automatique démarre dès réception."}</p>
          <button disabled={!!envoi} onClick={() => choisir(null)} className="mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-[#FFFFFF] disabled:opacity-50" style={{ background: accent }}>
            {envoi === "libre" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}{tpe ? "Prendre une photo" : "Choisir des fichiers"}
          </button>
          {!tpe && (
            <button disabled={!!envoi} onClick={photographier} className="mt-3 ml-2 inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={{ borderColor: accent, color: accent }}>
              <Camera className="w-4 h-4" />Photographier un document
            </button>
          )}
        </div>
      )}
      {attente > 0 && <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-sm text-[#92400E]">{attente} pièce(s) en attente d&apos;envoi : elles partiront d&apos;elles-mêmes dès que le téléphone retrouvera le réseau (gardez cette page ouverte ou revenez plus tard).</div>}
      {messages.length > 0 && <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-sm space-y-1">{messages.map((x, i) => <p key={i} className={x.startsWith("✓") ? "text-[#047857]" : x.startsWith("⏳") ? "text-[#92400E]" : "text-[#B91C1C]"}>{x}</p>)}</div>}
      {m.has("pieces_demandees") && (
        <div className={carte}>
          <h3 className={titre}><Inbox className="w-4 h-4" style={{ color: accent }} />{d.portail.libelles.pieces}</h3>
          {d.piecesDemandees.length === 0 ? (
            <p className="mt-3 text-sm text-[#047857] flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />Rien n&apos;est attendu de votre part pour le moment.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#F1F5F9]">
              {d.piecesDemandees.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span><span className="text-[#64748B]">{dateFr(p.date)}</span> — {p.libelle} — <b>{fcfa(p.montant)}</b></span>
                  {m.has("depot_pieces") && (
                    <button disabled={!!envoi} onClick={() => choisir(p.id)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50" style={{ borderColor: accent, color: accent }}>
                      {envoi === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}Envoyer le justificatif
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

function Saisie({ token, tpe, accent, lignes, rafraichir }: { token: string; tpe: boolean; accent: string; lignes: Donnees["client"]["tpeJournals"]; rafraichir: () => void }) {
  const [type, setType] = useState<"recette" | "depense">("recette");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [libelle, setLibelle] = useState("");
  const [montant, setMontant] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const envoyer = async () => {
    const n = Number(montant.replace(/\s/g, ""));
    if (!libelle.trim() || !Number.isFinite(n) || n <= 0) { setMsg({ ok: false, t: "Indiquez un libellé et un montant." }); return; }
    setEnvoi(true); setMsg(null);
    try {
      const r = await fetch("/api/portal/upload-journal", {
        method: "POST", headers: { "Content-Type": "application/json", "x-portal-token": token },
        body: JSON.stringify({ entries: [{ date, libelle: libelle.trim(), entree: type === "recette" ? n : 0, sortie: type === "depense" ? n : 0 }] }),
      });
      const j = await r.json();
      if (!r.ok) setMsg({ ok: false, t: j.error || "Envoi refusé." });
      else { setMsg({ ok: true, t: "Envoyé au cabinet." }); setLibelle(""); setMontant(""); rafraichir(); }
    } catch { setMsg({ ok: false, t: "Impossible de joindre le serveur." }); }
    finally { setEnvoi(false); }
  };

  const champ = "rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#0F172A]";
  return (
    <>
      <div className={carte}>
        <h3 className={titre}><PenLine className="w-4 h-4" style={{ color: accent }} />{tpe ? "Noter une vente ou une dépense" : "Saisie des recettes et dépenses"}</h3>
        <div className="mt-3 flex gap-2">
          {(["recette", "depense"] as const).map((t) => (
            <button key={t} onClick={() => setType(t)} className={`flex-1 rounded-lg border py-2.5 text-sm font-bold ${type === t ? (t === "recette" ? "border-[#047857] bg-[#ECFDF5] text-[#047857]" : "border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]") : "border-[#E2E8F0] text-[#475569]"}`}>
              {t === "recette" ? (tpe ? "J'ai reçu de l'argent" : "Recette") : (tpe ? "J'ai payé" : "Dépense")}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={champ} />
          <input placeholder={type === "recette" ? "Ex. vente de tissus" : "Ex. achat de marchandises"} value={libelle} onChange={(e) => setLibelle(e.target.value)} className={champ} />
          <input inputMode="numeric" placeholder="Montant en FCFA" value={montant} onChange={(e) => setMontant(e.target.value)} className={champ} />
        </div>
        {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-[#047857]" : "text-[#B91C1C]"}`}>{msg.t}</p>}
        <button onClick={envoyer} disabled={envoi} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-bold text-[#FFFFFF] disabled:opacity-50" style={{ background: accent }}>
          {envoi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}Envoyer au cabinet
        </button>
      </div>
      <div className={carte}>
        <h3 className={titre}><Clock className="w-4 h-4" style={{ color: accent }} />Mes dernières opérations</h3>
        {lignes.length === 0 ? <p className="mt-3 text-sm text-[#64748B]">Aucune opération pour le moment.</p> : (
          <ul className="mt-3 divide-y divide-[#F1F5F9]">
            {lignes.slice(0, 15).map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate"><span className="text-[#64748B]">{dateFr(l.date)}</span> — {l.libelle}</span>
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <b className={l.entree > 0 && !l.sortie ? "text-[#047857]" : "text-[#B91C1C]"}>{fcfa(l.entree || l.sortie)}</b>
                  <span className="text-[11px] text-[#64748B]">{l.status === "APPROVED" || l.status === "EXPORTED" ? "validé" : l.status === "REJECTED" ? "rejeté" : "en attente"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Echeances({ declarations }: { declarations: Donnees["client"]["declarations"] }) {
  const tri = [...declarations].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  return (
    <div className={carte}>
      <h3 className={titre}><Calendar className="w-4 h-4" />Déclarations</h3>
      {tri.length === 0 ? <p className="mt-3 text-sm text-[#64748B]">Aucune déclaration enregistrée par le cabinet.</p> : <ul className="mt-3 space-y-2">{tri.map((x) => <LigneEcheance key={x.id} x={x} />)}</ul>}
    </div>
  );
}

function Documents({ documents }: { documents: Donnees["client"]["documents"] }) {
  return (
    <div className={carte}>
      <h3 className={titre}><FileText className="w-4 h-4" />Documents</h3>
      {documents.length === 0 ? <p className="mt-3 text-sm text-[#64748B]">Aucun document pour le moment.</p> : (
        <ul className="mt-3 divide-y divide-[#F1F5F9]">
          {documents.map((x) => (
            <li key={x.id} className="py-2.5 text-sm">
              <a href={x.fileUrl} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 hover:underline">
                <span className="truncate">{x.originalName || x.fileName}</span>
                <span className="text-xs text-[#64748B] whitespace-nowrap">{dateFr(x.createdAt)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Messagerie({ token, accent }: { token: string; accent: string }) {
  type Msg = { id: string; sender: string; auteur?: string; text: string; time: string; at?: string; supprime?: boolean; visio?: boolean; piecesJointes?: { nom: string; taille: number; url: string }[] };
  const [visio, setVisio] = useState<AccesVisio | null>(null);
  const [messages, setMessages] = useState<Msg[] | null>(null);
  const [texte, setTexte] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const curseur = useRef<string | null>(null);
  const bas = useRef<HTMLDivElement>(null);
  const champFichier = useRef<HTMLInputElement>(null);

  const fusion = (a: Msg[], b: Msg[]) => { const m = new Map(a.map((x) => [x.id, x])); b.forEach((x) => m.set(x.id, x)); return [...m.values()].sort((x, y) => (x.at ?? "").localeCompare(y.at ?? "")); };
  const charger = useCallback(async () => {
    const r = await fetch(`/api/portal/communications${curseur.current ? `?apres=${encodeURIComponent(curseur.current)}` : ""}`, { headers: { "x-portal-token": token } });
    if (!r.ok) { setMessages((m) => m ?? []); return; }
    const j = await r.json();
    curseur.current = j.serveurAt ?? curseur.current;
    setMessages((m) => fusion(m ?? [], j.messages ?? []));
  }, [token]);
  useEffect(() => { charger(); const t = setInterval(() => { if (!document.hidden) charger(); }, 5000); return () => clearInterval(t); }, [charger]);
  useEffect(() => { bas.current?.scrollIntoView({ block: "end" }); }, [messages?.length]);

  const envoyer = async () => {
    if ((!texte.trim() && !fichier) || envoi) return;
    setEnvoi(true); setErreur("");
    try {
      let r: Response;
      if (fichier) {
        const fd = new FormData(); fd.append("text", texte); fd.append("file", fichier);
        r = await fetch("/api/portal/communications", { method: "POST", headers: { "x-portal-token": token }, body: fd });
      } else {
        r = await fetch("/api/portal/communications", { method: "POST", headers: { "Content-Type": "application/json", "x-portal-token": token }, body: JSON.stringify({ text: texte }) });
      }
      const j = await r.json();
      if (!r.ok) { setErreur(j.error || "Envoi impossible."); return; }
      setTexte(""); setFichier(null); if (champFichier.current) champFichier.current.value = "";
      setMessages((m) => fusion(m ?? [], [j.message]));
    } finally { setEnvoi(false); }
  };

  return (
    <div className={carte}>
      <h3 className={titre}><MessageCircle className="w-4 h-4" style={{ color: accent }} />Échanges avec le cabinet</h3>
      <div className="mt-3 max-h-[480px] space-y-2 overflow-y-auto">
        {messages === null ? <Loader2 className="w-5 h-5 animate-spin text-[#64748B]" /> : messages.length === 0 ? <p className="text-sm text-[#64748B]">Aucun message. Posez votre question, le cabinet vous répond ici.</p> : messages.map((x) => (
          <div key={x.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${x.sender === "client" ? "ml-auto text-[#FFFFFF]" : "bg-[#F1F5F9] text-[#0F172A]"}`} style={x.sender === "client" ? { background: accent } : undefined}>
            {x.sender !== "client" && x.auteur && <p className="text-[11px] font-bold opacity-80">{x.auteur}</p>}
            <p className={`whitespace-pre-wrap ${x.supprime ? "italic opacity-70" : ""}`}>{x.text}</p>
            {x.visio && (
              <button onClick={async () => {
                const e = await rejoindreVisio(async () => { const r = await fetch(`/api/portal/visio?message=${x.id}`, { headers: { "x-portal-token": token } }); return r.ok ? (await r.json()).acces : null; }, setVisio);
                if (e) setErreur(e);
              }} className="mt-2 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-[#FFFFFF]" style={{ background: accent }}>
                <Video className="w-4 h-4" />Rejoindre la visio
              </button>
            )}
            {(x.piecesJointes ?? []).map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1.5 text-xs font-semibold underline"><FileText className="w-3.5 h-3.5" />{p.nom}</a>
            ))}
            <p className="mt-0.5 text-[10px] opacity-70">{x.time}</p>
          </div>
        ))}
        <div ref={bas} />
      </div>
      {erreur && <p className="mt-2 text-sm text-[#B91C1C]">{erreur}</p>}
      {visio && <FenetreVisio acces={visio} fermer={() => setVisio(null)} />}
      {fichier && <p className="mt-2 flex items-center gap-2 text-xs text-[#334155]"><FileText className="w-3.5 h-3.5" />{fichier.name}<button onClick={() => { setFichier(null); if (champFichier.current) champFichier.current.value = ""; }}><XCircle className="w-3.5 h-3.5" /></button></p>}
      <div className="mt-3 flex gap-2">
        <input ref={champFichier} type="file" className="hidden" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
        <button onClick={() => champFichier.current?.click()} className="rounded-lg border border-[#CBD5E1] px-3 text-[#475569]" title="Joindre un fichier"><Paperclip className="w-4 h-4" /></button>
        <textarea value={texte} rows={1} onChange={(e) => setTexte(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); } }} placeholder="Votre message…" className="flex-1 resize-none rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#0F172A]" />
        <button onClick={envoyer} disabled={envoi || (!texte.trim() && !fichier)} className="rounded-lg px-4 text-[#FFFFFF] disabled:opacity-50" style={{ background: accent }}>{envoi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}</button>
      </div>
    </div>
  );
}
