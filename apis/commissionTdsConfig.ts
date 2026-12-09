import { request } from "@/apis/client";
import type {
  CommissionConfigPayload,
  CommissionConfigRecord,
  ConfigHistoryResponse,
  LoanProductDropdownOption,
  LoanTypeDropdownOption,
  PaginatedConfigResponse,
  TdsConfigPayload,
  TdsConfigRecord,
} from "@/types/commissionTdsConfig";

interface ApiItemResponse<T> {
  status: string;
  message?: string;
  revised?: boolean;
  previous_id?: number | null;
  data: T;
}

export const commissionTdsConfigApi = {
  async getLoanProductsDropdown(): Promise<LoanProductDropdownOption[]> {
    const res = await request<ApiItemResponse<LoanProductDropdownOption[]>>("loan-products-list");
    return res.data || [];
  },

  async getLoanTypesByProduct(productId: number): Promise<LoanTypeDropdownOption[]> {
    const res = await request<ApiItemResponse<LoanTypeDropdownOption[]>>(`loan-types/${productId}`);
    return res.data || [];
  },

  async getLoanTypeMaxLoanAmount(loanTypeId: number): Promise<number | null> {
    try {
      const res = await request<{ data?: { max_loan_amount?: string | number | null } }>(
        `v1/loan-types/${loanTypeId}/parameters`,
      );
      const raw = res?.data?.max_loan_amount;
      if (raw === null || raw === undefined || raw === "") return null;
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },

  // ── Commission Configurations ─────────────────────────────────────────────
  async listCommissionConfigs(params?: {
    loan_product_id?: number | string;
    loan_type_id?: number | string;
    facility_type?: string;
    applicant_constitution?: string;
    effective_date?: string;
    is_active?: string;
    search?: string;
    page?: number;
    per_page?: number;
  }): Promise<PaginatedConfigResponse<CommissionConfigRecord>> {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") qs.append(k, String(v));
      });
    }
    const query = qs.toString();
    return request<PaginatedConfigResponse<CommissionConfigRecord>>(
      `admin/commission-configs${query ? `?${query}` : ""}`,
    );
  },

  async createCommissionConfig(payload: CommissionConfigPayload): Promise<ApiItemResponse<CommissionConfigRecord>> {
    return request<ApiItemResponse<CommissionConfigRecord>>("admin/commission-configs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateCommissionConfig(
    id: number,
    payload: CommissionConfigPayload,
  ): Promise<ApiItemResponse<CommissionConfigRecord>> {
    return request<ApiItemResponse<CommissionConfigRecord>>(`admin/commission-configs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async toggleCommissionConfigStatus(
    id: number,
    remarks?: string,
  ): Promise<ApiItemResponse<CommissionConfigRecord>> {
    return request<ApiItemResponse<CommissionConfigRecord>>(`admin/commission-configs/${id}/toggle-status`, {
      method: "PATCH",
      body: JSON.stringify(remarks ? { remarks } : {}),
    });
  },

  async getCommissionConfigHistory(id: number): Promise<ConfigHistoryResponse<CommissionConfigRecord>> {
    return request<ConfigHistoryResponse<CommissionConfigRecord>>(`admin/commission-configs/${id}/history`);
  },

  // ── TDS Configurations ────────────────────────────────────────────────────
  async listTdsConfigs(params?: {
    effective_date?: string;
    is_active?: string;
    search?: string;
    page?: number;
    per_page?: number;
  }): Promise<PaginatedConfigResponse<TdsConfigRecord>> {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") qs.append(k, String(v));
      });
    }
    const query = qs.toString();
    return request<PaginatedConfigResponse<TdsConfigRecord>>(
      `admin/tds-configs${query ? `?${query}` : ""}`,
    );
  },

  async createTdsConfig(payload: TdsConfigPayload): Promise<ApiItemResponse<TdsConfigRecord>> {
    return request<ApiItemResponse<TdsConfigRecord>>("admin/tds-configs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateTdsConfig(id: number, payload: TdsConfigPayload): Promise<ApiItemResponse<TdsConfigRecord>> {
    return request<ApiItemResponse<TdsConfigRecord>>(`admin/tds-configs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async toggleTdsConfigStatus(id: number, remarks?: string): Promise<ApiItemResponse<TdsConfigRecord>> {
    return request<ApiItemResponse<TdsConfigRecord>>(`admin/tds-configs/${id}/toggle-status`, {
      method: "PATCH",
      body: JSON.stringify(remarks ? { remarks } : {}),
    });
  },

  async getTdsConfigHistory(id: number): Promise<ConfigHistoryResponse<TdsConfigRecord>> {
    return request<ConfigHistoryResponse<TdsConfigRecord>>(`admin/tds-configs/${id}/history`);
  },
};
