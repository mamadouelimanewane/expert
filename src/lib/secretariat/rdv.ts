// Prise de rendez-vous en ligne : créneaux libres à partir des plages du cabinet, des réunions déjà prévues et
// des congés validés de l'organisateur. Les heures sont en UTC, comme l'heure légale à Dakar et Abidjan.

export type Plage = { jour: number; debut: string; fin: string };
export type ObjetRdv = { cle: string; libelle: string; documents: string[] };

export const OBJETS_PAR_DEFAUT: ObjetRdv[] = [
  { cle: "BILAN", libelle: "Point sur le bilan annuel", documents: ["Relevés bancaires de l'exercice", "Inventaire des stocks", "Factures non encore transmises"] },
  { cle: "FISCAL", libelle: "Question fiscale ou courrier de l'administration", documents: ["Le courrier reçu", "Les dernières déclarations concernées"] },
  { cle: "PAIE", libelle: "Paie et social", documents: ["Contrats de travail concernés", "Éléments variables du mois"] },
  { cle: "CREDIT", libelle: "Projet de financement", documents: ["Devis ou factures pro forma", "Derniers états financiers", "Relevés bancaires des six derniers mois"] },
  { cle: "CREATION", libelle: "Création ou modification de société", documents: ["Pièces d'identité des associés", "Projet de statuts s'il existe"] },
  { cle: "AUTRE", libelle: "Autre sujet", documents: [] },
];

export const PLAGES_PAR_DEFAUT: Plage[] = [1, 2, 3, 4, 5].flatMap((jour) => [{ jour, debut: "09:00", fin: "12:30" }, { jour, debut: "15:00", fin: "17:30" }]);

const minutes = (h: string) => { const [a, b] = h.split(":").map(Number); return a * 60 + (b || 0); };
type Intervalle = { debut: Date; fin: Date };
const chevauche = (a: Intervalle, b: Intervalle) => a.debut < b.fin && b.debut < a.fin;

/** Créneaux libres entre maintenant + délai minimal et l'horizon. */
export function creneauxLibres(o: { plages: Plage[]; dureeMinutes: number; delaiMinHeures: number; horizonJours: number; occupes: Intervalle[]; maintenant: Date; max?: number }): string[] {
  const res: string[] = [];
  const debutMin = new Date(o.maintenant.getTime() + o.delaiMinHeures * 3_600_000);
  const d0 = Date.UTC(o.maintenant.getUTCFullYear(), o.maintenant.getUTCMonth(), o.maintenant.getUTCDate());
  for (let j = 0; j <= o.horizonJours && res.length < (o.max ?? 60); j++) {
    const jour = new Date(d0 + j * 86_400_000);
    for (const p of o.plages.filter((x) => x.jour === jour.getUTCDay())) {
      for (let m = minutes(p.debut); m + o.dureeMinutes <= minutes(p.fin); m += o.dureeMinutes) {
        const debut = new Date(jour.getTime() + m * 60_000);
        const fin = new Date(debut.getTime() + o.dureeMinutes * 60_000);
        if (debut < debutMin) continue;
        if (o.occupes.some((x) => chevauche({ debut, fin }, x))) continue;
        res.push(debut.toISOString());
      }
    }
  }
  return res;
}

/** Vrai si le créneau demandé figure parmi les créneaux libres (contrôle côté serveur avant réservation). */
export const creneauValide = (iso: string, libres: string[]) => libres.includes(new Date(iso).toISOString());

export function messageRappel(o: { client: string; date: string; heure: string; lieu: string; documents: string[]; cabinet: string }) {
  return [`Bonjour ${o.client},`, `Nous vous rappelons votre rendez-vous du ${o.date} à ${o.heure} (${o.lieu}).`, o.documents.length ? `Merci d'apporter : ${o.documents.join(", ")}.` : "", `${o.cabinet}`].filter(Boolean).join("\n");
}
