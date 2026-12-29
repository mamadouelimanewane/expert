import { creneauxLibres } from "@/lib/secretariat/rdv";

// Lundi 4 janvier 2027 à 8 h ; délai 24 h ; une réunion le mardi de 9 h 45 à 10 h 30.
export const creneauLibresTest = () => creneauxLibres({
  plages: [{ jour: 2, debut: "09:00", fin: "12:00" }], dureeMinutes: 45, delaiMinHeures: 24, horizonJours: 3,
  occupes: [{ debut: new Date("2027-01-05T09:45:00Z"), fin: new Date("2027-01-05T10:30:00Z") }], maintenant: new Date("2027-01-04T08:00:00Z"),
});
