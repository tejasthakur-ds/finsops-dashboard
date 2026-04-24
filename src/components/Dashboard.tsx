import React, { useMemo, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, PieChart, Pie, Cell
} from 'recharts';
import {
  format, parseISO, startOfMonth, endOfMonth, subMonths, subDays, addMonths,
  differenceInDays, eachDayOfInterval, startOfYear, getDaysInMonth, getDay
} from 'date-fns';
import { DAILY_METRICS, DEALS, VENDORS, SERVICES, CLIENTS } from '../mockData';
import { TrendingUp, TrendingDown, Calendar, Download, ChevronDown } from 'lucide-react';
import { cn } from '../lib/utils';

const TODAY = new Date('2026-04-17');
const fmt   = (d: Date) => format(d, 'yyyy-MM-dd');
const BURN_CAP = 2000000;

const QUICK_RANGES = [
  { id: '7d',  label: 'Last 7 Days',   start: fmt(subDays(TODAY, 6)),                 end: fmt(TODAY) },
  { id: '2w',  label: 'Last 2 Weeks',  start: fmt(subDays(TODAY, 13)),                end: fmt(TODAY) },
  { id: '4w',  label: 'Last 4 Weeks',  start: fmt(subDays(TODAY, 27)),                end: fmt(TODAY) },
  { id: '30d', label: 'Last 30 Days',  start: fmt(subDays(TODAY, 29)),                end: fmt(TODAY) },
  { id: 'mtd', label: 'Month to Date', start: fmt(startOfMonth(TODAY)),               end: fmt(TODAY) },
  { id: 'lm',  label: 'Last Month',    start: fmt(startOfMonth(subMonths(TODAY, 1))), end: fmt(endOfMonth(subMonths(TODAY, 1))) },
  { id: '3m',  label: 'Last 3 Months', start: fmt(subMonths(TODAY, 3)),               end: fmt(TODAY) },
  { id: 'ytd', label: 'Year to Date',  start: fmt(startOfYear(TODAY)),                end: fmt(TODAY) },
];

function downloadCSV(filename: string, headers: string[], rows: string[][]) {
  const content = [headers, ...rows]
    .map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([content], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

const TOOLTIP_STYLE = { borderRadius: '6px', border: '1px solid #E4E6E8', boxShadow: '0 2px 8px rgb(0 0 0/0.08)', fontSize: 12 };

export default function Dashboard() {
  // ── Tab & date range ──────────────────────────────────────────────────────
  const [activeTab,    setActiveTab]    = useState<'margins' | 'costs'>('margins');
  const [rangeStart,   setRangeStart]   = useState(QUICK_RANGES.find(r => r.id === '4w')!.start);
  const [rangeEnd,     setRangeEnd]     = useState(QUICK_RANGES.find(r => r.id === '4w')!.end);
  const [activePreset, setActivePreset] = useState('4w');
  const [pickerOpen,   setPickerOpen]   = useState(false);

  // ── Margins tab filters ──────────────────────────────────────────────────
  const [marginsClient,  setMarginsClient]  = useState('all');
  const [marginsService, setMarginsService] = useState('all');
  const [marginsMode,    setMarginsMode]    = useState('all');
  const [marginsMonthA,       setMarginsMonthA]       = useState(format(TODAY, 'yyyy-MM'));
  const [marginsCompareMonth, setMarginsCompareMonth] = useState('');
  const [marginsMasterMonth,  setMarginsMasterMonth]  = useState(format(TODAY, 'yyyy-MM'));

  // ── Costs tab filters ────────────────────────────────────────────────────
  const [costsClient,  setCostsClient]  = useState('all');
  const [costsVendor,  setCostsVendor]  = useState('all');
  const [costsService, setCostsService] = useState('all');
  const [costsMode,    setCostsMode]    = useState('all');
  const [costsMonthA,  setCostsMonthA]  = useState(format(TODAY, 'yyyy-MM'));
  const [costsMonthB,  setCostsMonthB]  = useState(format(subMonths(TODAY, 1), 'yyyy-MM'));

  // ── Date-sliced base pool ─────────────────────────────────────────────────
  const dateRange = useMemo(() => ({ start: rangeStart, end: rangeEnd }), [rangeStart, rangeEnd]);

  const rangeMetrics = useMemo(() =>
    DAILY_METRICS.filter(m => m.date >= dateRange.start && m.date <= dateRange.end),
  [dateRange]);

  // ── Margins filtered metrics ──────────────────────────────────────────────
  const marginsFilteredMetrics = useMemo(() => {
    return rangeMetrics.filter(m => {
      const deal = DEALS.find(d => d.id === m.dealId);
      if (!deal) return false;
      const clientOk  = marginsClient  === 'all' || deal.clientId  === marginsClient;
      const serviceOk = marginsService === 'all' || deal.serviceId === marginsService;
      const modeOk = (marginsMode === 'all' && deal.isBillable)
        || (marginsMode === 'Live API'   && deal.mode === 'Live API')
        || (marginsMode === 'Live Batch' && deal.mode === 'Batch' && deal.batchSubtype === 'live');
      return clientOk && serviceOk && modeOk;
    });
  }, [rangeMetrics, marginsClient, marginsService, marginsMode]);

  // ── Costs filtered metrics ────────────────────────────────────────────────
  const costsFilteredMetrics = useMemo(() => {
    return rangeMetrics.filter(m => {
      const deal = DEALS.find(d => d.id === m.dealId);
      if (!deal) return false;
      const modeOk = costsMode === 'all'
        || (costsMode === 'Live API'   && deal.mode === 'Live API')
        || (costsMode === 'Live Batch' && deal.mode === 'Batch' && deal.batchSubtype === 'live')
        || (costsMode === 'POC'        && deal.mode === 'Batch' && deal.batchSubtype === 'poc')
        || (costsMode === 'One-time'   && deal.mode === 'Batch' && deal.batchSubtype === 'onetime')
        || (costsMode === 'Staging'    && deal.mode === 'Batch' && deal.batchSubtype === 'staging');
      return (costsClient  === 'all' || deal.clientId  === costsClient)
          && (costsVendor  === 'all' || m.vendorId    === costsVendor)
          && (costsService === 'all' || deal.serviceId === costsService)
          && modeOk;
    });
  }, [rangeMetrics, costsClient, costsVendor, costsService, costsMode]);

  // All-time costs pool (no date slice) — for daily cost comparison chart
  const allCostsMetrics = useMemo(() => {
    return DAILY_METRICS.filter(m => {
      const deal = DEALS.find(d => d.id === m.dealId);
      if (!deal) return false;
      return (costsVendor  === 'all' || m.vendorId    === costsVendor)
          && (costsService === 'all' || deal.serviceId === costsService);
    });
  }, [costsVendor, costsService]);

  // ── Raw month A metrics (unfiltered) — for margins daily chart ───────────
  const currentMonthRawMetrics = useMemo(() =>
    DAILY_METRICS.filter(m => m.date.startsWith(marginsMonthA)),
  [marginsMonthA]);

  // ── Margins aggregated stats ──────────────────────────────────────────────
  const marginsStats = useMemo(() => {
    const rev  = marginsFilteredMetrics.reduce((a, m) => a + m.revenue, 0);
    const cost = marginsFilteredMetrics.reduce((a, m) => a + m.vendorCost, 0);
    const margin = rev - cost;
    return { rev, cost, margin, marginPct: rev > 0 ? (margin / rev) * 100 : 0 };
  }, [marginsFilteredMetrics]);

  // ── Costs aggregated stats ────────────────────────────────────────────────
  const costsStats = useMemo(() => {
    const totalRequests          = costsFilteredMetrics.reduce((a, m) => a + m.totalRequests, 0);
    const payableRequests        = costsFilteredMetrics.reduce((a, m) => a + m.vendorSuccessRequests, 0);
    const unsuccessfulRequests   = totalRequests - payableRequests;
    const payableCost            = costsFilteredMetrics.reduce((a, m) =>
      a + (m.totalRequests > 0 ? m.vendorCost * (m.vendorSuccessRequests / m.totalRequests) : 0), 0);
    const clientBillableRequests = costsFilteredMetrics.reduce((a, m) => a + m.billableRequests, 0);
    const clientBillableCost     = costsFilteredMetrics.reduce((a, m) =>
      a + (m.totalRequests > 0 ? m.vendorCost * (m.billableRequests / m.totalRequests) : 0), 0);
    return { totalRequests, unsuccessfulRequests, payableRequests, payableCost, clientBillableRequests, clientBillableCost };
  }, [costsFilteredMetrics]);

  // ── Cost projections ─────────────────────────────────────────────────────
  const costsProjections = useMemo(() => {
    const currentMonth = format(TODAY, 'yyyy-MM');
    const currentDay   = TODAY.getDate();
    const prev3Months  = [1, 2, 3].map(n => format(subMonths(TODAY, n), 'yyyy-MM'));

    const passesFilters = (m: { dealId: string; vendorId: string }) => {
      const deal = DEALS.find(d => d.id === m.dealId);
      if (!deal) return false;
      const modeOk = costsMode === 'all'
        || (costsMode === 'Live API'   && deal.mode === 'Live API')
        || (costsMode === 'Live Batch' && deal.mode === 'Batch' && deal.batchSubtype === 'live')
        || (costsMode === 'POC'        && deal.mode === 'Batch' && deal.batchSubtype === 'poc')
        || (costsMode === 'One-time'   && deal.mode === 'Batch' && deal.batchSubtype === 'onetime')
        || (costsMode === 'Staging'    && deal.mode === 'Batch' && deal.batchSubtype === 'staging');
      return (costsClient  === 'all' || deal.clientId  === costsClient)
          && (costsVendor  === 'all' || m.vendorId     === costsVendor)
          && (costsService === 'all' || deal.serviceId === costsService)
          && modeOk;
    };

    const monthTotals = prev3Months.map(month =>
      DAILY_METRICS.filter(m => m.date.startsWith(month) && passesFilters(m))
        .reduce((a, m) => a + m.vendorCost, 0)
    );
    const prev3MonthAvg = monthTotals.reduce((a, v) => a + v, 0) / 3;

    const currMonthMtd = DAILY_METRICS
      .filter(m => m.date.startsWith(currentMonth) && passesFilters(m))
      .reduce((a, m) => a + m.vendorCost, 0);

    const prevMonthRemaining = DAILY_METRICS
      .filter(m => m.date.startsWith(prev3Months[0])
        && parseInt(m.date.split('-')[2], 10) >= currentDay
        && passesFilters(m))
      .reduce((a, m) => a + m.vendorCost, 0);

    const growthRate   = prevMonthRemaining > 0 ? currMonthMtd / prevMonthRemaining : null;
    const projectedNow = growthRate != null ? monthTotals[0] * growthRate : null;

    const prevMonthDays = getDaysInMonth(parseISO(`${prev3Months[0]}-01`));

    return {
      prev3MonthAvg,
      months: prev3Months.map((month, i) => ({ month, cost: monthTotals[i] })),
      growthRate,
      projectedNow,
      currentDay,
      prevMonthDays,
      prevMonthLabel: format(parseISO(`${prev3Months[0]}-01`), 'MMM yyyy'),
    };
  }, [costsClient, costsVendor, costsService, costsMode]);

  // ── Live API vs Batch split ───────────────────────────────────────────────
  const modeSplit = useMemo(() => {
    let liveApiRev = 0, liveApiCost = 0, batchRev = 0, batchCost = 0;
    marginsFilteredMetrics.forEach(m => {
      const deal = DEALS.find(d => d.id === m.dealId);
      if (!deal) return;
      if (deal.mode === 'Live API') { liveApiRev += m.revenue; liveApiCost += m.vendorCost; }
      else                          { batchRev   += m.revenue; batchCost   += m.vendorCost; }
    });
    const liveApiMargin = liveApiRev - liveApiCost;
    const batchMargin   = batchRev   - batchCost;
    return {
      liveApiRev, batchRev, liveApiCost, batchCost,
      revenueRatio: batchRev  > 0 ? liveApiRev  / batchRev  : null,
      costRatio:    batchCost > 0 ? liveApiCost / batchCost : null,
    };
  }, [marginsFilteredMetrics]);

  // ── Daily margin trend (selected month A, unfiltered) ────────────────────
  const marginsDailyData = useMemo(() => {
    const monthStart = startOfMonth(parseISO(`${marginsMonthA}-01`));
    const monthEnd   = marginsMonthA === format(TODAY, 'yyyy-MM') ? TODAY : endOfMonth(monthStart);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    return days.map(d => {
      const ds  = fmt(d);
      const dm  = currentMonthRawMetrics.filter(m => m.date === ds);
      const rev  = dm.reduce((a, m) => a + m.revenue, 0);
      const cost = dm.reduce((a, m) => a + m.vendorCost, 0);
      const marginPct = rev > 0 ? ((rev - cost) / rev) * 100 : (cost > 0 ? -100 : null);
      let compMarginPct: number | null = null;
      if (marginsCompareMonth) {
        const cdm = DAILY_METRICS.filter(m => m.date === `${marginsCompareMonth}-${format(d, 'dd')}`);
        const cr  = cdm.reduce((a, m) => a + m.revenue, 0);
        const cc  = cdm.reduce((a, m) => a + m.vendorCost, 0);
        compMarginPct = cr > 0 ? ((cr - cc) / cr) * 100 : (cc > 0 ? -100 : null);
      }
      return { label: format(d, 'd'), fullLabel: format(d, 'MMM dd, yyyy'), marginPct, compMarginPct, target: 40 };
    });
  }, [currentMonthRawMetrics, marginsMonthA, marginsCompareMonth]);

  // ── Weekly margin trend ───────────────────────────────────────────────────
  const marginsWeeklyData = useMemo(() => {
    const days = eachDayOfInterval({ start: parseISO(dateRange.start), end: parseISO(dateRange.end) });
    return Array.from({ length: Math.ceil(days.length / 7) }, (_, w) => {
      const wd  = days.slice(w * 7, (w + 1) * 7);
      const wds = wd.map(fmt);
      const wm  = marginsFilteredMetrics.filter(m => wds.includes(m.date));
      const rev  = wm.reduce((a, m) => a + m.revenue, 0);
      const cost = wm.reduce((a, m) => a + m.vendorCost, 0);
      return {
        label: `W${w + 1} ${format(wd[0], 'MMM d')}`,
        fullLabel: `Week ${w + 1} (${fmt(wd[0])} – ${fmt(wd[wd.length - 1])})`,
        marginPct: rev > 0 ? ((rev - cost) / rev) * 100 : null, target: 40,
      };
    });
  }, [marginsFilteredMetrics, dateRange]);

  // ── Monthly margin trend ──────────────────────────────────────────────────
  const marginsMonthlyData = useMemo(() => {
    const days = eachDayOfInterval({ start: parseISO(dateRange.start), end: parseISO(dateRange.end) });
    const buckets = new Map<string, string[]>();
    days.forEach(d => { const k = format(d, 'yyyy-MM'); buckets.set(k, [...(buckets.get(k) ?? []), fmt(d)]); });
    return Array.from(buckets.entries()).map(([mk, dates]) => {
      const mm   = marginsFilteredMetrics.filter(m => dates.includes(m.date));
      const rev  = mm.reduce((a, m) => a + m.revenue, 0);
      const cost = mm.reduce((a, m) => a + m.vendorCost, 0);
      return {
        label: format(parseISO(`${mk}-01`), 'MMM yy'),
        fullLabel: format(parseISO(`${mk}-01`), 'MMMM yyyy'),
        marginPct: rev > 0 ? ((rev - cost) / rev) * 100 : null, target: 40,
      };
    });
  }, [marginsFilteredMetrics, dateRange]);

  // ── Margins master table (weekly pivot) ──────────────────────────────────
  const marginsMasterWeeklyTable = useMemo(() => {
    const monthStart  = startOfMonth(parseISO(`${marginsMasterMonth}-01`));
    const daysInMonth = getDaysInMonth(monthStart);
    const monthAbbr   = format(monthStart, 'MMM');
    const weeks = [
      { num: 1, start: 1,  end: 7,           label: `W1 · ${monthAbbr} 1–7` },
      { num: 2, start: 8,  end: 14,          label: `W2 · ${monthAbbr} 8–14` },
      { num: 3, start: 15, end: 21,          label: `W3 · ${monthAbbr} 15–21` },
      { num: 4, start: 22, end: daysInMonth, label: `W4 · ${monthAbbr} 22–${daysInMonth}` },
    ];
    const rows: any[] = [];
    DAILY_METRICS.forEach(m => {
      if (!m.date.startsWith(marginsMasterMonth)) return;
      const day  = parseInt(m.date.split('-')[2], 10);
      const week = weeks.find(w => day >= w.start && day <= w.end);
      if (!week) return;
      const deal = DEALS.find(d => d.id === m.dealId);
      if (!deal) return;
      const clientOk  = marginsClient  === 'all' || deal.clientId  === marginsClient;
      const serviceOk = marginsService === 'all' || deal.serviceId === marginsService;
      const modeOk = (marginsMode === 'all' && deal.isBillable)
        || (marginsMode === 'Live API'   && deal.mode === 'Live API')
        || (marginsMode === 'Live Batch' && deal.mode === 'Batch' && deal.batchSubtype === 'live');
      if (!clientOk || !serviceOk || !modeOk) return;
      const client  = CLIENTS.find(c => c.id === deal.clientId)!;
      const service = SERVICES.find(s => s.id === deal.serviceId)!;
      const dealType = deal.mode === 'Live API' ? 'Live API' : 'Live Batch';
      const key = `${client.id}|${service.id}|${dealType}`;
      let row = rows.find((r: any) => r.key === key);
      if (!row) {
        row = { key, client: client.name, application: service.name, type: dealType,
          w1: { rev: 0, cost: 0 }, w2: { rev: 0, cost: 0 }, w3: { rev: 0, cost: 0 }, w4: { rev: 0, cost: 0 } };
        rows.push(row);
      }
      const wk = `w${week.num}` as 'w1' | 'w2' | 'w3' | 'w4';
      row[wk].rev  += m.revenue;
      row[wk].cost += m.vendorCost;
    });
    rows.forEach((r: any) => {
      [1, 2, 3, 4].forEach(n => { const w = r[`w${n}`]; w.margin = w.rev - w.cost; });
      const revDeltas: number[] = [];
      const marginPctDeltas: number[] = [];
      for (let n = 2; n <= 4; n++) {
        const prev = r[`w${n - 1}`];
        const curr = r[`w${n}`];
        if (curr.rev > 0 || curr.cost > 0) revDeltas.push(curr.rev - prev.rev);
        if (curr.rev > 0 && prev.rev > 0)
          marginPctDeltas.push((curr.margin / curr.rev - prev.margin / prev.rev) * 100);
      }
      r.avgRevDelta    = revDeltas.length       > 0 ? revDeltas.reduce((a, v) => a + v, 0) / revDeltas.length             : null;
      r.avgMarginDelta = marginPctDeltas.length > 0 ? marginPctDeltas.reduce((a, v) => a + v, 0) / marginPctDeltas.length : null;
    });
    return { rows: rows.sort((a: any, b: any) => a.client.localeCompare(b.client)), weeks };
  }, [marginsMasterMonth, marginsClient, marginsService, marginsMode]);

  // ── Revenue–Cost mapped table ─────────────────────────────────────────────
  const revenueVendorTable = useMemo(() => {
    const startD = parseISO(dateRange.start);
    const endD   = parseISO(dateRange.end);
    const rows: any[] = [];
    marginsFilteredMetrics.forEach(m => {
      const deal    = DEALS.find(d => d.id === m.dealId)!;
      const client  = CLIENTS.find(c => c.id === deal.clientId)!;
      const service = SERVICES.find(s => s.id === deal.serviceId)!;
      const vendor  = VENDORS.find(v => v.id === m.vendorId)!;
      const weekNum   = Math.floor(Math.max(0, differenceInDays(parseISO(m.date), startD)) / 7) + 1;
      const weekStart = new Date(startD.getTime() + (weekNum - 1) * 7 * 86400000);
      const weekEnd   = new Date(Math.min(weekStart.getTime() + 6 * 86400000, endD.getTime()));
      const weekLabel = `W${weekNum} (${format(weekStart, 'MMM d')}–${format(weekEnd, 'MMM d')})`;
      const key = `${weekNum}|${client.id}|${service.id}|${vendor.id}`;
      let row = rows.find((r: any) => r.key === key);
      if (!row) { row = { key, weekNum, week: weekLabel, client: client.name, application: service.name, vendor: vendor.name, vendorApi: service.name, revenue: 0, cost: 0 }; rows.push(row); }
      row.revenue += m.revenue; row.cost += m.vendorCost;
    });
    rows.forEach((r: any) => {
      r.margin    = r.revenue - r.cost;
      r.marginPct = r.revenue > 0 ? (r.margin / r.revenue) * 100 : 0;
    });
    return rows.sort((a: any, b: any) => a.weekNum - b.weekNum || a.client.localeCompare(b.client));
  }, [marginsFilteredMetrics, dateRange]);

  // ── Daily cost comparison chart (2 months, shared between tabs) ───────────
  const costsDailyData = useMemo(() => {
    const daysA   = getDaysInMonth(parseISO(`${costsMonthA}-01`));
    const daysB   = getDaysInMonth(parseISO(`${costsMonthB}-01`));
    const maxDays = Math.max(daysA, daysB);
    return Array.from({ length: maxDays }, (_, i) => {
      const dayStr = String(i + 1).padStart(2, '0');
      const dmA = i < daysA ? allCostsMetrics.filter(m => m.date === `${costsMonthA}-${dayStr}`) : [];
      const dmB = i < daysB ? allCostsMetrics.filter(m => m.date === `${costsMonthB}-${dayStr}`) : [];
      return {
        label: String(i + 1),
        costA: dmA.length > 0 ? dmA.reduce((a, m) => a + m.vendorCost, 0) : null,
        costB: dmB.length > 0 ? dmB.reduce((a, m) => a + m.vendorCost, 0) : null,
      };
    });
  }, [costsMonthA, costsMonthB, allCostsMetrics]);

  // ── Weekly cost trend ─────────────────────────────────────────────────────
  const costsWeeklyData = useMemo(() => {
    const days = eachDayOfInterval({ start: parseISO(dateRange.start), end: parseISO(dateRange.end) });
    return Array.from({ length: Math.ceil(days.length / 7) }, (_, w) => {
      const wd  = days.slice(w * 7, (w + 1) * 7);
      const wds = wd.map(fmt);
      const cost = costsFilteredMetrics.filter(m => wds.includes(m.date)).reduce((a, m) => a + m.vendorCost, 0);
      return { label: `W${w + 1} ${format(wd[0], 'MMM d')}`, cost };
    });
  }, [costsFilteredMetrics, dateRange]);

  // ── Monthly cost trend ────────────────────────────────────────────────────
  const costsMonthlyData = useMemo(() => {
    const days = eachDayOfInterval({ start: parseISO(dateRange.start), end: parseISO(dateRange.end) });
    const buckets = new Map<string, string[]>();
    days.forEach(d => { const k = format(d, 'yyyy-MM'); buckets.set(k, [...(buckets.get(k) ?? []), fmt(d)]); });
    return Array.from(buckets.entries()).map(([mk, dates]) => ({
      label: format(parseISO(`${mk}-01`), 'MMM yy'),
      cost:  costsFilteredMetrics.filter(m => dates.includes(m.date)).reduce((a, m) => a + m.vendorCost, 0),
    }));
  }, [costsFilteredMetrics, dateRange]);

  // ── Cost master table: group by Vendor × Service, sort by cost desc ───────
  const costsMasterTable = useMemo(() => {
    const rows: any[] = [];
    costsFilteredMetrics.forEach(m => {
      const deal    = DEALS.find(d => d.id === m.dealId)!;
      const vendor  = VENDORS.find(v => v.id === m.vendorId)!;
      const service = SERVICES.find(s => s.id === deal.serviceId)!;
      const key = `${vendor.id}|${service.id}`;
      let row = rows.find((r: any) => r.key === key);
      if (!row) {
        row = { key, vendor: vendor.name, api: service.name, unitCost: service.baseUnitCost,
          costCategory: service.costCategory, totalRequests: 0, totalBillableRequests: 0,
          vendorPayableCost: 0, clientBillableCost: 0 };
        rows.push(row);
      }
      row.totalRequests        += m.totalRequests;
      row.totalBillableRequests += m.vendorSuccessRequests;
      row.vendorPayableCost    += m.totalRequests > 0 ? m.vendorCost * (m.vendorSuccessRequests / m.totalRequests) : 0;
      row.clientBillableCost   += m.totalRequests > 0 ? m.vendorCost * (m.billableRequests / m.totalRequests) : 0;
    });
    rows.forEach((r: any) => {
      r.clientBillablePct = r.vendorPayableCost > 0 ? (r.clientBillableCost / r.vendorPayableCost) * 100 : 0;
    });
    return rows.sort((a: any, b: any) => b.vendorPayableCost - a.vendorPayableCost);
  }, [costsFilteredMetrics]);

  // ── Burn data ─────────────────────────────────────────────────────────────
  const burnData = useMemo(() => {
    let poc = 0, onetime = 0, staging = 0;
    costsFilteredMetrics.forEach(m => {
      const deal = DEALS.find(d => d.id === m.dealId);
      if (!deal || deal.isBillable) return;
      if      (deal.batchSubtype === 'poc')     poc     += m.vendorCost;
      else if (deal.batchSubtype === 'onetime') onetime += m.vendorCost;
      else if (deal.batchSubtype === 'staging') staging += m.vendorCost;
    });
    return { poc, onetime, staging, total: poc + onetime + staging };
  }, [costsFilteredMetrics]);

  // ── Burn breakdown table: Type × Service ──────────────────────────────────
  const burnTableData = useMemo(() => {
    const rows: any[] = [];
    costsFilteredMetrics.forEach(m => {
      const deal   = DEALS.find(d => d.id === m.dealId);
      if (!deal || deal.isBillable) return;
      const service = SERVICES.find(s => s.id === deal.serviceId)!;
      const client  = CLIENTS.find(c => c.id === deal.clientId)!;
      const typeName = deal.batchSubtype === 'poc' ? 'POC'
        : deal.batchSubtype === 'onetime' ? 'One-time Batch'
        : deal.batchSubtype === 'staging' ? 'Staging' : 'Batch';
      const key = `${typeName}|${service.id}|${client.id}`;
      let row = rows.find((r: any) => r.key === key);
      if (!row) { row = { key, type: typeName, client: client.name, service: service.name, revenue: 0, cost: 0, pct: 0, latestDate: m.date }; rows.push(row); }
      row.cost    += m.vendorCost;
      row.revenue += m.revenue;
      if (m.date > row.latestDate) row.latestDate = m.date;
    });
    const totalBurn = rows.reduce((a, r) => a + Math.max(0, r.cost - r.revenue), 0);
    rows.forEach(r => {
      r.burn = r.cost - r.revenue;
      r.pct  = totalBurn > 0 ? (Math.max(0, r.burn) / totalBurn) * 100 : 0;
    });
    return rows.sort((a: any, b: any) => b.burn - a.burn);
  }, [costsFilteredMetrics]);

  // ── Available months ──────────────────────────────────────────────────────
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    DAILY_METRICS.forEach(m => months.add(m.date.substring(0, 7)));
    return Array.from(months).sort().reverse();
  }, []);

  const rangeLabel        = `${format(parseISO(rangeStart), 'MMM dd, yyyy')} – ${format(parseISO(rangeEnd), 'MMM dd, yyyy')}`;
  const currentMonthLabel = format(TODAY, 'MMMM yyyy');

  // ── Shared daily cost chart JSX (used in both tabs) ───────────────────────
  const dailyCostChart = (
    <div className="mb-6 rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#4C5773]">Daily Vendor Cost — Month Comparison</h3>
          <p className="text-xs text-[#949AAB] mt-0.5">Compare daily vendor cost patterns across two months.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {([{ val: costsMonthA, set: setCostsMonthA, color: '#509EE3' },
             { val: costsMonthB, set: setCostsMonthB, color: '#A989C5' }] as const).map(({ val, set, color }) => (
            <div key={color} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <select value={val} onChange={e => set(e.target.value)}
                className="rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1 text-xs text-[#4C5773] outline-none cursor-pointer focus:border-[#509EE3]">
                {availableMonths.map(m => <option key={m} value={m}>{format(parseISO(`${m}-01`), 'MMMM yyyy')}</option>)}
              </select>
            </div>
          ))}
        </div>
      </div>
      <div className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={costsDailyData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F5F7" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }}
              tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} width={42} />
            <Tooltip formatter={(v: any) => v != null ? [`₹${Number(v).toLocaleString()}`, ''] : ['—', '']}
              contentStyle={TOOLTIP_STYLE} />
            <Legend verticalAlign="top" height={28} iconSize={8} wrapperStyle={{ fontSize: 11, color: '#949AAB' }} />
            <Line type="monotone" dataKey="costA" stroke="#509EE3" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}
              name={format(parseISO(`${costsMonthA}-01`), 'MMM yyyy')} connectNulls />
            <Line type="monotone" dataKey="costB" stroke="#A989C5" strokeWidth={2} dot={false}
              name={format(parseISO(`${costsMonthB}-01`), 'MMM yyyy')} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F9FBFC] font-sans text-[#4C5773]">

      {/* ── Top Navigation Bar ── */}
      <div className="bg-[#3B4A52] px-6 py-3 flex items-center gap-3">
        <div className="flex h-7 w-7 items-center justify-center rounded bg-[#509EE3]">
          <TrendingUp className="h-4 w-4 text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white leading-tight">FinOps Vendor Dashboard</h1>
          <p className="text-[11px] text-[#9FBBC7]">Vendor costs · margins · operational burn</p>
        </div>
      </div>

      {/* ── Filter Bar ── */}
      <div className="bg-white border-b border-[#E4E6E8] px-6 py-3">
        <div className="flex flex-wrap items-center gap-2 mb-2.5">
          <span className="text-[11px] font-semibold text-[#949AAB] uppercase tracking-wider mr-1">Filters:</span>
          {activeTab === 'margins' ? (
            <>
              <FilterSelect label="Client"      value={marginsClient}  onChange={setMarginsClient}
                options={[{id:'all',name:'All Clients'}, ...CLIENTS]} />
              <FilterSelect label="Application" value={marginsService} onChange={setMarginsService}
                options={[{id:'all',name:'All Applications'}, ...SERVICES]} />
              <FilterSelect label="Mode"        value={marginsMode}    onChange={setMarginsMode}
                options={[
                  {id:'all',name:'All Modes'},{id:'Live API',name:'Live API'},
                  {id:'Live Batch',name:'Live Batch'},
                ]} />
            </>
          ) : (
            <>
              <FilterSelect label="Client"  value={costsClient}  onChange={setCostsClient}
                options={[{id:'all',name:'All Clients'}, ...CLIENTS]} />
              <FilterSelect label="Vendor"  value={costsVendor}  onChange={setCostsVendor}
                options={[{id:'all',name:'All Vendors'}, ...VENDORS]} />
              <FilterSelect label="Service" value={costsService} onChange={setCostsService}
                options={[{id:'all',name:'All Services'}, ...SERVICES]} />
              <FilterSelect label="Mode"    value={costsMode}    onChange={setCostsMode}
                options={[
                  {id:'all',name:'All Modes'},{id:'Live API',name:'Live API'},
                  {id:'Live Batch',name:'Live Batch'},{id:'POC',name:'POC'},
                  {id:'One-time',name:'One-time'},{id:'Staging',name:'Staging'},
                ]} />
            </>
          )}
        </div>
        <div className="relative flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 text-[#949AAB] shrink-0" />
          <span className="text-[11px] font-semibold text-[#949AAB] uppercase tracking-wider shrink-0">Date Range:</span>
          <button onClick={() => setPickerOpen(v => !v)}
            className="flex items-center gap-2 rounded border border-[#E4E6E8] bg-[#F9FBFC] px-3 py-1.5 text-xs font-medium text-[#4C5773] hover:bg-[#E4E6E8] transition-colors">
            <span>{rangeLabel}</span>
            {activePreset && (
              <span className="rounded bg-[#509EE3]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#2D6FAE]">
                {QUICK_RANGES.find(q => q.id === activePreset)?.label}
              </span>
            )}
            <ChevronDown className="h-3.5 w-3.5 text-[#949AAB]" />
          </button>
          {pickerOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setPickerOpen(false)} />
              <div className="absolute top-[calc(100%+6px)] left-0 z-50">
                <DateRangePicker rangeStart={rangeStart} rangeEnd={rangeEnd} activePreset={activePreset}
                  onApply={(s, e, p) => { setRangeStart(s); setRangeEnd(e); setActivePreset(p); setPickerOpen(false); }}
                  onClose={() => setPickerOpen(false)} />
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Tab Bar ── */}
      <div className="bg-white border-b border-[#E4E6E8] px-6 flex">
        {(['margins','costs'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={cn("px-5 py-3 text-sm font-semibold transition-colors relative",
              activeTab === tab ? "text-[#509EE3]" : "text-[#949AAB] hover:text-[#4C5773]")}>
            {tab === 'margins' ? 'Margins' : 'Vendor Costs'}
            {activeTab === tab && <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#509EE3] rounded-t" />}
          </button>
        ))}
      </div>

      <main className="px-6 py-6">

      {/* ══════════════ MARGINS TAB ══════════════ */}
      {activeTab === 'margins' && (
        <>
          {/* KPI Cards */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Net Margin</p>
                <span className={cn("flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold",
                  marginsStats.marginPct >= 40 ? "bg-[#84BB4C]/15 text-[#4A8010]" : "bg-[#ED6E6E]/15 text-[#C03232]")}>
                  {marginsStats.marginPct >= 40 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  vs 40%
                </span>
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Margin %</p>
                  <p className={cn("text-3xl font-bold",
                    marginsStats.marginPct >= 40 ? "text-[#84BB4C]" : marginsStats.marginPct < 0 ? "text-[#ED6E6E]" : "text-[#F9A825]")}>
                    {marginsStats.marginPct.toFixed(1)}%
                  </p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Net Margin</p>
                  <p className={cn("text-3xl font-bold",
                    marginsStats.marginPct >= 40 ? "text-[#84BB4C]" : marginsStats.marginPct < 0 ? "text-[#ED6E6E]" : "text-[#F9A825]")}>
                    ₹{(marginsStats.margin / 100000).toFixed(2)}L
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <p className="mb-3 text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Revenue &amp; Cost</p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Revenue</p>
                  <p className="text-3xl font-bold text-[#509EE3]">₹{(marginsStats.rev / 100000).toFixed(2)}L</p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Vendor Cost</p>
                  <p className="text-3xl font-bold text-[#509EE3]">₹{(marginsStats.cost / 100000).toFixed(2)}L</p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <p className="mb-3 text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Live API : Batch</p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Revenue Ratio</p>
                  <p className="text-3xl font-bold text-[#4C5773]">
                    {modeSplit.revenueRatio != null ? modeSplit.revenueRatio.toFixed(2) : '—'}
                    <span className="ml-1 text-base font-normal text-[#949AAB]">: 1</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#949AAB]">₹{(modeSplit.liveApiRev/100000).toFixed(2)}L / ₹{(modeSplit.batchRev/100000).toFixed(2)}L</p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Cost Ratio</p>
                  <p className="text-3xl font-bold text-[#4C5773]">
                    {modeSplit.costRatio != null ? modeSplit.costRatio.toFixed(2) : '—'}
                    <span className="ml-1 text-base font-normal text-[#949AAB]">: 1</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#949AAB]">₹{(modeSplit.liveApiCost/100000).toFixed(2)}L / ₹{(modeSplit.batchCost/100000).toFixed(2)}L</p>
                </div>
              </div>
            </div>
          </div>

          {/* Daily Margin Trend */}
          <div className="mb-6 rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#4C5773]">Daily Margin Trend — Month Comparison</h3>
                <p className="text-xs text-[#949AAB] mt-0.5">Compare daily margin % patterns across two months.</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#509EE3]" />
                  <select value={marginsMonthA} onChange={e => setMarginsMonthA(e.target.value)}
                    className="rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1 text-xs text-[#4C5773] outline-none cursor-pointer focus:border-[#509EE3]">
                    {availableMonths.map(m => <option key={m} value={m}>{format(parseISO(`${m}-01`), 'MMMM yyyy')}</option>)}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#A989C5]" />
                  <select value={marginsCompareMonth} onChange={e => setMarginsCompareMonth(e.target.value)}
                    className="rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1 text-xs text-[#4C5773] outline-none cursor-pointer focus:border-[#509EE3]">
                    <option value="">None</option>
                    {availableMonths.filter(m => m !== marginsMonthA)
                      .map(m => <option key={m} value={m}>{format(parseISO(`${m}-01`), 'MMMM yyyy')}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={marginsDailyData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F5F7" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} tickFormatter={v => `${v}%`} width={36} />
                  <Tooltip formatter={(v: any) => v != null ? [`${Number(v).toFixed(1)}%`, ''] : ['—', '']}
                    labelFormatter={(_l, p) => p[0]?.payload?.fullLabel ?? _l} contentStyle={TOOLTIP_STYLE} />
                  <Line type="monotone" dataKey="marginPct" stroke="#509EE3" strokeWidth={2.5}
                    dot={{ r: 3, fill: '#509EE3', strokeWidth: 0 }} activeDot={{ r: 5 }} name={format(parseISO(`${marginsMonthA}-01`), 'MMMM yyyy')} connectNulls />
                  {marginsCompareMonth && (
                    <Line type="monotone" dataKey="compMarginPct" stroke="#A989C5" strokeWidth={2} strokeDasharray="5 3"
                      dot={false} name={format(parseISO(`${marginsCompareMonth}-01`), 'MMM yyyy')} connectNulls />
                  )}
                  <Line type="monotone" dataKey="target" stroke="#ED6E6E" strokeWidth={1} strokeDasharray="4 4" dot={false} name="Target 40%" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Weekly + Monthly side by side */}
          <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <h3 className="mb-0.5 text-sm font-bold text-[#4C5773]">Weekly Margin Trend</h3>
              <p className="mb-4 text-xs text-[#949AAB]">{rangeLabel}</p>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={marginsWeeklyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F5F7" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} tickFormatter={v => `${v}%`} width={36} />
                    <Tooltip formatter={(v: any) => v != null ? [`${Number(v).toFixed(1)}%`, ''] : ['—', '']}
                      labelFormatter={(_l, p) => p[0]?.payload?.fullLabel ?? _l} contentStyle={TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="marginPct" stroke="#84BB4C" strokeWidth={2.5}
                      dot={{ r: 3, fill: '#84BB4C', strokeWidth: 0 }} activeDot={{ r: 5 }} name="Margin %" connectNulls />
                    <Line type="monotone" dataKey="target" stroke="#ED6E6E" strokeWidth={1} strokeDasharray="4 4" dot={false} name="Target 40%" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <h3 className="mb-0.5 text-sm font-bold text-[#4C5773]">Monthly Margin Trend</h3>
              <p className="mb-4 text-xs text-[#949AAB]">{rangeLabel}</p>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={marginsMonthlyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F5F7" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} tickFormatter={v => `${v}%`} width={36} />
                    <Tooltip formatter={(v: any) => v != null ? [`${Number(v).toFixed(1)}%`, ''] : ['—', '']}
                      labelFormatter={(_l, p) => p[0]?.payload?.fullLabel ?? _l} contentStyle={TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="marginPct" stroke="#A989C5" strokeWidth={2.5}
                      dot={{ r: 3, fill: '#A989C5', strokeWidth: 0 }} activeDot={{ r: 5 }} name="Margin %" connectNulls />
                    <Line type="monotone" dataKey="target" stroke="#ED6E6E" strokeWidth={1} strokeDasharray="4 4" dot={false} name="Target 40%" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Revenue–Cost Mapped Master Table */}
          <div className="mb-4 rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#4C5773]">Revenue–Cost Mapped Master Table</h3>
              <button onClick={() => downloadCSV('revenue-cost-mapped.csv',
                  ['Client','Application','Revenue (INR)','Vendor','Vendor API','Cost (INR)','Margin (INR)','Margin %'],
                  revenueVendorTable.map((r: any) => [r.client, r.application, r.revenue.toFixed(2), r.vendor, r.vendorApi, r.cost.toFixed(2), r.margin.toFixed(2), r.marginPct.toFixed(2)]))}
                className="flex items-center gap-1.5 rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1 text-[11px] font-semibold text-[#4C5773] hover:bg-[#E4E6E8] transition-colors">
                <Download className="h-3 w-3" /> CSV
              </button>
            </div>
            <div className="max-h-[360px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-white z-10">
                  <tr className="border-b border-[#E4E6E8] text-[#949AAB]">
                    <th className="px-3 pb-2.5 font-semibold uppercase tracking-wider">Client</th>
                    <th className="px-3 pb-2.5 font-semibold uppercase tracking-wider">Application</th>
                    <th className="px-3 pb-2.5 font-semibold uppercase tracking-wider text-right">Revenue</th>
                    <th className="px-3 pb-2.5 font-semibold uppercase tracking-wider">Vendor</th>
                    <th className="px-3 pb-2.5 font-semibold uppercase tracking-wider">Vendor API</th>
                    <th className="px-3 pb-2.5 font-semibold uppercase tracking-wider text-right">Cost</th>
                    <th className="px-3 pb-2.5 font-semibold uppercase tracking-wider text-right">Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {revenueVendorTable.map((row: any) => (
                    <tr key={row.key} className="border-b border-[#F2F5F7] hover:bg-[#F9FBFC] transition-colors">
                      <td className="px-3 py-2.5 font-semibold text-[#4C5773]">{row.client}</td>
                      <td className="px-3 py-2.5 text-[#4C5773]">{row.application}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-[#509EE3]">₹{(row.revenue/1000).toFixed(1)}k</td>
                      <td className="px-3 py-2.5 font-semibold text-[#4C5773]">{row.vendor}</td>
                      <td className="px-3 py-2.5 text-[#949AAB]">{row.vendorApi}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-[#ED6E6E]">₹{(row.cost/1000).toFixed(1)}k</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold">
                        <span className={row.marginPct >= 40 ? 'text-[#84BB4C]' : row.marginPct < 0 ? 'text-[#ED6E6E]' : 'text-[#F9A825]'}>
                          {row.marginPct.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Margins Master Table — weekly pivot */}
          <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center gap-3 justify-between">
              <h3 className="text-sm font-bold text-[#4C5773]">Margins Master Table</h3>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#949AAB] uppercase tracking-wider">Month</span>
                  <select value={marginsMasterMonth} onChange={e => setMarginsMasterMonth(e.target.value)}
                    className="rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1 text-xs text-[#4C5773] outline-none cursor-pointer focus:border-[#509EE3]">
                    {availableMonths.map(m => <option key={m} value={m}>{format(parseISO(`${m}-01`), 'MMMM yyyy')}</option>)}
                  </select>
                </div>
                <button onClick={() => {
                  const { rows, weeks } = marginsMasterWeeklyTable;
                  const headers = ['Client','Application','Type',
                    ...weeks.flatMap(w => [`${w.label} Rev (INR)`, `${w.label} Margin (INR)`])];
                  const csvRows = rows.map((r: any) => [r.client, r.application, r.type,
                    ...([1,2,3,4] as const).flatMap(n => [r[`w${n}`].rev.toFixed(2), r[`w${n}`].margin.toFixed(2)])]);
                  downloadCSV('margins-master-weekly.csv', headers, csvRows);
                }} className="flex items-center gap-1.5 rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1 text-[11px] font-semibold text-[#4C5773] hover:bg-[#E4E6E8] transition-colors">
                  <Download className="h-3 w-3" /> CSV
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[860px]">
                <thead className="sticky top-0 bg-white z-10">
                  <tr className="text-[#949AAB]">
                    <th rowSpan={2} className="pb-1 pr-3 font-semibold uppercase tracking-wider align-bottom border-b border-[#E4E6E8]">Client</th>
                    <th rowSpan={2} className="pb-1 pr-3 font-semibold uppercase tracking-wider align-bottom border-b border-[#E4E6E8]">Application</th>
                    <th rowSpan={2} className="pb-1 pr-4 font-semibold uppercase tracking-wider align-bottom border-b border-[#E4E6E8]">Type</th>
                    {marginsMasterWeeklyTable.weeks.map(w => (
                      <th key={w.num} colSpan={2} className="pb-1 px-2 font-semibold uppercase tracking-wider text-center border-b border-[#E4E6E8] border-l border-l-[#F2F5F7]">{w.label}</th>
                    ))}
                    <th rowSpan={2} className="pb-1 pl-4 pr-2 font-semibold uppercase tracking-wider text-right align-bottom border-b border-[#E4E6E8] border-l border-l-[#F2F5F7] whitespace-nowrap">Avg Rev Δ</th>
                    <th rowSpan={2} className="pb-1 pl-2 font-semibold uppercase tracking-wider text-right align-bottom border-b border-[#E4E6E8] whitespace-nowrap">Avg Margin Δ</th>
                  </tr>
                  <tr className="border-b border-[#E4E6E8] text-[#949AAB]">
                    {marginsMasterWeeklyTable.weeks.map(w => (
                      <React.Fragment key={w.num}>
                        <th className="py-1 pl-2 pr-1 font-semibold uppercase tracking-wider text-right border-l border-[#F2F5F7]">Rev</th>
                        <th className="py-1 pl-1 pr-2 font-semibold uppercase tracking-wider text-right">Margin</th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {marginsMasterWeeklyTable.rows.map((row: any) => (
                    <tr key={row.key} className="border-b border-[#F2F5F7] hover:bg-[#F9FBFC] transition-colors">
                      <td className="py-1.5 pr-3 font-semibold text-[#4C5773] whitespace-nowrap">{row.client}</td>
                      <td className="py-1.5 pr-3 text-[#4C5773] whitespace-nowrap">{row.application}</td>
                      <td className="py-1.5 pr-4">
                        <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold",
                          row.type === 'Live API' ? "bg-[#509EE3]/15 text-[#2D6FAE]" : "bg-[#84BB4C]/15 text-[#4A8010]")}>
                          {row.type}
                        </span>
                      </td>
                      {([1,2,3,4] as const).map(n => {
                        const w = row[`w${n}`];
                        const marginPct = w.rev > 0 ? (w.margin / w.rev) * 100 : null;
                        return (
                          <React.Fragment key={n}>
                            <td className="py-1.5 pl-2 pr-1 text-right font-mono text-[#509EE3] border-l border-[#F2F5F7] whitespace-nowrap">
                              {w.rev > 0 ? `₹${(w.rev/1000).toFixed(1)}k` : <span className="text-[#E4E6E8]">—</span>}
                            </td>
                            <td className="py-1.5 pl-1 pr-2 text-right font-mono font-semibold whitespace-nowrap">
                              {marginPct != null
                                ? <span className={marginPct >= 40 ? 'text-[#84BB4C]' : marginPct < 0 ? 'text-[#ED6E6E]' : 'text-[#F9A825]'}>
                                    {marginPct.toFixed(1)}%
                                  </span>
                                : <span className="text-[#E4E6E8]">—</span>}
                            </td>
                          </React.Fragment>
                        );
                      })}
                      {(() => {
                        const fmtRev = (v: number | null) => {
                          if (v == null) return <span className="text-[#E4E6E8]">—</span>;
                          const color = v >= 0 ? 'text-[#84BB4C]' : 'text-[#ED6E6E]';
                          return <span className={color}>{v >= 0 ? '+' : ''}₹{(v/1000).toFixed(1)}k</span>;
                        };
                        const fmtMarginPct = (v: number | null) => {
                          if (v == null) return <span className="text-[#E4E6E8]">—</span>;
                          const color = v >= 0 ? 'text-[#84BB4C]' : 'text-[#ED6E6E]';
                          return <span className={color}>{v >= 0 ? '+' : ''}{v.toFixed(1)}%</span>;
                        };
                        return (
                          <>
                            <td className="py-1.5 pl-4 pr-2 text-right font-mono font-semibold border-l border-[#F2F5F7] whitespace-nowrap">
                              {fmtRev(row.avgRevDelta)}
                            </td>
                            <td className="py-1.5 pl-2 text-right font-mono font-semibold whitespace-nowrap">
                              {fmtMarginPct(row.avgMarginDelta)}
                            </td>
                          </>
                        );
                      })()}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </>
      )}

      {/* ══════════════ COSTS TAB ══════════════ */}
      {activeTab === 'costs' && (
        <>
          {/* KPI Cards */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <p className="mb-3 text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Total Requests</p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Total</p>
                  <p className="text-3xl font-bold text-[#4C5773]">{costsStats.totalRequests.toLocaleString()}</p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Unsuccessful</p>
                  <p className="text-3xl font-bold text-[#4C5773]">{costsStats.unsuccessfulRequests.toLocaleString()}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <p className="mb-3 text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Payable to Vendor</p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Requests</p>
                  <p className="text-3xl font-bold text-[#509EE3]">{costsStats.payableRequests.toLocaleString()}</p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Cost</p>
                  <p className="text-3xl font-bold text-[#509EE3]">₹{(costsStats.payableCost / 100000).toFixed(2)}L</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <p className="mb-3 text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Client Billable Cost</p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Requests</p>
                  <p className="text-3xl font-bold text-[#84BB4C]">{costsStats.clientBillableRequests.toLocaleString()}</p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Cost</p>
                  <p className="text-3xl font-bold text-[#84BB4C]">₹{(costsStats.clientBillableCost / 100000).toFixed(2)}L</p>
                </div>
              </div>
            </div>
          </div>

          {/* Shared daily cost chart */}
          {dailyCostChart}

          {/* Cost Projection Cards */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <p className="mb-3 text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Projected Cost — Month Start</p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">3-Month Moving Average</p>
                  <p className="text-3xl font-bold text-[#A989C5]">₹{(costsProjections.prev3MonthAvg / 100000).toFixed(2)}L</p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-1">Basis</p>
                  <div className="flex gap-4">
                    {costsProjections.months.map(({ month, cost }) => (
                      <div key={month}>
                        <p className="text-[10px] text-[#949AAB]">{format(parseISO(`${month}-01`), 'MMM yy')}</p>
                        <p className="text-sm font-semibold text-[#A989C5]">₹{(cost / 100000).toFixed(2)}L</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <p className="mb-3 text-[11px] font-bold text-[#949AAB] uppercase tracking-wider">Projected Cost — Current Trend</p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">Projected Full Month</p>
                  <p className="text-3xl font-bold text-[#F9A825]">
                    {costsProjections.projectedNow != null ? `₹${(costsProjections.projectedNow / 100000).toFixed(2)}L` : '—'}
                  </p>
                </div>
                <div className="h-px bg-[#F2F5F7]" />
                <div>
                  <p className="text-[11px] text-[#949AAB] mb-0.5">
                    Growth Rate (Apr 1–{costsProjections.currentDay} vs {costsProjections.prevMonthLabel} {costsProjections.currentDay}–{costsProjections.prevMonthDays})
                  </p>
                  <p className="text-3xl font-bold text-[#F9A825]">
                    {costsProjections.growthRate != null ? `${costsProjections.growthRate.toFixed(2)}×` : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Weekly + Monthly side by side */}
          <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <h3 className="mb-0.5 text-sm font-bold text-[#4C5773]">Weekly Cost Trend</h3>
              <p className="mb-4 text-xs text-[#949AAB]">{rangeLabel}</p>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={costsWeeklyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F5F7" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }}
                      tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} width={42} />
                    <Tooltip formatter={(v: any) => [`₹${Number(v).toLocaleString()}`, 'Cost']} contentStyle={TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="cost" stroke="#509EE3" strokeWidth={2.5}
                      dot={{ r: 3, fill: '#509EE3', strokeWidth: 0 }} activeDot={{ r: 5 }} name="Cost" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
              <h3 className="mb-0.5 text-sm font-bold text-[#4C5773]">Monthly Cost Trend</h3>
              <p className="mb-4 text-xs text-[#949AAB]">{rangeLabel}</p>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={costsMonthlyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F2F5F7" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#949AAB' }}
                      tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} width={42} />
                    <Tooltip formatter={(v: any) => [`₹${Number(v).toLocaleString()}`, 'Cost']} contentStyle={TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="cost" stroke="#F9A825" strokeWidth={2.5}
                      dot={{ r: 3, fill: '#F9A825', strokeWidth: 0 }} activeDot={{ r: 5 }} name="Cost" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Vendor–Service Cost Table */}
          <div className="mb-6 rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#4C5773]">Vendor Service Cost Table</h3>
              <button onClick={() => downloadCSV('vendor-service-cost.csv',
                  ['Vendor','API','Total Requests','Total Billable Requests','Unit Cost (INR)','Cost Category','Vendor Payable Cost (INR)','% Client Billable Cost'],
                  costsMasterTable.map((r: any) => [r.vendor, r.api, r.totalRequests.toString(), r.totalBillableRequests.toString(), r.unitCost.toFixed(2), r.costCategory, r.vendorPayableCost.toFixed(2), r.clientBillablePct.toFixed(1)]))}
                className="flex items-center gap-1.5 rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1 text-[11px] font-semibold text-[#4C5773] hover:bg-[#E4E6E8] transition-colors">
                <Download className="h-3 w-3" /> CSV
              </button>
            </div>
            <div className="max-h-[360px] overflow-x-auto overflow-y-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="sticky top-0 bg-white z-10">
                  <tr className="border-b border-[#E4E6E8] text-[#949AAB]">
                    <th className="pb-2.5 pr-4 font-semibold uppercase tracking-wider">Vendor</th>
                    <th className="pb-2.5 pr-4 font-semibold uppercase tracking-wider">API</th>
                    <th className="pb-2.5 pr-4 font-semibold uppercase tracking-wider text-right">Total Requests</th>
                    <th className="pb-2.5 pr-4 font-semibold uppercase tracking-wider text-right">Billable Requests</th>
                    <th className="pb-2.5 pr-4 font-semibold uppercase tracking-wider text-right">Unit Cost</th>
                    <th className="pb-2.5 pr-4 font-semibold uppercase tracking-wider">Cost Category</th>
                    <th className="pb-2.5 pr-4 font-semibold uppercase tracking-wider text-right">Vendor Payable</th>
                    <th className="pb-2.5 font-semibold uppercase tracking-wider text-right">% Client Billable</th>
                  </tr>
                </thead>
                <tbody>
                  {costsMasterTable.map((row: any) => (
                    <tr key={row.key} className="border-b border-[#F2F5F7] hover:bg-[#F9FBFC] transition-colors">
                      <td className="py-2 pr-4 font-semibold text-[#4C5773]">{row.vendor}</td>
                      <td className="py-2 pr-4 text-[#4C5773]">{row.api}</td>
                      <td className="py-2 pr-4 text-right font-mono text-[#949AAB]">{row.totalRequests.toLocaleString()}</td>
                      <td className="py-2 pr-4 text-right font-mono text-[#509EE3]">{row.totalBillableRequests.toLocaleString()}</td>
                      <td className="py-2 pr-4 text-right font-mono text-[#4C5773]">₹{row.unitCost.toFixed(2)}</td>
                      <td className="py-2 pr-4">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          row.costCategory === 'Fixed'      ? 'bg-[#EBF4FD] text-[#509EE3]' :
                          row.costCategory === 'Hit/No-hit' ? 'bg-[#F0FAE6] text-[#84BB4C]' :
                                                              'bg-[#FFF8E1] text-[#F9A825]'
                        }`}>{row.costCategory}</span>
                      </td>
                      <td className="py-2 pr-4 text-right font-mono font-bold text-[#509EE3]">₹{(row.vendorPayableCost/1000).toFixed(1)}k</td>
                      <td className="py-2 text-right font-mono font-bold text-[#84BB4C]">{row.clientBillablePct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Burn Section */}
          <div className="rounded-lg border border-[#E4E6E8] bg-white p-5 shadow-sm">
            <h3 className="mb-0.5 text-sm font-bold text-[#4C5773]">Burn Tracking</h3>
            <p className="mb-5 text-xs text-[#949AAB]">Non-billable spend: POC + one-time batch + staging. Cap: ₹20.00L / month.</p>

            {burnData.total > 0 ? (() => {
              const BURN_COLORS: Record<string, string> = { POC: '#ED6E6E', 'One-time Batch': '#F9A825', Staging: '#A989C5' };
              const segments = [
                { name: 'POC',            value: burnData.poc,     color: '#ED6E6E' },
                { name: 'One-time Batch', value: burnData.onetime, color: '#F9A825' },
                { name: 'Staging',        value: burnData.staging, color: '#A989C5' },
              ].filter(s => s.value > 0);
              const remaining = Math.max(0, BURN_CAP - burnData.total);
              const donutData = [...segments, { name: 'Remaining', value: remaining, color: '#F2F5F7' }];
              const burnPct   = Math.min((burnData.total / BURN_CAP) * 100, 100);

              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                  {/* Doughnut with segment breakdown */}
                  <div className="flex flex-col items-center">
                    <div className="relative h-52 w-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={donutData} cx="50%" cy="50%" innerRadius={68} outerRadius={90}
                            dataKey="value" startAngle={90} endAngle={-270} paddingAngle={segments.length > 1 ? 2 : 0}>
                            {donutData.map((s, i) => <Cell key={i} fill={s.color} />)}
                          </Pie>
                          <Tooltip wrapperStyle={{ zIndex: 50 }} formatter={(v: any, name: any) =>
                            name === 'Remaining' ? [`₹${(Number(v)/100000).toFixed(2)}L`, 'Remaining cap'] :
                            [`₹${(Number(v)/100000).toFixed(2)}L`, name]}
                            contentStyle={TOOLTIP_STYLE} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className={cn("text-3xl font-bold",
                          burnPct > 90 ? "text-[#ED6E6E]" : burnPct > 70 ? "text-[#F9A825]" : "text-[#509EE3]")}>
                          {burnPct.toFixed(0)}%
                        </span>
                        <span className="text-[11px] text-[#949AAB]">of cap</span>
                        <span className="mt-1 text-xs font-semibold text-[#4C5773]">₹{(burnData.total/100000).toFixed(2)}L</span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-center gap-3">
                      {segments.map(s => (
                        <div key={s.name} className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                          <span className="text-[11px] text-[#4C5773]">{s.name}</span>
                        </div>
                      ))}
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0 bg-[#F2F5F7] border border-[#E4E6E8]" />
                        <span className="text-[11px] text-[#949AAB]">Remaining ₹{(remaining/100000).toFixed(2)}L</span>
                      </div>
                    </div>
                  </div>

                  {/* Burn breakdown table */}
                  <div>
                    <h4 className="mb-3 text-sm font-bold text-[#4C5773]">Burn Contribution by Type &amp; Service</h4>
                    <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[700px]">
                      <thead>
                        <tr className="border-b border-[#E4E6E8] text-[#949AAB]">
                          <th className="pb-2 pr-3 font-semibold uppercase tracking-wider">Type</th>
                          <th className="pb-2 pr-3 font-semibold uppercase tracking-wider">Client</th>
                          <th className="pb-2 pr-3 font-semibold uppercase tracking-wider">Application</th>
                          <th className="pb-2 pr-3 font-semibold uppercase tracking-wider">Date</th>
                          <th className="pb-2 pr-3 font-semibold uppercase tracking-wider text-right">Revenue</th>
                          <th className="pb-2 pr-3 font-semibold uppercase tracking-wider text-right">Cost</th>
                          <th className="pb-2 pr-3 font-semibold uppercase tracking-wider text-right">Burn</th>
                          <th className="pb-2 font-semibold uppercase tracking-wider text-right">Contribution</th>
                        </tr>
                      </thead>
                      <tbody>
                        {burnTableData.map((row: any) => (
                          <tr key={row.key} className="border-b border-[#F2F5F7] hover:bg-[#F9FBFC] whitespace-nowrap">
                            <td className="py-1 pr-3">
                              <span className="flex items-center gap-1.5">
                                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: BURN_COLORS[row.type] ?? '#949AAB' }} />
                                <span className="font-semibold text-[#4C5773]">{row.type}</span>
                              </span>
                            </td>
                            <td className="py-1 pr-3 text-[#4C5773]">{row.client}</td>
                            <td className="py-1 pr-3 text-[#4C5773]">{row.service}</td>
                            <td className="py-1 pr-3 text-[#949AAB]">{format(parseISO(row.latestDate), 'MMM dd, yyyy')}</td>
                            <td className="py-1 pr-3 text-right font-mono text-[#84BB4C]">
                              {row.revenue > 0 ? `₹${(row.revenue/1000).toFixed(1)}k` : <span className="text-[#E4E6E8]">—</span>}
                            </td>
                            <td className="py-1 pr-3 text-right font-mono text-[#4C5773]">₹{(row.cost/1000).toFixed(1)}k</td>
                            <td className="py-1 pr-3 text-right font-mono font-semibold text-[#ED6E6E]">₹{(row.burn/1000).toFixed(1)}k</td>
                            <td className="py-1 text-right font-mono font-bold" style={{ color: BURN_COLORS[row.type] ?? '#949AAB' }}>
                              {row.pct.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>
                  </div>
                </div>
              );
            })() : (
              <div className="flex h-[200px] items-center justify-center text-[#949AAB] italic text-sm">
                No burn recorded for this period.
              </div>
            )}
          </div>
        </>
      )}

      </main>
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────

function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string;
  onChange: (v: string) => void;
  options: { id: string; name: string }[];
}) {
  return (
    <div className="flex items-center gap-1.5 rounded border border-[#E4E6E8] bg-[#F9FBFC] px-2.5 py-1">
      <span className="text-[11px] font-semibold text-[#949AAB] uppercase tracking-wider shrink-0">{label}:</span>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="bg-transparent text-xs font-medium text-[#4C5773] outline-none cursor-pointer">
        {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </div>
  );
}

function DateRangePicker({ rangeStart, rangeEnd, activePreset, onApply, onClose }: {
  rangeStart: string; rangeEnd: string; activePreset: string;
  onApply: (start: string, end: string, preset: string) => void;
  onClose: () => void;
}) {
  const [tempStart,  setTempStart]  = useState(rangeStart);
  const [tempEnd,    setTempEnd]    = useState(rangeEnd);
  const [tempPreset, setTempPreset] = useState(activePreset);
  const [hoverDate,  setHoverDate]  = useState('');
  const [phase,      setPhase]      = useState<'start' | 'end'>('start');
  const [leftMonth,  setLeftMonth]  = useState(() => startOfMonth(rangeStart ? parseISO(rangeStart) : TODAY));
  const [rightMonth, setRightMonth] = useState(() => {
    const ls = startOfMonth(rangeStart ? parseISO(rangeStart) : TODAY);
    const re = rangeEnd ? startOfMonth(parseISO(rangeEnd)) : addMonths(ls, 1);
    return re > ls ? re : addMonths(ls, 1);
  });

  const handleDayClick = (ds: string) => {
    setTempPreset('custom');
    if (phase === 'start') { setTempStart(ds); setTempEnd(''); setPhase('end'); }
    else { if (ds < tempStart) { setTempEnd(tempStart); setTempStart(ds); } else { setTempEnd(ds); } setPhase('start'); }
  };

  const handlePreset = (id: string) => {
    const q = QUICK_RANGES.find(r => r.id === id)!;
    setTempStart(q.start); setTempEnd(q.end); setTempPreset(id); setPhase('start');
    const ls = startOfMonth(parseISO(q.start));
    const re = startOfMonth(parseISO(q.end));
    setLeftMonth(ls); setRightMonth(re > ls ? re : addMonths(ls, 1));
  };

  const effEnd   = tempEnd || (phase === 'end' && hoverDate ? hoverDate : '');
  const rFrom    = tempStart && effEnd ? (tempStart < effEnd ? tempStart : effEnd) : tempStart;
  const rTo      = tempStart && effEnd ? (tempStart < effEnd ? effEnd : tempStart) : effEnd;
  const hdrStart = tempStart ? format(parseISO(tempStart), 'd MMMM yyyy') : '—';
  const hdrEnd   = tempEnd   ? format(parseISO(tempEnd),   'd MMMM yyyy')
    : (phase === 'end' && hoverDate ? format(parseISO(hoverDate), 'd MMMM yyyy') : '—');

  return (
    <div className="rounded-xl border border-[#E4E6E8] bg-white shadow-2xl overflow-hidden" style={{ width: 760 }}>
      <div className="flex items-center gap-3 border-b border-[#E4E6E8] px-4 py-3">
        <div className="flex flex-1 items-center gap-2 rounded border border-[#E4E6E8] bg-[#F9FBFC] px-3 py-1.5 text-xs text-[#4C5773]">
          <span className="font-medium">{hdrStart}</span>
          <span className="text-[#949AAB]">—</span>
          <span className="font-medium">{hdrEnd}</span>
        </div>
        <button onClick={() => { setTempStart(''); setTempEnd(''); setTempPreset(''); setPhase('start'); }}
          className="text-xs font-semibold text-[#509EE3] hover:text-[#2D6FAE] whitespace-nowrap">Clear filters</button>
        <button onClick={onClose}
          className="rounded border border-[#E4E6E8] px-3 py-1.5 text-xs font-semibold text-[#4C5773] hover:bg-[#F2F5F7]">Cancel</button>
        <button onClick={() => { if (tempStart && tempEnd) onApply(tempStart, tempEnd, tempPreset); }}
          disabled={!tempStart || !tempEnd}
          className="rounded bg-[#509EE3] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2D6FAE] disabled:opacity-40">Apply</button>
      </div>
      <div className="flex">
        <div className="w-40 shrink-0 border-r border-[#E4E6E8] py-3">
          <div className="mb-1 flex items-center justify-between px-4 pb-2">
            <span className="text-xs font-bold text-[#4C5773]">Customised</span>
            {tempPreset === 'custom' && <span className="text-[10px] text-[#509EE3]">»</span>}
          </div>
          <div className="mx-4 mb-2 h-px bg-[#E4E6E8]" />
          {QUICK_RANGES.map(q => (
            <button key={q.id} onClick={() => handlePreset(q.id)}
              className={cn("w-full px-4 py-2 text-left text-xs transition-colors",
                tempPreset === q.id ? "font-semibold text-[#509EE3]" : "text-[#4C5773] hover:bg-[#F9FBFC]")}>
              {q.label}
            </button>
          ))}
        </div>
        <div className="flex flex-1 divide-x divide-[#E4E6E8]">
          <CalendarGrid label="From" month={leftMonth} rangeFrom={rFrom} rangeTo={rTo}
            tempStart={tempStart} tempEnd={tempEnd}
            onDayClick={handleDayClick} onHover={setHoverDate} onLeave={() => setHoverDate('')}
            onPrev={() => setLeftMonth(m => subMonths(m, 1))}
            onNext={() => setLeftMonth(m => { const n = addMonths(m, 1); if (n >= rightMonth) setRightMonth(addMonths(rightMonth, 1)); return n; })} />
          <CalendarGrid label="To" month={rightMonth} rangeFrom={rFrom} rangeTo={rTo}
            tempStart={tempStart} tempEnd={tempEnd}
            onDayClick={handleDayClick} onHover={setHoverDate} onLeave={() => setHoverDate('')}
            onPrev={() => setRightMonth(m => { const p = subMonths(m, 1); if (p <= leftMonth) setLeftMonth(subMonths(leftMonth, 1)); return p; })}
            onNext={() => setRightMonth(m => addMonths(m, 1))} />
        </div>
      </div>
    </div>
  );
}

function CalendarGrid({ label, month, rangeFrom, rangeTo, tempStart, tempEnd, onDayClick, onHover, onLeave, onPrev, onNext }: {
  label: string; month: Date; rangeFrom: string; rangeTo: string; tempStart: string; tempEnd: string;
  onDayClick: (ds: string) => void; onHover: (ds: string) => void; onLeave: () => void;
  onPrev: () => void; onNext: () => void;
}) {
  const days     = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const firstDow = getDay(startOfMonth(month));
  return (
    <div className="flex-1 p-4" onMouseLeave={onLeave}>
      <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-[#949AAB]">{label}</p>
      <div className="mb-3 flex items-center justify-between">
        <button onClick={onPrev} className="rounded px-2 py-1 text-base leading-none text-[#949AAB] hover:bg-[#F2F5F7] hover:text-[#4C5773]">‹</button>
        <span className="text-sm font-semibold text-[#4C5773]">{format(month, 'MMMM yyyy')}</span>
        <button onClick={onNext} className="rounded px-2 py-1 text-base leading-none text-[#949AAB] hover:bg-[#F2F5F7] hover:text-[#4C5773]">›</button>
      </div>
      <div className="mb-1 grid grid-cols-7 text-center">
        {['S','M','T','W','T','F','S'].map((d, i) => <span key={i} className="py-1 text-[10px] font-semibold text-[#949AAB]">{d}</span>)}
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: firstDow }, (_, i) => <div key={`g${i}`} />)}
        {days.map(day => {
          const ds      = fmt(day);
          const isStart = ds === tempStart;
          const isEnd   = ds === tempEnd;
          const inRange = !!(rangeFrom && rangeTo && ds > rangeFrom && ds < rangeTo);
          const isEdge  = isStart || isEnd;
          const isToday = ds === fmt(TODAY);
          return (
            <div key={ds} className="relative flex h-9 items-center justify-center">
              {(inRange || isEdge) && (
                <div className={cn("pointer-events-none absolute inset-y-1 bg-[#EBF4FD]",
                  isStart && !isEnd ? "left-1/2 right-0" : isEnd && !isStart ? "left-0 right-1/2" :
                  isStart && isEnd  ? "left-1/2 right-1/2" : "left-0 right-0")} />
              )}
              <button onClick={() => onDayClick(ds)} onMouseEnter={() => onHover(ds)}
                className={cn("relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-medium transition-colors",
                  isEdge  ? "bg-[#509EE3] font-bold text-white" :
                  inRange ? "text-[#2D6FAE]" :
                  isToday ? "border border-[#509EE3] text-[#509EE3]" :
                            "text-[#4C5773] hover:bg-[#F2F5F7]")}>
                {format(day, 'd')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
