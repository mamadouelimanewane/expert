"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileSearch, Loader2, Plus, Sparkles, Library, Trophy, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { STATUTS, TYPES_MISSION, type StatutAO } from "@/lib/appels-offres/regles";

type AO = { id: string; titre: string; acheteur: string; bailleur: string | null; typeMission: keyof typeof TYPES_MISSION; statut: StatutAO; dateLimite: string | null; montantEstime: number | null; prixPropose: number | null };
type Stats = { lignes: { type: string; soumis: number; gagnes: number; enAttente: number; tauxSucces: number | null; montantGagne: number; ecartPrixMoyen: number | null }[]; tauxGlobal: number | null; montantGagne: number };

const fcfa = (n: number | null) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} FCFA`);
const COULEUR: Record<StatutAO, string> = {
  VEILLE: "bg-slate-100 text-[#334155]", ETUDE: "bg-sky-100 text-[#075985]", GO: "bg-emerald-100 text-[#065F46]", NO_GO: "bg-slate-200 text-[#475569]",
  REDACTION: "bg-amber-100 text-[#92400E]", SOUMIS: "bg-indigo-100 text-[#3730A3]", GAGNE: "bg-emerald-600 text-[#FFFFFF]", PERDU: "bg-rose-100 text-[#9F1239]", ABANDONNE: "bg-slate-100 text-[#64748B]",
};
const ACTIFS: StatutAO[] = ["VEILLE", "ETUDE", "GO", "REDACTION", "SOUMIS"];

function delai(iso: string | null) {
  if (!iso) return { texte: "Date limite non renseignée", urgent: false };
  const j = Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);
  if (j < 0) return { texte: `Clos depuis ${-j} j`, urgent: false };
  return { texte: j === 0 ? "Aujourd'hui" : `J-${j} · ${new Date(iso).toLocaleDateString("fr-FR")}`, urgent: j <= 7 };
}

export default function AppelsOffresPage() {
  const router = useRouter();
  const [donnees, setDonnees] = useState<{ appelsOffres: AO[]; statistiques: Stats } | null>(null);
  const [filtre, setFiltre] = useState<"actifs" | "tous" | StatutAO>("actifs");
  const [creation, setCreation] = useState<null | "ia" | "manuel">(null);

  const charger = useCallback(() => { fetch("/api/appels-offres").then((r) => r.json()).then(setDonnees).catch(() => setDonnees({ appelsOffres: [], statistiques: { lignes: [], tauxGlobal: null, montantGagne: 0 } })); }, []);
  useEffect(() => { charger(); }, [charger]);

  const liste = (donnees?.appelsOffres ?? []).filter((a) => filtre === "tous" || (filtre === "actifs" ? ACTIFS.includes(a.statut) : a.statut === filtre));
  const s = donnees?.statistiques;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="page-title">Appels d&apos;offres</h2>
          <p className="page-subtitle">De l&apos;avis à la soumission : décision d&apos;y aller, pièces à jour, offre technique et financière, suivi des résultats.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/appels-offres/bibliotheque" className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><Library className="h-4 w-4" />Bibliothèque de soumission</Link>
          <button onClick={() => setCreation("ia")} className="apix-btn-primary inline-flex items-center gap-2"><Sparkles className="h-4 w-4" />Nouvel avis</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">En cours</div><div className="mt-1 text-2xl font-bold">{donnees?.appelsOffres.filter((a) => ACTIFS.includes(a.statut)).length ?? "…"}</div></div>
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">Clôture sous 7 jours</div><div className="mt-1 text-2xl font-bold text-[#B45309]">{donnees?.appelsOffres.filter((a) => ACTIFS.includes(a.statut) && delai(a.dateLimite).urgent).length ?? "…"}</div></div>
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">Taux de succès</div><div className="mt-1 text-2xl font-bold">{s?.tauxGlobal == null ? "—" : `${s.tauxGlobal} %`}</div></div>
        <div className="apix-card p-4"><div className="text-[11px] font-bold uppercase text-muted-foreground">Montant gagné</div><div className="mt-1 text-lg font-bold">{fcfa(s?.montantGagne ?? 0)}</div></div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["actifs", "tous", "GAGNE", "PERDU", "NO_GO"] as const).map((f) => (
          <button key={f} onClick={() => setFiltre(f)} className={cn("rounded-lg px-3 py-1.5 text-xs font-bold", filtre === f ? "bg-primary text-[#FFFFFF]" : "border border-border text-muted-foreground")}>
            {f === "actifs" ? "En cours" : f === "tous" ? "Tous" : STATUTS[f]}
          </button>
        ))}
      </div>

      {!donnees ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Chargement…</div> : liste.length === 0 ? (
        <div className="apix-card p-10 text-center">
          <FileSearch className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-2 font-semibold">Aucun appel d&apos;offres {filtre === "actifs" ? "en cours" : "ici"}.</p>
          <p className="text-sm text-muted-foreground">Collez le texte d&apos;un avis ou de termes de référence : l&apos;IA remplit la fiche, les critères et la liste des pièces.</p>
          <button onClick={() => setCreation("ia")} className="apix-btn-primary mt-4 inline-flex items-center gap-2"><Sparkles className="h-4 w-4" />Ajouter un avis</button>
        </div>
      ) : (
        <div className="apix-card divide-y divide-border">
          {liste.map((a) => {
            const dl = delai(a.dateLimite);
            return (
              <Link key={a.id} href={`/appels-offres/${a.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-foreground">{a.titre}</div>
                  <div className="text-xs text-muted-foreground">{a.acheteur}{a.bailleur ? ` · ${a.bailleur}` : ""} · {TYPES_MISSION[a.typeMission] ?? a.typeMission}</div>
                </div>
                <span className={cn("text-xs font-semibold", dl.urgent ? "text-[#B45309]" : "text-muted-foreground")}>{dl.texte}</span>
                <span className="text-xs text-muted-foreground w-36 text-right">{a.prixPropose ? `Offre ${fcfa(a.prixPropose)}` : a.montantEstime ? `Budget ${fcfa(a.montantEstime)}` : ""}</span>
                <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", COULEUR[a.statut])}>{STATUTS[a.statut]}</span>
              </Link>
            );
          })}
        </div>
      )}

      {s && s.lignes.length > 0 && (
        <div className="apix-card p-5">
          <h3 className="flex items-center gap-2 font-bold"><Trophy className="h-4 w-4 text-primary" />Résultats par type de mission</h3>
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-[11px] uppercase text-muted-foreground"><tr><th className="py-2">Type</th><th>Soumis</th><th>Gagnés</th><th>Taux</th><th>Montant gagné</th><th>Écart de prix quand perdu</th></tr></thead>
            <tbody>
              {s.lignes.map((l) => (
                <tr key={l.type} className="border-t border-border">
                  <td className="py-2">{TYPES_MISSION[l.type as keyof typeof TYPES_MISSION] ?? l.type}</td><td>{l.soumis}</td><td>{l.gagnes}</td>
                  <td>{l.tauxSucces == null ? "—" : `${l.tauxSucces} %`}</td><td>{fcfa(l.montantGagne)}</td>
                  <td>{l.ecartPrixMoyen == null ? "—" : `${l.ecartPrixMoyen > 0 ? "+" : ""}${l.ecartPrixMoyen} % vs attributaire`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creation && <NouvelAvis mode={creation} changerMode={setCreation} fermer={() => setCreation(null)} ouvrir={(id) => router.push(`/appels-offres/${id}`)} />}
    </div>
  );
}

function NouvelAvis({ mode, changerMode, fermer, ouvrir }: { mode: "ia" | "manuel"; changerMode: (m: "ia" | "manuel") => void; fermer: () => void; ouvrir: (id: string) => void }) {
  const [texte, setTexte] = useState("");
  const [source, setSource] = useState("");
  const [f, setF] = useState({ titre: "", acheteur: "", bailleur: "", typeMission: "AUDIT", dateLimite: "", montantEstime: "" });
  const [envoi, setEnvoi] = useState(false);
  const champ = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground";

  const creer = async () => {
    setEnvoi(true);
    try {
      const corps = mode === "ia" ? { texteAvis: texte, source } : { ...f, montantEstime: f.montantEstime ? Number(f.montantEstime.replace(/\s/g, "")) : null, dateLimite: f.dateLimite || null, source };
      const r = await fetch("/api/appels-offres", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const j = await r.json();
      if (!r.ok) { toast.error(j.error || "Création impossible"); return; }
      ouvrir(j.id);
    } finally { setEnvoi(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={fermer}>
      <div className="w-full max-w-2xl space-y-3 rounded-2xl bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Nouvel appel d&apos;offres</h3>
          <button onClick={fermer}><X className="h-4 w-4" /></button>
        </div>
        <div className="flex gap-1.5">
          <button onClick={() => changerMode("ia")} className={cn("rounded-lg px-3 py-1.5 text-xs font-bold", mode === "ia" ? "bg-primary text-[#FFFFFF]" : "border border-border")}>Lecture de l&apos;avis par l&apos;IA</button>
          <button onClick={() => changerMode("manuel")} className={cn("rounded-lg px-3 py-1.5 text-xs font-bold", mode === "manuel" ? "bg-primary text-[#FFFFFF]" : "border border-border")}>Saisie manuelle</button>
        </div>
        {mode === "ia" ? (
          <>
            <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={12} placeholder="Collez ici le texte complet de l'avis d'appel d'offres, de la demande de manifestation d'intérêt ou des termes de référence…" className={champ} />
            <p className="text-[11px] text-muted-foreground">L&apos;IA extrait l&apos;intitulé, l&apos;acheteur, le bailleur, la date limite, le budget, les experts exigés et la liste des pièces. Vérifiez la fiche ensuite.</p>
          </>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input className={cn(champ, "sm:col-span-2")} placeholder="Intitulé de la mission" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} />
            <input className={champ} placeholder="Autorité contractante" value={f.acheteur} onChange={(e) => setF({ ...f, acheteur: e.target.value })} />
            <input className={champ} placeholder="Bailleur (facultatif)" value={f.bailleur} onChange={(e) => setF({ ...f, bailleur: e.target.value })} />
            <select className={champ} value={f.typeMission} onChange={(e) => setF({ ...f, typeMission: e.target.value })}>{Object.entries(TYPES_MISSION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input className={champ} type="datetime-local" value={f.dateLimite} onChange={(e) => setF({ ...f, dateLimite: e.target.value })} />
            <input className={champ} inputMode="numeric" placeholder="Budget estimé (FCFA)" value={f.montantEstime} onChange={(e) => setF({ ...f, montantEstime: e.target.value })} />
          </div>
        )}
        <input className={champ} placeholder="Source : lien de l'avis, journal, plateforme (facultatif)" value={source} onChange={(e) => setSource(e.target.value)} />
        <button onClick={creer} disabled={envoi || (mode === "ia" ? texte.trim().length < 80 : !f.titre || !f.acheteur)} className="apix-btn-primary inline-flex w-full items-center justify-center gap-2 disabled:opacity-50">
          {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "ia" ? <Sparkles className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {envoi && mode === "ia" ? "Lecture de l'avis…" : "Créer la fiche"}
        </button>
      </div>
    </div>
  );
}
