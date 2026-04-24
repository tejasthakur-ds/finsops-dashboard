import { Vendor, Service, Client, Deal, DailyMetric, MonthlyTarget } from './types';
import { subDays, format, startOfMonth, eachDayOfInterval } from 'date-fns';

export const VENDORS: Vendor[] = [
  { id: 'v1', name: 'DataStream Pro' },
  { id: 'v2', name: 'GlobalVerify' },
  { id: 'v3', name: 'TrustNet' },
  { id: 'v4', name: 'CloudScore' },
];

export const SERVICES: Service[] = [
  { id: 's1', name: 'Trust Code Service',   baseUnitCost: 0.15, costCategory: 'Hit/No-hit' },
  { id: 's2', name: 'Identity Verification', baseUnitCost: 0.25, costCategory: 'Fixed'      },
  { id: 's3', name: 'Credit Risk Scoring',   baseUnitCost: 0.40, costCategory: 'Slab'       },
  { id: 's4', name: 'AML Screening',         baseUnitCost: 0.10, costCategory: 'Hit/No-hit' },
];

export const CLIENTS: Client[] = [
  { id: 'c1', name: 'Fintech Corp' },
  { id: 'c2', name: 'Global Bank' },
  { id: 'c3', name: 'Neo Lending' },
  { id: 'c4', name: 'Secure Payments' },
];

export const DEALS: Deal[] = [
  // Live API deals (always billable)
  { id: 'd1', clientId: 'c1', serviceId: 's1', unitPrice: 0.5,  mode: 'Live API', isBillable: true },
  { id: 'd3', clientId: 'c2', serviceId: 's1', unitPrice: 0.45, mode: 'Live API', isBillable: true },
  { id: 'd6', clientId: 'c2', serviceId: 's2', unitPrice: 0.75, mode: 'Live API', isBillable: true },
  { id: 'd8', clientId: 'c4', serviceId: 's1', unitPrice: 0.55, mode: 'Live API', isBillable: true },
  // Live Batch deals (always billable)
  { id: 'd2', clientId: 'c1', serviceId: 's2', unitPrice: 0.8,  mode: 'Batch', batchSubtype: 'live', isBillable: true },
  { id: 'd5', clientId: 'c4', serviceId: 's4', unitPrice: 0.3,  mode: 'Batch', batchSubtype: 'live', isBillable: true },
  // POC batch deals (non-billable — burn)
  { id: 'd4', clientId: 'c3', serviceId: 's3', unitPrice: 1.2,  mode: 'Batch', batchSubtype: 'poc', isBillable: false },
  { id: 'd7', clientId: 'c1', serviceId: 's3', unitPrice: 1.1,  mode: 'Batch', batchSubtype: 'poc', isBillable: false },
  // One-time batch deal (non-billable — burn)
  { id: 'd9', clientId: 'c3', serviceId: 's4', unitPrice: 0.35, mode: 'Batch', batchSubtype: 'onetime', isBillable: false },
  // Staging batch deal (non-billable — burn)
  { id: 'd10', clientId: 'c2', serviceId: 's3', unitPrice: 0.9, mode: 'Batch', batchSubtype: 'staging', isBillable: false },
];

export const MONTHLY_TARGETS: MonthlyTarget[] = [
  { month: '2026-04', targetMargin: 0.4, burnCap: 2000000 },
];

const generateDailyMetrics = () => {
  const metrics: DailyMetric[] = [];
  const today = new Date('2026-04-15');
  const startDate = subDays(today, 75);

  const days = eachDayOfInterval({ start: startDate, end: today });

  days.forEach(day => {
    const dateStr = format(day, 'yyyy-MM-dd');
    const isApril = dateStr.startsWith('2026-04');

    DEALS.forEach(deal => {
      const vendor = VENDORS[Math.floor(Math.random() * VENDORS.length)];
      const service = SERVICES.find(s => s.id === deal.serviceId)!;

      let baseRequests = !deal.isBillable ? 30000 : 150000;
      if (!isApril) baseRequests = baseRequests / 2;

      const variance = 0.3 + Math.random() * 1.7;
      const totalRequests = Math.floor(baseRequests * variance);

      const partialRevenueDeal = deal.id === 'd4' ? 0.06 + Math.random() * 0.06
        : deal.id === 'd10' ? 0.03 + Math.random() * 0.05
        : 0;
      const billableRatio = !deal.isBillable ? partialRevenueDeal : (0.5 + Math.random() * 0.45);
      const billableRequests = Math.floor(totalRequests * billableRatio);

      const vendorRequests = totalRequests;
      const vendorSuccessRequests = Math.floor(vendorRequests * (0.9 + Math.random() * 0.1));
      const clientSuccessRequests = Math.floor(totalRequests * (0.85 + Math.random() * 0.15));

      const vendorCost = vendorRequests * service.baseUnitCost;
      const revenue = billableRequests * deal.unitPrice;

      metrics.push({
        date: dateStr,
        dealId: deal.id,
        vendorId: vendor.id,
        totalRequests,
        billableRequests,
        vendorRequests,
        vendorSuccessRequests,
        clientSuccessRequests,
        vendorCost,
        revenue,
      });
    });
  });

  return metrics;
};

export const DAILY_METRICS = generateDailyMetrics();
