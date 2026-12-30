import { routesCollection } from "@/lib/serveur/documents-client";
import { diagnosticCreation, diagnosticMaj } from "@/lib/conseil/schemas";

const r = routesCollection({ modele: "diagnosticEntreprise", creation: diagnosticCreation, modification: diagnosticMaj, avecCreateur: true, filtre: (u) => (u.get("type") ? { type: u.get("type") } : {}) });
export const GET = r.GET;
export const POST = r.POST;
