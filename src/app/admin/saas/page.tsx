"use client";

import { useState, useEffect } from "react";
import { AdminAbonnements } from "@/components/saas/AdminAbonnements";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw, CalendarPlus, CheckCircle2, AlertCircle } from "lucide-react";

// ============================================================
// /admin/saas — Tableau de bord administrateur SaaS Cabinet 360
// Visible uniquement par les utilisateurs avec le rôle ADMIN.
// Permet de consulter, créer et piloter les abonnements tenants.
// ============================================================

type SaasPlan   = "STARTER" | "PRO" | "PREMIUM" | "ENTERPRISE";
type SaasStatus = "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELLED";

interface CabinetRow {
  id:               string;
  slug:             string;
  nom:              string;
  plan:             SaasPlan;
  statut:           SaasStatus;
  pays:             string;
  trialExpiresAt:   string | null;
  lastPaidAt:       string | null;
  lastPaidMonths:   number | null;
  maxDossiers:      number;
  maxCollaborateurs: number;
  utilisateurs:     number;
  createdAt:        string;
}

// Prix par utilisateur et par mois (grille publique, src/lib/commercial/offres.ts) :
// STARTER = Gratuit, PRO = Pro, PREMIUM = Gold avec agents IA ; ENTERPRISE sur devis (estimé au prix Gold).
const TARIFS: Record<SaasPlan, number> = {
  STARTER:    0,
  PRO:        10_000,
  PREMIUM:    50_000,
  ENTERPRISE: 50_000,
};

const STATUT_BADGE: Record<SaasStatus, { label: string; classes: string }> = {
  TRIAL:     { label: "Essai",    classes: "bg-amber-100 text-amber-800 border border-amber-200" },
  ACTIVE:    { label: "Actif",    classes: "bg-emerald-100 text-emerald-800 border border-emerald-200" },
  PAST_DUE:  { label: "Impayé",   classes: "bg-red-100 text-red-800 border border-red-200" },
  CANCELLED: { label: "Annulé",   classes: "bg-gray-100 text-gray-600 border border-gray-200" },
};

const PLAN_BADGE: Record<SaasPlan, string> = {
  STARTER:    "bg-blue-50 text-blue-700 border border-blue-200",
  PRO:        "bg-purple-50 text-purple-700 border border-purple-200",
  PREMIUM:    "bg-amber-50 text-amber-800 border border-amber-200",
  ENTERPRISE: "bg-emerald-50 text-emerald-700 border border-emerald-200",
};

function fmt(n: number): string {
  return new Intl.NumberFormat("fr-SN").format(n) + " FCFA";
}

function dateLocale(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-SN");
}

export default function AdminSaasPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [cabinets,  setCabinets]  = useState<CabinetRow[]>([]);
  const [total,     setTotal]     = useState(0);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);
  const [feedback,  setFeedback]  = useState<string | null>(null);
  const [busyId,    setBusyId]    = useState<string | null>(null);

  // Modal création cabinet
  const [showCreate, setShowCreate] = useState(false);
  const [newNom,     setNewNom]     = useState("");
  const [newSlug,    setNewSlug]    = useState("");
  const [newPays,    setNewPays]    = useState("SN");
  const [newPlan,    setNewPlan]    = useState<SaasPlan>("PRO");
  const [newStatut,  setNewStatut]  = useState<SaasStatus>("TRIAL");
  const [creating,   setCreating]   = useState(false);

  // Rediriger si non ADMIN
  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated" && (session as any).user?.role !== "ADMIN") {
      router.push("/bi");
    }
  }, [status, session, router]);

  const chargerCabinets = () => {
    setLoading(true);
    setError(null);
    fetch("/api/admin/cabinets?limit=50")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Erreur serveur");
        setCabinets(data.cabinets || []);
        setTotal(data.total || 0);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Impossible de charger les cabinets."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (status !== "authenticated") return;
    chargerCabinets();
  }, [status]);

  const afficherSucces = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4500);
  };

  const mettreAJourCabinet = async (
    id: string,
    payload: { plan?: SaasPlan; statut?: SaasStatus; prolongerEssaiJours?: number },
    labelSucces: string
  ) => {
    setBusyId(id);
    setError(null);
    try {
      const r = await fetch(`/api/admin/cabinets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json();
      if (!r.ok) {
        setError(data.error || "Mise à jour impossible.");
        return;
      }
      setCabinets((prev) => prev.map((c) => (c.id === id ? data.cabinet : c)));
      afficherSucces(labelSucces);
    } catch {
      setError("Erreur réseau lors de la mise à jour.");
    } finally {
      setBusyId(null);
    }
  };

  const creerCabinet = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const slugAuto = newSlug.trim() || newNom.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const r = await fetch("/api/admin/cabinets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: newNom.trim(),
          slug: slugAuto,
          pays: newPays,
          plan: newPlan,
          statut: newStatut,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        setError(data.error || "Création refusée.");
        return;
      }
      setCabinets((prev) => [data.cabinet, ...prev]);
      setTotal((t) => t + 1);
      setShowCreate(false);
      setNewNom("");
      setNewSlug("");
      afficherSucces(`Cabinet « ${data.cabinet.nom} » créé avec le plan ${data.cabinet.plan}.`);
    } catch {
      setError("Erreur réseau lors de la création.");
    } finally {
      setCreating(false);
    }
  };

  // Calculer le MRR estimé sur les abonnements actifs
  const mrrEstime = cabinets
    .filter((c) => c.statut === "ACTIVE")
    .reduce((sum, c) => sum + TARIFS[c.plan] * Math.max(1, c.utilisateurs || 1), 0);

  const nbActifs = cabinets.filter((c) => c.statut === "ACTIVE").length;
  const nbEssai  = cabinets.filter((c) => c.statut === "TRIAL").length;

  if (status === "loading" || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* En-tête */}
      <header className="bg-[#003d3d] text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "#ffffff" }}>🏢 Tableau de bord SaaS</h1>
          <p className="text-emerald-200 text-sm mt-0.5">Administration Cabinet 360 — Abonnements &amp; Tenants</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a href="/admin/prospects" className="inline-flex items-center rounded-lg border border-emerald-300 px-4 py-2 text-sm font-bold text-white">Prospects</a>
          <a href="/admin/erreurs" className="inline-flex items-center rounded-lg border border-emerald-300 px-4 py-2 text-sm font-bold text-white">Erreurs</a>
          <button type="button" onClick={async () => { if (!confirm("Créer en base les index déclarés dans le schéma ? (sans effet sur ceux qui existent déjà)")) return; const r = await fetch("/api/admin/index-base", { method: "POST" }); const j = await r.json(); alert(r.ok ? `Index : ${j.crees} créés, ${j.existants} déjà présents, ${j.echecs.length} en échec.${j.echecs.length ? "\n" + j.echecs.slice(0, 5).map((e: { collection: string; champs: string[]; erreur: string }) => `${e.collection} (${e.champs.join(", ")}) : ${e.erreur}`).join("\n") : ""}` : j.error); }} className="inline-flex items-center rounded-lg border border-emerald-300 px-4 py-2 text-sm font-bold text-white">Index de la base</button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 bg-[#00f872] hover:bg-[#05e56d] text-[#003d3d] text-sm font-extrabold px-4 py-2 rounded-lg shadow transition"
          >
            <Plus className="w-4 h-4" />
            Nouveau cabinet
          </button>
          <a
            href="/settings/admin"
            className="bg-white/15 hover:bg-white/25 text-white text-sm font-semibold px-4 py-2 rounded-lg transition border border-white/20"
            style={{ color: "#ffffff" }}
          >
            👥 Utilisateurs &amp; Rôles
          </a>
          <a
            href="/bi"
            className="bg-white/15 hover:bg-white/25 text-white text-sm font-semibold px-4 py-2 rounded-lg transition"
            style={{ color: "#ffffff" }}
          >
            ← Hub modules
          </a>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {feedback && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Métriques */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total cabinets", value: total,      icon: "🏢", color: "text-gray-800" },
            { label: "Actifs",         value: nbActifs,   icon: "✅", color: "text-emerald-700" },
            { label: "En essai",       value: nbEssai,    icon: "⏳", color: "text-amber-700" },
            { label: "MRR estimé",     value: fmt(mrrEstime), icon: "💰", color: "text-purple-700" },
          ].map((m) => (
            <div key={m.label} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="text-2xl mb-1">{m.icon}</div>
              <div className={`text-2xl font-bold ${m.color}`}>{m.value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{m.label}</div>
            </div>
          ))}
        </div>

        {/* Tableau des cabinets */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">Cabinets inscrits ({total})</h2>
            <button
              type="button"
              onClick={chargerCabinets}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Actualiser
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["Cabinet", "Plan", "Statut", "Pays", "Utilisateurs", "Essai expire", "Limites", "Actions SaaS"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {cabinets.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-gray-400">
                      Aucun cabinet inscrit pour le moment.
                    </td>
                  </tr>
                )}
                {cabinets.map((c) => {
                  const statut = STATUT_BADGE[c.statut];
                  const isBusy = busyId === c.id;
                  return (
                    <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-gray-900 truncate max-w-[200px]">{c.nom}</div>
                        <div className="text-xs text-gray-400 font-mono">{c.slug}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Plan de ${c.nom}`}
                          value={c.plan}
                          disabled={isBusy}
                          onChange={(e) =>
                            mettreAJourCabinet(
                              c.id,
                              { plan: e.target.value as SaasPlan },
                              `Plan de « ${c.nom} » passé à ${e.target.value}.`
                            )
                          }
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer ${PLAN_BADGE[c.plan]}`}
                        >
                          <option value="STARTER">Gratuit</option>
                          <option value="PRO">Pro</option>
                          <option value="PREMIUM">Gold</option>
                          <option value="ENTERPRISE">Sur devis (droits Gold)</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Statut de ${c.nom}`}
                          value={c.statut}
                          disabled={isBusy}
                          onChange={(e) =>
                            mettreAJourCabinet(
                              c.id,
                              { statut: e.target.value as SaasStatus },
                              `Statut de « ${c.nom} » mis à jour (${e.target.value}).`
                            )
                          }
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer ${statut.classes}`}
                        >
                          <option value="TRIAL">Essai</option>
                          <option value="ACTIVE">Actif</option>
                          <option value="PAST_DUE">Impayé</option>
                          <option value="CANCELLED">Annulé</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-gray-600 font-semibold">{c.pays}</td>
                      <td className="px-4 py-3 text-center text-gray-700 font-bold">{c.utilisateurs}</td>
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{dateLocale(c.trialExpiresAt)}</td>
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                        {c.maxDossiers} dossiers · {c.maxCollaborateurs} collabs
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            mettreAJourCabinet(
                              c.id,
                              { prolongerEssaiJours: 30 },
                              `Période d'essai de « ${c.nom} » prolongée de +30 jours.`
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          +30j essai
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Modal création cabinet */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form onSubmit={creerCabinet} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-bold text-gray-900">Créer un nouveau cabinet SaaS</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-gray-400 hover:text-gray-700 font-bold">✕</button>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1">Nom du cabinet</label>
              <input
                type="text"
                required
                value={newNom}
                onChange={(e) => {
                  setNewNom(e.target.value);
                  if (!newSlug) {
                    // pré-remplissage visuel via placeholder
                  }
                }}
                placeholder="Ex: Fiduciaire Atlantique Dakar"
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 block mb-1">Slug URL (optionnel)</label>
              <input
                type="text"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                placeholder={newNom ? newNom.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : "fiduciaire-atlantique"}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl font-mono"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">Pays</label>
                <select value={newPays} onChange={(e) => setNewPays(e.target.value)} className="w-full px-2.5 py-2 text-sm border border-gray-200 rounded-xl">
                  <option value="SN">SN 🇸🇳</option>
                  <option value="CI">CI 🇨🇮</option>
                  <option value="CM">CM 🇨🇲</option>
                  <option value="BJ">BJ 🇧🇯</option>
                  <option value="TG">TG 🇹🇬</option>
                  <option value="BF">BF 🇧🇫</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">Plan</label>
                <select value={newPlan} onChange={(e) => setNewPlan(e.target.value as SaasPlan)} className="w-full px-2.5 py-2 text-sm border border-gray-200 rounded-xl">
                  <option value="STARTER">STARTER</option>
                  <option value="PRO">PRO</option>
                  <option value="PREMIUM">PREMIUM</option>
                          <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">Statut</label>
                <select value={newStatut} onChange={(e) => setNewStatut(e.target.value as SaasStatus)} className="w-full px-2.5 py-2 text-sm border border-gray-200 rounded-xl">
                  <option value="TRIAL">Essai 30j</option>
                  <option value="ACTIVE">Actif</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100">
                Annuler
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-[#003d3d] hover:bg-[#002b2b] text-white"
                style={{ color: "#ffffff" }}
              >
                {creating ? "Création..." : "Créer le cabinet"}
              </button>
            </div>
          </form>
        </div>
      )}
      <AdminAbonnements />
    </div>
  );
}
