export const labels = {
  name: 'Tên vật tư',
  item_code: 'Mã hàng',
  spec: 'Quy cách',
  brand: 'Hãng',
  width_mm: 'Rộng (mm)',
  height_mm: 'Cao (mm)',
  length_mm: 'Dài (mm)',
  thickness_mm: 'Độ dày (mm)',
  cover: 'Nắp',
  surface: 'Bề mặt',
  unit: 'Đơn vị',
  quantity: 'Số lượng',
  source_unit_price: 'Giá nguồn',
  unit_price: 'Giá bán',
  vat_rate: 'VAT (%)',
};
export type Field = keyof typeof labels;
export type Value = string | number | null;
export type Fields = Partial<Record<Field, Value>>;
export interface Evidence {
  kind: string;
  batch_id?: string;
  sheet?: string;
  row?: number;
  cell?: string;
  raw_text?: string;
  raw_value?: string;
  status?: string;
  rejected?: boolean;
  recognition_index?: number;
  value: Value;
}
export interface Line {
  id: string;
  ready?: boolean;
  target_sheet?: string;
  fields: Fields;
  provenance: Partial<Record<Field, Evidence[]>>;
  missing: string[];
  conflicts: Record<string, unknown>;
  field_states?: Record<string, string>;
  invalid_fields?: Record<string, string>;
  quantity_status?: string;
  quantity_message?: string;
  price_difference?: number | null;
  pricing_pending?: boolean;
  confirmed: boolean;
  excluded?: boolean;
  manual_override_fields?: string[];
}
export interface Draft {
  quote_id: number;
  version: number;
  can_undo?: boolean;
  undo_depth?: number;
  summary_complete?: boolean;
  omitted_lines?: {
    line_id: string;
    missing?: string[];
    conflicts?: string[];
    invalid_fields?: Record<string, string>;
    quantity_status?: string;
    quantity_message?: string;
    price_confirmation_required: boolean;
  }[];
  ready_for_review?: boolean;
  review_status: string;
  lines: Line[];
  batches: { id: string; kind: string; filename?: string; warnings?: string[] }[];
  outcome: unknown;
  summary: {
    subtotal: number;
    total_amount: number;
    discount_amount: number;
    tax_groups: { rate: number; amount: number }[];
  };
}
export type Start = { id: number; version: number };
export type Asset = { name: string; file: Blob };
export const numbers = new Set<Field>([
  'width_mm',
  'height_mm',
  'length_mm',
  'thickness_mm',
  'quantity',
  'source_unit_price',
  'unit_price',
  'vat_rate',
]);
export const fmt = (n: number) => n.toLocaleString('vi-VN');
export function numeric(raw: string, max = Infinity) {
  if (!raw.trim() || !/^\d+(?:[.,]\d+)?$/.test(raw.trim())) throw Error('Nhập số không âm.');
  const n = Number(raw.replace(',', '.'));
  if (!Number.isFinite(n) || n > max) throw Error('Giá trị ngoài phạm vi.');
  return n;
}
