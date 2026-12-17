import Link from "next/link";
import { ArrowRight } from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Section « Les grands modules » de la page d'accueil.
//
// Les 8 modules et leurs écrans reprennent exactement les rubriques de la
// barre latérale (src/components/layout/Sidebar.tsx) : si une rubrique y est
// renommée ou déplacée, mettre cette liste à jour en même temps.
//
// Les illustrations sont des SVG originaux dessinés dans la charte de
// l'accueil (Graphite #18181B, Papier chaud #FAF9F7, Vert patrimonial
// #006B3F, Ambre #B45309 / #F59E0B) : pas d'image externe à charger, rendu
// net sur tous les écrans. Aucune donnée chiffrée n'y figure.
//
// Les thèmes clairs (.light / .corporate, globals.css) remappent
// .text-white, bg-white/x et border-white/x vers des teintes sombres : les
// boîtes utilisent donc des couleurs hexadécimales explicites.
// ─────────────────────────────────────────────────────────────────────────────

const VERT = "#006B3F";
const VERT_CLAIR = "#3E9B6E";
const AMBRE = "#B45309";
const AMBRE_CLAIR = "#F59E0B";
const GRAPHITE = "#18181B";

type Module = {
  num: string;
  title: string;
  summary: string;
  screens: string[];
  href: string;
  cta: string;
  base: string; // couleur de fond de la boîte (toujours foncée, texte blanc)
  accent: string; // couleur du numéro
  Illustration: () => React.ReactElement;
};

/* ─── Illustrations ──────────────────────────────────────────────────────── */

// 01 — Pilotage : cadran de pilotage, histogramme d'activité, réseau clients.
function IllustrationPilotage() {
  return (
    <svg viewBox="0 0 640 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <defs>
        <pattern id="pil-dots" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="#FFFFFF" opacity="0.14" />
        </pattern>
      </defs>
      <rect width="640" height="300" fill="url(#pil-dots)" />
      {/* Cadran */}
      <g transform="translate(520 150)" fill="none" strokeLinecap="round">
        <circle r="104" stroke="#FFFFFF" strokeOpacity="0.10" strokeWidth="1" />
        <path d="M -88 0 A 88 88 0 0 1 88 0" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="14" />
        <path d="M -88 0 A 88 88 0 0 1 52 -71" stroke={AMBRE_CLAIR} strokeWidth="14" />
        <path d="M -64 0 A 64 64 0 0 1 64 0" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="6" />
        <path d="M -64 0 A 64 64 0 0 1 -20 -61" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="6" />
        {[-80, -40, 0, 40, 80].map((a) => (
          <line key={a} x1="0" y1="-112" x2="0" y2="-120" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="2" transform={`rotate(${a})`} />
        ))}
        <line x1="0" y1="0" x2="40" y2="-56" stroke="#FFFFFF" strokeWidth="3" />
        <circle r="7" fill="#FFFFFF" />
      </g>
      {/* Histogramme */}
      <g fill="#FFFFFF">
        {[38, 62, 48, 84, 70, 102, 90].map((h, i) => (
          <rect key={i} x={262 + i * 22} y={150 - h} width="12" height={h} rx="3" opacity={i === 5 ? 0.85 : 0.22} />
        ))}
        <rect x="254" y="154" width="160" height="2" opacity="0.3" />
      </g>
      {/* Réseau clients / missions */}
      <g stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.5" fill="none">
        <path d="M 300 40 L 360 22 L 418 52 L 360 22 L 382 -10" />
        <path d="M 418 52 L 440 92" />
      </g>
      <g fill="#FFFFFF">
        <circle cx="300" cy="40" r="5" opacity="0.6" />
        <circle cx="360" cy="22" r="7" fill={AMBRE_CLAIR} />
        <circle cx="418" cy="52" r="5" opacity="0.6" />
        <circle cx="440" cy="92" r="4" opacity="0.4" />
      </g>
    </svg>
  );
}

// 02 — Expertise & Production : feuillets de grand livre et sceau de clôture.
function IllustrationExpertise() {
  const lignes = [0, 1, 2, 3, 4, 5, 6];
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <g transform="translate(250 24) rotate(-9)">
        <rect width="150" height="180" rx="6" fill="#FFFFFF" stroke="#E7E5E4" />
      </g>
      <g transform="translate(222 30) rotate(4)">
        <rect width="150" height="180" rx="6" fill="#FFFFFF" stroke="#D6D3D1" />
        <rect x="14" y="16" width="70" height="8" rx="2" fill={VERT} opacity="0.85" />
        <line x1="75" y1="36" x2="75" y2="166" stroke="#E7E5E4" />
        <line x1="112" y1="36" x2="112" y2="166" stroke="#E7E5E4" />
        {lignes.map((i) => (
          <g key={i}>
            <line x1="14" y1={46 + i * 17} x2="136" y2={46 + i * 17} stroke="#F0EEEA" />
            <rect x="14" y={39 + i * 17} width={30 + ((i * 13) % 26)} height="4" rx="2" fill="#A8A29E" opacity="0.6" />
            {i % 2 === 0 ? (
              <rect x="82" y={39 + i * 17} width="22" height="4" rx="2" fill={VERT} opacity="0.55" />
            ) : (
              <rect x="119" y={39 + i * 17} width="16" height="4" rx="2" fill={AMBRE} opacity="0.55" />
            )}
          </g>
        ))}
        <line x1="14" y1="160" x2="136" y2="160" stroke={GRAPHITE} strokeWidth="1.5" />
      </g>
      {/* Sceau de validation */}
      <g transform="translate(206 178)">
        <circle r="30" fill={VERT} />
        <circle r="24" fill="none" stroke="#FFFFFF" strokeOpacity="0.5" strokeDasharray="3 3" />
        <path d="M -10 1 L -3 8 L 11 -7" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// 03 — Audit & Conformité : distribution décroissante (premiers chiffres)
// passée à la loupe, bouclier de conformité.
function IllustrationAudit() {
  const hauteurs = [120, 72, 50, 40, 32, 27, 23, 20, 18];
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <g>
        {hauteurs.map((h, i) => (
          <rect key={i} x={170 + i * 22} y={170 - h} width="14" height={h} rx="3" fill={i === 3 ? AMBRE_CLAIR : "#FFFFFF"} fillOpacity={i === 3 ? 1 : 0.28} />
        ))}
        <path
          d={`M ${177} ${170 - 120} ${hauteurs.map((h, i) => `L ${177 + i * 22} ${170 - h}`).join(" ")}`}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.6"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <rect x="162" y="172" width="210" height="2" fill="#FFFFFF" opacity="0.4" />
      </g>
      {/* Loupe */}
      <g transform="translate(252 118)">
        <circle r="36" fill="#FFFFFF" fillOpacity="0.12" stroke="#FFFFFF" strokeWidth="6" />
        <circle r="36" fill="none" stroke={AMBRE_CLAIR} strokeOpacity="0.6" strokeWidth="2" transform="scale(0.82)" />
        <line x1="26" y1="26" x2="58" y2="58" stroke="#FFFFFF" strokeWidth="11" strokeLinecap="round" />
      </g>
      {/* Bouclier */}
      <g transform="translate(350 38)">
        <path d="M 0 -26 L 22 -17 L 22 2 C 22 16 12 25 0 30 C -12 25 -22 16 -22 2 L -22 -17 Z" fill={AMBRE_CLAIR} />
        <path d="M -8 1 L -2 7 L 9 -5" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// 04 — Stratégie & Conseil : courbes de niveau, trajectoire et jalons.
function IllustrationStrategie() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <g fill="none" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <ellipse key={i} cx="330" cy="60" rx={40 + i * 34} ry={26 + i * 22} transform={`rotate(-14 330 60)`} />
        ))}
      </g>
      <path
        d="M 150 200 C 200 196 210 150 252 140 S 300 92 336 60"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1 9"
      />
      <path d="M 150 200 C 200 196 210 150 252 140" fill="none" stroke={AMBRE_CLAIR} strokeWidth="3.5" strokeLinecap="round" />
      {[
        [150, 200, AMBRE_CLAIR],
        [252, 140, AMBRE_CLAIR],
        [300, 96, "#0F5257"],
      ].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r="7" fill={c as string} stroke="#FFFFFF" strokeWidth="2.5" />
      ))}
      {/* Drapeau d'objectif */}
      <g transform="translate(336 60)">
        <line x1="0" y1="0" x2="0" y2="-44" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M 0 -44 L 30 -35 L 0 -26 Z" fill={AMBRE_CLAIR} />
        <circle r="5" fill="#FFFFFF" />
      </g>
      {/* Boussole */}
      <g transform="translate(190 64)" opacity="0.9">
        <circle r="24" fill="#FFFFFF" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="5" />
        <path d="M 0 -16 L 5 0 L 0 16 L -5 0 Z" fill={AMBRE} />
        <path d="M 0 -16 L 5 0 L -5 0 Z" fill={GRAPHITE} />
      </g>
    </svg>
  );
}

// 05 — TPE, Douanes & Fintech : conteneurs empilés, téléphone et ondes de
// paiement mobile.
function IllustrationTpe() {
  const conteneur = (x: number, y: number, fill: string, key: string) => (
    <g key={key} transform={`translate(${x} ${y})`}>
      <rect width="86" height="34" rx="2" fill={fill} />
      {[12, 24, 36, 48, 60, 72].map((cx) => (
        <line key={cx} x1={cx} y1="5" x2={cx} y2="29" stroke="#000000" strokeOpacity="0.15" strokeWidth="2" />
      ))}
    </g>
  );
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      {conteneur(170, 150, VERT, "c1")}
      {conteneur(260, 150, "#FCD34D", "c2")}
      {conteneur(215, 112, "#F5F5F4", "c3")}
      {conteneur(305, 112, VERT_CLAIR, "c4")}
      <rect x="160" y="186" width="240" height="3" fill="#FFFFFF" opacity="0.45" />
      {/* Téléphone */}
      <g transform="translate(320 18)">
        <rect width="52" height="88" rx="10" fill={GRAPHITE} />
        <rect x="5" y="10" width="42" height="64" rx="4" fill="#FFFFFF" />
        <rect x="11" y="18" width="20" height="5" rx="2" fill={VERT} />
        <rect x="11" y="30" width="30" height="4" rx="2" fill="#D6D3D1" />
        <rect x="11" y="40" width="24" height="4" rx="2" fill="#D6D3D1" />
        <rect x="11" y="54" width="30" height="12" rx="3" fill={AMBRE_CLAIR} />
        <rect x="19" y="79" width="14" height="3" rx="1.5" fill="#FFFFFF" opacity="0.5" />
      </g>
      <g fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round">
        <path d="M 300 50 A 22 22 0 0 0 300 80" opacity="0.8" />
        <path d="M 288 40 A 36 36 0 0 0 288 90" opacity="0.5" />
        <path d="M 276 30 A 50 50 0 0 0 276 100" opacity="0.25" />
      </g>
      {/* Pièces */}
      <g>
        <circle cx="214" cy="66" r="16" fill="#FDE68A" />
        <circle cx="214" cy="66" r="11" fill="none" stroke={AMBRE} strokeOpacity="0.6" strokeWidth="1.5" />
        <circle cx="240" cy="82" r="11" fill="#FFFFFF" opacity="0.8" />
      </g>
    </svg>
  );
}

// 06 — Nexus Intelligence : réseau de neurones lumineux sur fond graphite.
function IllustrationNexus() {
  const couches = [
    [60, 110, 160],
    [40, 85, 130, 175],
    [70, 130],
  ];
  const xs = [200, 280, 360];
  const noeuds = couches.flatMap((ys, c) => ys.map((y) => ({ x: xs[c], y })));
  const liens: [number, number, number, number][] = [];
  for (let c = 0; c < couches.length - 1; c++) {
    for (const y1 of couches[c]) for (const y2 of couches[c + 1]) liens.push([xs[c], y1, xs[c + 1], y2]);
  }
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id="nexus-halo" cx="0.7" cy="0.35" r="0.5">
          <stop offset="0" stopColor={AMBRE_CLAIR} stopOpacity="0.35" />
          <stop offset="1" stopColor={AMBRE_CLAIR} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#nexus-halo)" />
      <g stroke="#FFFFFF" strokeWidth="1">
        {liens.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeOpacity={i % 5 === 0 ? 0.5 : 0.14} />
        ))}
      </g>
      {noeuds.map((n, i) => (
        <g key={i}>
          <circle cx={n.x} cy={n.y} r="9" fill={GRAPHITE} stroke={i % 3 === 0 ? AMBRE_CLAIR : "#FFFFFF"} strokeOpacity={i % 3 === 0 ? 1 : 0.5} strokeWidth="2" />
          {i % 3 === 0 && <circle cx={n.x} cy={n.y} r="3.5" fill={AMBRE_CLAIR} />}
        </g>
      ))}
      {/* Bulle de dialogue */}
      <g transform="translate(150 150)">
        <path d="M 0 0 H 46 A 8 8 0 0 1 54 8 V 26 A 8 8 0 0 1 46 34 H 16 L 6 44 V 34 H 0 A 8 8 0 0 1 -8 26 V 8 A 8 8 0 0 1 0 0 Z" fill={VERT} />
        <circle cx="10" cy="17" r="3" fill="#FFFFFF" />
        <circle cx="23" cy="17" r="3" fill="#FFFFFF" opacity="0.7" />
        <circle cx="36" cy="17" r="3" fill="#FFFFFF" opacity="0.4" />
      </g>
    </svg>
  );
}

// 07 — Plateforme & Écosystème : modules hexagonaux interconnectés.
function IllustrationPlateforme() {
  const r = 26;
  const hex = (cx: number, cy: number) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
  const w = r * Math.sqrt(3);
  const cellules: { cx: number; cy: number; fill: string; stroke?: string }[] = [
    { cx: 300, cy: 70, fill: VERT },
    { cx: 300 + w, cy: 70, fill: "#FFFFFF33", stroke: "#FFFFFF66" },
    { cx: 300 - w, cy: 70, fill: "#FFFFFF33", stroke: "#FFFFFF66" },
    { cx: 300 + w / 2, cy: 70 + r * 1.5, fill: AMBRE_CLAIR },
    { cx: 300 - w / 2, cy: 70 + r * 1.5, fill: "#FFFFFF33", stroke: "#FFFFFF66" },
    { cx: 300 + w * 1.5, cy: 70 + r * 1.5, fill: "#FFFFFF33", stroke: "#FFFFFF66" },
    { cx: 300 + w / 2, cy: 70 - r * 1.5, fill: "#FFFFFF33", stroke: "#FFFFFF66" },
    { cx: 300 - w / 2, cy: 70 - r * 1.5, fill: "#FFFFFF", stroke: "#FFFFFF" },
    { cx: 300, cy: 70 + r * 3, fill: VERT_CLAIR },
  ];
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <g stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 4" fill="none">
        <path d="M 160 170 C 200 170 210 120 250 110" />
        <path d="M 160 40 C 200 40 220 60 255 66" />
      </g>
      {cellules.map((c, i) => (
        <polygon key={i} points={hex(c.cx, c.cy)} fill={c.fill} stroke={c.stroke ?? "none"} strokeWidth="1.5" />
      ))}
      {/* Chevrons API sur la cellule verte centrale */}
      <g transform="translate(300 70)" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M -6 -8 L -13 0 L -6 8" />
        <path d="M 6 -8 L 13 0 L 6 8" />
      </g>
      {/* Connecteurs externes */}
      <circle cx="160" cy="170" r="6" fill="none" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="160" cy="40" r="6" fill="none" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
}

// 08 — Migration & Partenaires : dossiers d'un ancien logiciel transférés
// vers Cabinet 360, pièces reversées au cabinet partenaire.
function IllustrationMigration() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMaxYMin slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      {/* Ancien logiciel : classeurs en pointillés */}
      <g transform="translate(168 70)" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="4 4">
        <rect width="58" height="74" rx="5" />
        <rect x="10" y="-10" width="58" height="74" rx="5" strokeOpacity="0.3" />
      </g>
      <g transform="translate(168 70)" fill="#FFFFFF" fillOpacity="0.45">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="10" y={14 + i * 13} width={i % 2 ? 26 : 38} height="4" rx="2" />
        ))}
      </g>
      {/* Flèche de transfert */}
      <path d="M 236 92 C 262 52 300 52 318 80" fill="none" stroke={AMBRE_CLAIR} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M 308 78 L 319 82 L 322 70" fill="none" stroke={AMBRE_CLAIR} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Cabinet 360 : dossier plein, validé */}
      <g transform="translate(300 92)">
        <rect width="70" height="84" rx="7" fill="#FFFFFF" />
        <rect x="10" y="12" width="34" height="6" rx="3" fill={VERT} />
        {[0, 1, 2].map((i) => (
          <rect key={i} x="10" y={28 + i * 12} width={i === 1 ? 36 : 50} height="4" rx="2" fill="#D6D3D1" />
        ))}
        <circle cx="58" cy="72" r="16" fill={VERT} stroke="#FFFFFF" strokeWidth="3" />
        <path d="M 51 72 L 56 77 L 65 67" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* Pièces reversées au cabinet */}
      <g>
        <ellipse cx="214" cy="190" rx="20" ry="7" fill="#FDE68A" />
        <ellipse cx="214" cy="182" rx="20" ry="7" fill={AMBRE_CLAIR} />
        <ellipse cx="214" cy="174" rx="20" ry="7" fill="#FDE68A" stroke={AMBRE} strokeOpacity="0.4" />
      </g>
    </svg>
  );
}

/* ─── Contenu ───────────────────────────────────────────────────────────── */

const MODULES: Module[] = [
  {
    num: "01",
    title: "Pilotage & Cabinet",
    summary:
      "Le hub du cabinet : clients, missions, temps et honoraires, encours non facturé et budgets, réponse aux appels d'offres, messagerie d'équipe et visioconférence.",
    screens: ["CRM 360°", "Encours & budgets", "Appels d'offres", "Messagerie & visio"],
    href: "/bi",
    cta: "Ouvrir le hub",
    base: "#006B3F",
    accent: "#F59E0B",
    Illustration: IllustrationPilotage,
  },
  {
    num: "02",
    title: "Expertise & Production",
    summary:
      "Production et révision, clôture, liasse fiscale, états financiers SYSCOHADA, comptabilité analytique, sentinelle fiscale et paie.",
    screens: ["Production & Révision", "Comptabilité analytique", "Sentinelle fiscale"],
    href: "/comptabilite/production",
    cta: "Ouvrir la production",
    base: "#1E3A5F",
    accent: "#F59E0B",
    Illustration: IllustrationExpertise,
  },
  {
    num: "03",
    title: "Audit & Conformité",
    summary:
      "Mandats de commissariat aux comptes et sociétés tenues d'en nommer un, seuils et échantillonnage, inventaires physiques sur mobile, KYC / LCB-FT.",
    screens: ["Commissariat aux comptes", "Inventaires physiques", "KYC & LCB-FT"],
    href: "/audit",
    cta: "Ouvrir l'audit",
    base: "#7F1D1D",
    accent: "#FCD34D",
    Illustration: IllustrationAudit,
  },
  {
    num: "04",
    title: "Stratégie & Conseil",
    summary:
      "Business plan, valorisation & M&A, radar fiscal et détecteur d'opportunités de missions tiré des données que le cabinet tient déjà.",
    screens: ["Business Plan", "Opportunités de missions", "Valorisation & M&A"],
    href: "/strategy/business-plan",
    cta: "Ouvrir le conseil",
    base: "#0F5257",
    accent: "#F59E0B",
    Illustration: IllustrationStrategie,
  },
  {
    num: "05",
    title: "TPE, Douanes & Fintech",
    summary:
      "Relevés Wave / Orange Money transformés en écritures, lecture IA des reçus, pièces manquantes réclamées par WhatsApp, simulateur douanier et dossiers de crédit.",
    screens: ["Relevés Wave / OM", "Pièces à réclamer", "Dossier crédit"],
    href: "/comptabilite/tpe-dashboard",
    cta: "Ouvrir l'espace TPE",
    base: "#9A4A0B",
    accent: "#FDE68A",
    Illustration: IllustrationTpe,
  },
  {
    num: "06",
    title: "Nexus Intelligence",
    summary:
      "Assistant IA expert, commande vocale Nexus-Go et bibliothèque OHADA pour interroger textes et dossiers.",
    screens: ["Assistant IA", "Nexus-Go", "Bibliothèque OHADA"],
    href: "/assistant",
    cta: "Ouvrir l'assistant",
    base: "#18181B",
    accent: "#F59E0B",
    Illustration: IllustrationNexus,
  },
  {
    num: "07",
    title: "Plateforme & Écosystème",
    summary:
      "Portails clients adaptés à la TPE, à la PME ou à la grande entreprise, échanges et visio avec le cabinet, onboarding, API et connexion MCP.",
    screens: ["Portails clients", "Onboarding", "Developer Hub"],
    href: "/onboarding",
    cta: "Ouvrir la plateforme",
    base: "#3B2F63",
    accent: "#F59E0B",
    Illustration: IllustrationPlateforme,
  },
  {
    num: "08",
    title: "Migration & Partenaires",
    summary:
      "Reprise des dossiers tenus sous azô, Sage, Odoo ou Excel sans ressaisie, tarifs de lancement et programme qui reverse 20 % des abonnements PME au cabinet.",
    screens: ["Migration", "Tarifs", "Programme partenaire"],
    href: "/comptabilite/migration",
    cta: "Migrer un dossier",
    base: "#55601A",
    accent: "#FDE68A",
    Illustration: IllustrationMigration,
  },
];

/* ─── Section ───────────────────────────────────────────────────────────── */

export function ModulesShowcase() {
  return (
    <section
      id="modules"
      aria-labelledby="modules-titre"
      className="px-5 sm:px-8 py-12 bg-white border-t border-stone-200 scroll-mt-20"
    >
      <div className="max-w-5xl mx-auto">
        <div className="max-w-2xl mb-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">
            Les grands modules
          </p>
          <h2 id="modules-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">
            Huit modules, un seul espace de travail
          </h2>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            Chaque module regroupe les écrans d&apos;un même métier du cabinet. Ouvrez-en un pour y accéder directement.
          </p>
        </div>

        {/* 8 boîtes de même taille : 2 lignes de 4 sur grand écran, 2 par ligne
            sur tablette, 1 par ligne sur mobile. */}
        <div className="flex flex-wrap justify-center gap-4">
          {MODULES.map((m) => {
            const { Illustration } = m;
            return (
              <Link
                key={m.num}
                href={m.href}
                className="group relative isolate flex flex-col justify-end w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(25%-0.75rem)] min-h-[340px] overflow-hidden rounded-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#006B3F] focus-visible:ring-offset-2"
                style={{ backgroundColor: m.base }}
              >
                {/* Bandeau illustré en haut de la boîte, fondu vers la couleur de fond :
                    le texte reste toujours sur un aplat, quelle que soit la largeur. */}
                <div className="absolute inset-x-0 top-0 h-[170px] -z-10 overflow-hidden" aria-hidden="true">
                  <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.04] origin-top-right">
                    <Illustration />
                  </div>
                  <div
                    className="absolute inset-x-0 bottom-0 h-16"
                    style={{ background: `linear-gradient(to top, ${m.base}, ${m.base}00)` }}
                  />
                </div>

                <div className="relative p-5 pt-[150px]">
                  <span
                    className="text-[11px] font-mono font-semibold tracking-wider"
                    style={{ color: m.accent }}
                  >
                    {m.num}
                  </span>
                  <h3
                    className="mt-0.5 text-lg font-bold tracking-tight text-[#FFFFFF]"
                  >
                    {m.title}
                  </h3>
                  <p
                    className="mt-1.5 text-[13px] leading-relaxed text-[#FFFFFFD1]"
                  >
                    {m.summary}
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`Écrans du module ${m.title}`}>
                    {m.screens.map((s) => (
                      <li
                        key={s}
                        className="text-[11px] font-medium px-2 py-0.5 rounded border bg-[#FFFFFF1F] border-[#FFFFFF33] text-[#FFFFFFE6]"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                  <span
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#FFFFFF]"
                  >
                    {m.cta}
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
