/**
 * Validateur Bloquant Pré-Dépôt DGI & Générateur XML EDI SYSCOHADA.
 * Couvre les contrôles critiques exigés par :
 *  - e-Tax (DGID Sénégal)
 *  - e-Impôts (DGI Côte d'Ivoire)
 *  - e-Services (DGI Bénin)
 *  - Télé-déclaration DGI Cameroun
 */

export type PaysDGI = "SN" | "CI" | "BJ" | "CM";

export interface AgregationLiasseEDI {
    pays: PaysDGI;
    raisonSociale: string;
    identifiantFiscal: string; // NINEA / NCC / IFU / NIU
    exercice: number;
    totalActifNet: number;
    totalPassifNet: number;
    resultatNetBilan: number;
    resultatNetCdR: number;
    chiffreAffairesHT: number;
    tvaCollectee: number;
    tvaDeclareeAnnee: number;
    tresorerieClotureBilan: number;
    tresorerieClotureTFT: number;
    immobilisationsBrutes: number;
    amortissementsCumules: number;
    capitalSocial: number;
    capitauxPropres: number;
}

export interface RegleControleEDI {
    code: string;
    titre: string;
    categorie: "BLOQUANT_DGI" | "VIGILANCE_FISCALE";
    statut: "VALIDE" | "BLOQUE" | "ALERTE";
    ecart: number;
    message: string;
    referenceNormative: string;
}

export function validerLiassePourEDI(data: AgregationLiasseEDI): {
    controles: RegleControleEDI[];
    nbBloquants: number;
    nbAlertes: number;
    estEligibleDepot: boolean;
} {
    const controles: RegleControleEDI[] = [];

    // 1. Équilibre fondamental Bilan : Actif = Passif
    const ecartBilan = Math.abs(data.totalActifNet - data.totalPassifNet);
    controles.push({
        code: "DGI-01",
        titre: "Équilibre Actif / Passif du Bilan",
        categorie: "BLOQUANT_DGI",
        statut: ecartBilan === 0 ? "VALIDE" : "BLOQUE",
        ecart: ecartBilan,
        message:
            ecartBilan === 0
                ? "Actif net strictement égal au Passif total."
                : `Déséquilibre de ${ecartBilan.toLocaleString("fr-FR")} F CFA entre Actif et Passif.`,
        referenceNormative: "AUDCIF Art. 29 · Bilan Système Normal",
    });

    // 2. Concordance Résultat Net (Bilan vs Compte de Résultat)
    const ecartResultat = Math.abs(data.resultatNetBilan - data.resultatNetCdR);
    controles.push({
        code: "DGI-02",
        titre: "Concordance Résultat Net (Bilan ⇄ Compte de Résultat)",
        categorie: "BLOQUANT_DGI",
        statut: ecartResultat === 0 ? "VALIDE" : "BLOQUE",
        ecart: ecartResultat,
        message:
            ecartResultat === 0
                ? "Le résultat net figurant aux capitaux propres concorde avec le Compte de Résultat."
                : `Écart de ${ecartResultat.toLocaleString("fr-FR")} F CFA entre le résultat au Bilan et le CdR.`,
        referenceNormative: "SYSCOHADA · Tableau de correspondance",
    });

    // 3. Concordance Trésorerie TFT vs Bilan
    const ecartTFT = Math.abs(data.tresorerieClotureBilan - data.tresorerieClotureTFT);
    controles.push({
        code: "DGI-03",
        titre: "Bouclage Trésorerie de Clôture (TFT ⇄ Bilan)",
        categorie: "BLOQUANT_DGI",
        statut: ecartTFT === 0 ? "VALIDE" : "BLOQUE",
        ecart: ecartTFT,
        message:
            ecartTFT === 0
                ? "La trésorerie nette finale du TFT correspond exactement au Bilan."
                : `Écart de ${ecartTFT.toLocaleString("fr-FR")} F CFA sur la trésorerie finale du TFT.`,
        referenceNormative: "AUDCIF · Tableau des Flux de Trésorerie",
    });

    // 4. Cohérence Immobilisations Brutes vs Amortissements
    const amortExcessif = Math.max(0, data.amortissementsCumules - data.immobilisationsBrutes);
    controles.push({
        code: "DGI-04",
        titre: "Plafond des Amortissements (Note 3C)",
        categorie: "BLOQUANT_DGI",
        statut: amortExcessif === 0 ? "VALIDE" : "BLOQUE",
        ecart: amortExcessif,
        message:
            amortExcessif === 0
                ? "Les amortissements cumulés restent inférieurs ou égaux aux valeurs brutes."
                : `Anomalie bloquante : amortissements supérieurs aux immobilisations brutes de ${amortExcessif.toLocaleString("fr-FR")} F CFA.`,
        referenceNormative: "Note 3A / 3C SYSCOHADA Révisé",
    });

    // 5. Identifiant fiscal national obligatoire
    const idOk = data.identifiantFiscal.trim().length >= 6;
    controles.push({
        code: "DGI-05",
        titre: "Validité Identifiant Fiscal (NINEA / NCC / IFU)",
        categorie: "BLOQUANT_DGI",
        statut: idOk ? "VALIDE" : "BLOQUE",
        ecart: idOk ? 0 : 1,
        message: idOk
            ? `Identifiant fiscal ${data.identifiantFiscal} formaté pour le portail ${data.pays}.`
            : "Identifiant fiscal absent ou trop court : rejet immédiat au téléversement EDI.",
        referenceNormative: `Portail DGI ${data.pays}`,
    });

    // 6. Cadrage TVA déclarée vs TVA comptabilisée (Alerte fiscale)
    const ecartTVA = Math.abs(data.tvaCollectee - data.tvaDeclareeAnnee);
    controles.push({
        code: "FISC-06",
        titre: "Cadrage Annuel TVA Collectée vs Déclarations Mensuelles",
        categorie: "VIGILANCE_FISCALE",
        statut: ecartTVA <= 5000 ? "VALIDE" : "ALERTE",
        ecart: ecartTVA,
        message:
            ecartTVA <= 5000
                ? "TVA comptabilisée conforme aux déclarations mensuelles déposées."
                : `Écart de ${ecartTVA.toLocaleString("fr-FR")} F CFA susceptible de déclencher un contrôle sur pièces.`,
        referenceNormative: "Directive TVA UEMOA / CGI",
    });

    // 7. Seuil Art. 664 AUSCGIE : Capitaux propres < 50% du capital social
    const perteMoitie = data.capitauxPropres < data.capitalSocial * 0.5;
    controles.push({
        code: "JUR-07",
        titre: "Seuil des Capitaux Propres (Art. 664 AUSCGIE)",
        categorie: "VIGILANCE_FISCALE",
        statut: !perteMoitie ? "VALIDE" : "ALERTE",
        ecart: perteMoitie ? Math.round(data.capitalSocial * 0.5 - data.capitauxPropres) : 0,
        message: !perteMoitie
            ? "Capitaux propres supérieurs à la moitié du capital social."
            : "Alerte juridique : capitaux propres inférieurs à 50% du capital (AGE requise dans les 4 mois).",
        referenceNormative: "Art. 664 & 371 AUSCGIE OHADA",
    });

    const nbBloquants = controles.filter((c) => c.statut === "BLOQUE").length;
    const nbAlertes = controles.filter((c) => c.statut === "ALERTE").length;

    return {
        controles,
        nbBloquants,
        nbAlertes,
        estEligibleDepot: nbBloquants === 0,
    };
}

export function genererXmlEdiLiasse(data: AgregationLiasseEDI): string {
    const portail =
        data.pays === "SN"
            ? "ETAX-DGID-SENEGAL"
            : data.pays === "CI"
            ? "EIMPOTS-DGI-CI"
            : data.pays === "BJ"
            ? "ESERVICES-DGI-BENIN"
            : "TELESERVICES-DGI-CAMEROUN";

    const esc = (s: string) =>
        s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    return `<?xml version="1.0" encoding="UTF-8"?>
<LiasseSYSCOHADA version="2026.1" portail="${portail}" pays="${data.pays}">
  <Identification>
    <RaisonSociale>${esc(data.raisonSociale)}</RaisonSociale>
    <IdentifiantFiscal>${esc(data.identifiantFiscal)}</IdentifiantFiscal>
    <Exercice>${data.exercice}</Exercice>
    <Devise>${data.pays === "CM" ? "XAF" : "XOF"}</Devise>
    <Referentiel>SYSCOHADA_REVISE_SN</Referentiel>
  </Identification>
  <Bilan>
    <TotalActifNet>${Math.round(data.totalActifNet)}</TotalActifNet>
    <TotalPassifNet>${Math.round(data.totalPassifNet)}</TotalPassifNet>
    <ImmobilisationsBrutes>${Math.round(data.immobilisationsBrutes)}</ImmobilisationsBrutes>
    <AmortissementsCumules>${Math.round(data.amortissementsCumules)}</AmortissementsCumules>
    <CapitalSocial>${Math.round(data.capitalSocial)}</CapitalSocial>
    <CapitauxPropres>${Math.round(data.capitauxPropres)}</CapitauxPropres>
    <ResultatNetBilan>${Math.round(data.resultatNetBilan)}</ResultatNetBilan>
    <TresorerieCloture>${Math.round(data.tresorerieClotureBilan)}</TresorerieCloture>
  </Bilan>
  <CompteResultat>
    <ChiffreAffairesHT>${Math.round(data.chiffreAffairesHT)}</ChiffreAffairesHT>
    <ResultatNetExercice>${Math.round(data.resultatNetCdR)}</ResultatNetExercice>
  </CompteResultat>
  <TableauFluxTresorerie>
    <TresorerieFinale>${Math.round(data.tresorerieClotureTFT)}</TresorerieFinale>
  </TableauFluxTresorerie>
  <CadrageTVA>
    <TVACollecteeComptabilite>${Math.round(data.tvaCollectee)}</TVACollecteeComptabilite>
    <TVADeclareePortail>${Math.round(data.tvaDeclareeAnnee)}</TVADeclareePortail>
  </CadrageTVA>
</LiasseSYSCOHADA>`;
}
