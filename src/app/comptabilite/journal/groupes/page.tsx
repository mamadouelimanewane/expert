"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Client = { id: string; name: string };
type Groupe = { id: string; nom: string; meneId: string | null; societes: { id: string; nom: string }[] };
type Tableau = { groupe: { id: string; nom: string }; exercice: number; societes: { id: string; nom: string; chiffreAffaires: number; resultat: number; tresorerie: number; brouillons: number; dernierMoisVerrouille: string | null }[]; total: { chiffreAffaires: number; resultat: number; tresorerie: number }; reciprocites: { a: string; b: string; nomA?: string; nomB?: string; soldeAchezB: number; soldeBchezA: number; ecart: number }[]; tiersLies: { id: string; nom: string; chez?: string; represente?: string }[]; suggestions: { tiersId: string; tiers: string; chez: string; societeId: string; societe: string; score: number }[] };
const fmt = (n: number) => (n ? Math.round(n).toLocaleString("fr-FR") : "—");
const champ = "border border-slate-300 rounded px-2 py-1 text-sm";

function Groupes() {
  const q = useSearchParams();
  const [clients, setClients] = useState<Client[]>([]);
  const [groupes, setGroupes] = useState<Groupe[]>([]);
  const [actif, setActif] = useState<string>(q.get("groupe") ?? "");
  const [t, setT] = useState<Tableau | null>(null);
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const [form, setForm] = useState<{ id?: string; nom: string; societes: string[]; meneId: string }>({ nom: "", societes: [], meneId: "" });
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const appel = async (url: string, init?: RequestInit) => { const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init }); const d = await r.json().catch(() => ({})); if (!r.ok) { setMessage({ ok: false, texte: d.error ?? "Erreur." }); return null; } return d; };
  const chargerGroupes = useCallback(async () => { const d = await appel("/api/compta/groupes"); if (d) { setGroupes(d.groupes); if (!actif && d.groupes[0]) setActif(d.groupes[0].id); } }, [actif]);
  useEffect(() => { fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients(d.clients ?? [])).catch(() => {}); void chargerGroupes(); }, [chargerGroupes]);
  const chargerTableau = useCallback(async () => { if (!actif) { setT(null); return; } const d = await appel(`/api/compta/groupes/${actif}?exercice=${exercice}`); setT(d); }, [actif, exercice]);
  useEffect(() => { void chargerTableau(); }, [chargerTableau]);
  const lier = async (tiersId: string, societeLieeId: string | null) => { if (await appel(`/api/compta/groupes/${actif}`, { method: "POST", body: JSON.stringify({ action: "lier", tiersId, societeLieeId }) })) { setMessage({ ok: true, texte: societeLieeId ? "Tiers lié à la société du groupe." : "Lien retiré." }); void chargerTableau(); } };

  return (
    <div className="p-6 space-y-5 max-w-6xl">
      <div><h1 className="text-2xl font-bold">Multisociété</h1><p className="text-sm text-slate-600">Regroupez les sociétés d&apos;un même groupe : chiffres consolidés en un coup d&apos;œil, opérations entre sociétés rapprochées, écritures miroirs proposées. Chaque société garde sa propre comptabilité.</p></div>
      {message && <p className={`text-sm rounded p-2 ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.texte}</p>}

      <section className="rounded border border-slate-200 p-3 space-y-2 text-sm">
        <h2 className="font-semibold">{form.id ? "Modifier le groupe" : "Nouveau groupe"}</h2>
        <div className="flex flex-wrap gap-2 items-end">
          <label>Nom du groupe<br /><input className={champ} value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} /></label>
          <label>Tête de groupe<br /><select className={champ} value={form.meneId} onChange={(e) => setForm({ ...form, meneId: e.target.value })}><option value="">—</option>{clients.filter((c) => form.societes.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <button disabled={form.nom.length < 2 || form.societes.length < 2} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={async () => { const d = await appel("/api/compta/groupes", { method: "POST", body: JSON.stringify({ ...form, meneId: form.meneId || null }) }); if (d) { setMessage({ ok: true, texte: "Groupe enregistré." }); if (d.groupe) setActif(d.groupe.id); setForm({ nom: "", societes: [], meneId: "" }); void chargerGroupes(); } }}>Enregistrer</button>
          {form.id && <button className="underline" onClick={() => setForm({ nom: "", societes: [], meneId: "" })}>annuler</button>}
        </div>
        <div className="flex flex-wrap gap-2 max-h-40 overflow-auto">{clients.map((c) => <label key={c.id} className="flex items-center gap-1 text-xs border rounded px-2 py-0.5"><input type="checkbox" checked={form.societes.includes(c.id)} onChange={(e) => setForm({ ...form, societes: e.target.checked ? [...form.societes, c.id] : form.societes.filter((x) => x !== c.id) })} />{c.name}</label>)}</div>
      </section>

      <div className="flex flex-wrap gap-2 items-end text-sm">
        <label>Groupe<br /><select className={champ} value={actif} onChange={(e) => setActif(e.target.value)}>{groupes.map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}</select></label>
        <label>Exercice<br /><input type="number" className={`${champ} w-24`} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label>
        {actif && <button className="underline" onClick={() => { const g = groupes.find((x) => x.id === actif); if (g) setForm({ id: g.id, nom: g.nom, societes: g.societes.map((s) => s.id), meneId: g.meneId ?? "" }); }}>modifier ce groupe</button>}
        {actif && <button className="underline text-red-600" onClick={async () => { if ((await confirmer("Supprimer ce groupe ? Les comptabilités des sociétés ne sont pas touchées.")) && await appel(`/api/compta/groupes?id=${actif}`, { method: "DELETE" })) { setActif(""); void chargerGroupes(); } }}>supprimer</button>}
        {t && <a className="underline" href={`/comptabilite/journal/consolidation?ids=${t.societes.map((s) => s.id).join(",")}&exercice=${exercice}`}>balance consolidée</a>}
      </div>

      {t && <>
        <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th>Société</th><th className="text-right">Chiffre d&apos;affaires</th><th className="text-right">Résultat</th><th className="text-right">Trésorerie</th><th className="text-right">Brouillons</th><th>Dernier mois verrouillé</th><th /></tr></thead>
          <tbody>{t.societes.map((s) => <tr key={s.id} className="border-t border-slate-100"><td>{s.nom}</td><td className="text-right">{fmt(s.chiffreAffaires)}</td><td className={`text-right ${s.resultat < 0 ? "text-red-700" : ""}`}>{fmt(s.resultat)}</td><td className="text-right">{fmt(s.tresorerie)}</td><td className="text-right">{s.brouillons || "—"}</td><td>{s.dernierMoisVerrouille ?? "—"}</td><td><a className="underline" href={`/comptabilite/journal?clientId=${s.id}`}>ouvrir</a></td></tr>)}
            <tr className="border-t-2 font-semibold"><td>Total (avant éliminations)</td><td className="text-right">{fmt(t.total.chiffreAffaires)}</td><td className="text-right">{fmt(t.total.resultat)}</td><td className="text-right">{fmt(t.total.tresorerie)}</td><td colSpan={3} /></tr></tbody></table>

        <section className="space-y-2 text-sm">
          <h2 className="font-semibold">Opérations entre sociétés du groupe</h2>
          {!t.reciprocites.length ? <p className="text-xs text-slate-500">Aucun tiers lié à une autre société du groupe : liez-les ci-dessous pour suivre les soldes réciproques.</p> : <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Sociétés</th><th className="text-right">Solde chez la première</th><th className="text-right">Solde chez la seconde</th><th className="text-right">Écart</th></tr></thead><tbody>{t.reciprocites.map((r) => <tr key={r.a + r.b} className="border-t border-slate-100"><td>{r.nomA} ↔ {r.nomB}</td><td className="text-right">{fmt(r.soldeAchezB)}</td><td className="text-right">{fmt(r.soldeBchezA)}</td><td className={`text-right font-medium ${r.ecart ? "text-red-700" : "text-emerald-700"}`}>{r.ecart ? fmt(r.ecart) : "concordant"}</td></tr>)}</tbody></table>}
          <p className="text-xs text-slate-500">Une créance de l&apos;une doit égaler la dette de l&apos;autre. Un écart vient d&apos;une facture ou d&apos;un règlement passé d&apos;un seul côté : depuis l&apos;onglet Écritures (lien « suivi »), proposez l&apos;écriture miroir dans la société liée.</p>
          {t.suggestions.length > 0 && <div className="text-xs bg-emerald-50 rounded p-2 space-y-1"><strong>Tiers qui ressemblent à une société du groupe</strong>{t.suggestions.map((x) => <div key={x.tiersId + x.societeId}>« {x.tiers} » chez {x.chez} → {x.societe} <button className="underline text-emerald-700" onClick={() => lier(x.tiersId, x.societeId)}>lier</button></div>)}</div>}
          {t.tiersLies.length > 0 && <div className="text-xs"><strong>Tiers liés</strong><ul>{t.tiersLies.map((x) => <li key={x.id}>« {x.nom} » chez {x.chez} représente {x.represente} <button className="underline text-red-600" onClick={() => lier(x.id, null)}>retirer</button></li>)}</ul></div>}
        </section>
      </>}
    </div>
  );
}

export default function Page() { return <Suspense fallback={<LoadingState />}><Groupes /></Suspense>; }
