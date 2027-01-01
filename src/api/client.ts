import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';

import type {
  AttachmentItem,
  LoginResponse,
  MobileFileAsset,
  ParseResponse,
  PriceItem,
  QuoteCreatePayload,
  QuoteDetail,
  QuoteListItem,
  ReviewStatus,
  UserInfo,
} from '../types';

const TOKEN_KEY = 'baogia_ai_jwt';
const DEFAULT_API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://ex.hoangvien.io.vn').replace(/\/$/, '');

let memoryToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setOnUnauthorized(cb: () => void): void {
  onUnauthorizedCallback = cb;
}

export async function getToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = await SecureStore.getItemAsync(TOKEN_KEY);
    return memoryToken;
  } catch {
    return memoryToken;
  }
}

export async function saveToken(token: string | null): Promise<void> {
  memoryToken = token;
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    // Fallback to in-memory storage if SecureStore is unavailable
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getToken();
  const isFormData = init?.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
  };

  const res = await fetch(`${DEFAULT_API_BASE}${path}`, {
    ...init,
    headers: {
      ...headers,
      ...((init?.headers as Record<string, string>) || {}),
    },
  });

  if (res.status === 401 && path !== '/api/auth/login') {
    await saveToken(null);
    onUnauthorizedCallback?.();
  }

  if (!res.ok) {
    let message = `Lỗi kết nối (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: unknown };
      if (typeof data?.detail === 'string') {
        message = data.detail;
      }
    } catch {
      // Fail closed with generic status message
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

async function uploadSingleFileMultipart<T>(
  path: string,
  file: MobileFileAsset,
  fieldName: string,
  parameters: Record<string, string>
): Promise<T> {
  const token = await getToken();
  const res = await FileSystem.uploadAsync(`${DEFAULT_API_BASE}${path}`, file.uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName,
    mimeType: file.mimeType || 'application/octet-stream',
    parameters,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (res.status === 401 && path !== '/api/auth/login') {
    await saveToken(null);
    onUnauthorizedCallback?.();
  }

  let data: unknown = null;
  try {
    data = JSON.parse(res.body);
  } catch {
    data = null;
  }

  if (res.status < 200 || res.status >= 300) {
    const detail =
      data && typeof data === 'object' && 'detail' in data && typeof (data as { detail?: unknown }).detail === 'string'
        ? (data as { detail: string }).detail
        : `Tải file thất bại (HTTP ${res.status}).`;
    throw new Error(detail);
  }
  return data as T;
}

export const mobileApi = {
  getBaseUrl(): string {
    return DEFAULT_API_BASE;
  },

  login(username: string, password: string): Promise<LoginResponse> {
    return requestJson<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  getMe(): Promise<UserInfo> {
    return requestJson<UserInfo>('/api/auth/me');
  },

  listCatalog(q = ''): Promise<PriceItem[]> {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return requestJson<PriceItem[]>(`/api/catalog${qs}`);
  },

  updateCatalogPrice(id: number, unitPrice: number): Promise<PriceItem> {
    return requestJson<PriceItem>(`/api/catalog/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ unit_price: unitPrice }),
    });
  },

  parseMessage(message: string, targetSheet: string, discountPercent = 0, vatPercent = 10): Promise<ParseResponse> {
    return requestJson<ParseResponse>('/api/quotes/parse-message', {
      method: 'POST',
      body: JSON.stringify({
        message,
        target_sheet: targetSheet,
        discount_percent: discountPercent,
        vat_percent: vatPercent,
      }),
    });
  },

  parseSchematic(
    file: MobileFileAsset,
    targetSheet: string,
    extraInstructions = '',
    discountPercent = 0,
    vatPercent = 10
  ): Promise<ParseResponse> {
    return uploadSingleFileMultipart<ParseResponse>('/api/quotes/parse-schematic', file, 'file', {
      target_sheet: targetSheet,
      extra_instructions: extraInstructions,
      discount_percent: String(discountPercent),
      vat_percent: String(vatPercent),
    });
  },

  parseDocuments(
    files: MobileFileAsset[],
    targetSheet: string,
    extraInstructions = '',
    discountPercent = 0,
    vatPercent = 10
  ): Promise<ParseResponse> {
    const form = new FormData();
    files.forEach((f) => {
      form.append('files', {
        uri: f.uri,
        name: f.name,
        type: f.mimeType,
      } as unknown as Blob);
    });
    form.append('target_sheet', targetSheet);
    form.append('extra_instructions', extraInstructions);
    form.append('discount_percent', String(discountPercent));
    form.append('vat_percent', String(vatPercent));
    return requestJson<ParseResponse>('/api/quotes/parse-document', {
      method: 'POST',
      body: form,
    });
  },

  saveQuote(payload: QuoteCreatePayload): Promise<QuoteDetail> {
    return requestJson<QuoteDetail>('/api/quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listQuotes(): Promise<QuoteListItem[]> {
    return requestJson<QuoteListItem[]>('/api/quotes');
  },

  getQuoteDetail(id: number): Promise<QuoteDetail> {
    return requestJson<QuoteDetail>(`/api/quotes/${id}`);
  },

  reviewQuote(id: number, reviewStatus: ReviewStatus, reviewNote: string): Promise<QuoteDetail> {
    return requestJson<QuoteDetail>(`/api/quotes/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ review_status: reviewStatus, review_note: reviewNote }),
    });
  },

  async shareSavedQuoteExcel(id: number, quoteCode: string): Promise<void> {
    const token = await getToken();
    const targetUri = `${FileSystem.cacheDirectory}${quoteCode}.xlsx`;
    const result = await FileSystem.downloadAsync(`${DEFAULT_API_BASE}/api/quotes/${id}/export`, targetUri, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (result.status !== 200) {
      throw new Error('Không thể tải file Excel từ máy chủ.');
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(result.uri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: `Chia sẻ ${quoteCode}.xlsx`,
      });
    }
  },

  listAttachments(): Promise<AttachmentItem[]> {
    return requestJson<AttachmentItem[]>('/api/attachments');
  },

  uploadAttachment(file: MobileFileAsset, sourceType = 'document'): Promise<AttachmentItem> {
    return uploadSingleFileMultipart<AttachmentItem>('/api/attachments/upload', file, 'file', {
      source_type: sourceType,
    });
  },

  getAttachmentDownloadUrl(id: number): Promise<{ id: number; original_filename: string; download_url: string; expires_in: number }> {
    return requestJson<{ id: number; original_filename: string; download_url: string; expires_in: number }>(
      `/api/attachments/${id}/download-url`
    );
  },

  deleteAttachment(id: number): Promise<{ deleted: boolean; id: number }> {
    return requestJson<{ deleted: boolean; id: number }>(`/api/attachments/${id}`, {
      method: 'DELETE',
    });
  },
};

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Math.round(amount || 0))} đ`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
