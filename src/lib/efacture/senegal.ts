import { createHash } from "node:crypto";

// ─────────────────────────────────────────────────────────────────────────────
// Facture électronique — Sénégal.
//
// La loi de finances 2025 (art. 447 CGI) pose le principe de la facture
// électronique ; le format et la plateforme de transmission de la DGID dépendent
// d'un arrêté d'application. En attendant, on produit une facture structurée
// au format UBL 2.1 (norme internationale, base de la plupart des plateformes
// d'Afrique de l'Ouest), avec contrôle des mentions obligatoires et empreinte
// SHA-256. La transmission passe par un adaptateur configurable : tant
// qu'aucune adresse officielle n'est configurée, rien n'est transmis.
// ─────────────────────────────────────────────────────────────────────────────

export type Partie = { nom: string; ninea?: string | null; rccm?: string | null; adresse?: string | null; ville?: string | null; pays: string; email?: string | null; telephone?: string | null; assujettiTva?: boolean };
export type LigneEfacture = { designation: string; quantite: number; prixUnitaireHT: number };
export type FactureEfacture = {
  numero: string; dateEmission: string; dateEcheance?: string | null; devise?: string;
  emetteur: Partie; client: Partie; lignes: LigneEfacture[]; tauxTva: number; notes?: string | null;
  type?: "FACTURE" | "AVOIR"; factureOrigine?: string | null;
};

export type Verification = { conforme: boolean; erreurs: string[]; avertissements: string[] };

const NINEA = /^\d{7,9}[A-Z0-9]{0,4}$/i;
const arrondi = (n: number) => Math.round(n);

export function totaux(f: Pick<FactureEfacture, "lignes" | "tauxTva">) {
  const ht = arrondi(f.lignes.reduce((s, l) => s + l.quantite * l.prixUnitaireHT, 0));
  const tva = arrondi((ht * f.tauxTva) / 100);
  return { ht, tva, ttc: ht + tva };
}

/** Mentions obligatoires d'une facture (CGI Sénégal, art. 447 et usages DGID). */
export function verifierMentions(f: FactureEfacture): Verification {
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  if (!f.numero?.trim()) erreurs.push("Numéro de facture absent.");
  if (!/^\d{4}-\d{2}-\d{2}/.test(f.dateEmission)) erreurs.push("Date d'émission absente ou invalide.");
  if (!f.emetteur.nom?.trim()) erreurs.push("Raison sociale de l'émetteur absente.");
  if (!f.emetteur.ninea?.trim()) erreurs.push("NINEA de l'émetteur absent.");
  else if (!NINEA.test(f.emetteur.ninea.replace(/\s/g, ""))) avertissements.push("Le NINEA de l'émetteur ne semble pas au bon format.");
  if (!f.emetteur.rccm?.trim()) avertissements.push("RCCM de l'émetteur absent.");
  if (!f.emetteur.adresse?.trim()) erreurs.push("Adresse de l'émetteur absente.");
  if (!f.client.nom?.trim()) erreurs.push("Nom du client absent.");
  if (f.client.assujettiTva && !f.client.ninea?.trim()) erreurs.push("NINEA du client assujetti absent.");
  if (!f.client.adresse?.trim()) avertissements.push("Adresse du client absente.");
  if (!f.lignes.length) erreurs.push("Aucune ligne de facture.");
  f.lignes.forEach((l, i) => {
    if (!l.designation?.trim()) erreurs.push(`Ligne ${i + 1} : désignation absente.`);
    if (!(l.quantite > 0)) erreurs.push(`Ligne ${i + 1} : quantité invalide.`);
    if (!(l.prixUnitaireHT >= 0)) erreurs.push(`Ligne ${i + 1} : prix unitaire invalide.`);
  });
  if (![0, 10, 18].includes(f.tauxTva)) avertissements.push(`Taux de TVA ${f.tauxTva} % inhabituel au Sénégal (18 % ; 10 % hébergement-restauration ; 0 % exonéré).`);
  if (f.tauxTva === 0 && !f.notes?.trim()) avertissements.push("Facture sans TVA : indiquez le motif d'exonération dans les notes.");
  if (f.type === "AVOIR" && !f.factureOrigine) erreurs.push("Un avoir doit citer la facture d'origine.");
  return { conforme: erreurs.length === 0, erreurs, avertissements };
}

const x = (s: string | number | null | undefined) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function partieUbl(balise: string, p: Partie) {
  return `  <cac:${balise}>
    <cac:Party>
      ${p.ninea ? `<cbc:EndpointID schemeID="SN:NINEA">${x(p.ninea)}</cbc:EndpointID>` : ""}
      <cac:PartyName><cbc:Name>${x(p.nom)}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${x(p.adresse)}</cbc:StreetName>
        <cbc:CityName>${x(p.ville)}</cbc:CityName>
        <cac:Country><cbc:IdentificationCode>${x(p.pays || "SN")}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      ${p.ninea ? `<cac:PartyTaxScheme><cbc:CompanyID>${x(p.ninea)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>TVA</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ""}
      <cac:PartyLegalEntity><cbc:RegistrationName>${x(p.nom)}</cbc:RegistrationName>${p.rccm ? `<cbc:CompanyID schemeID="RCCM">${x(p.rccm)}</cbc:CompanyID>` : ""}</cac:PartyLegalEntity>
      ${p.email || p.telephone ? `<cac:Contact>${p.telephone ? `<cbc:Telephone>${x(p.telephone)}</cbc:Telephone>` : ""}${p.email ? `<cbc:ElectronicMail>${x(p.email)}</cbc:ElectronicMail>` : ""}</cac:Contact>` : ""}
    </cac:Party>
  </cac:${balise}>`;
}

/** Facture au format UBL 2.1 (Invoice ou CreditNote). */
export function versUbl(f: FactureEfacture): string {
  const t = totaux(f);
  const devise = f.devise ?? "XOF";
  const avoir = f.type === "AVOIR";
  const racine = avoir ? "CreditNote" : "Invoice";
  const ligneTag = avoir ? "CreditNoteLine" : "InvoiceLine";
  const qteTag = avoir ? "CreditedQuantity" : "InvoicedQuantity";
  const lignes = f.lignes.map((l, i) => `  <cac:${ligneTag}>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:${qteTag} unitCode="C62">${l.quantite}</cbc:${qteTag}>
    <cbc:LineExtensionAmount currencyID="${devise}">${arrondi(l.quantite * l.prixUnitaireHT)}</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>${x(l.designation)}</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>${f.tauxTva > 0 ? "S" : "E"}</cbc:ID><cbc:Percent>${f.tauxTva}</cbc:Percent><cac:TaxScheme><cbc:ID>TVA</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="${devise}">${l.prixUnitaireHT}</cbc:PriceAmount></cac:Price>
  </cac:${ligneTag}>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<${racine} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${racine}-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>cabinet360:sn:efacture:1.0</cbc:CustomizationID>
  <cbc:ID>${x(f.numero)}</cbc:ID>
  <cbc:IssueDate>${f.dateEmission.slice(0, 10)}</cbc:IssueDate>
  ${f.dateEcheance && !avoir ? `<cbc:DueDate>${f.dateEcheance.slice(0, 10)}</cbc:DueDate>` : ""}
  ${avoir ? "" : "<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>"}
  ${f.notes ? `<cbc:Note>${x(f.notes)}</cbc:Note>` : ""}
  <cbc:DocumentCurrencyCode>${devise}</cbc:DocumentCurrencyCode>
  ${avoir && f.factureOrigine ? `<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${x(f.factureOrigine)}</cbc:ID></cac:InvoiceDocumentReference></cac:BillingReference>` : ""}
${partieUbl("AccountingSupplierParty", f.emetteur)}
${partieUbl("AccountingCustomerParty", f.client)}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${devise}">${t.tva}</cbc:TaxAmount>
    <cac:TaxSubtotal><cbc:TaxableAmount currencyID="${devise}">${t.ht}</cbc:TaxableAmount><cbc:TaxAmount currencyID="${devise}">${t.tva}</cbc:TaxAmount><cac:TaxCategory><cbc:ID>${f.tauxTva > 0 ? "S" : "E"}</cbc:ID><cbc:Percent>${f.tauxTva}</cbc:Percent><cac:TaxScheme><cbc:ID>TVA</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${devise}">${t.ht}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${devise}">${t.ht}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${devise}">${t.ttc}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${devise}">${t.ttc}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${lignes}
</${racine}>
`.replace(/\n\s*\n/g, "\n");
}

export function empreinte(contenu: string) {
  return createHash("sha256").update(contenu, "utf8").digest("hex");
}

/** Lecture d'une facture UBL reçue d'un fournisseur (réception). */
export function lireUbl(xml: string) {
  const val = (re: RegExp, s = xml) => (s.match(re)?.[1] ?? "").trim().replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
  const bloc = (nom: string) => xml.match(new RegExp(`<cac:${nom}>([\\s\\S]*?)</cac:${nom}>`))?.[1] ?? "";
  const fournisseur = bloc("AccountingSupplierParty");
  const client = bloc("AccountingCustomerParty");
  const numero = val(/<cbc:ID>([^<]*)<\/cbc:ID>/);
  const date = val(/<cbc:IssueDate>([^<]*)<\/cbc:IssueDate>/);
  const ht = Number(val(/<cbc:TaxExclusiveAmount[^>]*>([^<]*)</)) || Number(val(/<cbc:LineExtensionAmount[^>]*>([^<]*)</)) || 0;
  const ttc = Number(val(/<cbc:PayableAmount[^>]*>([^<]*)</)) || Number(val(/<cbc:TaxInclusiveAmount[^>]*>([^<]*)</)) || 0;
  const tva = Number(val(/<cac:TaxTotal>\s*<cbc:TaxAmount[^>]*>([^<]*)</)) || Math.max(0, ttc - ht);
  if (!numero || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !(ttc > 0)) return null;
  return {
    avoir: /<CreditNote[\s>]/.test(xml),
    numero, date, ht, tva, ttc,
    devise: val(/<cbc:DocumentCurrencyCode>([^<]*)</) || "XOF",
    fournisseur: { nom: val(/<cbc:Name>([^<]*)<\/cbc:Name>/, fournisseur) || val(/<cbc:RegistrationName>([^<]*)</, fournisseur), ninea: val(/<cbc:EndpointID[^>]*>([^<]*)</, fournisseur) || val(/<cbc:CompanyID>([^<]*)</, fournisseur) },
    client: { nom: val(/<cbc:Name>([^<]*)<\/cbc:Name>/, client), ninea: val(/<cbc:EndpointID[^>]*>([^<]*)</, client) },
  };
}

export type EtatTransmission = { statut: "NON_CONFIGUREE" | "TRANSMISE" | "ECHEC"; at: string; reference?: string | null; message?: string | null };

/**
 * Transmission à la plateforme de l'administration. L'adresse et le jeton sont
 * fournis par variables d'environnement (DGID_EFACTURE_URL, DGID_EFACTURE_TOKEN)
 * dès que l'arrêté et la plateforme officiels existent. Sans eux, on n'envoie rien.
 */
export async function transmettre(xml: string, hash: string): Promise<EtatTransmission> {
  const url = process.env.DGID_EFACTURE_URL;
  const at = new Date().toISOString();
  if (!url) return { statut: "NON_CONFIGUREE", at, message: "Plateforme officielle non configurée : facture prête, non transmise." };
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/xml", "X-Empreinte-SHA256": hash, ...(process.env.DGID_EFACTURE_TOKEN ? { Authorization: `Bearer ${process.env.DGID_EFACTURE_TOKEN}` } : {}) },
      body: xml,
      signal: AbortSignal.timeout(20_000),
    });
    const texte = await r.text();
    if (!r.ok) return { statut: "ECHEC", at, message: `HTTP ${r.status} : ${texte.slice(0, 300)}` };
    let reference: string | null = null;
    try { const j = JSON.parse(texte) as Record<string, unknown>; reference = String(j.reference ?? j.id ?? j.uuid ?? "") || null; } catch { reference = null; }
    return { statut: "TRANSMISE", at, reference, message: null };
  } catch (e) {
    return { statut: "ECHEC", at, message: e instanceof Error ? e.message : "Erreur réseau" };
  }
}
