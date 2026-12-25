// Opérations d'agrégat Prisma : leur `_count` (et le `select` d'un count) porte sur des champs
// scalaires (`{ _all: true }`, `{ id: true }`), pas sur des relations. Le cloisonnement ne doit pas
// les réécrire en `{ select: … }`, sinon la requête est invalide (erreur 500).
export const AGREGATS = new Set(["groupBy", "aggregate", "count"]);

export function cloisonnerComptage(operation: string): boolean {
  return !AGREGATS.has(operation);
}

export function cloisonnerSelect(operation: string): boolean {
  return operation !== "count";
}
