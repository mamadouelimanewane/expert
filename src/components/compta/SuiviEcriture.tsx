"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, type Message } from "./commun";

type Commentaire = { id: string; auteur: string; texte: string; resolu: boolean; createdAt: string; visibleClient?: boolean; origine?: string };
type Piece = { id: string; documentId: string | null; demande: { id: string; statut: string; documentIds: string[]; reponseClient: string | null } | null };
const STATUTS: Record<string, string> = { ENVOYEE: "envoyée au client, en attente", REPONSE_RECUE: "pièce reçue", A_REVOIR: "pièce reçue, à revoir", TRAITEE: "pièce rattachée", A_ENVOYER: "à envoyer" };

/** Commentaires de travail et demande de justificatif au client pour une écriture. */
export default function SuiviEcriture({ clientId, ecritureId, signaler }: { clientId: string; ecritureId: string; signaler: (m: Message) => void }) {
  const [commentaires, setCommentaires] = useState<Commentaire[]>([]);
  const [piece, setPiece] = useState<Piece | null>(null);
  const [texte, setTexte] = useState("");
  const [visible, setVisible] = useState(false);
  const [groupe, setGroupe] = useState<string | null>(null);
  useEffect(() => { fetch(`/api/compta/groupes?clientId=${clientId}`).then((r) => (r.ok ? r.json() : { groupes: [] })).then((d) => setGroupe(d.groupes?.[0]?.id ?? null)).catch(() => {}); }, [clientId]);
  const charger = useCallback(async () => {
    const [c, p] = await Promise.all([appelApi(`/api/compta/commentaires?clientId=${clientId}&ecritureId=${ecritureId}`, signaler), appelApi(`/api/compta/pieces-manquantes?clientId=${clientId}`, signaler)]);
    if (c) setCommentaires(c.commentaires);
    if (p) setPiece((p.pieces as Piece[]).find((x) => x.id === ecritureId) ?? null);
  }, [clientId, ecritureId, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (url: string, corps: object, ok: string, method = "POST") => { const d = await appelApi(url, signaler, { method, body: JSON.stringify({ clientId, ...corps }) }); if (d) { signaler({ ok: true, texte: ok }); void charger(); } return !!d; };
  return (
    <div className="space-y-2">
      <div><strong>Justificatif</strong>{" "}
        {piece?.demande ? <>demande {STATUTS[piece.demande.statut] ?? piece.demande.statut}{piece.demande.reponseClient && ` — « ${piece.demande.reponseClient} »`}{piece.documentId ? <> · <a className="underline" href={`/api/documents/${piece.documentId}/fichier`} target="_blank" rel="noreferrer">voir la pièce</a></> : piece.demande.documentIds.length > 0 && <button className="ml-2 underline text-emerald-700" onClick={() => poster("/api/compta/pieces-manquantes", { action: "rattacher", ecritureId }, "Pièce du client rattachée à l'écriture.")}>Rattacher la pièce reçue</button>}</>
          : <button className="underline text-emerald-700" onClick={() => poster("/api/compta/pieces-manquantes", { action: "demander", ecritureId }, "Demande de justificatif envoyée sur le portail du client.")}>Demander le justificatif au client</button>}
      </div>
      {groupe && <div><strong>Groupe</strong> <button className="underline text-emerald-700" onClick={() => poster(`/api/compta/groupes/${groupe}`, { action: "miroir", ecritureId }, "Écriture miroir créée en brouillon dans la société liée.")}>Proposer l&apos;écriture miroir dans la société liée</button> <span className="text-slate-500">(écriture validée portant sur un tiers lié à une société du groupe)</span></div>}
      <div><strong>Commentaires</strong>
        <ul className="mt-1 space-y-1">{commentaires.map((c) => <li key={c.id} className={c.resolu ? "text-slate-400 line-through" : ""}>{new Date(c.createdAt).toLocaleString("fr-FR")} — <em>{c.auteur}</em>{c.origine === "CLIENT" ? <span className="ml-1 text-emerald-700">(client)</span> : c.visibleClient ? <span className="ml-1 text-sky-700">(posée au client)</span> : null} : {c.texte} <button className="ml-1 underline" onClick={() => poster("/api/compta/commentaires", { id: c.id, resolu: !c.resolu }, c.resolu ? "Commentaire rouvert." : "Commentaire marqué résolu.", "PATCH")}>{c.resolu ? "rouvrir" : "résolu"}</button></li>)}{!commentaires.length && <li className="text-slate-500">Aucun commentaire.</li>}</ul>
        <div className="flex gap-2 mt-1"><input className={`${champ} flex-1`} placeholder="Question ou remarque sur cette écriture" value={texte} onChange={(e) => setTexte(e.target.value)} /><button disabled={!texte.trim()} className="px-2 py-1 rounded bg-slate-800 text-white disabled:opacity-50" onClick={async () => { if (await poster("/api/compta/commentaires", { ecritureId, texte, visibleClient: visible }, visible ? "Question posée au client sur son portail." : "Commentaire ajouté.")) { setTexte(""); setVisible(false); } }}>Ajouter</button></div>
        <label className="flex items-center gap-1 mt-1"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />Poser la question au client (visible sur son portail, il peut répondre)</label>
      </div>
    </div>
  );
}
