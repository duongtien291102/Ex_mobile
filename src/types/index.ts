export type UserRole = 'admin' | 'staff';
export type SourceType = 'message' | 'schematic' | 'document';
export type MatchStatus = 'exact' | 'suggested' | 'unmatched';
export type ReviewStatus = 'draft' | 'approved' | 'needs_fix';

export interface UserInfo {
  readonly id: number;
  readonly username: string;
  readonly full_name: string;
  readonly role: UserRole;
  readonly is_active: boolean;
  readonly created_at: string;
}

export interface LoginResponse {
  readonly access_token: string;
  readonly token_type: string;
  readonly user: UserInfo;
}

export interface PriceItem {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly spec: string;
  readonly brand: string;
  readonly category: string;
  readonly unit: string;
  readonly unit_price: number;
  readonly aliases: string;
  readonly updated_at: string;
}

export interface MatchSuggestion {
  readonly price_item_id: number;
  readonly code: string;
  readonly name: string;
  readonly spec: string;
  readonly brand: string;
  readonly unit: string;
  readonly unit_price: number;
  readonly score: number;
}

export interface DraftQuoteItem {
  sheet_name: string;
  price_item_id: number | null;
  item_code: string;
  raw_text: string;
  name: string;
  spec: string;
  brand: string;
  unit: string;
  quantity: number | null;
  vat_rate?: number | null;
  source_batch?: string;
  confirmed?: boolean;
  source_unit_price?: number | null;
  unit_price: number;
  line_total: number;
  match_status: MatchStatus;
  match_score: number;
  note: string;
  suggestions: MatchSuggestion[];
}

export interface QuoteSummaryNumbers {
  tax_groups: Array<{ rate: number; amount: number; taxable_amount: number }>;
  readonly subtotal: number;
  readonly discount_percent: number;
  readonly discount_amount: number;
  readonly vat_percent: number;
  readonly vat_amount: number;
  readonly total_amount: number;
}

export interface ParseResponse {
  readonly mode: 'ai' | 'fallback';
  readonly provider: string;
  readonly warning: string | null;
  readonly detected_sheets: string[];
  readonly items: DraftQuoteItem[];
  readonly summary: QuoteSummaryNumbers;
}

export interface QuoteCreatePayload {
  operation_id?: string;
  title: string;
  customer_name: string;
  customer_contact: string;
  source_type: SourceType;
  raw_input: string;
  notes: string;
  discount_percent: number;
  vat_percent: number;
  items: DraftQuoteItem[];
}

export interface QuoteListItem {
  version: number;
  readonly id: number;
  readonly quote_code: string;
  readonly title: string;
  readonly customer_name: string;
  readonly source_type: SourceType | string;
  readonly review_status: ReviewStatus | string;
  readonly review_note: string;
  readonly created_by_name: string;
  readonly sheet_count: number;
  readonly total_amount: number;
  readonly item_count: number;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface QuoteDetail {
  version: number;
  summary: QuoteSummaryNumbers;
  readonly id: number;
  readonly quote_code: string;
  readonly title: string;
  readonly customer_name: string;
  readonly customer_contact: string;
  readonly source_type: SourceType;
  readonly raw_input: string;
  readonly notes: string;
  readonly discount_percent: number;
  readonly vat_percent: number;
  readonly subtotal: number;
  readonly discount_amount: number;
  readonly vat_amount: number;
  readonly total_amount: number;
  readonly review_status: ReviewStatus;
  readonly review_note: string;
  readonly created_by_name: string;
  readonly sheets: string[];
  readonly items: Array<{
    readonly id: number;
    readonly sheet_name: string;
    readonly price_item_id: number | null;
    readonly item_code: string;
    readonly raw_text: string;
    readonly name: string;
    readonly spec: string;
    readonly brand: string;
    readonly unit: string;
    readonly quantity: number | null;
    vat_rate?: number | null;
    source_batch?: string;
    confirmed?: boolean;
    source_unit_price?: number | null;
    readonly unit_price: number;
    readonly line_total: number;
    readonly match_status: MatchStatus;
    readonly match_score: number;
    readonly note: string;
  }>;
}

export interface AttachmentItem {
  readonly id: number;
  readonly quote_id?: number | null;
  readonly original_filename: string;
  readonly content_type: string;
  readonly size_bytes: number;
  readonly source_type: string;
  readonly uploaded_by: string;
  readonly created_at: string;
  readonly download_url?: string | null;
}

export interface MobileFileAsset {
  readonly uri: string;
  readonly name: string;
  readonly mimeType: string;
}
