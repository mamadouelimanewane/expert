// Libellés des états financiers SYSCOHADA révisé en anglais, portugais et espagnol (code de ligne → libellé).
// Traductions de travail du cabinet, à faire relire pour une publication officielle.
type T = [en: string, pt: string, es: string];
export const LIBELLES_ETATS: Record<string, T> = {
  AE: ["Development and prospecting costs", "Despesas de desenvolvimento e prospeção", "Gastos de desarrollo y prospección"],
  AF: ["Patents, licences, software and similar rights", "Patentes, licenças, software e direitos similares", "Patentes, licencias, programas y derechos similares"],
  AG: ["Goodwill and leasehold rights", "Fundo comercial e direito ao arrendamento", "Fondo de comercio y derecho de arrendamiento"],
  AH: ["Other intangible assets", "Outros ativos intangíveis", "Otros activos intangibles"], AI: ["INTANGIBLE ASSETS", "ATIVOS INTANGÍVEIS", "ACTIVOS INTANGIBLES"],
  AJ: ["Land", "Terrenos", "Terrenos"], AK: ["Buildings", "Edifícios", "Edificios"], AL: ["Fixtures, fittings and installations", "Arranjos, adaptações e instalações", "Acondicionamientos e instalaciones"],
  AM: ["Equipment, furniture and biological assets", "Equipamento, mobiliário e ativos biológicos", "Equipos, mobiliario y activos biológicos"], AN: ["Vehicles", "Material de transporte", "Material de transporte"],
  AP: ["PROPERTY, PLANT AND EQUIPMENT", "ATIVOS FIXOS TANGÍVEIS", "INMOVILIZADO MATERIAL"], AQ: ["Advances and prepayments on fixed assets", "Adiantamentos sobre imobilizações", "Anticipos sobre inmovilizaciones"],
  AR: ["Equity investments", "Participações financeiras", "Participaciones"], AS: ["Other financial assets", "Outros ativos financeiros", "Otros activos financieros"], AT: ["FINANCIAL ASSETS", "ATIVOS FINANCEIROS", "ACTIVOS FINANCIEROS"],
  AZ: ["TOTAL FIXED ASSETS", "TOTAL DO ATIVO IMOBILIZADO", "TOTAL ACTIVO INMOVILIZADO"], BA: ["Current assets outside ordinary activities", "Ativo circulante fora das atividades ordinárias", "Activo circulante fuera de actividades ordinarias"],
  BB: ["Inventories and work in progress", "Inventários e produtos em curso", "Existencias y productos en curso"], BH: ["Suppliers, advances paid", "Fornecedores, adiantamentos pagos", "Proveedores, anticipos pagados"],
  BI: ["Trade receivables", "Clientes e contas a receber", "Clientes y cuentas a cobrar"], BJ: ["Other receivables", "Outras contas a receber", "Otros créditos"], BK: ["TOTAL CURRENT ASSETS", "TOTAL DO ATIVO CIRCULANTE", "TOTAL ACTIVO CIRCULANTE"],
  BQ: ["Marketable securities", "Títulos de aplicação", "Valores negociables"], BR: ["Items for collection", "Valores a cobrar", "Valores a cobrar"], BS: ["Cash at bank and in hand", "Bancos, cheques postais, caixa e equivalentes", "Bancos, cheques postales, caja y equivalentes"],
  BT: ["TOTAL CASH - ASSETS", "TOTAL TESOURARIA - ATIVO", "TOTAL TESORERÍA - ACTIVO"], BU: ["Translation differences - assets", "Diferenças de conversão - ativo", "Diferencias de conversión - activo"], BZ: ["TOTAL ASSETS", "TOTAL GERAL DO ATIVO", "TOTAL GENERAL ACTIVO"],
  CA: ["Share capital", "Capital", "Capital"], CB: ["Shareholders, uncalled capital (-)", "Sócios, capital não realizado (-)", "Socios, capital no desembolsado (-)"], CD: ["Share premiums", "Prémios de emissão", "Primas de emisión"],
  CE: ["Revaluation surplus", "Excedentes de reavaliação", "Plusvalías de revalorización"], CF: ["Non-distributable reserves", "Reservas indisponíveis", "Reservas indisponibles"], CG: ["Distributable reserves", "Reservas livres", "Reservas libres"],
  CH: ["Retained earnings (+ or -)", "Resultados transitados (+ ou -)", "Remanente (+ o -)"], CJ: ["Net profit for the year (+ or -)", "Resultado líquido do exercício (+ ou -)", "Resultado neto del ejercicio (+ o -)"],
  CL: ["Investment grants", "Subsídios ao investimento", "Subvenciones de capital"], CM: ["Regulated provisions", "Provisões regulamentadas", "Provisiones reglamentadas"], CP: ["TOTAL EQUITY AND SIMILAR RESOURCES", "TOTAL DO CAPITAL PRÓPRIO E RECURSOS EQUIPARADOS", "TOTAL PATRIMONIO NETO Y RECURSOS ASIMILADOS"],
  DA: ["Borrowings and other financial debts", "Empréstimos e dívidas financeiras diversas", "Préstamos y deudas financieras diversas"], DB: ["Lease liabilities", "Dívidas de locação financeira", "Deudas por arrendamiento financiero"],
  DC: ["Provisions for risks and charges", "Provisões para riscos e encargos", "Provisiones para riesgos y gastos"], DD: ["TOTAL FINANCIAL DEBTS AND SIMILAR RESOURCES", "TOTAL DAS DÍVIDAS FINANCEIRAS E RECURSOS EQUIPARADOS", "TOTAL DEUDAS FINANCIERAS Y RECURSOS ASIMILADOS"],
  DF: ["TOTAL LONG-TERM RESOURCES", "TOTAL DOS RECURSOS ESTÁVEIS", "TOTAL RECURSOS ESTABLES"], DH: ["Current liabilities outside ordinary activities", "Passivo circulante fora das atividades ordinárias", "Pasivo circulante fuera de actividades ordinarias"],
  DI: ["Customers, advances received", "Clientes, adiantamentos recebidos", "Clientes, anticipos recibidos"], DJ: ["Trade payables", "Fornecedores de exploração", "Proveedores de explotación"], DK: ["Tax and social liabilities", "Dívidas fiscais e sociais", "Deudas fiscales y sociales"],
  DM: ["Other liabilities", "Outras dívidas", "Otras deudas"], DN: ["Short-term provisions for risks", "Provisões para riscos a curto prazo", "Provisiones para riesgos a corto plazo"], DP: ["TOTAL CURRENT LIABILITIES", "TOTAL DO PASSIVO CIRCULANTE", "TOTAL PASIVO CIRCULANTE"],
  DQ: ["Banks, discount credit", "Bancos, créditos de desconto", "Bancos, créditos de descuento"], DR: ["Banks, financial institutions and short-term credit", "Bancos, instituições financeiras e créditos de tesouraria", "Bancos, entidades financieras y créditos de tesorería"],
  DT: ["TOTAL CASH - LIABILITIES", "TOTAL TESOURARIA - PASSIVO", "TOTAL TESORERÍA - PASIVO"], DV: ["Translation differences - liabilities", "Diferenças de conversão - passivo", "Diferencias de conversión - pasivo"], DZ: ["TOTAL LIABILITIES AND EQUITY", "TOTAL GERAL DO PASSIVO", "TOTAL GENERAL PASIVO"],
  TA: ["Sales of goods", "Vendas de mercadorias", "Ventas de mercaderías"], RA: ["Purchases of goods", "Compras de mercadorias", "Compras de mercaderías"], RB: ["Change in inventories of goods", "Variação de inventários de mercadorias", "Variación de existencias de mercaderías"],
  XA: ["GROSS TRADING MARGIN", "MARGEM COMERCIAL", "MARGEN COMERCIAL"], TB: ["Sales of manufactured products", "Vendas de produtos fabricados", "Ventas de productos fabricados"], TC: ["Work and services sold", "Trabalhos e serviços vendidos", "Trabajos y servicios vendidos"],
  TD: ["Ancillary income", "Produtos acessórios", "Ingresos accesorios"], XB: ["REVENUE", "VOLUME DE NEGÓCIOS", "CIFRA DE NEGOCIOS"], TE: ["Change in finished goods inventory", "Produção armazenada (ou desarmazenagem)", "Producción almacenada (o desalmacenamiento)"],
  TF: ["Own work capitalised", "Produção imobilizada", "Producción inmovilizada"], TG: ["Operating grants", "Subsídios à exploração", "Subvenciones de explotación"], TH: ["Other income", "Outros produtos", "Otros ingresos"],
  TI: ["Transfer of operating expenses", "Transferências de encargos de exploração", "Transferencias de gastos de explotación"], RC: ["Purchases of raw materials and related supplies", "Compras de matérias-primas e fornecimentos", "Compras de materias primas y suministros"],
  RD: ["Change in raw material inventories", "Variação de inventários de matérias-primas", "Variación de existencias de materias primas"], RE: ["Other purchases", "Outras compras", "Otras compras"], RF: ["Change in other supplies inventories", "Variação de inventários de outros aprovisionamentos", "Variación de existencias de otros aprovisionamientos"],
  RG: ["Transport", "Transportes", "Transportes"], RH: ["External services", "Serviços externos", "Servicios exteriores"], RI: ["Taxes and duties", "Impostos e taxas", "Impuestos y tasas"], RJ: ["Other expenses", "Outros encargos", "Otros gastos"],
  XC: ["VALUE ADDED", "VALOR ACRESCENTADO", "VALOR AÑADIDO"], RK: ["Staff costs", "Encargos com pessoal", "Gastos de personal"], XD: ["GROSS OPERATING SURPLUS (EBITDA)", "EXCEDENTE BRUTO DE EXPLORAÇÃO", "EXCEDENTE BRUTO DE EXPLOTACIÓN"],
  TJ: ["Reversals of depreciation, provisions and impairment", "Reversões de amortizações, provisões e imparidades", "Reversiones de amortizaciones, provisiones y deterioros"], RL: ["Depreciation, provisions and impairment charges", "Dotações para amortizações, provisões e imparidades", "Dotaciones a amortizaciones, provisiones y deterioros"],
  XE: ["OPERATING PROFIT", "RESULTADO DE EXPLORAÇÃO", "RESULTADO DE EXPLOTACIÓN"], TK: ["Financial income", "Rendimentos financeiros", "Ingresos financieros"], TL: ["Reversals of financial provisions and impairment", "Reversões de provisões e imparidades financeiras", "Reversiones de provisiones y deterioros financieros"],
  TM: ["Transfer of financial expenses", "Transferências de encargos financeiros", "Transferencias de gastos financieros"], RM: ["Finance costs", "Encargos financeiros", "Gastos financieros"], RN: ["Financial provisions and impairment charges", "Dotações para provisões e imparidades financeiras", "Dotaciones a provisiones y deterioros financieros"],
  XF: ["FINANCIAL RESULT", "RESULTADO FINANCEIRO", "RESULTADO FINANCIERO"], XG: ["PROFIT FROM ORDINARY ACTIVITIES", "RESULTADO DAS ATIVIDADES ORDINÁRIAS", "RESULTADO DE LAS ACTIVIDADES ORDINARIAS"],
  TN: ["Proceeds from disposal of fixed assets", "Produtos de alienação de imobilizações", "Ingresos por enajenación de inmovilizado"], TO: ["Other non-ordinary income", "Outros produtos fora das atividades ordinárias", "Otros ingresos fuera de actividades ordinarias"],
  RO: ["Carrying amount of fixed assets disposed of", "Valor contabilístico das imobilizações alienadas", "Valor contable del inmovilizado enajenado"], RP: ["Other non-ordinary expenses", "Outros encargos fora das atividades ordinárias", "Otros gastos fuera de actividades ordinarias"],
  XH: ["NON-ORDINARY RESULT", "RESULTADO FORA DAS ATIVIDADES ORDINÁRIAS", "RESULTADO FUERA DE ACTIVIDADES ORDINARIAS"], RQ: ["Employee profit-sharing", "Participação dos trabalhadores", "Participación de los trabajadores"], RS: ["Income tax", "Impostos sobre o resultado", "Impuesto sobre beneficios"],
  XI: ["NET PROFIT FOR THE YEAR", "RESULTADO LÍQUIDO DO EXERCÍCIO", "RESULTADO NETO DEL EJERCICIO"],
};

export function libelleEtat(code: string | undefined, libelleFr: string, langue: string): string {
  const i = ({ en: 0, pt: 1, es: 2 } as const)[langue as "en" | "pt" | "es"];
  const l = code ? LIBELLES_ETATS[code] : undefined;
  return i !== undefined && l ? l[i] : libelleFr;
}

/** Libellé affiché : traduit, ou bilingue « français / traduction » pour les lecteurs étrangers. */
export function libelleAffiche(code: string | undefined, libelleFr: string, langue: string | null, bilingue: boolean): string {
  if (!langue || langue === "fr") return libelleFr;
  const t = libelleEtat(code, libelleFr, langue);
  return bilingue && t !== libelleFr ? `${libelleFr} / ${t}` : t;
}
