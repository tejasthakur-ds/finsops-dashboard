export interface Vendor {
  id: string;
  name: string;
}

export type CostCategory = 'Fixed' | 'Hit/No-hit' | 'Slab';

export interface Service {
  id: string;
  name: string;
  baseUnitCost: number;
  costCategory: CostCategory;
}

export interface Client {
  id: string;
  name: string;
}

export type DeliveryMode = 'Live API' | 'Batch';
export type BatchSubtype = 'live' | 'onetime' | 'poc' | 'staging';

export interface Deal {
  id: string;
  clientId: string;
  serviceId: string;
  unitPrice: number;
  mode: DeliveryMode;
  batchSubtype?: BatchSubtype; // only when mode === 'Batch'
  isBillable: boolean;         // false = non-billable, counts as burn
}

export interface DailyMetric {
  date: string;
  dealId: string;
  vendorId: string;
  totalRequests: number;
  billableRequests: number;
  vendorRequests: number;
  vendorSuccessRequests: number;
  clientSuccessRequests: number;
  vendorCost: number;
  revenue: number;
}

export interface MonthlyTarget {
  month: string;
  targetMargin: number; // e.g., 0.4 for 40%
  burnCap: number; // in absolute value
}
