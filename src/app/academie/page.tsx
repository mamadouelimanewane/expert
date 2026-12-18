import { AccueilAcademie } from "@/components/academie/AccueilAcademie";
import { DUREE_TOTALE_MINUTES, NOMBRE_LECONS, PARCOURS } from "@/lib/academie/contenu";

export const metadata = { title: "Académie Cabinet 360" };

// Le catalogue ne transmet ni les leçons ni les quiz : seulement ce qu'il affiche.
export default function AcademiePage() {
  const catalogue = PARCOURS.map((p) => ({ id: p.id, numero: p.numero, titre: p.titre, couleur: p.couleur, pourQui: p.pourQui, resume: p.resume, lecons: p.lecons.length, minutes: p.lecons.reduce((s, l) => s + l.minutes, 0) }));
  return <AccueilAcademie catalogue={catalogue} nombreLecons={NOMBRE_LECONS} dureeMinutes={DUREE_TOTALE_MINUTES} />;
}
