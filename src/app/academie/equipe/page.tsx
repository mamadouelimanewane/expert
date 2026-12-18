import { EquipeAcademie } from "@/components/academie/EquipeAcademie";
import { PARCOURS } from "@/lib/academie/contenu";

export default function EquipeAcademiePage() {
  return <EquipeAcademie PARCOURS={PARCOURS.map((p) => ({ id: p.id, numero: p.numero, titre: p.titre }))} />;
}
