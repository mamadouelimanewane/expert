import { MarketingShell } from "@/components/home/MarketingShell";

export const metadata = {
  title: "API publique — Cabinet 360",
  description: "Connectez votre caisse, votre ERP ou vos outils à Cabinet 360 : dossiers, factures, balances et dépôt d'écritures par API REST, et assistants IA par MCP.",
};

const BASE = "https://expert-pi.vercel.app";

const POINTS: { methode: string; chemin: string; portee: string; texte: string; exemple: string }[] = [
  { methode: "GET", chemin: "/api/v1/dossiers", portee: "lecture", texte: "Dossiers clients du cabinet (nom, NINEA, RCCM, secteur, contact). Paramètres : limite (1 à 500), decalage.", exemple: `curl -H "Authorization: Bearer $CLE" ${BASE}/api/v1/dossiers?limite=50` },
  { methode: "GET", chemin: "/api/v1/factures", portee: "lecture", texte: "Factures d'honoraires. Filtres : statut (DRAFT, SENT, PAID, OVERDUE, CANCELLED), dossier.", exemple: `curl -H "Authorization: Bearer $CLE" "${BASE}/api/v1/factures?statut=OVERDUE"` },
  { methode: "GET", chemin: "/api/v1/dossiers/{id}/balance", portee: "lecture", texte: "Soldes par compte SYSCOHADA à une date (date=AAAA-MM-JJ). validees=1 pour ne compter que les écritures validées.", exemple: `curl -H "Authorization: Bearer $CLE" "${BASE}/api/v1/dossiers/ID/balance?date=2026-12-31&validees=1"` },
  { methode: "GET", chemin: "/api/v1/dossiers/{id}/ecritures", portee: "lecture", texte: "Écritures du dossier, filtrables par période (du, au) et paginées.", exemple: `curl -H "Authorization: Bearer $CLE" "${BASE}/api/v1/dossiers/ID/ecritures?du=2026-01-01&au=2026-03-31"` },
  { methode: "POST", chemin: "/api/v1/dossiers/{id}/ecritures", portee: "ecritures:ecrire", texte: "Dépôt d'écritures depuis une caisse, un ERP ou une banque (1 000 par appel). Elles arrivent en attente : un collaborateur les valide. Refus complet si une période est verrouillée.", exemple: `curl -X POST -H "Authorization: Bearer $CLE" -H "Content-Type: application/json" \\\n  -d '{"origine":"CAISSE","ecritures":[{"date":"2026-12-15","libelle":"Ventes du jour","montant":250000,"debit":{"compte":"571100"},"credit":{"compte":"701100"}}]}' \\\n  ${BASE}/api/v1/dossiers/ID/ecritures` },
];

const OUTILS_MCP: [string, string][] = [
  ["lister_dossiers", "dossiers du cabinet et leurs identifiants"],
  ["synthese_dossier", "état d'un dossier en un coup d'œil"],
  ["balance_dossier", "soldes par compte SYSCOHADA"],
  ["factures", "factures d'honoraires"],
  ["ecritures_a_valider", "écritures en attente"],
  ["echeances_fiscales", "déclarations à venir"],
  ["demandes_client", "pièces et informations demandées"],
  ["priorites_cabinet", "ce qui presse, tous dossiers confondus"],
  ["analyse_dossier", "faits chiffrés de l'agent analyste"],
  ["rapports_agents", "derniers rapports des agents"],
  ["signaux_portefeuille", "trésorerie, TVA anormale, clients silencieux"],
  ["cloture_continue", "état « prêt à clôturer » du mois en cours"],
];

export default function DeveloppeursPage() {
  return (
    <MarketingShell>
      <section className="px-5 pb-8 pt-12 sm:px-8">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#006B3F]">Développeurs</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#18181B] sm:text-4xl">API publique de Cabinet 360</h1>
          <p className="mt-4 text-lg text-stone-600">Reliez une caisse, un ERP, un logiciel de paie ou vos tableaux de bord aux dossiers du cabinet. API REST en JSON, montants en francs CFA, plan de comptes SYSCOHADA.</p>
        </div>
      </section>
      <section className="px-5 pb-16 sm:px-8">
        <div className="mx-auto max-w-4xl space-y-6 text-sm text-stone-700">
          <div className="rounded-xl border border-stone-200 bg-[#FFFFFF] p-6 space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">Authentification</h2>
            <p>Un administrateur du cabinet crée une clé dans <strong>Paramètres › Clés API</strong>. Elle s&apos;affiche une seule fois ; seule son empreinte est conservée. Chaque requête porte l&apos;en-tête :</p>
            <pre className="overflow-x-auto rounded-lg bg-[#18181B] p-3 text-xs text-[#E4E4E7]">Authorization: Bearer c360_live_sk_…</pre>
            <p>Le cabinet est déduit de la clé : une clé ne donne jamais accès aux données d&apos;un autre cabinet. Portées : <code>lecture</code> (par défaut) et <code>ecritures:ecrire</code> (dépôt d&apos;écritures). Chaque appel est journalisé avec la clé utilisée ; une clé se révoque en un clic.</p>
          </div>
          {POINTS.map((p) => (
            <div key={`${p.methode}${p.chemin}`} className="rounded-xl border border-stone-200 bg-[#FFFFFF] p-6 space-y-2">
              <p className="font-mono text-sm"><span className={`mr-2 rounded px-2 py-0.5 text-xs font-bold text-[#FFFFFF] ${p.methode === "GET" ? "bg-[#006B3F]" : "bg-[#1E3A5F]"}`}>{p.methode}</span>{p.chemin}</p>
              <p>{p.texte} <span className="text-xs text-stone-500">Portée : {p.portee}.</span></p>
              <pre className="overflow-x-auto rounded-lg bg-[#18181B] p-3 text-xs text-[#E4E4E7] whitespace-pre">{p.exemple}</pre>
            </div>
          ))}
          <div className="rounded-xl border border-stone-200 bg-[#FFFFFF] p-6 space-y-2">
            <h2 className="text-lg font-bold text-[#18181B]">Erreurs</h2>
            <p>Les erreurs ont la forme <code>{"{ \"erreur\": { \"code\": \"…\", \"message\": \"…\" } }"}</code> : 400 requête invalide, 401 clé absente ou révoquée, 403 portée insuffisante, 404 dossier introuvable, 409 période verrouillée.</p>
          </div>
          <div id="mcp" className="scroll-mt-24 rounded-xl border border-stone-200 bg-[#FFFFFF] p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#18181B]">Assistants IA (MCP)</h2>
            <p>La même clé connecte Claude, ChatGPT ou tout assistant compatible avec le protocole MCP au serveur <code>{BASE}/api/mcp</code> (transport HTTP, JSON-RPC 2.0). L&apos;expert interroge ses dossiers depuis son assistant habituel, sans copier-coller.</p>
            <ul className="list-disc space-y-1 pl-5">
              <li><b>Lecture seule</b> : aucun outil n&apos;écrit en base. Une clé limitée à la portée « lecture » suffit.</li>
              <li><b>Cloisonnement</b> : la clé fixe le cabinet ; aucun paramètre de la requête ne peut en changer.</li>
              <li><b>Débit</b> : 120 requêtes par minute et par clé ; au-delà, réponse 429.</li>
              <li><b>Traçabilité</b> : chaque appel est journalisé avec la clé utilisée ; la date de dernière utilisation apparaît dans Paramètres › Clés d&apos;API. Révoquez une clé à tout moment.</li>
            </ul>
            <p className="font-semibold text-[#18181B]">Outils disponibles</p>
            <ul className="grid gap-1 sm:grid-cols-2">
              {OUTILS_MCP.map(([n, d]) => <li key={n}><code>{n}</code> — {d}</li>)}
            </ul>
            <p className="font-semibold text-[#18181B]">Configuration type d&apos;un client MCP</p>
            <pre className="overflow-x-auto rounded-lg bg-stone-900 p-3 text-xs text-stone-100">{`{
  "mcpServers": {
    "cabinet-360": {
      "type": "http",
      "url": "${BASE}/api/mcp",
      "headers": { "Authorization": "Bearer c360_live_sk_…" }
    }
  }
}`}</pre>
            <p className="text-xs text-stone-500">La clé est un secret : ne la collez que dans la configuration de votre assistant, jamais dans une conversation.</p>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
