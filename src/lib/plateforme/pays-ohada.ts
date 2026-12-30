// Les 17 États parties au traité OHADA, avec leur zone monétaire (module léger, utilisable côté navigateur).
export const PAYS_OHADA = [
  { code: "BJ", nom: "Bénin", zone: "UEMOA" }, { code: "BF", nom: "Burkina Faso", zone: "UEMOA" }, { code: "CI", nom: "Côte d'Ivoire", zone: "UEMOA" },
  { code: "GW", nom: "Guinée-Bissau", zone: "UEMOA" }, { code: "ML", nom: "Mali", zone: "UEMOA" }, { code: "NE", nom: "Niger", zone: "UEMOA" },
  { code: "SN", nom: "Sénégal", zone: "UEMOA" }, { code: "TG", nom: "Togo", zone: "UEMOA" },
  { code: "CM", nom: "Cameroun", zone: "CEMAC" }, { code: "CF", nom: "Centrafrique", zone: "CEMAC" }, { code: "CG", nom: "Congo", zone: "CEMAC" },
  { code: "GA", nom: "Gabon", zone: "CEMAC" }, { code: "GQ", nom: "Guinée équatoriale", zone: "CEMAC" }, { code: "TD", nom: "Tchad", zone: "CEMAC" },
  { code: "GN", nom: "Guinée", zone: "Autre" }, { code: "CD", nom: "République démocratique du Congo", zone: "Autre" }, { code: "KM", nom: "Comores", zone: "Autre" },
] as const;
