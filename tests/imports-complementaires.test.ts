import { describe, expect, it } from "vitest";
import { immobilisationsDepuisFichier, lireCsv, paieDepuisFichier } from "@/lib/compta/import-journal";
import { controleSoldes, estCAMT053, lireCAMT053 } from "@/lib/banque/releve-bancaire";

const COMPTES = { salaires: "661100", chargesSociales: "664100", organismesSociaux: "431100", impotsSalaires: "447200", personnel: "422100" };

describe("import du registre des immobilisations", () => {
  it("lit code, libellé, date, valeur, durée ou taux, mode, terrains non amortissables", () => {
    const t = lireCsv("Code;Désignation;Catégorie;Date d'acquisition;Valeur d'origine;Durée;Taux;Mode;Cumul antérieur\nV01;Camion Renault;Matériel de transport;15/03/2022;24 000 000;5;;Linéaire;13 200 000\nM02;Ordinateurs;Informatique;2024-01-10;3000000;;33,33;;0\nT03;Terrain Diamniadio;Terrain;2020-06-01;50000000;;;;\n;Ligne vide;;;;;;;\nX04;Sans date;Divers;;100;;;;");
    const r = immobilisationsDepuisFichier(t);
    if (!r.ok) throw new Error(r.raison);
    expect(r.immos.map((x) => x.code)).toEqual(["V01", "M02", "T03"]);
    expect(r.immos[0]).toMatchObject({ acquisition: "2022-03-15", valeur: 24_000_000, duree: 5, mode: "LINEAIRE", cumulAnterieur: 13_200_000 });
    expect(r.immos[1].duree).toBe(3);
    expect(r.immos[2]).toMatchObject({ mode: "NON_AMORTISSABLE", duree: null });
    expect(r.rejets.some((x) => x.includes("illisible"))).toBe(true);
  });
  it("refuse un fichier sans les colonnes indispensables", () => {
    expect(immobilisationsDepuisFichier(lireCsv("A;B\n1;2")).ok).toBe(false);
  });
});

describe("import du livre de paie", () => {
  it("centralise la paie et équilibre l'écriture", () => {
    const t = lireCsv("Matricule;Nom;Salaire brut;Cotisations salariales;Cotisations patronales;IR;Net à payer\n001;Diallo;500000;40000;90000;35000;425000\n002;Ndiaye;300000;24000;54000;12000;264000");
    const r = paieDepuisFichier(t, COMPTES);
    if (!r.ok) throw new Error(r.raison);
    expect(r.salaries).toBe(2);
    expect(r.totaux).toMatchObject({ brut: 800_000, salariales: 64_000, patronales: 144_000, impot: 47_000, net: 689_000 });
    const d = r.lignes.reduce((s, l) => s + l.debit, 0), c = r.lignes.reduce((s, l) => s + l.credit, 0);
    expect(d).toBe(944_000);
    expect(c).toBe(944_000);
    expect(r.avertissements).toEqual([]);
  });
  it("porte un écart en compte d'attente et oriente un export comptable vers l'import d'écritures", () => {
    const r = paieDepuisFichier(lireCsv("Brut;Net\n100000;90000"), COMPTES);
    if (!r.ok) throw new Error(r.raison);
    expect(r.lignes.find((l) => l.compte === "471000")!.credit).toBe(10_000);
    expect(paieDepuisFichier(lireCsv("Compte;Libellé;Débit;Crédit\n661100;Salaires;100;0"), COMPTES).ok).toBe(false);
  });
});

describe("relevé camt.053", () => {
  const xml = `<?xml version="1.0"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02"><BkToCstmrStmt><Stmt><Acct><Id><IBAN>SN012010100000000000000000</IBAN></Id><Ccy>XOF</Ccy></Acct>
  <Bal><Tp><CdOrPrtry><Cd>OPBD</Cd></CdOrPrtry></Tp><Amt Ccy="XOF">1000000</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal>
  <Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="XOF">1250000</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal>
  <Ntry><Amt Ccy="XOF">400000</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts>BOOK</Sts><BookgDt><Dt>2026-12-03</Dt></BookgDt><AcctSvcrRef>REF1</AcctSvcrRef><NtryDtls><TxDtls><RltdPties><Dbtr><Nm>Client A</Nm></Dbtr></RltdPties><RmtInf><Ustrd>Facture F12</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>
  <Ntry><Amt Ccy="XOF">150000</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts>BOOK</Sts><BookgDt><Dt>2026-12-05</Dt></BookgDt><AddtlNtryInf>Loyer d&apos;octobre</AddtlNtryInf></Ntry>
  <Ntry><Amt Ccy="XOF">99</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts>PDNG</Sts><BookgDt><Dt>2026-12-06</Dt></BookgDt></Ntry>
  </Stmt></BkToCstmrStmt></Document>`;
  it("lit compte, soldes et mouvements comptabilisés, et contrôle les soldes", () => {
    expect(estCAMT053(xml)).toBe(true);
    const r = lireCAMT053(xml);
    expect(r.compte).toBe("SN012010100000000000000000");
    expect(r.devise).toBe("XOF");
    expect(r.lignes).toEqual([
      { date: "2026-12-03", libelle: "Facture F12 — Client A", reference: "REF1", sens: "IN", montant: 400000 },
      { date: "2026-12-05", libelle: "Loyer d'octobre", reference: "", sens: "OUT", montant: 150000 },
    ]);
    expect(controleSoldes(r)).toEqual({ ok: true, ecart: 0 });
  });
});
