import Link from "next/link";
import { TELEPHONE_AFFICHE, TELEPHONE_LIEN, WHATSAPP_LIEN } from "@/lib/contact";
import { Check, ArrowRight } from "lucide-react";
import { MarketingShell } from "@/components/home/MarketingShell";
import { creditsTache, NIVEAUX, PACKS_IA, TACHES_TYPES } from "@/lib/ia/tarification";
import { CREDITS_IA_PAR_NIVEAU, LIMITES_GRATUIT, NIVEAUX_PAYANTS, OFFRE_GRATUITE, OFFRE_SUR_DEVIS, PRIX_GOLD, TAUX_COMMISSION_PARTENAIRE, type Offre } from "@/lib/commercial/offres";

export const metadata = {
  title: "Tarifs — Cabinet 360",
  description: "Trois offres : Gratuit, Pro à 10 000 et Gold avec agents IA à 50 000 XOF par utilisateur et par mois. Paiement mobile money ou carte par Versus.",
};

function CarteOffre({ o }: { o: Offre }) {
  return (
    <div
      className={`relative flex flex-col rounded-xl border p-6 ${
        o.mise ? "bg-[#18181B] border-[#18181B] text-[#FFFFFF]" : "bg-[#FFFFFF] border-stone-200 text-[#18181B]"
      }`}
    >
      {o.mise && (
        <span className="absolute -top-3 left-6 text-[11px] font-semibold px-2.5 py-1 rounded bg-[#F59E0B] text-[#18181B]">
          Avec les agents IA
        </span>
      )}
      <h3 className={`text-lg font-bold ${o.mise ? "text-[#FFFFFF]" : "text-[#18181B]"}`}>{o.nom}</h3>
      <p className={`mt-1 text-xs ${o.mise ? "text-[#FFFFFFB3]" : "text-stone-500"}`}>{o.pourQui}</p>
      <p className="mt-5 text-3xl font-bold tracking-tight tabular-nums">{o.prix}</p>
      <p className={`text-xs ${o.mise ? "text-[#FFFFFFB3]" : "text-stone-500"}`}>{o.periode}</p>
      {o.detailPrix && <p className={`mt-1 text-xs font-medium ${o.mise ? "text-[#FCD34D]" : "text-[#B45309]"}`}>{o.detailPrix}</p>}
      <ul className="mt-5 space-y-2 text-sm flex-1">
        {o.inclus.map((i) => (
          <li key={i} className="flex gap-2">
            <Check className={`w-4 h-4 mt-0.5 shrink-0 ${o.mise ? "text-[#F59E0B]" : "text-[#006B3F]"}`} />
            <span>{i}</span>
          </li>
        ))}
      </ul>
      <Link
        href={`/abonnement?offre=${o.id}`}
        className={`mt-6 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
          o.mise ? "bg-[#F59E0B] hover:bg-[#FBBF24] text-[#18181B]" : "bg-[#006B3F] hover:bg-[#005733] text-[#FFFFFF]"
        }`}
      >
        {o.cta} <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}

export default function TarifsPage() {
  return (
    <MarketingShell>
      <section className="px-5 sm:px-8 pt-12 pb-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Tarifs de lancement · HT</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">Gratuit, Pro ou Gold</h1>
        <p className="mt-3 text-sm text-stone-600 max-w-2xl mx-auto leading-relaxed">
          Le même prix pour un cabinet ou une entreprise, par utilisateur et par mois. L&apos;offre Gratuit est sans limite de dossiers pour les cabinets inscrits à l&apos;Ordre.
          Paiement en ligne par mobile money ou carte via notre partenaire de paiement Versus ; paiement annuel : 2 mois offerts. La reprise de vos dossiers est offerte.
        </p>
      </section>

      <section className="px-5 sm:px-8 py-8" aria-labelledby="titre-niveaux">
        <div className="max-w-6xl mx-auto">
          <h2 id="titre-niveaux" className="sr-only">Niveaux d&apos;abonnement</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            <CarteOffre o={OFFRE_GRATUITE} />
            {NIVEAUX_PAYANTS.map((o) => <CarteOffre key={o.id} o={o} />)}
          </div>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl border border-[#F59E0B66] bg-[#FFFBEB] p-6">
              <h3 className="text-base font-bold text-[#92400E]">Pourquoi l&apos;offre Gold coûte {PRIX_GOLD.toLocaleString("fr-FR")} XOF</h3>
              <p className="mt-2 text-sm text-stone-700 leading-relaxed">
                Les agents travaillent pour vous en continu : ils relisent les écritures, rédigent, contrôlent et relancent sur tous vos dossiers.
                Chaque passage interroge des modèles d&apos;intelligence artificielle de premier plan, que nous payons à l&apos;usage.
                Le prix comprend cette connexion : {CREDITS_IA_PAR_NIVEAU.gold.toLocaleString("fr-FR")} crédits IA par utilisateur et par mois,
                de quoi faire tourner les agents sur un portefeuille courant. Au-delà, des packs de crédits sont disponibles.
              </p>
            </div>
            <div className="rounded-xl border border-[#006B3F33] bg-[#EEF5F0] p-6 flex flex-col">
              <h3 className="text-base font-bold text-[#006B3F]">Vous êtes expert-comptable ?</h3>
              <p className="mt-2 text-sm text-stone-700 leading-relaxed flex-1">
                Chaque entreprise que vous inscrivez vous reverse {Math.round(TAUX_COMMISSION_PARTENAIRE * 100)} % de son abonnement, chaque mois, tant qu&apos;elle reste abonnée.
              </p>
              <Link href="/partenaires" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#006B3F]">
                Calculer ma commission <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
          <p className="mt-5 text-sm text-stone-600"><b>{OFFRE_SUR_DEVIS.nom} :</b> {OFFRE_SUR_DEVIS.texte}</p>
        </div>
      </section>

      <section className="px-5 sm:px-8 py-8" aria-labelledby="titre-ia">
        <div className="max-w-6xl mx-auto">
          <h2 id="titre-ia" className="text-xl font-bold">Intelligence artificielle : vous payez ce que vous utilisez</h2>
          <p className="mt-2 text-sm text-stone-600 max-w-3xl leading-relaxed">
            Chaque niveau comprend des crédits IA renouvelés chaque mois (1 crédit = 1 XOF). Vous choisissez le niveau d&apos;IA de votre cabinet :
            les tâches simples restent au tarif économique, la rédaction et la revue suivent votre choix. Au-delà des crédits inclus, des packs sont disponibles.
          </p>
          <div className="mt-5 overflow-x-auto rounded-xl border border-stone-200 bg-[#FFFFFF]">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-stone-50 text-left">
                  <th className="px-4 py-3 font-semibold">Exemple de tâche</th>
                  {NIVEAUX.map((n) => <th key={n.id} className="px-4 py-3 font-semibold text-right whitespace-nowrap">{n.nom}</th>)}
                </tr>
              </thead>
              <tbody>
                {TACHES_TYPES.map((t) => (
                  <tr key={t.id} className="border-t border-stone-200">
                    <td className="px-4 py-2.5">{t.nom}</td>
                    {NIVEAUX.map((n) => <td key={n.id} className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{creditsTache(t, n.id).toLocaleString("fr-FR")} crédit{creditsTache(t, n.id) > 1 ? "s" : ""}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-stone-500">Ordres de grandeur : le nombre réel de crédits dépend de la longueur des documents. La lecture des photos se fait au moins au niveau Équilibré.</p>
          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            {PACKS_IA.map((p) => (
              <div key={p.id} className="rounded-xl border border-stone-200 bg-[#FFFFFF] p-5">
                <p className="text-sm font-semibold">{p.credits.toLocaleString("fr-FR")} crédits IA</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{p.prix.toLocaleString("fr-FR")} XOF</p>
                <p className="text-xs text-stone-500">{p.credits > p.prix ? `${Math.round((p.credits / p.prix - 1) * 100)} % de crédits offerts · ` : ""}sans date d&apos;expiration</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-8 py-10 bg-[#FFFFFF] border-t border-stone-200" aria-labelledby="titre-questions">
        <div className="max-w-3xl mx-auto">
          <h2 id="titre-questions" className="text-xl font-bold mb-5">Questions fréquentes</h2>
          <dl className="space-y-5 text-sm">
            <div>
              <dt className="font-semibold">Que comprend l&apos;offre Gratuit ?</dt>
              <dd className="mt-1 text-stone-600">{LIMITES_GRATUIT.utilisateurs} utilisateur et {LIMITES_GRATUIT.dossiers} dossiers actifs, avec la comptabilité de base. Les cabinets inscrits à l&apos;Ordre (ONECCA ou ordre national de l&apos;espace OHADA) et les centres de gestion agréés y ont droit sans limite de dossiers, sur justificatif.</dd>
            </div>
            <div>
              <dt className="font-semibold">Comment payer ?</dt>
              <dd className="mt-1 text-stone-600">Depuis la page Abonnement de votre cabinet : choisissez l&apos;offre, le nombre d&apos;utilisateurs et le paiement mensuel ou annuel. Vous êtes redirigé vers la page de paiement sécurisée de Versus (Wave, Orange Money, carte…). L&apos;abonnement s&apos;active dès que Versus confirme le paiement.</dd>
            </div>
            <div>
              <dt className="font-semibold">Que se passe-t-il à l&apos;échéance ?</dt>
              <dd className="mt-1 text-stone-600">Vous pouvez renouveler à tout moment : la période s&apos;ajoute à celle en cours. Sans renouvellement, le cabinet garde ses droits 7 jours, puis revient à l&apos;offre Gratuit ; aucune donnée n&apos;est supprimée.</dd>
            </div>
            <div>
              <dt className="font-semibold">Comment reprendre mes dossiers tenus sous un autre logiciel ?</dt>
              <dd className="mt-1 text-stone-600">
                Exportez les écritures (grand livre, journaux ou FEC) et déposez le fichier dans <Link href="/comptabilite/migration" className="underline">l&apos;outil de migration</Link> : la balance est reconstituée et contrôlée. Nous vous accompagnons gratuitement les 6 premiers mois.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Les prix sont-ils hors taxes ?</dt>
              <dd className="mt-1 text-stone-600">Oui, tous les prix sont indiqués hors taxes, en francs CFA (XOF).</dd>
            </div>
            <div>
              <dt className="font-semibold">Comment vous joindre ?</dt>
              <dd className="mt-1 text-stone-600">Par téléphone au <a href={TELEPHONE_LIEN} className="font-semibold text-[#006B3F] underline">{TELEPHONE_AFFICHE}</a> ou <a href={WHATSAPP_LIEN} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#006B3F] underline">sur WhatsApp</a>, pour une question, une démonstration ou une offre sur devis.</dd>
            </div>
          </dl>
        </div>
      </section>
    </MarketingShell>
  );
}
