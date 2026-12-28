"use client";

import { useState, useEffect, useRef } from "react";
import { 
  Calculator, Users, Mic, Play, CheckCircle2, AlertTriangle, 
  Send, Loader2, Smartphone, FileText, ChevronRight, Building2,
  RefreshCw, Globe
} from "lucide-react";
import { cn } from "@/lib/utils";
import { GestionSalaries } from "@/components/payroll/GestionSalaries";
import { HistoriquePaie } from "@/components/payroll/HistoriquePaie";
import Link from "next/link";
import { libelleMois } from "@/lib/payroll/periode";

export default function PayrollDashboard() {
  type InfoReglesPaie = { version: string; statutValidation: string; sources: { sujet: string; reference: string; applicableFrom: string; url: string }[]; avertissements: string[] };
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  
  // Simulation de la voix
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  
  // Variables extraites
  const [variables, setVariables] = useState<any[] | null>(null);
  const [countryCode, setCountryCode] = useState<string>("SN");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  // Mois de paie choisi (et non plus toujours le mois en cours) : il fixe le libellé de la période,
  // les échéances d'avances retenues et les cumuls annuels.
  const [moisPaie, setMoisPaie] = useState(() => new Date().toISOString().slice(0, 7));
  const [periodeValidee, setPeriodeValidee] = useState<{ id: string; periodName: string } | null>(null);
  const [rafraichirHistorique, setRafraichirHistorique] = useState(0);

  useEffect(() => {
    fetch("/api/clients?interne=1")
      .then(res => res.json())
      .then(data => {
        if (data.clients) setClients(data.clients);
      });
  }, []);

  // Variables corrigées à la main dans le tableau, par salarié. Elles priment
  // sur l'extraction IA et suffisent à calculer la paie sans aucun moteur IA.
  const [manuelles, setManuelles] = useState<Record<string, { absencesDays?: number; overtimeHours?: number; bonuses?: number }>>({});

  useEffect(() => {
    const requestedClientId = new URLSearchParams(window.location.search).get("clientId");
    if (requestedClientId && clients.some((client) => client.id === requestedClientId)) {
      setSelectedClient(requestedClientId);
      // Primes validées dans « Rémunérations » (personnel du cabinet) : préremplies comme variables manuelles.
      try {
        const primes = JSON.parse(new URLSearchParams(window.location.search).get("primes") ?? "null") as Record<string, number> | null;
        if (primes && typeof primes === "object") setManuelles(Object.fromEntries(Object.entries(primes).filter(([, v]) => Number.isFinite(v) && v > 0).map(([id, v]) => [id, { bonuses: Math.round(v) }])));
      } catch { /* paramètre illisible : ignoré */ }
    }
  }, [clients]);

  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  const toggleDictation = () => {
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setVoiceError("La reconnaissance vocale n'est pas prise en charge par ce navigateur (utilisez Chrome ou Edge).");
      return;
    }
    if (isListening) return;

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "fr-FR";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => { setIsListening(true); setVoiceError(null); };
    recognition.onerror = () => { setIsListening(false); setVoiceError("La dictée vocale a échoué. Réessayez ou saisissez le texte manuellement."); };
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const texte = Array.from(event.results as ArrayLike<{ 0: { transcript: string } }>)
        .map((r) => r[0].transcript)
        .join(" ");
      setVoiceTranscript((prev) => (prev ? `${prev} ${texte}` : texte));
    };

    recognition.start();
  };

  const [avertissementsPaie, setAvertissementsPaie] = useState<string[]>([]);
  const [infoReglesPaie, setInfoReglesPaie] = useState<InfoReglesPaie | null>(null);


  const handleProcessVoice = async (surcharges = manuelles) => {
    if (!selectedClient) return;
    setIsProcessingVoice(true);
    setVoiceError(null);

    try {
      const res = await fetch("/api/payroll/process-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClient,
          transcript: voiceTranscript,
          manualVariables: surcharges,
          periodName: libelleMois(moisPaie),
        })
      });
      const data = await res.json();
      if (data.success) {
        setVariables(data.variables);
        setCountryCode(data.country || "SN");
        setInfoReglesPaie(data.reglesPaie ?? null);
        setAvertissementsPaie(data.avertissements ?? []);
      } else {
        setVoiceError(data.error || "Erreur lors de l'analyse de la transcription");
      }
    } catch (e) {
      setVoiceError("Erreur de connexion au serveur");
    } finally {
      setIsProcessingVoice(false);
    }
  };

  // Une correction dans le tableau relance le calcul serveur (moteur du pays)
  // avec les variables manuelles ; la transcription n'est pas réanalysée
  // puisque les valeurs saisies priment.
  const modifierVariable = (employeeId: string, champ: "absencesDays" | "overtimeHours" | "bonuses", valeur: number) => {
    const suivantes = { ...manuelles, [employeeId]: { ...(manuelles[employeeId] ?? {}), [champ]: Number.isFinite(valeur) ? valeur : 0 } };
    setManuelles(suivantes);
    setVariables((prev) => prev ? prev.map((v) => (v.employeeId === employeeId ? { ...v, [champ]: valeur } : v)) : prev);
    if (recalcul.current) clearTimeout(recalcul.current);
    recalcul.current = setTimeout(() => { void handleProcessVoice(suivantes); }, 500);
  };
  const recalcul = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalPayroll = variables ? variables.reduce((acc, v) => acc + v.netSalary, 0) : 0;
  const totalTaxes = variables ? variables.reduce((acc, v) => acc + v.taxes, 0) : 0;
  const totalSocial = variables ? variables.reduce((acc, v) => acc + v.socialSecurity + v.employerContributions, 0) : 0;

  const [payError, setPayError] = useState<string | null>(null);

  const handlePay = async () => {
    if (!selectedClient || !variables) return;
    setIsGenerating(true);
    setPayError(null);
    try {
      const res = await fetch("/api/payroll/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClient,
          periodName: libelleMois(moisPaie),
          // Seules les variables du mois partent au serveur : les montants
          // sont recalculés côté serveur à partir des fiches salariés.
          variables: variables.map((v) => ({ employeeId: v.employeeId, absencesDays: v.absencesDays, overtimeHours: v.overtimeHours, bonuses: v.bonuses })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error || "Erreur lors de la validation de la paie");
      } else {
        setIsPaid(true);
        setInfoReglesPaie(data.reglesPaie ?? infoReglesPaie);
        setPeriodeValidee({ id: data.period.id, periodName: data.period.periodName });
        setRafraichirHistorique((n) => n + 1);
      }
    } catch (e) {
      setPayError("Erreur de connexion au serveur");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-700">
      
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-blue-500/20 to-cyan-600/10 border border-blue-500/20 flex items-center justify-center shadow-xl shadow-blue-500/10">
          <Calculator className="w-8 h-8 text-blue-400" />
        </div>
        <div className="flex-1">
          <h2 className="page-title">Paie et social</h2>
          <p className="page-subtitle">Calculs disponibles pour le Sénégal et la Côte d&apos;Ivoire. Les autres pays ne sont pas encore pris en charge.</p>
        </div>
      </div>

      <div className="grid 2xl:grid-cols-12 gap-6">
        
        {/* Colonne Gauche : Sélection et Pointage */}
        <div className="2xl:col-span-4 grid gap-6 md:grid-cols-2 2xl:block 2xl:space-y-6">
          
          <div className="bg-slate-900/40 border border-white/5 rounded-[28px] p-6 space-y-4">
            <h3 className="font-black text-white text-sm uppercase tracking-widest flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs">1</span> 
              Choisir l'entreprise
            </h3>
            
            <div className="space-y-2 max-h-[250px] overflow-y-auto custom-scrollbar">
              {clients.map(client => {
                const isSelected = selectedClient === client.id;
                const name = client.companyName || `${client.firstName} ${client.lastName}`;
                return (
                  <div 
                    key={client.id}
                    onClick={() => { setSelectedClient(client.id); setVariables(null); setIsPaid(false); setPeriodeValidee(null); setManuelles({}); setAvertissementsPaie([]); }}
                    className={cn(
                      "cursor-pointer p-4 rounded-2xl border transition-all flex items-center gap-3",
                      isSelected ? "bg-blue-600/10 border-blue-500" : "bg-slate-800/30 border-transparent hover:bg-slate-800/50"
                    )}
                  >
                    <Building2 className={cn("w-5 h-5", isSelected ? "text-blue-400" : "text-slate-500")} />
                    <div className="flex-1 min-w-0">
                      <p className={cn("font-bold truncate text-sm flex-1", isSelected ? "text-blue-400" : "text-white")}>{name}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{client.country === 'SN' ? 'Sénégal 🇸🇳' : client.country === 'CI' ? "Côte d'Ivoire 🇨🇮" : client.country}</p>
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-500" />}
                  </div>
                )
              })}
            </div>
          </div>

          <div className={cn(
            "bg-slate-900/40 border rounded-[28px] p-6 space-y-4 transition-all duration-500",
            selectedClient ? "border-blue-500/20 shadow-lg shadow-blue-500/5" : "border-white/5 opacity-50 pointer-events-none"
          )}>
            <h3 className="font-black text-white text-sm uppercase tracking-widest flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs">2</span> 
              Variables du mois
            </h3>
            <p className="text-xs text-slate-400">Dictez les absences, heures supplémentaires ou primes exceptionnelles.</p>
            
            <div className="relative">
              <textarea 
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                placeholder="Ex: Moussa a été malade 2 jours, Fatou a fait 5 heures supplémentaires et a eu une prime de 50000..."
                className="w-full bg-slate-950/50 border border-white/10 rounded-2xl p-4 text-sm text-white resize-none h-32 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
              />
              <div className="absolute right-3 bottom-3 flex gap-2">
                <button
                  onClick={toggleDictation}
                  title="Dictée vocale (Chrome/Edge)"
                  className={cn(
                    "p-2 rounded-xl transition-colors",
                    isListening ? "bg-red-600 text-white animate-pulse" : "bg-slate-800 hover:bg-slate-700 text-slate-400"
                  )}
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button 
              onClick={() => handleProcessVoice()}
              disabled={isProcessingVoice}
              className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-black text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isProcessingVoice ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Calculer la paie {countryCode && `(${countryCode})`}
            </button>
            {voiceError && <p className="text-xs text-red-400 font-medium">{voiceError}</p>}
            <p className="text-[11px] text-slate-500">Sans dictée, le moteur calcule les bulletins à zéro variable ; absences, heures et primes se corrigent ensuite dans le tableau.</p>
          </div>
        </div>

        {/* Colonne Droite : Variables et Paiement */}
        <div className="2xl:col-span-8 space-y-6">
          {selectedClient && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/40 p-4 text-sm">
              <label className="flex items-center gap-2 text-slate-300">Mois de paie
                <input type="month" value={moisPaie} onChange={(e) => { setMoisPaie(e.target.value); setVariables(null); setIsPaid(false); }} className="rounded-lg border border-white/10 bg-slate-950/50 px-2 py-1 text-white" />
              </label>
              <span className="text-xs text-slate-500">Période : {libelleMois(moisPaie)}</span>
              <Link href={`/payroll/comptabilite?clientId=${selectedClient}`} className="ml-auto rounded-xl border border-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/5">Paie → comptabilité</Link>
              <Link href={`/payroll/avances?clientId=${selectedClient}`} className=" rounded-xl border border-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/5">Acomptes, prêts et retenues</Link>
              <a href={`/api/payroll/etat-annuel?clientId=${selectedClient}&annee=${Number(moisPaie.slice(0, 4)) - 1}`} className="rounded-xl border border-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/5">État annuel {Number(moisPaie.slice(0, 4)) - 1}</a>
              <a href={`/api/payroll/etat-annuel?clientId=${selectedClient}&annee=${moisPaie.slice(0, 4)}`} className="rounded-xl border border-white/10 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/5">État {moisPaie.slice(0, 4)} (en cours)</a>
            </div>
          )}
          <GestionSalaries clientId={selectedClient} onChange={() => { setVariables(null); setIsPaid(false); }} />
          <HistoriquePaie clientId={selectedClient} version={rafraichirHistorique} onChange={() => { setIsPaid(false); setPeriodeValidee(null); }} />
          <div className={cn(
            "bg-slate-900/40 border rounded-[28px] p-8 transition-all duration-500",
            variables ? "border-blue-500/20 shadow-2xl shadow-blue-500/5" : "border-white/5 opacity-50 pointer-events-none"
          )}>
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="font-black text-white text-sm uppercase tracking-widest flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs">3</span> 
                  Bulletin de Paie & Déclarations
                </h3>
                <p className="text-xs text-slate-400 mt-1 ml-8">Calculé selon la législation de : <span className="font-bold text-white">{countryCode === 'SN' ? 'Sénégal 🇸🇳 (barème IR art. 173, réduction charges de famille, TRIMF, IPRES 432 000 / 1 296 000, CSS, CFCE, IPM)' : countryCode === 'CI' ? "Côte d'Ivoire 🇨🇮 (ITS unifié 2024, RICF, CNPS, CMU, FDFP)" : countryCode}</span></p>
                {infoReglesPaie && (
                  <div className="mt-3 ml-8 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-200 space-y-2">
                    <p className="font-bold">Référentiel {infoReglesPaie.version} · validation professionnelle requise</p>
                    {infoReglesPaie.sources.map((source) => (
                      <p key={source.sujet}><span className="font-semibold">{source.sujet} :</span> {source.reference} — {source.applicableFrom} · <a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">source</a></p>
                    ))}
                    {infoReglesPaie.avertissements.map((warning) => <p key={warning} className="text-amber-100">{warning}</p>)}
                  </div>
                )}
              </div>
              {variables && (
                <div className="px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg text-[10px] font-black uppercase flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {variables.length} employés traités
                </div>
              )}
            </div>

            {variables ? (
              <div className="space-y-6">
                {avertissementsPaie.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 space-y-1">
                    {avertissementsPaie.map((a, i) => <p key={i} className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> {a}</p>)}
                  </div>
                )}
                {variables.some((v) => v.avertissementsRetenues?.length) && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 space-y-1">
                    {variables.flatMap((v) => (v.avertissementsRetenues ?? []).map((a: string, i: number) => <p key={v.employeeId + "r" + i}><span className="font-bold">{v.employeeName} :</span> {a}</p>))}
                  </div>
                )}
                {variables.some((v) => v.avertissements?.length) && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 space-y-1">
                    {variables.flatMap((v) => (v.avertissements ?? []).map((a: string, i: number) => <p key={v.employeeId + i}><span className="font-bold">{v.employeeName} :</span> {a}</p>))}
                  </div>
                )}
                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse min-w-[800px] apix-table">
                    <thead>
                      <tr className="border-b border-white/5 text-[10px] font-black uppercase tracking-widest text-slate-500 bg-slate-800/30">
                        <th className="p-3 rounded-tl-xl">Employé</th>
                        <th className="p-3 text-right">Base</th>
                        <th className="p-3 text-center text-rose-400">Absences</th>
                        <th className="p-3 text-center text-primary">HS</th>
                        <th className="p-3 text-right text-emerald-400">Primes</th>
                        <th className="p-3 text-right text-orange-400 border-l border-white/5">Impôts (IR)</th>
                        <th className="p-3 text-right text-purple-400">Cotis. (Sal)</th>
                        <th className="p-3 text-right text-blue-400 border-l border-white/5">Net</th>
                        <th className="p-3 text-right text-cyan-300 rounded-tr-xl">Net à payer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {variables.map(v => (
                        <tr key={v.employeeId} className="group hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <Users className="w-4 h-4 text-slate-500" />
                              <div>
                                <p className="font-bold text-white text-sm">{v.employeeName}</p>
                                <p className="text-[10px] text-slate-500 uppercase tracking-widest">{v.maritalStatus} · {v.childrenCount} Enf. {v.isCadre && "· CADRE"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right text-slate-400 text-sm tabular-nums">
                            {v.baseSalary.toLocaleString()} F
                          </td>
                          <td className="py-3 px-3 text-center">
                            <input type="number" min={0} max={30} aria-label={`Absences ${v.employeeName}`} value={v.absencesDays}
                              onChange={(e) => modifierVariable(v.employeeId, "absencesDays", Number(e.target.value))}
                              className="w-16 bg-slate-950/50 border border-white/10 rounded-lg px-2 py-1 text-center text-rose-400 font-mono text-sm" />
                          </td>
                          <td className="py-3 px-3 text-center">
                            <input type="number" min={0} step={0.5} aria-label={`Heures supplémentaires ${v.employeeName}`} value={v.overtimeHours}
                              onChange={(e) => modifierVariable(v.employeeId, "overtimeHours", Number(e.target.value))}
                              className="w-16 bg-slate-950/50 border border-white/10 rounded-lg px-2 py-1 text-center text-primary font-mono text-sm" />
                          </td>
                          <td className="py-3 px-3 text-right">
                            <input type="number" min={0} step={1000} aria-label={`Primes ${v.employeeName}`} value={v.bonuses}
                              onChange={(e) => modifierVariable(v.employeeId, "bonuses", Number(e.target.value))}
                              className="w-28 bg-slate-950/50 border border-white/10 rounded-lg px-2 py-1 text-right text-emerald-400 font-mono text-sm" />
                          </td>
                          <td className="py-3 px-3 text-right text-orange-400/80 font-mono text-xs tabular-nums border-l border-white/5 bg-orange-500/5">
                            -{v.taxes.toLocaleString()} F
                          </td>
                          <td className="py-3 px-3 text-right text-purple-400/80 font-mono text-xs tabular-nums bg-purple-500/5">
                            -{v.socialSecurity.toLocaleString()} F
                          </td>
                          <td className="py-3 px-3 text-right font-black text-blue-400 text-sm tabular-nums border-l border-white/5 bg-blue-500/5">
                            {v.netSalary.toLocaleString()} F
                          </td>
                          <td className="py-3 px-3 text-right font-black text-cyan-300 text-sm tabular-nums" title={(v.retenues ?? []).map((r: { libelle: string; montant: number }) => `${r.libelle} : -${r.montant.toLocaleString("fr-FR")} F`).join("\n")}>
                            {(v.netAPayer ?? v.netSalary).toLocaleString()} F
                            {(v.retenues?.length ?? 0) > 0 && <span className="block text-[10px] font-normal text-amber-300">{v.retenues.length} retenue(s)</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/5">
                  <div className="p-4 bg-slate-800/30 rounded-2xl border border-white/5">
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Total Net</p>
                    <p className="text-2xl font-black text-blue-400 tabular-nums">{totalPayroll.toLocaleString()} F</p>
                  </div>
                  <div className="p-4 bg-orange-500/10 rounded-2xl border border-orange-500/20">
                    <p className="text-[10px] text-orange-500/70 font-bold uppercase tracking-widest">{countryCode === 'CI' ? 'Impôt dû (ITS)' : 'Impôts Dus (IR/TRIMF)'}</p>
                    <p className="text-2xl font-black text-orange-400 tabular-nums">{totalTaxes.toLocaleString()} F</p>
                  </div>
                  <div className="p-4 bg-purple-500/10 rounded-2xl border border-purple-500/20">
                    <p className="text-[10px] text-purple-500/70 font-bold uppercase tracking-widest">Charges Sociales (Sal+Pat)</p>
                    <p className="text-2xl font-black text-purple-400 tabular-nums">{totalSocial.toLocaleString()} F</p>
                  </div>
                </div>

                <div className="pt-4 flex flex-col items-end gap-3">
                  {payError && (
                    <p className="text-xs text-red-400 font-medium">{payError}</p>
                  )}
                  <div className="w-full flex flex-col sm:flex-row items-center justify-end gap-6">
                  {!isPaid ? (
                    <button
                      onClick={handlePay}
                      disabled={isGenerating}
                      className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-black uppercase tracking-widest text-[10px] transition-all shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-3"
                    >
                      {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Smartphone className="w-5 h-5" />}
                      Valider la Paie
                    </button>
                  ) : (
                    <div className="w-full px-6 py-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-between">
                      <div className="flex items-center gap-3 text-emerald-400">
                        <CheckCircle2 className="w-6 h-6" />
                        <div>
                          <p className="font-black text-sm">Fiches de paie validées et enregistrées</p>
                          <p className="text-[10px] text-slate-400 mt-0.5 text-white/70">Aucun virement n'est émis par l'application : exportez l'ordre de paiement, exécutez-le auprès de la banque ou de l'opérateur Mobile Money, puis marquez la période payée dans la liste ci-dessous.</p>
                        </div>
                      </div>
                      {periodeValidee && (
                        <div className="flex flex-wrap gap-2">
                          <a href={`/payroll/bulletins/${periodeValidee.id}`} target="_blank" rel="noopener" className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5"><FileText className="w-4 h-4" /> Bulletins (PDF)</a>
                          <a href={`/payroll/declarations/${periodeValidee.id}`} target="_blank" rel="noopener" className="px-3 py-2 rounded-xl border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5">Déclarations</a>
                          <a href={`/api/payroll/periodes/${periodeValidee.id}/ordre-paiement?format=xlsx`} className="px-3 py-2 rounded-xl border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5">Ordre de paiement</a>
                          <a href={`/api/payroll/periodes/${periodeValidee.id}/export?format=xlsx`} className="px-3 py-2 rounded-xl border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/5">Livre de paie</a>
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-16 opacity-50">
                <Globe className="w-12 h-12 text-slate-500 mx-auto mb-4" />
                <p className="text-slate-400 text-sm">Choisissez une entreprise : les règles de paie de son pays s'appliquent automatiquement.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
