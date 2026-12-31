import { routesCollection } from "@/lib/serveur/documents-client";
import { revuePackCreation, revuePackMaj } from "@/lib/secteurs/packs";

const r = routesCollection({ modele: "revuePackSectoriel", creation: revuePackCreation, modification: revuePackMaj, avecCreateur: true, filtre: (u) => (u.get("pack") ? { pack: u.get("pack") } : {}) });
export const GET = r.GET;
export const POST = r.POST;
