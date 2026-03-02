import React, { useState, useMemo, useEffect } from 'react';
import { 
  LayoutDashboard, 
  FileSpreadsheet, 
  Code2, 
  TrendingUp, 
  Fuel, 
  Truck, 
  AlertCircle,
  Download,
  Filter,
  Database,
  BarChart3,
  Upload,
  Link as LinkIcon,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Settings,
  Lock,
  ChevronRight,
  Info,
  Key,
  Printer,
  Menu,
  X
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  LineChart,
  Line,
  LabelList
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import { cn } from './lib/utils';
import { BaseKM, BaseCombustivel, BaseVeiculo, MergedData } from './types';

const KM_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1N0LPh61eDdshzCzZaEs6n4fvbliXRBvtl_-9azhA2mI/export?format=csv&gid=0';
const COMB_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1k_sBpRhmokk02rhl72zSWC2j9U9jFBJjGfIbRs-dTPE/export?format=csv';
const VEIC_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1UKMYrCErWztQXh7j4RHk9qAIJRMOEBvTjA-qV5JOerw/export?format=csv';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'data' | 'code' | 'import' | 'report' | 'settings' | 'anomalies'>('import');
  const [passwords, setPasswords] = useState({
    import: '1234',
    code: '1234',
    settings: '1234'
  });
  const [unlockedTabs, setUnlockedTabs] = useState({
    import: false,
    code: false,
    settings: false
  });
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [pendingTab, setPendingTab] = useState<any>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleTabChange = (tab: any) => {
    const protectedTabs = ['import', 'code', 'settings'];
    if (protectedTabs.includes(tab) && !unlockedTabs[tab as keyof typeof unlockedTabs]) {
      setPendingTab(tab);
      setShowPasswordPrompt(true);
      setPasswordInput('');
      setPasswordError(false);
    } else {
      setActiveTab(tab);
      setIsMobileMenuOpen(false);
    }
  };

  const verifyPassword = () => {
    if (passwordInput === passwords[pendingTab as keyof typeof passwords]) {
      setUnlockedTabs(prev => ({ ...prev, [pendingTab]: true }));
      setActiveTab(pendingTab);
      setShowPasswordPrompt(false);
      setPasswordInput('');
      setPasswordError(false);
    } else {
      setPasswordError(true);
    }
  };

  const [kmUrl, setKmUrl] = useState(KM_SHEET_URL);
  const [combUrl, setCombUrl] = useState(COMB_SHEET_URL);
  const [veicUrl, setVeicUrl] = useState(VEIC_SHEET_URL);
  const [kmData, setKmData] = useState<BaseKM[]>([]);
  const [combData, setCombData] = useState<BaseCombustivel[]>([]);
  const [veiculoData, setVeiculoData] = useState<BaseVeiculo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [importStatus, setImportStatus] = useState<{ km?: boolean; comb?: boolean; veic?: boolean }>({});
  const [targetKml, setTargetKml] = useState(3.0);
  const [filterPlaca, setFilterPlaca] = useState('');
  const [filterFrota, setFilterFrota] = useState('');
  const [filterOperacao, setFilterOperacao] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterQuinzena, setFilterQuinzena] = useState('');
  const [filterSemana, setFilterSemana] = useState('');
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');
  const [filterCombustivel, setFilterCombustivel] = useState('');
  const [filterCartao, setFilterCartao] = useState('');
  const [matchMode, setMatchMode] = useState<'plate' | 'frota' | 'both'>('plate');
  const [selectedPlaca, setSelectedPlaca] = useState<string | null>(null);
  const [reportView, setReportView] = useState<'consolidated' | 'expanded'>('consolidated');
  const [avgMethod, setAvgMethod] = useState<'weighted' | 'simple'>('weighted');
  const [useOutlierFilter, setUseOutlierFilter] = useState(true);

  const parseNumeric = (val: any) => {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return val;
    
    const str = String(val).trim()
      .replace('R$', '')
      .replace(/\s/g, '');
    
    // Brazilian format: 1.234,56 or 1234,56
    if (str.includes(',')) {
      // Remove all dots (thousands) and replace comma with dot (decimal)
      return parseFloat(str.replace(/\./g, '').replace(',', '.'));
    }
    
    // If it's a string with a dot but no comma, it could be US format (1234.56) 
    // or BR format (1.234). We assume US if it looks like a decimal.
    return parseFloat(str) || 0;
  };

  const parseDate = (val: any) => {
    if (!val) return '';
    
    // Handle Excel serial dates (numbers)
    if (typeof val === 'number') {
      const date = new Date(Math.round((val - 25569) * 86400 * 1000));
      return date.toISOString().split('T')[0];
    }

    const strVal = String(val).trim();
    
    // Try standard parsing
    let d = new Date(strVal);
    if (!isNaN(d.getTime()) && d.getFullYear() > 1970) return d.toISOString().split('T')[0];
    
    // Try DD/MM/YYYY
    const parts = strVal.split('/');
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const year = parseInt(parts[2], 10);
      d = new Date(year, month, day);
      if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    }

    // Try YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}/.test(strVal)) {
      return strVal.split(' ')[0];
    }

    return '';
  };

  const getMercosulPlate = (plate: string): string => {
    if (!plate || plate.length !== 7) return plate;
    const char4 = plate[4];
    const map: Record<string, string> = {
      '0': 'A', '1': 'B', '2': 'C', '3': 'D', '4': 'E',
      '5': 'F', '6': 'G', '7': 'H', '8': 'I', '9': 'J'
    };
    if (map[char4]) {
      return plate.substring(0, 4) + map[char4] + plate.substring(5);
    }
    return plate;
  };

  const getOldPlate = (plate: string): string => {
    if (!plate || plate.length !== 7) return plate;
    const char4 = plate[4];
    const map: Record<string, string> = {
      'A': '0', 'B': '1', 'C': '2', 'D': '3', 'E': '4',
      'F': '5', 'G': '6', 'H': '7', 'I': '8', 'J': '9'
    };
    if (map[char4]) {
      return plate.substring(0, 4) + map[char4] + plate.substring(5);
    }
    return plate;
  };

  const arePlatesEqual = (p1: string, p2: string): boolean => {
    if (!p1 || !p2) return false;
    const s1 = p1.trim().toUpperCase();
    const s2 = p2.trim().toUpperCase();
    if (s1 === s2) return true;
    return getMercosulPlate(s1) === s2 || getOldPlate(s1) === s2;
  };

  const getDateParts = (dateStr: string) => {
    if (!dateStr) return { year: 0, month: 0, day: 0 };
    const [year, month, day] = dateStr.split('-').map(s => parseInt(s, 10));
    return { year, month, day };
  };

  const getWeekOfMonthFromParts = (year: number, month: number, day: number) => {
    if (!year || !month || !day) return 0;
    const firstDayOfMonth = new Date(year, month - 1, 1);
    const firstDayOfWeek = firstDayOfMonth.getDay();
    return Math.ceil((day + firstDayOfWeek) / 7);
  };

  // Historical averages for vehicles to handle missing fuel data in specific periods
  const vehicleAverages = useMemo(() => {
    const averages = new Map<string, { kml: number; avgPrice: number }>();
    const plates = new Set([...kmData.map(k => k.PLACA), ...combData.map(c => c.PLACA)]);
    
    plates.forEach(placa => {
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, placa));
      const frota = veiculo?.FROTA || kmData.find(k => arePlatesEqual(k.PLACA, placa))?.FROTA;

      const vKm = kmData
        .filter(k => arePlatesEqual(k.PLACA, placa))
        .reduce((acc, curr) => acc + (curr.KM_PRODUTIVO > 0 ? curr.KM_PRODUTIVO : (curr.KM_FINAL - curr.KM_INICIAL)), 0);
      
      const vFuel = combData.filter(f => {
        const plateMatch = arePlatesEqual(f.PLACA, placa);
        const frotaMatch = frota && f.FROTA && f.FROTA === frota;
        const cartaoMatch = veiculo?.CARTAO && f.CARTAO && f.CARTAO === veiculo.CARTAO;
        
        return plateMatch || frotaMatch || cartaoMatch;
      });

      const vLitros = vFuel.reduce((acc, curr) => acc + curr.LITROS, 0);
      const vValor = vFuel.reduce((acc, curr) => acc + curr.VALOR, 0);
        
      if (vLitros > 0) {
        averages.set(placa, { 
          kml: vKm / vLitros, 
          avgPrice: vValor / vLitros 
        });
      }
    });
    return averages;
  }, [kmData, combData, veiculoData]);

  // Data processing logic
  const mergedData = useMemo(() => {
    if (kmData.length === 0) return [];

    // 1. Filter both bases independently but with consistent logic
    const filteredKM = kmData.filter(row => {
      const matchPlaca = !filterPlaca || arePlatesEqual(row.PLACA, filterPlaca);
      const matchFrota = !filterFrota || row.FROTA === filterFrota;
      const matchOperacao = !filterOperacao || row.OPERACAO === filterOperacao;
      
      const { month, day, year } = getDateParts(row.DATA);
      const matchMonth = !filterMonth || month.toString() === filterMonth;
      
      let matchQuinzena = true;
      if (filterQuinzena === '1') matchQuinzena = day <= 15;
      if (filterQuinzena === '2') matchQuinzena = day > 15;

      let matchSemana = true;
      if (filterSemana) matchSemana = getWeekOfMonthFromParts(year, month, day).toString() === filterSemana;

      const matchDateStart = !filterDateStart || row.DATA >= filterDateStart;
      const matchDateEnd = !filterDateEnd || row.DATA <= filterDateEnd;

      return matchPlaca && matchFrota && matchOperacao && matchMonth && matchQuinzena && matchSemana && matchDateStart && matchDateEnd;
    });

    const filteredComb = combData.filter(row => {
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, row.PLACA)) 
                   || veiculoData.find(v => v.CARTAO === row.CARTAO && row.CARTAO);
      
      const effectivePlaca = veiculo?.PLACA || row.PLACA;
      const effectiveFrota = veiculo?.FROTA || row.FROTA;
      const effectiveCartao = veiculo?.CARTAO || row.CARTAO;

      const matchPlaca = !filterPlaca || arePlatesEqual(effectivePlaca, filterPlaca);
      const matchFrota = !filterFrota || effectiveFrota === filterFrota;
      const matchCartao = !filterCartao || effectiveCartao === filterCartao;
      const matchComb = !filterCombustivel || row.TIPO_COMBUSTIVEL === filterCombustivel;
      
      // Operacao is trickier for fuel, we'll match if any KM record for this placa has this operacao
      let matchOperacao = true;
      if (filterOperacao) {
        matchOperacao = kmData.some(km => arePlatesEqual(km.PLACA, effectivePlaca) && km.OPERACAO === filterOperacao);
      }

      const { month, day, year } = getDateParts(row.DATA);
      const matchMonth = !filterMonth || month.toString() === filterMonth;
      
      let matchQuinzena = true;
      if (filterQuinzena === '1') matchQuinzena = day <= 15;
      if (filterQuinzena === '2') matchQuinzena = day > 15;

      let matchSemana = true;
      if (filterSemana) matchSemana = getWeekOfMonthFromParts(year, month, day).toString() === filterSemana;

      const matchDateStart = !filterDateStart || row.DATA >= filterDateStart;
      const matchDateEnd = !filterDateEnd || row.DATA <= filterDateEnd;

      return matchPlaca && matchComb && matchCartao && matchFrota && matchOperacao && matchMonth && matchQuinzena && matchSemana && matchDateStart && matchDateEnd;
    });

    // 2. Calculate aggregates per vehicle for the filtered period
    const vehicleStats = new Map<string, { km: number; litros: number; valor: number }>();
    
    filteredKM.forEach(km => {
      const stats = vehicleStats.get(km.PLACA) || { km: 0, litros: 0, valor: 0 };
      const dist = km.KM_PRODUTIVO > 0 ? km.KM_PRODUTIVO : (km.KM_FINAL - km.KM_INICIAL);
      vehicleStats.set(km.PLACA, { ...stats, km: stats.km + dist });
    });

    // Aggregating fuel using priority: Placa/Frota -> Cartão
    vehicleStats.forEach((stats, placa) => {
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, placa));
      const frota = veiculo?.FROTA || kmData.find(k => arePlatesEqual(k.PLACA, placa))?.FROTA;
      
      const matchedFuel = filteredComb.filter(f => {
        const plateMatch = arePlatesEqual(f.PLACA, placa);
        const frotaMatch = frota && f.FROTA && f.FROTA === frota;
        const cartaoMatch = veiculo?.CARTAO && f.CARTAO && f.CARTAO === veiculo.CARTAO;
        
        return plateMatch || frotaMatch || cartaoMatch;
      });
      
      const totalLitros = matchedFuel.reduce((acc, curr) => acc + curr.LITROS, 0);
      const totalValor = matchedFuel.reduce((acc, curr) => acc + curr.VALOR, 0);
      
      stats.litros = totalLitros;
      stats.valor = totalValor;
    });

    // 3. Create the merged results based on the 138 KM records
    // We distribute the fuel proportionally to the KM of each day
    return filteredKM.map(km => {
      const vStats = vehicleStats.get(km.PLACA);
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, km.PLACA));
      
      const km_ini = km.KM_INICIAL || 0;
      const km_fin = km.KM_FINAL || 0;
      const km_prod = km.KM_PRODUTIVO || 0;
      const distance = km_prod > 0 ? km_prod : (km_fin - km_ini);

      // Pro-rated fuel: (This day's KM / Total Vehicle KM) * Total Vehicle Fuel
      let litros = 0;
      let valor = 0;
      if (vStats && vStats.km > 0) {
        if (vStats.litros > 0) {
          const ratio = distance / vStats.km;
          litros = vStats.litros * ratio;
          valor = vStats.valor * ratio;
        } else {
          // Professional Correction: Fallback to historical average if no fuel in period
          const hist = vehicleAverages.get(km.PLACA);
          if (hist && hist.kml > 0) {
            litros = distance / hist.kml;
            valor = litros * hist.avgPrice;
          }
        }
      }

      const kml = (litros > 0 && distance > 0) ? distance / litros : 0;

      return {
        PLACA: km.PLACA,
        DATA: km.DATA,
        KM_INICIAL: km_ini,
        KM_FINAL: km_fin,
        KM_PRODUTIVO: km_prod,
        LITROS: litros,
        VALOR: valor,
        FROTA: km.FROTA || veiculo?.FROTA,
        CARTAO: veiculo?.CARTAO,
        CORINGA: veiculo?.CORINGA,
        OPERACAO: km.OPERACAO,
        TIPO_COMBUSTIVEL: filterCombustivel || (filteredComb.find(f => arePlatesEqual(f.PLACA, km.PLACA))?.TIPO_COMBUSTIVEL),
        KML: kml,
        DISTANCE: distance,
        isKMRecord: true
      };
    }).sort((a, b) => b.DATA.localeCompare(a.DATA));
  }, [kmData, combData, veiculoData, filterPlaca, filterFrota, filterOperacao, filterCombustivel, filterCartao, filterMonth, filterQuinzena, filterSemana, filterDateStart, filterDateEnd, vehicleAverages]);

  const consolidatedReportData = useMemo(() => {
    const byPlaca = new Map<string, { placa: string; frota: string; operacao: string; km: number; kmFinal: number; kmInicial: number; litros: number; valor: number }>();
    
    mergedData.forEach(row => {
      const stats = byPlaca.get(row.PLACA) || { 
        placa: row.PLACA, 
        frota: row.FROTA || 'N/A', 
        operacao: row.OPERACAO || 'N/A', 
        km: 0, 
        kmFinal: 0,
        kmInicial: row.KM_INICIAL || 0,
        litros: 0, 
        valor: 0 
      };
      
      byPlaca.set(row.PLACA, {
        ...stats,
        km: stats.km + (row.DISTANCE || 0),
        kmFinal: Math.max(stats.kmFinal, row.KM_FINAL || 0),
        kmInicial: stats.kmInicial === 0 ? (row.KM_INICIAL || 0) : Math.min(stats.kmInicial, row.KM_INICIAL || stats.kmInicial),
        litros: stats.litros + row.LITROS,
        valor: stats.valor + row.VALOR
      });
    });
    
    return Array.from(byPlaca.values()).map(row => {
      const kml = row.litros > 0 ? row.km / row.litros : 0;
      return {
        ...row,
        kml: isFinite(kml) ? kml : 0
      };
    }).sort((a, b) => a.placa.localeCompare(b.placa));
  }, [mergedData]);


  const anomaliesData = useMemo(() => {
    const kmAnomalies = mergedData.filter(row => {
      const kml = row.KML;
      const isOutlier = kml < 0.5 || kml > 20;
      const isSuspicious = kml < 1.0 || kml > 15.0;
      const missingFuel = row.DISTANCE > 0 && row.LITROS === 0;
      const missingKM = row.DISTANCE === 0 && row.LITROS > 0;
      const productiveAnomaly = row.KM_PRODUTIVO > (row.KM_FINAL - row.KM_INICIAL + 0.1) && (row.KM_FINAL - row.KM_INICIAL) > 0;
      
      return isOutlier || isSuspicious || missingFuel || missingKM || productiveAnomaly;
    }).map(row => {
      let reason = "";
      if (row.KML < 0.5 && row.KML > 0) reason = "Consumo extremamente baixo (< 0.5 km/l)";
      else if (row.KML > 20) reason = "Consumo impossível (> 20 km/l)";
      else if (row.KML < 1.0 && row.KML > 0) reason = "Consumo muito baixo (< 1.0 km/l)";
      else if (row.KML > 15.0) reason = "Consumo alto (> 15.0 km/l)";
      else if (row.DISTANCE > 0 && row.LITROS === 0) reason = "Abastecimento não localizado por Placa, Frota ou Cartão";
      else if (row.DISTANCE === 0 && row.LITROS > 0) reason = "Abastecimento sem KM correspondente";
      else if (row.KM_PRODUTIVO > (row.KM_FINAL - row.KM_INICIAL + 0.1)) reason = "KM Produtivo maior que KM Total (Inconsistência)";
      else if (row.KML === 0) reason = "Sem dados de consumo (0 km/l)";
      
      return { ...row, reason };
    });

    const orphanedFuel = combData.filter(f => {
      const { month, day, year } = getDateParts(f.DATA);
      const matchMonth = !filterMonth || month.toString() === filterMonth;
      let matchQuinzena = true;
      if (filterQuinzena === '1') matchQuinzena = day <= 15;
      if (filterQuinzena === '2') matchQuinzena = day > 15;
      let matchSemana = true;
      if (filterSemana) matchSemana = getWeekOfMonthFromParts(year, month, day).toString() === filterSemana;
      const matchDateStart = !filterDateStart || f.DATA >= filterDateStart;
      const matchDateEnd = !filterDateEnd || f.DATA <= filterDateEnd;
      
      if (!(matchMonth && matchQuinzena && matchSemana && matchDateStart && matchDateEnd)) return false;

      const hasVehicle = veiculoData.some(v => arePlatesEqual(v.PLACA, f.PLACA) || v.FROTA === f.FROTA || v.CARTAO === f.CARTAO)
                      || kmData.some(k => arePlatesEqual(k.PLACA, f.PLACA) || k.FROTA === f.FROTA);
      return !hasVehicle;
    }).map(f => ({
      PLACA: f.PLACA || 'N/A',
      FROTA: f.FROTA || 'N/A',
      DATA: f.DATA,
      DISTANCE: 0,
      LITROS: f.LITROS,
      KML: 0,
      reason: "Abastecimento sem veículo correspondente (Placa/Frota/Cartão não localizados)"
    }));

    return [...kmAnomalies, ...orphanedFuel].sort((a, b) => b.DATA.localeCompare(a.DATA));
  }, [mergedData, combData, veiculoData, kmData, filterMonth, filterQuinzena, filterSemana, filterDateStart, filterDateEnd]);

  const chartData = useMemo(() => {
    // Aggregate by vehicle using the full filtered bases
    const byPlaca = new Map<string, { km: number; litros: number }>();
    
    // 1. Get KM per vehicle
    kmData.filter(row => {
      const matchPlaca = !filterPlaca || arePlatesEqual(row.PLACA, filterPlaca);
      const matchFrota = !filterFrota || row.FROTA === filterFrota;
      const matchOperacao = !filterOperacao || row.OPERACAO === filterOperacao;
      const { month, day, year } = getDateParts(row.DATA);
      const matchMonth = !filterMonth || month.toString() === filterMonth;
      let matchQuinzena = true;
      if (filterQuinzena === '1') matchQuinzena = day <= 15;
      if (filterQuinzena === '2') matchQuinzena = day > 15;
      
      let matchSemana = true;
      if (filterSemana) matchSemana = getWeekOfMonthFromParts(year, month, day).toString() === filterSemana;

      const matchDateStart = !filterDateStart || row.DATA >= filterDateStart;
      const matchDateEnd = !filterDateEnd || row.DATA <= filterDateEnd;
      return matchPlaca && matchFrota && matchOperacao && matchMonth && matchQuinzena && matchSemana && matchDateStart && matchDateEnd;
    }).forEach(km => {
      const stats = byPlaca.get(km.PLACA) || { km: 0, litros: 0 };
      const dist = km.KM_PRODUTIVO > 0 ? km.KM_PRODUTIVO : (km.KM_FINAL - km.KM_INICIAL);
      byPlaca.set(km.PLACA, { ...stats, km: stats.km + dist });
    });

    // 2. Get Liters per vehicle
    combData.filter(row => {
      const matchPlaca = !filterPlaca || arePlatesEqual(row.PLACA, filterPlaca);
      const matchComb = !filterCombustivel || row.TIPO_COMBUSTIVEL === filterCombustivel;
      const matchCartao = !filterCartao || row.CARTAO === filterCartao;
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, row.PLACA));
      const matchFrota = !filterFrota || (veiculo?.FROTA === filterFrota || row.FROTA === filterFrota);
      let matchOperacao = true;
      if (filterOperacao) {
        matchOperacao = kmData.some(km => arePlatesEqual(km.PLACA, row.PLACA) && km.OPERACAO === filterOperacao);
      }
      const { month, day, year } = getDateParts(row.DATA);
      const matchMonth = !filterMonth || month.toString() === filterMonth;
      let matchQuinzena = true;
      if (filterQuinzena === '1') matchQuinzena = day <= 15;
      if (filterQuinzena === '2') matchQuinzena = day > 15;

      let matchSemana = true;
      if (filterSemana) matchSemana = getWeekOfMonthFromParts(year, month, day).toString() === filterSemana;

      const matchDateStart = !filterDateStart || row.DATA >= filterDateStart;
      const matchDateEnd = !filterDateEnd || row.DATA <= filterDateEnd;
      return matchPlaca && matchComb && matchCartao && matchFrota && matchOperacao && matchMonth && matchQuinzena && matchSemana && matchDateStart && matchDateEnd;
    }).forEach(f => {
      const stats = byPlaca.get(f.PLACA) || { km: 0, litros: 0 };
      byPlaca.set(f.PLACA, { ...stats, litros: stats.litros + f.LITROS });
    });

    // 2.5 Apply Match Mode logic for consumption matching
    byPlaca.forEach((stats, placa) => {
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, placa));
      const frota = veiculo?.FROTA || kmData.find(k => arePlatesEqual(k.PLACA, placa))?.FROTA;
      
      const matchedFuel = combData.filter(f => {
        const plateMatch = arePlatesEqual(f.PLACA, placa);
        const frotaMatch = frota && f.FROTA && f.FROTA === frota;
        const cartaoMatch = veiculo?.CARTAO && f.CARTAO && f.CARTAO === veiculo.CARTAO;
        
        if (!(plateMatch || frotaMatch || cartaoMatch)) return false;

        // Apply other filters
        const matchComb = !filterCombustivel || f.TIPO_COMBUSTIVEL === filterCombustivel;
        const matchCartao = !filterCartao || f.CARTAO === filterCartao;
        const { month } = getDateParts(f.DATA);
        const matchMonth = !filterMonth || month.toString() === filterMonth;
        const matchDateStart = !filterDateStart || f.DATA >= filterDateStart;
        const matchDateEnd = !filterDateEnd || f.DATA <= filterDateEnd;

        return matchComb && matchCartao && matchMonth && matchDateStart && matchDateEnd;
      });

      const totalLitros = matchedFuel.reduce((acc, curr) => acc + curr.LITROS, 0);
      if (totalLitros > 0) {
        stats.litros = totalLitros;
      }
    });

    // 3. Professional Correction: Add estimated liters for vehicles with KM but no fuel in period
    byPlaca.forEach((stats, placa) => {
      if (stats.km > 0 && stats.litros === 0) {
        const hist = vehicleAverages.get(placa);
        if (hist && hist.kml > 0) {
          stats.litros = stats.km / hist.kml;
        }
      }
    });

    return Array.from(byPlaca.entries()).map(([placa, stats]) => {
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, placa));
      const kmRec = kmData.find(k => arePlatesEqual(k.PLACA, placa));
      const kml = stats.litros > 0 ? Number((stats.km / stats.litros).toFixed(2)) : 0;
      return {
        name: placa,
        frota: kmRec?.FROTA || veiculo?.FROTA || 'N/A',
        coringa: veiculo?.CORINGA,
        kml: kml,
        km: stats.km,
        litros: stats.litros
      };
    }).filter(item => {
      if (item.km <= 0) return false;
      if (useOutlierFilter && item.kml > 0) {
        return item.kml >= 1.0 && item.kml <= 15.0;
      }
      return true;
    }).sort((a, b) => b.kml - a.kml);
  }, [kmData, combData, veiculoData, filterPlaca, filterFrota, filterOperacao, filterCombustivel, filterCartao, filterMonth, filterQuinzena, filterSemana, filterDateStart, filterDateEnd, useOutlierFilter, vehicleAverages]);

  const stats = useMemo(() => {
    // 1. Filter KM base
    const fKM = kmData.filter(row => {
      const matchPlaca = !filterPlaca || arePlatesEqual(row.PLACA, filterPlaca);
      const matchFrota = !filterFrota || row.FROTA === filterFrota;
      const matchOperacao = !filterOperacao || row.OPERACAO === filterOperacao;
      const { month, day, year } = getDateParts(row.DATA);
      const matchMonth = !filterMonth || month.toString() === filterMonth;
      let matchQuinzena = true;
      if (filterQuinzena === '1') matchQuinzena = day <= 15;
      if (filterQuinzena === '2') matchQuinzena = day > 15;
      let matchSemana = true;
      if (filterSemana) matchSemana = getWeekOfMonthFromParts(year, month, day).toString() === filterSemana;
      const matchDateStart = !filterDateStart || row.DATA >= filterDateStart;
      const matchDateEnd = !filterDateEnd || row.DATA <= filterDateEnd;
      return matchPlaca && matchFrota && matchOperacao && matchMonth && matchQuinzena && matchSemana && matchDateStart && matchDateEnd;
    });

    // 2. Filter Fuel base
    const fComb = combData.filter(row => {
      const veiculo = veiculoData.find(v => arePlatesEqual(v.PLACA, row.PLACA)) 
                   || veiculoData.find(v => v.CARTAO === row.CARTAO && row.CARTAO);
      
      const effectivePlaca = veiculo?.PLACA || row.PLACA;
      const effectiveFrota = veiculo?.FROTA || row.FROTA;
      const effectiveCartao = veiculo?.CARTAO || row.CARTAO;

      const matchPlaca = !filterPlaca || arePlatesEqual(effectivePlaca, filterPlaca);
      const matchFrota = !filterFrota || effectiveFrota === filterFrota;
      const matchCartao = !filterCartao || effectiveCartao === filterCartao;
      const matchComb = !filterCombustivel || row.TIPO_COMBUSTIVEL === filterCombustivel;
      
      let matchOperacao = true;
      if (filterOperacao) {
        matchOperacao = kmData.some(km => arePlatesEqual(km.PLACA, effectivePlaca) && km.OPERACAO === filterOperacao);
      }
      const { month, day, year } = getDateParts(row.DATA);
      const matchMonth = !filterMonth || month.toString() === filterMonth;
      let matchQuinzena = true;
      if (filterQuinzena === '1') matchQuinzena = day <= 15;
      if (filterQuinzena === '2') matchQuinzena = day > 15;
      let matchSemana = true;
      if (filterSemana) matchSemana = getWeekOfMonthFromParts(year, month, day).toString() === filterSemana;
      const matchDateStart = !filterDateStart || row.DATA >= filterDateStart;
      const matchDateEnd = !filterDateEnd || row.DATA <= filterDateEnd;
      return matchPlaca && matchComb && matchCartao && matchFrota && matchOperacao && matchMonth && matchQuinzena && matchSemana && matchDateStart && matchDateEnd;
    });

    // 3. Calculate Totals (Unfiltered by outliers to match user expectations)
    const totalKm = fKM.reduce((acc, curr) => acc + (curr.KM_PRODUTIVO > 0 ? curr.KM_PRODUTIVO : (curr.KM_FINAL - curr.KM_INICIAL)), 0);
    const totalLitros = fComb.reduce((acc, curr) => acc + curr.LITROS, 0);
    const totalValor = fComb.reduce((acc, curr) => acc + curr.VALOR, 0);

    // 4. Calculate Average (Affected by Outlier Filter if active)
    let avgKml = 0;
    const dataForAvg = mergedData.filter(row => {
      if (row.KML <= 0 || !isFinite(row.KML)) return false;
      if (useOutlierFilter) return row.KML >= 1.0 && row.KML <= 15.0;
      return true;
    });

    if (avgMethod === 'simple') {
      avgKml = dataForAvg.length > 0 ? dataForAvg.reduce((a, b) => a + b.KML, 0) / dataForAvg.length : 0;
    } else {
      const kmSum = dataForAvg.reduce((a, b) => a + b.DISTANCE, 0);
      const litrosSum = dataForAvg.reduce((a, b) => a + b.LITROS, 0);
      avgKml = litrosSum > 0 ? kmSum / litrosSum : 0;
    }

    return { totalKm, totalLitros, totalValor, avgKml };
  }, [kmData, combData, veiculoData, filterPlaca, filterFrota, filterOperacao, filterCombustivel, filterCartao, filterMonth, filterQuinzena, filterSemana, filterDateStart, filterDateEnd, useOutlierFilter, avgMethod, mergedData]);

  const reportStats = useMemo(() => {
    // Report stats should match dashboard cards for consistency
    return stats;
  }, [stats]);

  const evolutionData = useMemo(() => {
    if (selectedPlaca) {
      return mergedData
        .filter(r => arePlatesEqual(r.PLACA, selectedPlaca))
        .slice(0, 20)
        .reverse();
    } else {
      // Aggregate daily average for the fleet
      const daily = new Map<string, { km: number, litros: number }>();
      mergedData.forEach(r => {
        const stats = daily.get(r.DATA) || { km: 0, litros: 0 };
        daily.set(r.DATA, { km: stats.km + r.DISTANCE, litros: stats.litros + r.LITROS });
      });
      return Array.from(daily.entries())
        .map(([date, s]) => ({ DATA: date, KML: s.litros > 0 ? s.km / s.litros : 0 }))
        .sort((a, b) => a.DATA.localeCompare(b.DATA))
        .slice(-20);
    }
  }, [mergedData, selectedPlaca]);

  const filterOptions = useMemo(() => {
    const placas = new Set<string>();
    const frotas = new Set<string>();
    const operacoes = new Set<string>();
    const combustiveis = new Set<string>();
    const cartoes = new Set<string>();

    kmData.forEach(km => {
      if (km.PLACA) {
        // Check if a similar plate already exists in the set
        const plate = km.PLACA.trim().toUpperCase();
        let exists = false;
        for (const p of placas) {
          if (arePlatesEqual(p, plate)) {
            exists = true;
            break;
          }
        }
        if (!exists) placas.add(plate);
      }
      if (km.FROTA) frotas.add(km.FROTA);
      if (km.OPERACAO) operacoes.add(km.OPERACAO);
    });

    // Also check combData for plates, fuel types and cards
    combData.forEach(comb => {
      if (comb.PLACA) {
        const plate = comb.PLACA.trim().toUpperCase();
        let exists = false;
        for (const p of placas) {
          if (arePlatesEqual(p, plate)) {
            exists = true;
            break;
          }
        }
        if (!exists) placas.add(plate);
      }
      if (comb.TIPO_COMBUSTIVEL) combustiveis.add(comb.TIPO_COMBUSTIVEL);
      if (comb.CARTAO) cartoes.add(comb.CARTAO);
    });

    return {
      placas: Array.from(placas).sort(),
      frotas: Array.from(frotas).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
      operacoes: Array.from(operacoes).sort(),
      combustiveis: Array.from(combustiveis).sort(),
      cartoes: Array.from(cartoes).sort()
    };
  }, [kmData, combData]);

  // Helper to find key in object regardless of case/spaces
  const getVal = (row: any, ...keys: string[]) => {
    const rowKeys = Object.keys(row);
    for (const key of keys) {
      const foundKey = rowKeys.find(rk => 
        rk.trim().toUpperCase() === key.toUpperCase() || 
        rk.trim().toUpperCase().replace(/\s/g, '_') === key.toUpperCase()
      );
      if (foundKey) return row[foundKey];
    }
    return undefined;
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  };

  // Import Handlers
  const transformUrl = (url: string) => {
    const trimmedUrl = url.trim();
    if (!trimmedUrl.includes('docs.google.com/spreadsheets/d/')) return trimmedUrl;
    
    const match = trimmedUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (match && match[1]) {
      const id = match[1];
      let gid = '0';
      const gidMatch = trimmedUrl.match(/gid=([0-9]+)/);
      if (gidMatch && gidMatch[1]) {
        gid = gidMatch[1];
      }
      return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${gid}`;
    }
    return trimmedUrl;
  };

  const handleImportKM = async () => {
    const url = transformUrl(kmUrl);
    if (!url) return;
    setIsLoading(true);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const csvText = await response.text();
      if (csvText.includes('<!DOCTYPE html>')) throw new Error('Planilha PRIVADA');

      const workbook = XLSX.read(csvText, { type: 'string' });
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { raw: false }) as any[];
      
      const processed: BaseKM[] = data.map(row => ({
        PLACA: String(getVal(row, 'PLACA') || '').trim(),
        DATA: parseDate(getVal(row, 'DATA')),
        KM_INICIAL: parseNumeric(getVal(row, 'KM_INICIAL')),
        KM_FINAL: parseNumeric(getVal(row, 'KM_FINAL')),
        KM_PRODUTIVO: parseNumeric(getVal(row, 'KM_PRODUTIVO')),
        OPERACAO: String(getVal(row, 'OPERACAO', 'OPERAÇÃO') || '').trim(),
        FROTA: String(getVal(row, 'FROTA', 'NUMERO FROTA') || '').trim()
      })).filter(item => item.PLACA && item.DATA);

      setKmData(processed);
      setImportStatus(prev => ({ ...prev, km: true }));
    } catch (error: any) {
      console.error(error);
      setImportStatus(prev => ({ ...prev, km: false }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleImportComb = async () => {
    const url = transformUrl(combUrl);
    if (!url) return;
    setIsLoading(true);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const csvText = await response.text();
      if (csvText.includes('<!DOCTYPE html>')) throw new Error('Planilha PRIVADA');

      const workbook = XLSX.read(csvText, { type: 'string' });
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { raw: false }) as any[];
      
      const processed: BaseCombustivel[] = data.map(row => {
        const placa = String(getVal(row, 'PLACA') || '').trim();
        const cartao = String(getVal(row, 'CARTAO', 'CARTÃO', 'NUMERO CARTAO', 'NÚMERO CARTÃO') || '').trim();
        const frota = String(getVal(row, 'FROTA', 'NUMERO FROTA', 'PREFIXO') || '').trim();
        
        return {
          PLACA: placa,
          DATA: parseDate(getVal(row, 'DATA TRANSACAO', 'DATA', 'DATA_TRANSACAO')),
          LITROS: parseNumeric(getVal(row, 'LITROS', 'VOLUME', 'QUANTIDADE', 'QTD', 'LITRAGEM')),
          VALOR: parseNumeric(getVal(row, 'VALOR EMISSAO', 'VALOR', 'PRECO TOTAL', 'TOTAL')),
          TIPO_COMBUSTIVEL: String(getVal(row, 'TIPO COMBUSTIVEL', 'COMBUSTIVEL', 'PRODUTO', 'TIPO_COMBUSTIVEL') || '').trim(),
          CARTAO: cartao,
          FROTA: frota
        };
      }).filter(item => (item.PLACA || item.FROTA) && item.DATA);

      setCombData(processed);
      setImportStatus(prev => ({ ...prev, comb: true }));
    } catch (error: any) {
      console.error(error);
      setImportStatus(prev => ({ ...prev, comb: false }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleImportVeic = async () => {
    const url = transformUrl(veicUrl);
    if (!url) return;
    setIsLoading(true);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const csvText = await response.text();
      if (csvText.includes('<!DOCTYPE html>')) throw new Error('Planilha PRIVADA');

      const workbook = XLSX.read(csvText, { type: 'string' });
      const data = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { raw: false }) as any[];
      
      const processed: BaseVeiculo[] = data.map(row => ({
        PLACA: String(getVal(row, 'PLACA') || '').trim(),
        CARTAO: String(getVal(row, 'CARTAO', 'CARTÃO') || '').trim(),
        FROTA: String(getVal(row, 'NUMERO FROTA', 'FROTA') || '').trim(),
        CORINGA: String(getVal(row, 'CORINGA') || '').trim()
      })).filter(item => item.PLACA);

      setVeiculoData(processed);
      setImportStatus(prev => ({ ...prev, veic: true }));
    } catch (error: any) {
      console.error(error);
      setImportStatus(prev => ({ ...prev, veic: false }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncAll = async () => {
    setIsLoading(true);
    await Promise.all([
      handleImportKM(),
      handleImportComb(),
      handleImportVeic()
    ]);
    setIsLoading(false);
  };

  // Auto-sync on mount
  useEffect(() => {
    handleSyncAll();
  }, []);

  const handleFileUpload = (type: 'comb' | 'veic') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        if (type === 'comb') {
          const processed: BaseCombustivel[] = data.map(row => {
            const placa = String(getVal(row, 'PLACA') || '').trim();
            const rawData = getVal(row, 'DATA TRANSACAO', 'DATA');
            const litros = parseNumeric(getVal(row, 'LITROS'));
            const valor = parseNumeric(getVal(row, 'VALOR EMISSAO', 'VALOR'));
            const tipoComb = String(getVal(row, 'TIPO COMBUSTIVEL', 'COMBUSTIVEL', 'PRODUTO', 'TIPO_COMBUSTIVEL') || '').trim();

            return {
              PLACA: placa,
              DATA: parseDate(rawData),
              LITROS: litros,
              VALOR: valor,
              TIPO_COMBUSTIVEL: tipoComb
            };
          }).filter(item => item.PLACA && item.DATA);
          
          if (processed.length === 0) throw new Error('Nenhum dado de combustível válido encontrado.');
          setCombData(processed);
          setImportStatus(prev => ({ ...prev, comb: true }));
        } else {
          const processed: BaseVeiculo[] = data.map(row => ({
            PLACA: String(getVal(row, 'PLACA') || '').trim(),
            CARTAO: String(getVal(row, 'CARTAO', 'CARTÃO') || '').trim(),
            FROTA: String(getVal(row, 'NUMERO FROTA', 'FROTA') || '').trim()
          })).filter(item => item.PLACA);
          
          if (processed.length === 0) throw new Error('Nenhum dado de veículo válido encontrado.');
          setVeiculoData(processed);
          setImportStatus(prev => ({ ...prev, veic: true }));
        }
      } catch (error: any) {
        alert(`Erro no arquivo Excel: ${error.message}`);
        setImportStatus(prev => ({ ...prev, [type === 'comb' ? 'comb' : 'veic']: false }));
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleExport = () => {
    const reportData = mergedData.filter(r => r.isKMRecord);
    if (reportData.length === 0) return;
    const headers = ['DATA', 'PLACA', 'FROTA', 'OPERACAO', 'KM_INICIAL', 'KM_FINAL', 'KM_PRODUTIVO', 'LITROS', 'VALOR', 'KML'];
    const csvContent = [
      headers.join(','),
      ...reportData.map(row => [
        row.DATA,
        row.PLACA,
        row.FROTA || '',
        row.OPERACAO || '',
        row.KM_INICIAL,
        row.KM_FINAL,
        row.KM_PRODUTIVO,
        row.LITROS,
        row.VALOR,
        row.KML.toFixed(2)
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `relatorio_frota_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const pythonCode = `import pandas as pd

# Carregar as bases
df_km = pd.read_csv('base_km.csv')
df_comb = pd.read_csv('base_combustivel.csv')
df_veiculos = pd.read_csv('base_veiculos.csv')

# Tratamento: Ignorar KM_PRODUTIVO <= 0
df_km = df_km[df_km['KM_PRODUTIVO'] > 0]

# Merge: Chave composta PLACA + DATA
df_merged = pd.merge(
    df_km, 
    df_comb, 
    on=['PLACA', 'DATA'], 
    how='inner', 
    suffixes=('_km', '_comb')
)

# Enriquecer com dados de veículos
df_final = pd.merge(df_merged, df_veiculos, on='PLACA', how='left')

# Cálculo de Consumo por Veículo
consumo_veiculo = df_final.groupby('PLACA').agg({
    'KM_INICIAL': 'min',
    'KM_FINAL': 'max',
    'LITROS': 'sum'
}).reset_index()

consumo_veiculo['KM_TOTAL'] = consumo_veiculo['KM_FINAL'] - consumo_veiculo['KM_INICIAL']
consumo_veiculo['KM_L'] = consumo_veiculo['KM_TOTAL'] / consumo_veiculo['LITROS']

print(consumo_veiculo[['PLACA', 'KM_L']])`;

  const mCode = `let
    BaseKM = Table.SelectRows(TabelaKM, each [KM_PRODUTIVO] > 0),
    BaseComb = TabelaCombustivel,
    
    // Mesclar consultas usando PLACA e DATA
    Merged = Table.NestedJoin(
        BaseKM, {"PLACA", "DATA"}, 
        BaseComb, {"PLACA", "DATA"}, 
        "Comb", JoinKind.Inner
    ),
    
    Expanded = Table.ExpandTableColumn(Merged, "Comb", {"LITROS", "VALOR"}),
    
    // Adicionar coluna de consumo individual (opcional)
    AddKML = Table.AddColumn(Expanded, "KM/L", each ([KM_FINAL] - [KM_INICIAL]) / [LITROS])
in
    AddKML`;

  const daxCode = `Consumo Ponderado = 
VAR TotalKM = SUMX(TabelaMerged, TabelaMerged[KM_FINAL] - TabelaMerged[KM_INICIAL])
VAR TotalLitros = SUM(TabelaMerged[LITROS])
VAR MediaKML = DIVIDE(TotalKM, TotalLitros)

RETURN
IF(
    MediaKML >= 1 && MediaKML <= 50,
    MediaKML,
    BLANK()
)`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans print:bg-white flex flex-col md:flex-row">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: landscape;
            margin: 0.5cm;
          }
          body {
            -webkit-print-color-adjust: exact;
            background: white !important;
          }
          .print-landscape {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          table {
            width: 100% !important;
            table-layout: fixed !important;
          }
          th, td {
            font-size: 8px !important;
            padding: 4px 2px !important;
            word-wrap: break-word !important;
          }
        }
      `}} />
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "fixed left-0 top-0 h-full w-64 bg-white border-r border-slate-200 z-50 transition-transform duration-300 ease-in-out md:translate-x-0 print:hidden",
        isMobileMenuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
      )}>
        <div className="p-6 h-full flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white">
                <Fuel size={24} />
              </div>
              <div>
                <h1 className="font-bold text-xl tracking-tight">FleetFlow</h1>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest -mt-1">Viação UNI</p>
              </div>
            </div>
            <button 
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2 text-slate-400 hover:text-slate-600 md:hidden"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="space-y-1 flex-1">
            <NavItem 
              active={activeTab === 'dashboard'} 
              onClick={() => handleTabChange('dashboard')}
              icon={<LayoutDashboard size={20} />}
              label="Dashboard"
            />
            <NavItem 
              active={activeTab === 'data'} 
              onClick={() => handleTabChange('data')}
              icon={<Database size={20} />}
              label="Base Cruzada"
            />
            <NavItem 
              active={activeTab === 'report'} 
              onClick={() => handleTabChange('report')}
              icon={<FileSpreadsheet size={20} />}
              label="Relatório PDF"
            />
            <NavItem 
              active={activeTab === 'anomalies'} 
              onClick={() => handleTabChange('anomalies')}
              icon={<AlertTriangle size={20} />}
              label="Anomalias"
            />
            <div className="pt-4 pb-2">
              <p className="px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Administrativo</p>
              <NavItem 
                active={activeTab === 'import'} 
                onClick={() => handleTabChange('import')}
                icon={<RefreshCw size={20} />}
                label="Importar Dados"
              />
              <NavItem 
                active={activeTab === 'code'} 
                onClick={() => handleTabChange('code')}
                icon={<Code2 size={20} />}
                label="Scripts & BI"
              />
              <NavItem 
                active={activeTab === 'settings'} 
                onClick={() => handleTabChange('settings')}
                icon={<Settings size={20} />}
                label="Configurações"
              />
            </div>
          </nav>

          <div className="mt-auto pt-8 border-t border-slate-100">
            <button 
              onClick={handleSyncAll}
              disabled={isLoading}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all mb-6"
            >
              {isLoading ? <RefreshCw className="animate-spin" size={18} /> : <RefreshCw size={18} />}
              Sincronizar Tudo
            </button>

            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Status do Sistema</p>
              <div className="flex items-center gap-2 text-sm text-emerald-600 font-medium">
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  mergedData.length > 0 ? "bg-emerald-500 animate-pulse" : "bg-slate-300"
                )} />
                {mergedData.length > 0 ? 'Bases Sincronizadas' : 'Aguardando Dados'}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-4 md:p-8 print:ml-0 print:p-0">
        <header className="flex flex-col gap-6 mb-8 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl md:text-2xl font-bold text-slate-900">Análise de Consumo Real</h2>
                <p className="text-xs md:text-sm text-slate-500">Cruzamento de KM Operacional vs. Transações de Combustível</p>
              </div>
              <button 
                onClick={() => setIsMobileMenuOpen(true)}
                className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 md:hidden"
              >
                <Menu size={20} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 md:gap-3">
              <button 
                onClick={() => {
                  setFilterPlaca('');
                  setFilterFrota('');
                  setFilterOperacao('');
                  setFilterCombustivel('');
                  setFilterCartao('');
                  setFilterMonth('');
                  setFilterQuinzena('');
                  setFilterSemana('');
                  setFilterDateStart('');
                  setFilterDateEnd('');
                  setSelectedPlaca(null);
                }}
                className="flex items-center gap-2 px-3 md:px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-xs md:text-sm font-medium hover:bg-slate-200 transition-colors"
              >
                <RefreshCw size={14} className="md:size-4" />
                <span className="hidden sm:inline">Limpar Filtros</span>
                <span className="sm:hidden">Limpar</span>
              </button>
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 md:px-3 py-2">
                <span className="text-[10px] md:text-xs font-bold text-slate-400 uppercase">Meta:</span>
                <input 
                  type="number" 
                  step="0.1"
                  value={targetKml}
                  onChange={(e) => setTargetKml(Number(e.target.value))}
                  className="w-8 md:w-12 text-xs md:text-sm font-bold text-emerald-600 outline-none"
                />
              </div>
              <button 
                onClick={handleExport}
                className="flex items-center gap-2 px-3 md:px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs md:text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm"
              >
                <Download size={14} className="md:size-4" />
                <span className="hidden sm:inline">Exportar Relatório</span>
                <span className="sm:hidden">Exportar</span>
              </button>
            </div>
          </div>

          {/* Calculation Settings */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-6">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Método de Média</label>
              <div className="flex bg-slate-100 p-1 rounded-lg">
                <button 
                  onClick={() => setAvgMethod('weighted')}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-bold transition-all",
                    avgMethod === 'weighted' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Ponderada
                </button>
                <button 
                  onClick={() => setAvgMethod('simple')}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-bold transition-all",
                    avgMethod === 'simple' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Simples
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Filtro de Outliers</label>
              <button 
                onClick={() => setUseOutlierFilter(!useOutlierFilter)}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                  useOutlierFilter 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700" 
                    : "bg-slate-50 border-slate-200 text-slate-500"
                )}
              >
                {useOutlierFilter ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                {useOutlierFilter ? "Ativado (1-15 km/l)" : "Desativado"}
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Vincular Combustível por</label>
              <div className="flex bg-slate-100 p-1 rounded-lg">
                <button 
                  onClick={() => setMatchMode('plate')}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-bold transition-all",
                    matchMode === 'plate' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Placa
                </button>
                <button 
                  onClick={() => setMatchMode('frota')}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-bold transition-all",
                    matchMode === 'frota' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Frota
                </button>
                <button 
                  onClick={() => setMatchMode('both')}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-bold transition-all",
                    matchMode === 'both' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  Ambos
                </button>
              </div>
            </div>

            <div className="flex-1 hidden lg:block">
              <p className="text-[10px] text-slate-400 leading-tight italic">
                * A média ponderada considera o volume total. A simples é a média das placas.<br/>
                * Outliers removem placas com consumo impossível (ex: &gt; 15km/l) que distorcem o total.
              </p>
            </div>
          </div>

          {/* Advanced Filters Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-9 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Placa</label>
              <select 
                value={filterPlaca}
                onChange={(e) => setFilterPlaca(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todas</option>
                {filterOptions.placas.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Frota</label>
              <select 
                value={filterFrota}
                onChange={(e) => setFilterFrota(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todas</option>
                {filterOptions.frotas.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Nº Cartão</label>
              <select 
                value={filterCartao}
                onChange={(e) => setFilterCartao(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todos</option>
                {filterOptions.cartoes.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Operação</label>
              <select 
                value={filterOperacao}
                onChange={(e) => setFilterOperacao(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todas</option>
                {filterOptions.operacoes.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Combustível</label>
              <select 
                value={filterCombustivel}
                onChange={(e) => setFilterCombustivel(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todos</option>
                {filterOptions.combustiveis.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Mês</label>
              <select 
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todos</option>
                <option value="1">Janeiro</option>
                <option value="2">Fevereiro</option>
                <option value="3">Março</option>
                <option value="4">Abril</option>
                <option value="5">Maio</option>
                <option value="6">Junho</option>
                <option value="7">Julho</option>
                <option value="8">Agosto</option>
                <option value="9">Setembro</option>
                <option value="10">Outubro</option>
                <option value="11">Novembro</option>
                <option value="12">Dezembro</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Quinzena</label>
              <select 
                value={filterQuinzena}
                onChange={(e) => setFilterQuinzena(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todas</option>
                <option value="1">1ª Quinzena (1-15)</option>
                <option value="2">2ª Quinzena (16+)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Semana</label>
              <select 
                value={filterSemana}
                onChange={(e) => setFilterSemana(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              >
                <option value="">Todas</option>
                <option value="1">Semana 1</option>
                <option value="2">Semana 2</option>
                <option value="3">Semana 3</option>
                <option value="4">Semana 4</option>
                <option value="5">Semana 5</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Início</label>
              <input 
                type="date"
                value={filterDateStart}
                onChange={(e) => setFilterDateStart(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Fim</label>
              <input 
                type="date"
                value={filterDateEnd}
                onChange={(e) => setFilterDateEnd(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none"
              />
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {activeTab === 'import' && (
            <motion.div
              key="import"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl mx-auto space-y-8"
            >
              <div className="text-center mb-12">
                <h3 className="text-3xl font-bold text-slate-900 mb-2">Configuração de Fontes</h3>
                <p className="text-slate-500">Conecte suas planilhas para iniciar a análise automatizada</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <ImportCard 
                  title="Base KM"
                  description="Google Sheets (CSV)"
                  icon={<LinkIcon className="text-blue-600" />}
                  status={importStatus.km}
                  action={
                    <div className="space-y-3 mt-4">
                      <div className="text-left">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">URL da Planilha</label>
                        <input 
                          type="text" 
                          value={kmUrl}
                          onChange={(e) => setKmUrl(e.target.value)}
                          placeholder="Cole a URL da planilha aqui"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        />
                        <p className="text-[9px] text-slate-400 mt-1 leading-tight">
                          Certifique-se que a planilha está configurada como <b>"Qualquer pessoa com o link pode ler"</b>.<br/>
                          Se o erro persistir, use: <b>Arquivo &gt; Compartilhar &gt; Publicar na Web</b> (formato CSV).
                        </p>
                      </div>
                      <button 
                        onClick={handleImportKM}
                        disabled={isLoading || !kmUrl}
                        className="w-full flex items-center justify-center gap-2 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 shadow-sm"
                      >
                        {isLoading ? <RefreshCw className="animate-spin" size={16} /> : <RefreshCw size={16} />}
                        Sincronizar Agora
                      </button>
                    </div>
                  }
                />

                <ImportCard 
                  title="Combustível"
                  description="Google Sheets (CSV)"
                  icon={<LinkIcon className="text-emerald-600" />}
                  status={importStatus.comb}
                  action={
                    <div className="space-y-3 mt-4">
                      <div className="text-left">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">URL da Planilha</label>
                        <input 
                          type="text" 
                          value={combUrl}
                          onChange={(e) => setCombUrl(e.target.value)}
                          placeholder="Cole a URL da planilha aqui"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                        />
                      </div>
                      <button 
                        onClick={handleImportComb}
                        disabled={isLoading || !combUrl}
                        className="w-full flex items-center justify-center gap-2 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 shadow-sm"
                      >
                        {isLoading ? <RefreshCw className="animate-spin" size={16} /> : <RefreshCw size={16} />}
                        Sincronizar Agora
                      </button>
                    </div>
                  }
                />

                <ImportCard 
                  title="Veículos"
                  description="Google Sheets (CSV)"
                  icon={<LinkIcon className="text-orange-600" />}
                  status={importStatus.veic}
                  action={
                    <div className="space-y-3 mt-4">
                      <div className="text-left">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">URL da Planilha</label>
                        <input 
                          type="text" 
                          value={veicUrl}
                          onChange={(e) => setVeicUrl(e.target.value)}
                          placeholder="Cole a URL da planilha aqui"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                        />
                      </div>
                      <button 
                        onClick={handleImportVeic}
                        disabled={isLoading || !veicUrl}
                        className="w-full flex items-center justify-center gap-2 py-2 bg-orange-600 text-white rounded-lg text-sm font-bold hover:bg-orange-700 transition-colors disabled:opacity-50 shadow-sm"
                      >
                        {isLoading ? <RefreshCw className="animate-spin" size={16} /> : <RefreshCw size={16} />}
                        Sincronizar Agora
                      </button>
                    </div>
                  }
                />
              </div>

              {mergedData.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-emerald-600 p-8 rounded-3xl text-white flex items-center justify-between shadow-xl shadow-emerald-200"
                >
                  <div>
                    <h4 className="text-2xl font-bold mb-1">Dados Prontos!</h4>
                    <p className="text-emerald-100">Cruzamos {mergedData.length} registros com sucesso.</p>
                  </div>
                  <button 
                    onClick={() => setActiveTab('dashboard')}
                    className="px-8 py-3 bg-white text-emerald-700 rounded-xl font-bold hover:bg-emerald-50 transition-colors shadow-lg"
                  >
                    Ver Dashboard
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {mergedData.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-slate-200">
                  <AlertCircle size={48} className="mx-auto text-slate-300 mb-4" />
                  <h3 className="text-xl font-bold text-slate-400">Nenhum dado importado</h3>
                  <p className="text-slate-400 mb-6">Por favor, importe as bases para visualizar as métricas.</p>
                  <button 
                    onClick={() => setActiveTab('import')}
                    className="px-6 py-2 bg-emerald-600 text-white rounded-lg font-bold"
                  >
                    Ir para Importação
                  </button>
                </div>
              ) : (
                <>
                  {/* Stats Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatCard 
                      label="KM Total" 
                      value={stats.totalKm.toLocaleString()} 
                      unit="km"
                      icon={<TrendingUp className="text-emerald-600" />}
                      trend="Calculado"
                    />
                    <StatCard 
                      label="Consumo Total" 
                      value={stats.totalLitros.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 
                      unit="L"
                      icon={<Fuel className="text-blue-600" />}
                      trend="Calculado"
                    />
                    <StatCard 
                      label="Média KM/L" 
                      value={stats.avgKml.toFixed(2)} 
                      unit="km/l"
                      icon={<BarChart3 className="text-orange-600" />}
                      trend="Ponderada"
                    />
                    <StatCard 
                      label="Custo Total" 
                      value={stats.totalValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} 
                      unit=""
                      icon={<AlertCircle className="text-rose-600" />}
                      trend={`${mergedData.length} Registros KM`}
                    />
                  </div>

                  {/* Charts Section */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold flex items-center gap-2">
                          <Truck size={20} className="text-slate-400" />
                          Consumo por Veículo (KM/L)
                        </h3>
                        <button 
                          onClick={() => window.print()}
                          className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all print:hidden"
                          title="Imprimir Dashboard"
                        >
                          <Printer size={18} />
                        </button>
                      </div>
                      <div className="overflow-y-auto pr-2" style={{ height: Math.max(300, chartData.length * 45) + 'px', maxHeight: '600px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart 
                            data={chartData} 
                            layout="vertical"
                            margin={{ left: 40, right: 40 }}
                            onClick={(data) => {
                              if (data && data.activePayload && data.activePayload.length > 0) {
                                setSelectedPlaca(data.activePayload[0].payload.name);
                              }
                            }}
                          >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                            <XAxis type="number" domain={[0, 'auto']} hide />
                            <YAxis 
                              dataKey="name" 
                              type="category" 
                              width={100} 
                              axisLine={false} 
                              tickLine={false}
                              tick={(props) => {
                                const { x, y, payload } = props;
                                const entry = chartData.find(d => d.name === payload.value);
                                return (
                                  <g transform={`translate(${x},${y})`}>
                                    <text x={-10} y={0} dy={4} textAnchor="end" fill="#1e293b" fontSize={11} fontWeight={600}>
                                      {payload.value}
                                    </text>
                                    <text x={-10} y={12} dy={4} textAnchor="end" fill="#94a3b8" fontSize={8}>
                                      Frota: {entry?.frota || 'N/A'}
                                    </text>
                                  </g>
                                );
                              }}
                            />
                            <Tooltip 
                              cursor={{ fill: '#f8fafc', cursor: 'pointer' }}
                              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                              formatter={(value: any) => [Number(value).toFixed(2) + ' km/l', 'Consumo']}
                            />
                            <Bar dataKey="kml" radius={[0, 4, 4, 0]} barSize={20} cursor="pointer">
                              {chartData.map((entry, index) => (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={entry.kml < targetKml ? '#ef4444' : '#10b981'}
                                  stroke={selectedPlaca === entry.name ? '#000' : 'none'}
                                  strokeWidth={2}
                                />
                              ))}
                              <LabelList 
                                dataKey="kml" 
                                position="right" 
                                formatter={(val: number) => val.toFixed(2)}
                                style={{ fontSize: '11px', fontWeight: 'bold', fill: '#64748b' }} 
                              />
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold flex items-center gap-2">
                          <TrendingUp size={20} className="text-slate-400" />
                          {selectedPlaca ? `Evolução: ${selectedPlaca}` : 'Evolução Média da Frota'}
                        </h3>
                        {selectedPlaca && (
                          <button 
                            onClick={() => setSelectedPlaca(null)}
                            className="text-[10px] font-bold text-blue-600 hover:underline"
                          >
                            Ver Média Geral
                          </button>
                        )}
                      </div>
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={evolutionData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis 
                              dataKey="DATA" 
                              axisLine={false} 
                              tickLine={false} 
                              tick={{ fontSize: 9 }}
                              tickFormatter={formatDate}
                            />
                            <YAxis 
                              axisLine={false} 
                              tickLine={false} 
                              tick={{ fontSize: 10 }}
                              domain={[0, 'auto']}
                            />
                            <Tooltip 
                              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                              formatter={(val: any) => [Number(val).toFixed(2) + ' km/l', 'Média']}
                              labelFormatter={formatDate}
                            />
                            <Line 
                              type="monotone" 
                              dataKey="KML" 
                              stroke={selectedPlaca ? "#10b981" : "#6366f1"} 
                              strokeWidth={3} 
                              dot={{ r: 4, fill: selectedPlaca ? "#10b981" : "#6366f1", strokeWidth: 2, stroke: "#fff" }}
                              activeDot={{ r: 6 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {activeTab === 'data' && (
            <motion.div
              key="data"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="p-6 border-bottom border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold">
                    <Database size={12} />
                    {mergedData.length} REGISTROS CRUZADOS
                  </div>
                </div>
                <div className="text-xs text-slate-400 font-medium">
                  Chave de Cruzamento: <span className="text-slate-600 font-bold">PLACA + DATA</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 border-y border-slate-200">
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Data</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Veículo</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Combustível</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Operação</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">KM Inicial</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">KM Final</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">KM Produtivo</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Litros</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Consumo</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mergedData.map((row, i) => (
                      <tr key={i} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-6 py-4 text-sm font-medium text-slate-600">
                          {formatDate(row.DATA)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-slate-900">{row.PLACA}</span>
                            <span className="text-xs text-slate-400">Frota: {row.FROTA || 'N/A'}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600">{row.TIPO_COMBUSTIVEL || '-'}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{row.OPERACAO || 'N/A'}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{row.KM_INICIAL.toLocaleString()}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{row.KM_FINAL.toLocaleString()}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{row.KM_PRODUTIVO.toLocaleString()}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{row.LITROS > 0 ? `${row.LITROS.toFixed(1)} L` : '-'}</td>
                        <td className="px-6 py-4">
                          {row.LITROS > 0 ? (
                            <span className={cn(
                              "text-sm font-bold",
                              row.KML < targetKml ? "text-rose-600" : "text-emerald-600"
                            )}>
                              {row.KML.toFixed(2)} km/l
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Sem abastecimento</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {row.LITROS > 0 && (
                            <div className={cn(
                              "w-2 h-2 rounded-full",
                              row.KML < targetKml ? "bg-rose-500" : "bg-emerald-500"
                            )} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'report' && (
            <motion.div
              key="report"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8 print:m-0 print:p-0 print-landscape"
            >
              <div className="flex items-center justify-between bg-white p-6 rounded-2xl border border-slate-200 shadow-sm print:shadow-none print:border-none">
                <div>
                  <h3 className="text-2xl font-black text-slate-900">Relatório {reportView === 'consolidated' ? 'Consolidado' : 'Expandido'} de Frota</h3>
                  <p className="text-slate-500 text-sm">Gerado em {new Date().toLocaleString('pt-BR')}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex bg-slate-100 p-1 rounded-xl print:hidden">
                    <button 
                      onClick={() => setReportView('consolidated')}
                      className={cn(
                        "px-4 py-2 rounded-lg text-xs font-bold transition-all",
                        reportView === 'consolidated' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      Consolidado
                    </button>
                    <button 
                      onClick={() => setReportView('expanded')}
                      className={cn(
                        "px-4 py-2 rounded-lg text-xs font-bold transition-all",
                        reportView === 'expanded' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      Expandido
                    </button>
                  </div>
                  <button 
                    onClick={() => {
                      window.focus();
                      setTimeout(() => {
                        window.print();
                      }, 500);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all print:hidden"
                  >
                    <Printer size={18} />
                    Imprimir PDF
                  </button>
                  <button 
                    onClick={() => {
                      // Set a meaningful title for the PDF file
                      const date = new Date().toISOString().split('T')[0];
                      const originalTitle = document.title;
                      document.title = `Relatorio_Frota_UNI_${date}`;
                      window.focus();
                      window.print();
                      // Restore title after print dialog opens
                      setTimeout(() => { document.title = originalTitle; }, 1000);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-all print:hidden"
                  >
                    <Download size={18} />
                    Salvar PDF
                  </button>
                </div>
              </div>

              {/* Print Header Info */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs font-medium text-slate-600">
                <div><span className="text-slate-400 uppercase block text-[10px]">Placa:</span> {filterPlaca || 'Todas'}</div>
                <div><span className="text-slate-400 uppercase block text-[10px]">Frota:</span> {filterFrota || 'Todas'}</div>
                <div><span className="text-slate-400 uppercase block text-[10px]">Operação:</span> {filterOperacao || 'Todas'}</div>
                <div><span className="text-slate-400 uppercase block text-[10px]">Período:</span> {filterMonth ? `Mês ${filterMonth}` : 'Todo o período'}</div>
              </div>

              {/* Stats Summary for Report */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">KM Total</p>
                  <p className="text-xl font-black text-slate-900">{stats.totalKm.toLocaleString()} <span className="text-xs font-medium text-slate-400">km</span></p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Consumo Total</p>
                  <p className="text-xl font-black text-slate-900">{stats.totalLitros.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} <span className="text-xs font-medium text-slate-400">L</span></p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Média KM/L</p>
                  <p className="text-xl font-black text-emerald-600">{stats.avgKml.toFixed(2)} <span className="text-xs font-medium text-slate-400">km/l</span></p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Custo Total Combustível</p>
                  <p className="text-xl font-black text-blue-600">{stats.totalValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                </div>
              </div>

              {/* Consolidated Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 bg-slate-50 border-b border-slate-200">
                  <h4 className="font-bold text-slate-800 flex items-center gap-2">
                    <Database size={16} className="text-slate-400" />
                    Detalhamento dos Registros
                  </h4>
                </div>
                <table className="w-full text-left border-collapse text-[10px] sm:text-xs">
                  <thead>
                    <tr className="bg-slate-100/50 border-b border-slate-200">
                      {reportView === 'expanded' && <th className="px-2 py-3 font-bold text-slate-600 uppercase">Data</th>}
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase">Placa</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase">Frota</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase">Operação</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase text-right">KM Inicial</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase text-right">KM Final</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase text-right">KM Prod.</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase text-right">Litros</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase text-right">Média KM/L</th>
                      <th className="px-2 py-3 font-bold text-slate-600 uppercase text-right">Custo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(reportView === 'consolidated' ? consolidatedReportData : mergedData).map((row: any, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        {reportView === 'expanded' && <td className="px-2 py-2 text-slate-500 whitespace-nowrap">{formatDate(row.DATA)}</td>}
                        <td className="px-2 py-2 font-bold text-slate-900">{row.placa || row.PLACA}</td>
                        <td className="px-2 py-2 text-slate-500">{row.frota || row.FROTA || 'N/A'}</td>
                        <td className="px-2 py-2 text-slate-500">{row.operacao || row.OPERACAO || 'N/A'}</td>
                        <td className="px-2 py-2 text-right text-slate-600">{(row.kmInicial !== undefined ? row.kmInicial : row.KM_INICIAL).toLocaleString()}</td>
                        <td className="px-2 py-2 text-right text-slate-600">{(row.kmFinal !== undefined ? row.kmFinal : row.KM_FINAL).toLocaleString()}</td>
                        <td className="px-2 py-2 text-right text-slate-600">{(row.km !== undefined ? row.km : row.DISTANCE).toLocaleString()}</td>
                        <td className="px-2 py-2 text-right text-slate-600">{(row.litros !== undefined ? row.litros : row.LITROS) > 0 ? (row.litros !== undefined ? row.litros : row.LITROS).toFixed(2) : '-'}</td>
                        <td className="px-2 py-2 text-right font-bold">
                          {(row.litros !== undefined ? row.litros > 0 : row.LITROS > 0) ? (
                            <span className={(row.kml !== undefined ? row.kml : row.KML) < targetKml ? "text-rose-600" : "text-emerald-600"}>
                              {(row.kml !== undefined ? row.kml : row.KML).toFixed(2)}
                            </span>
                          ) : '-'}
                        </td>
                        <td className="px-2 py-2 text-right text-slate-600">
                          {(row.valor !== undefined ? row.valor : row.VALOR) > 0 ? (row.valor !== undefined ? row.valor : row.VALOR).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-bold border-t-2 border-slate-200">
                      <td colSpan={reportView === 'expanded' ? 6 : 5} className="px-2 py-3 text-right text-slate-800">TOTAIS CONSOLIDADOS:</td>
                      <td className="px-2 py-3 text-right text-slate-900">{reportStats.totalKm.toLocaleString()}</td>
                      <td className="px-2 py-3 text-right text-slate-900">{reportStats.totalLitros.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="px-2 py-3 text-right text-emerald-600">{reportStats.avgKml.toFixed(2)}</td>
                      <td className="px-2 py-3 text-right text-blue-600">{reportStats.totalValor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'anomalies' && (
            <motion.div
              key="anomalies"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-slate-900">Anomalias e Inconsistências</h3>
                  <p className="text-slate-500">Registros que apresentam comportamento fora do padrão ou dados faltantes.</p>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 bg-rose-50 text-rose-700 rounded-xl border border-rose-100">
                  <AlertTriangle size={18} />
                  <span className="font-bold">{anomaliesData.length} Alertas Encontrados</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="px-6 py-4 font-bold text-slate-600 uppercase text-xs">Placa / Frota</th>
                      <th className="px-6 py-4 font-bold text-slate-600 uppercase text-xs">Data</th>
                      <th className="px-6 py-4 font-bold text-slate-600 uppercase text-xs text-right">KM Percorrido</th>
                      <th className="px-6 py-4 font-bold text-slate-600 uppercase text-xs text-right">Litros</th>
                      <th className="px-6 py-4 font-bold text-slate-600 uppercase text-xs text-right">Média</th>
                      <th className="px-6 py-4 font-bold text-slate-600 uppercase text-xs">Motivo da Anomalia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {anomaliesData.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-slate-400 italic">
                          Nenhuma anomalia detectada com os filtros atuais.
                        </td>
                      </tr>
                    ) : (
                      anomaliesData.map((row: any, i) => (
                        <tr key={i} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-900">{row.PLACA}</span>
                              <span className="text-xs text-slate-500">{row.FROTA || 'N/A'}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-slate-600 text-sm">{formatDate(row.DATA)}</td>
                          <td className="px-6 py-4 text-right text-slate-900 font-medium">{row.DISTANCE.toLocaleString()} km</td>
                          <td className="px-6 py-4 text-right text-slate-900 font-medium">{row.LITROS > 0 ? row.LITROS.toFixed(2) : '-'} L</td>
                          <td className="px-6 py-4 text-right">
                            <span className={cn(
                              "px-2 py-1 rounded-md text-xs font-bold",
                              row.KML < 1 || row.KML > 15 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"
                            )}>
                              {row.KML > 0 ? `${row.KML.toFixed(2)} km/l` : '-'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-rose-600 font-medium text-sm">
                              <AlertCircle size={14} />
                              {row.reason}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-6 rounded-2xl">
                <h4 className="font-bold text-amber-800 mb-2 flex items-center gap-2">
                  <Info size={18} />
                  Sobre as Anomalias
                </h4>
                <p className="text-sm text-amber-700 leading-relaxed">
                  O sistema identifica anomalias baseando-se em limites físicos e operacionais. 
                  Consumos abaixo de 1.0 km/l ou acima de 15.0 km/l são considerados suspeitos para veículos pesados. 
                  Registros de KM sem abastecimento ou abastecimentos sem KM indicam falhas na coleta de dados ou abastecimentos realizados fora do período de medição.
                </p>
              </div>
            </motion.div>
          )}

          {activeTab === 'code' && (
            <motion.div
              key="code"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="grid grid-cols-1 gap-8"
            >
              <CodeBlock 
                title="Script Python (Pandas)" 
                description="Lógica para Merge e Cálculo Automático"
                code={pythonCode} 
                language="python"
              />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <CodeBlock 
                  title="Power Query (M)" 
                  description="Lógica de ETL para Power BI"
                  code={mCode} 
                  language="m"
                />
                <CodeBlock 
                  title="Medida DAX" 
                  description="Consumo Ponderado com Outliers"
                  code={daxCode} 
                  language="dax"
                />
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Password Management */}
                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600">
                      <Key size={24} />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">Gerenciamento de Senhas</h3>
                      <p className="text-slate-500 text-sm">Configure o acesso às áreas restritas</p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase">Senha: Importar Dados</label>
                      <div className="flex gap-2">
                        <input 
                          type="password" 
                          value={passwords.import}
                          onChange={(e) => setPasswords(prev => ({ ...prev, import: e.target.value }))}
                          className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase">Senha: Scripts & BI</label>
                      <div className="flex gap-2">
                        <input 
                          type="password" 
                          value={passwords.code}
                          onChange={(e) => setPasswords(prev => ({ ...prev, code: e.target.value }))}
                          className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase">Senha: Configurações</label>
                      <div className="flex gap-2">
                        <input 
                          type="password" 
                          value={passwords.settings}
                          onChange={(e) => setPasswords(prev => ({ ...prev, settings: e.target.value }))}
                          className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex gap-3">
                      <Info className="text-amber-600 shrink-0" size={20} />
                      <p className="text-xs text-amber-700 leading-relaxed">
                        As senhas são armazenadas apenas na sessão atual. Ao atualizar a página, elas retornarão aos valores padrão.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Documentation / Calculation Models */}
                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-blue-50 rounded-xl text-blue-600">
                      <Info size={24} />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">Modelos de Cálculo</h3>
                      <p className="text-slate-500 text-sm">Documentação técnica das métricas</p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100">
                      <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Média de KM/L (Ponderada)
                      </h4>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        O cálculo da média não é uma média simples das médias diárias. Utilizamos a <b>Média Ponderada</b>:
                        <br/><br/>
                        <code className="bg-slate-200 px-2 py-1 rounded text-xs">Σ(KM Produtivo) / Σ(Litros Abastecidos)</code>
                        <br/><br/>
                        Isso garante que dias com maior quilometragem tenham o peso correto no resultado final da frota.
                      </p>
                    </div>

                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100">
                      <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                        Evolução com Litragem (Pro-rata)
                      </h4>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Para registros de KM sem abastecimento direto no dia, o sistema aplica uma <b>distribuição pro-rata</b> baseada no consumo total do veículo no período filtrado. 
                        <br/><br/>
                        Se o veículo não teve abastecimentos no período, utilizamos o <b>Histórico de Performance</b> do veículo (Média Global) para estimar o consumo diário e manter a integridade dos gráficos de tendência.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Password Prompt Modal */}
      <AnimatePresence>
        {showPasswordPrompt && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm print:hidden">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8 text-center">
                <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Lock size={32} />
                </div>
                <h3 className="text-2xl font-black text-slate-900 mb-2">Área Restrita</h3>
                <p className="text-slate-500 mb-8">Esta aba é protegida por senha. Por favor, insira a credencial de acesso.</p>
                
                <div className="space-y-4">
                  <div className="relative">
                    <input 
                      type="password" 
                      autoFocus
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && verifyPassword()}
                      placeholder="Digite a senha"
                      className={cn(
                        "w-full px-6 py-4 bg-slate-50 border rounded-2xl outline-none transition-all text-center text-lg font-bold tracking-widest",
                        passwordError ? "border-rose-500 ring-4 ring-rose-50" : "border-slate-200 focus:ring-4 focus:ring-emerald-100"
                      )}
                    />
                    {passwordError && (
                      <motion.p 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-rose-500 text-xs font-bold mt-2"
                      >
                        Senha incorreta. Tente novamente.
                      </motion.p>
                    )}
                  </div>
                  
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setShowPasswordPrompt(false)}
                      className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-colors"
                    >
                      Cancelar
                    </button>
                    <button 
                      onClick={verifyPassword}
                      className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200"
                    >
                      Acessar
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavItem({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
        active 
          ? "bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50" 
          : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function StatCard({ label, value, unit, icon, trend }: { label: string; value: string; unit: string; icon: React.ReactNode; trend: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <div className="p-2 bg-slate-50 rounded-lg">
          {icon}
        </div>
        <span className={cn(
          "text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider",
          trend.includes('+') ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
        )}>
          {trend}
        </span>
      </div>
      <div className="flex flex-col">
        <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">{label}</span>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold text-slate-900">{value}</span>
          <span className="text-sm font-medium text-slate-400">{unit}</span>
        </div>
      </div>
    </div>
  );
}

function ImportCard({ title, description, icon, action, status }: { title: string; description: string; icon: React.ReactNode; action: React.ReactNode; status?: boolean }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center text-center">
      <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center mb-4">
        {icon}
      </div>
      <h4 className="font-bold text-slate-900">{title}</h4>
      <p className="text-xs text-slate-500 mb-2">{description}</p>
      
      {status !== undefined && (
        <div className={cn(
          "flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest mb-2",
          status ? "text-emerald-600" : "text-rose-600"
        )}>
          {status ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
          {status ? 'Conectado' : 'Erro'}
        </div>
      )}

      <div className="w-full mt-auto">
        {action}
      </div>
    </div>
  );
}

function CodeBlock({ title, description, code, language }: { title: string; description: string; code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
      <div className="px-6 py-4 bg-slate-800/50 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h4 className="text-white font-bold text-sm">{title}</h4>
          <p className="text-slate-400 text-xs">{description}</p>
        </div>
        <button 
          onClick={handleCopy}
          className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-xs font-medium transition-colors flex items-center gap-2"
        >
          {copied ? 'Copiado!' : 'Copiar Código'}
        </button>
      </div>
      <div className="p-6 overflow-x-auto">
        <pre className="text-emerald-400 font-mono text-sm leading-relaxed">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}
