// Dossier de préparation à un contrôle qualité de l'Ordre : ce qu'un contrôleur demande habituellement, rassemblé à
// partir des données du cabinet, avec les manques. Il ne remplace ni le questionnaire officiel de l'Ordre du pays,
// ni le jugement du cabinet.

export type Point = { theme: string; libelle: string; valeur: string; statut: "OK" | "A_COMPLETER" | "SANS_OBJET"; lien: string };

export type Donnees = {
  annee: number;
  collaborateurs: { id: string; nom: string; role: string }[];
  heuresFormation: Record<string, number>;
  declarationsSignees: Set<string>;
  clientsActifs: number;
  clientsSansKyc: number;
  lettresSignees: number;
  clientsAvecLettre: number;
  mandats: number;
  mandatsAvecDossier: number;
  dossiersCacClos: number;
  isqmEvaluation: boolean;
  isqmComposantes: number;
};

export function pointsInspection(d: Donnees): Point[] {
  const staff = d.collaborateurs.filter((c) => c.role !== "CLIENT");
  const sansDecl = staff.filter((c) => !d.declarationsSignees.has(c.id));
  const sansFormation = staff.filter((c) => !(d.heuresFormation[c.id] > 0));
  const totalHeures = Object.values(d.heuresFormation).reduce((s, h) => s + h, 0);
  const p: Point[] = [
    { theme: "Organisation", libelle: "Effectif du cabinet", valeur: `${staff.length} personne(s) : ${["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"].map((r) => `${staff.filter((c) => c.role === r).length} ${({ ADMIN: "administrateur(s)", EXPERT: "expert(s)", COLLABORATOR: "collaborateur(s)", ASSISTANT: "assistant(s)" } as Record<string, string>)[r]}`).join(", ")}`, statut: staff.length ? "OK" : "A_COMPLETER", lien: "/settings/admin" },
    { theme: "Indépendance", libelle: `Déclarations d'indépendance ${d.annee}`, valeur: sansDecl.length ? `${staff.length - sansDecl.length} / ${staff.length} signées ; manquent : ${sansDecl.map((c) => c.nom).join(", ")}` : `${staff.length} / ${staff.length} signées`, statut: sansDecl.length ? "A_COMPLETER" : "OK", lien: "/cac/independance" },
    { theme: "Formation continue", libelle: `Heures de formation ${d.annee} (académie du cabinet)`, valeur: `${totalHeures} h au total${sansFormation.length ? ` ; sans formation enregistrée : ${sansFormation.map((c) => c.nom).join(", ")}` : ""}. Les formations suivies hors de Cabinet 360 sont à joindre.`, statut: sansFormation.length ? "A_COMPLETER" : "OK", lien: "/training/certificates" },
    { theme: "Acceptation des clients", libelle: "Vigilance anti-blanchiment (connaissance du client)", valeur: d.clientsSansKyc ? `${d.clientsSansKyc} dossier(s) actif(s) sur ${d.clientsActifs} sans vigilance documentée` : `${d.clientsActifs} dossier(s) actif(s), tous documentés`, statut: d.clientsSansKyc ? "A_COMPLETER" : "OK", lien: "/compliance/kyc-screening" },
    { theme: "Acceptation des clients", libelle: "Lettres de mission signées", valeur: `${d.lettresSignees} lettre(s) signée(s) ; ${d.clientsActifs - d.clientsAvecLettre} dossier(s) actif(s) sans lettre signée`, statut: d.clientsAvecLettre >= d.clientsActifs ? "OK" : "A_COMPLETER", lien: "/lettres-mission" },
    { theme: "Commissariat aux comptes", libelle: "Mandats et dossiers annuels", valeur: d.mandats ? `${d.mandats} mandat(s) actif(s) ; ${d.mandatsAvecDossier} avec dossier annuel ${d.annee}, dont ${d.dossiersCacClos} terminé(s)` : "Aucun mandat de commissariat enregistré", statut: !d.mandats ? "SANS_OBJET" : d.mandatsAvecDossier >= d.mandats ? "OK" : "A_COMPLETER", lien: "/cac/dossiers" },
    { theme: "Gestion de la qualité", libelle: `Système ISQM 1 — ${d.annee}`, valeur: `${d.isqmComposantes} / 8 composantes documentées ; évaluation annuelle ${d.isqmEvaluation ? "faite" : "à faire"}`, statut: d.isqmComposantes >= 8 && d.isqmEvaluation ? "OK" : "A_COMPLETER", lien: "/cac/qualite" },
  ];
  return p;
}

const cel = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export function pointsCSV(annee: number, cabinet: string, p: Point[]) {
  const lignes = [[`# Préparation au contrôle qualité — ${cabinet} — ${annee}`], ["# Document de travail, non officiel : à rapprocher du questionnaire de l'Ordre"], ["theme", "point", "constat", "statut"], ...p.map((x) => [x.theme, x.libelle, x.valeur, x.statut === "OK" ? "documenté" : x.statut === "SANS_OBJET" ? "sans objet" : "à compléter"])];
  return "\uFEFF" + lignes.map((r) => r.map(cel).join(";")).join("\r\n");
}
