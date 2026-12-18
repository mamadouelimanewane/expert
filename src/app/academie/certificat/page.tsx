import { Certificat } from "@/components/academie/Certificat";
import { DUREE_TOTALE_MINUTES, PARCOURS } from "@/lib/academie/contenu";

export default function CertificatPage() {
  return <Certificat PARCOURS={PARCOURS.map((p) => ({ id: p.id, titre: p.titre }))} DUREE_TOTALE_MINUTES={DUREE_TOTALE_MINUTES} />;
}
