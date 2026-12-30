"use client";

import { useCallback, useEffect, useState } from "react";
import { Handshake, Mail } from "lucide-react";
import { toast } from "@/lib/toast";
import { appel, champ, dateFr, Pastille, Vide } from "@/components/financement/ui";
import { SPECIALITES_ANNUAIRE } from "@/lib/annuaire";
import { PAYS_OHADA } from "@/lib/plateforme/pays-ohada";

type Fiche = { id: string; nomAffiche: string; presentation: string; specialites: string[]; pays: string[]; villes: string; recherche: string; contactEmail: string; majLe: string };
type Profil = { publie: boolean; nomAffiche: string; presentation: string; specialites: string[]; pays: string[]; villes: string; recherche: string; contactEmail: string };
const VIDE: Profil = { publie: false, nomAffiche: "", presentation: "", specialites: [], pays: [], villes: "", recherche: "", contactEmail: "" };

export default function AnnuaireConfreresPage() {
  const [fiches, setFiches] = useState<Fiche[]>([]);
  const [profil, setProfil] = useState<Profil>(VIDE);
  const [filtreSpec, setFiltreSpec] = useState("");
  const [filtrePays, setFiltrePays] = useState("");
  const [edition, setEdition] = useState(false);

  const charger = useCallback(async () => {
    const q = new URLSearchParams({ ...(filtreSpec ? { specialite: filtreSpec } : {}), ...(filtrePays ? { pays: filtrePays } : {}) });
    const r = await appel<{ fiches: Fiche[]; mienne: Profil | null; suggestion: { nomAffiche: string; pays: string[] } }>(`/api/cabinet/annuaire?${q}`);
    setFiches(r.fiches);
    setProfil(r.mienne ?? { ...VIDE, ...r.suggestion });
  }, [filtreSpec, filtrePays]);
  useEffect(() => { charger().catch((e: Error) => toast.error(e.message)); }, [charger]);

  const bascule = (liste: string[], v: string) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);
  async function enregistrer() {
    try {
      await appel("/api/cabinet/annuaire", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profil) });
      toast.success(profil.publie ? "Fiche publiée dans l'annuaire." : "Fiche enregistrée, non publiée.");
      setEdition(false); await charger();
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><Handshake className="h-6 w-6" /> Annuaire des confrères</h1>
          <p className="mt-1 text-sm text-muted-foreground">Trouver un cabinet correspondant dans un autre pays, un renfort pour une mission, un co-commissaire ou un spécialiste. Fiches publiées volontairement, visibles des seuls cabinets utilisateurs. La prise de contact se fait par courriel, depuis votre messagerie.</p>
        </div>
        <button type="button" onClick={() => setEdition((v) => !v)} className="rounded-lg border border-border px-3 py-2 text-sm">{edition ? "Fermer" : "Ma fiche"}</button>
      </header>

      {edition && (
        <section className="space-y-3 rounded-xl border border-border p-4 text-sm">
          <p className="text-xs text-muted-foreground">Réservé à l&apos;administrateur du cabinet. N&apos;indiquez que des informations que vous acceptez de montrer à d&apos;autres cabinets.</p>
          <label className="block">Nom affiché<input className={champ} value={profil.nomAffiche} onChange={(e) => setProfil({ ...profil, nomAffiche: e.target.value })} /></label>
          <label className="block">Présentation<textarea className={champ} rows={3} value={profil.presentation} onChange={(e) => setProfil({ ...profil, presentation: e.target.value })} /></label>
          <div>Spécialités (8 au plus)<div className="mt-1 flex flex-wrap gap-2">{SPECIALITES_ANNUAIRE.map((s) => <button key={s} type="button" onClick={() => setProfil({ ...profil, specialites: bascule(profil.specialites, s) })} className={`rounded-full border px-2 py-0.5 text-xs ${profil.specialites.includes(s) ? "border-primary bg-primary/10" : "border-border"}`}>{s}</button>)}</div></div>
          <div>Pays d&apos;intervention<div className="mt-1 flex flex-wrap gap-2">{PAYS_OHADA.map((p) => <button key={p.code} type="button" onClick={() => setProfil({ ...profil, pays: bascule(profil.pays, p.code) })} className={`rounded-full border px-2 py-0.5 text-xs ${profil.pays.includes(p.code) ? "border-primary bg-primary/10" : "border-border"}`}>{p.nom}</button>)}</div></div>
          <label className="block">Villes<input className={champ} value={profil.villes} onChange={(e) => setProfil({ ...profil, villes: e.target.value })} placeholder="Dakar, Thiès…" /></label>
          <label className="block">Ce que vous recherchez (facultatif)<input className={champ} value={profil.recherche} onChange={(e) => setProfil({ ...profil, recherche: e.target.value })} placeholder="Correspondant à Abidjan, renfort en période fiscale…" /></label>
          <label className="block">Courriel de contact<input type="email" className={champ} value={profil.contactEmail} onChange={(e) => setProfil({ ...profil, contactEmail: e.target.value })} /></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={profil.publie} onChange={(e) => setProfil({ ...profil, publie: e.target.checked })} /> Publier la fiche dans l&apos;annuaire</label>
          <button type="button" onClick={() => void enregistrer()} className="rounded-lg bg-primary px-3 py-2 text-primary-foreground">Enregistrer</button>
        </section>
      )}

      <div className="flex flex-wrap gap-3 text-sm">
        <select className={`${champ} w-auto`} value={filtreSpec} onChange={(e) => setFiltreSpec(e.target.value)}><option value="">Toutes spécialités</option>{SPECIALITES_ANNUAIRE.map((s) => <option key={s}>{s}</option>)}</select>
        <select className={`${champ} w-auto`} value={filtrePays} onChange={(e) => setFiltrePays(e.target.value)}><option value="">Tous pays</option>{PAYS_OHADA.map((p) => <option key={p.code} value={p.code}>{p.nom}</option>)}</select>
      </div>

      {fiches.length === 0 ? <Vide>Aucune fiche publiée pour ces critères. L&apos;annuaire se remplit à mesure que les cabinets publient la leur.</Vide> : (
        <div className="grid gap-3 md:grid-cols-2">
          {fiches.map((f) => (
            <article key={f.id} className="space-y-2 rounded-xl border border-border p-4 text-sm">
              <h2 className="font-semibold">{f.nomAffiche}</h2>
              {f.presentation && <p className="text-muted-foreground">{f.presentation}</p>}
              <div className="flex flex-wrap gap-1">{f.specialites.map((s) => <Pastille key={s} ton="bleu">{s}</Pastille>)}</div>
              <p className="text-xs text-muted-foreground">{f.pays.map((c) => PAYS_OHADA.find((p) => p.code === c)?.nom ?? c).join(", ")}{f.villes ? ` · ${f.villes}` : ""} · mise à jour le {dateFr(f.majLe)}</p>
              {f.recherche && <p className="text-xs">Recherche : {f.recherche}</p>}
              <a className="inline-flex items-center gap-1 text-primary underline" href={`mailto:${f.contactEmail}?subject=${encodeURIComponent("Prise de contact via l'annuaire Cabinet 360")}`}><Mail className="h-4 w-4" /> Écrire</a>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
