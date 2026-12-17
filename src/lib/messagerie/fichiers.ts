// Pièces jointes de la messagerie : formats acceptés et contrôle de signature,
// pour qu'un exécutable renommé en .pdf ne passe pas.

export const TAILLE_MAX_FICHIER_MESSAGERIE = 20 * 1024 * 1024;

const PAR_EXTENSION: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  doc: "application/msword", xls: "application/vnd.ms-excel",
  csv: "text/csv", txt: "text/plain",
};

/** Type MIME retenu (d'après l'extension, la seule fiable entre navigateurs), ou null s'il n'est pas accepté. */
export function typeFichierAccepte(_mimeDeclare: string, nom: string): string | null {
  const ext = (nom.split(".").pop() ?? "").toLowerCase();
  return PAR_EXTENSION[ext] ?? null;
}

export function signatureCoherente(type: string, contenu: Buffer): boolean {
  const s = contenu.subarray(0, 12);
  const commence = (...octets: number[]) => octets.every((o, i) => s[i] === o);
  switch (type) {
    case "application/pdf": return s.subarray(0, 5).toString("ascii") === "%PDF-";
    case "image/jpeg": return commence(0xff, 0xd8, 0xff);
    case "image/png": return commence(0x89, 0x50, 0x4e, 0x47);
    case "image/webp": return s.subarray(0, 4).toString("ascii") === "RIFF" && s.subarray(8, 12).toString("ascii") === "WEBP";
    case "application/msword":
    case "application/vnd.ms-excel": return commence(0xd0, 0xcf, 0x11, 0xe0);
    case "text/csv":
    case "text/plain": return !contenu.subarray(0, 4096).includes(0);
    default: return commence(0x50, 0x4b, 0x03, 0x04); // formats Office récents : archive ZIP
  }
}
