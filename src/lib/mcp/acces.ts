// Règles d'accès au serveur MCP (lecture seule).
// Une clé sans portée déclarée (anciennes clés) garde l'accès ; une clé dont les
// portées sont déclarées doit inclure « lecture ».
export function cleAutoriseeMcp(scopes: string[] | null | undefined): boolean {
  if (!scopes || scopes.length === 0) return true;
  return scopes.includes("lecture");
}
