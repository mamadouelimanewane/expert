"use client";

import { use, useEffect, useState } from "react";
import { Download, Eye, FileText, Loader2, Lock } from "lucide-react";

// Salle de données vue par le destinataire du lien (banque, investisseur) : consultation et téléchargement journalisés.

type Info = { cabinet: string; entreprise: string; salle: string; destinataire: string; expireLe: string; telechargement: boolean; documents: { id: string; nom: string; taille: number; type: string }[] };
const VERT = "#006B3F";
const taille = (o: number) => (o > 1_048_576 ? `${(o / 1_048_576).toFixed(1)} Mo` : `${Math.max(1, Math.round(o / 1024))} Ko`);

export default function SalleExternePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [info, setInfo] = useState<Info | null>(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    fetch(`/api/externe/salle/${token}`, { cache: "no-store" }).then(async (r) => { const d = await r.json(); if (!r.ok) setErreur(d.error || "Lien invalide."); else setInfo(d); }).catch(() => setErreur("Connexion impossible."));
  }, [token]);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <p className="mb-6 flex items-center gap-2 text-sm font-semibold" style={{ color: VERT }}><Lock className="h-4 w-4" /> Salle de données sécurisée</p>
        {erreur ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6"><p className="font-semibold">Accès impossible</p><p className="mt-1 text-sm text-slate-600">{erreur}</p></div>
        ) : !info ? (
          <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Ouverture…</p>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h1 className="text-xl font-bold">{info.salle}</h1>
            <p className="mt-1 text-sm text-slate-600">{info.entreprise} · documents partagés par {info.cabinet}</p>
            <p className="mt-3 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">Accès réservé à <strong>{info.destinataire}</strong> jusqu&apos;au {new Date(info.expireLe).toLocaleDateString("fr-FR")}. Chaque consultation et chaque téléchargement sont enregistrés et communiqués au cabinet. Merci de ne pas transmettre ce lien.</p>
            {info.documents.length === 0 ? <p className="mt-6 text-sm text-slate-600">Aucun document dans cette salle pour l&apos;instant.</p> : (
              <ul className="mt-6 divide-y divide-slate-200">
                {info.documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="flex min-w-0 items-center gap-2 text-sm"><FileText className="h-4 w-4 shrink-0 text-slate-400" /><span className="break-words">{d.nom}</span><span className="shrink-0 text-xs text-slate-500">{taille(d.taille)}</span></span>
                    <span className="flex shrink-0 gap-2">
                      <a className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" href={`/api/externe/salle/${token}/${d.id}`} target="_blank" rel="noopener noreferrer"><Eye className="h-4 w-4" /> Consulter</a>
                      {info.telechargement && <a className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm text-white" style={{ background: VERT }} href={`/api/externe/salle/${token}/${d.id}?download=1`}><Download className="h-4 w-4" /> Télécharger</a>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <p className="mt-6 text-center text-xs text-slate-500">Cabinet 360</p>
      </div>
    </main>
  );
}
