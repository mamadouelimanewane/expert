// Liste d'adresses IP autorisées d'un cabinet : adresses exactes (IPv4/IPv6)
// ou plages IPv4 en notation CIDR (ex. 196.207.0.0/16).

function ipv4EnNombre(ip: string): number | null {
  const p = ip.split(".");
  if (p.length !== 4) return null;
  let n = 0;
  for (const x of p) {
    if (!/^\d{1,3}$/.test(x) || Number(x) > 255) return null;
    n = n * 256 + Number(x);
  }
  return n;
}

export function entreeIpValide(e: string): boolean {
  const v = e.trim();
  if (v.includes("/")) {
    const [base, bits] = v.split("/");
    return ipv4EnNombre(base) !== null && /^\d{1,2}$/.test(bits) && Number(bits) <= 32;
  }
  return ipv4EnNombre(v) !== null || /^[0-9a-f:]+$/i.test(v) && v.includes(":");
}

/** Liste vide = toutes les adresses autorisées. IP inconnue + liste non vide = refus. */
export function ipAutorisee(liste: string[] | null | undefined, ip: string | null | undefined): boolean {
  if (!liste?.length) return true;
  if (!ip) return false;
  const brute = ip.trim().replace(/^::ffff:/, "");
  const n = ipv4EnNombre(brute);
  return liste.some((e) => {
    const v = e.trim();
    if (!v.includes("/")) return v.toLowerCase() === brute.toLowerCase();
    const [base, bitsTxt] = v.split("/");
    const b = ipv4EnNombre(base), bits = Number(bitsTxt);
    if (n === null || b === null) return false;
    if (bits === 0) return true;
    const masque = bits === 32 ? 0xffffffff : (0xffffffff << (32 - bits)) >>> 0;
    return ((n & masque) >>> 0) === ((b & masque) >>> 0);
  });
}

export function ipDeRequete(h: { get(nom: string): string | null }): string | null {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}
