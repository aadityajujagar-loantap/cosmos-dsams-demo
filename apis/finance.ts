import { request, requestBlob } from "@/apis/client";
import type {
  ApiResponse,
  BranchOption,
  CbsDisbursementEvent,
  CbsSyncResult,
  CheckerBucketResponse,
  CommissionPeriod,
  DsaDropdownOption,
  DsaInvoice,
  EligibleDisbursementsData,
  FinalizedCommission,
  LowerTdsCertificate,
  MakerBucketResponse,
  MakerVerificationChecklist,
  PaginatedResponse,
  QuarterlyTdsCertificate,
} from "@/types/finance";

export const financeApi = {
  // ── Commission Periods ──────────────────────────────────────────────────────────
  async getCommissionPeriods(params?: {
    status?: string;
    search?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<PaginatedResponse<CommissionPeriod>>> {
    const qs = new URLSearchParams();
    if (params?.status) qs.append("status", params.status);
    if (params?.search) qs.append("search", params.search);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/commission-periods-list${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<PaginatedResponse<CommissionPeriod>>>(endpoint);
  },

  async createCommissionPeriod(data: {
    period_name: string;
    start_date: string;
    end_date: string;
  }): Promise<ApiResponse<CommissionPeriod>> {
    return request<ApiResponse<CommissionPeriod>>("v1/commission-periods-create", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getCommissionPeriodDetails(id: number): Promise<ApiResponse<CommissionPeriod>> {
    return request<ApiResponse<CommissionPeriod>>(`v1/commission-periods-details/${id}`);
  },

  async completeCommissionPeriod(id: number): Promise<ApiResponse<CommissionPeriod>> {
    return request<ApiResponse<CommissionPeriod>>(`v1/commission-periods-complete/${id}`, {
      method: "POST",
    });
  },

  async getCommissionPeriodBranches(id: number): Promise<ApiResponse<BranchOption[]>> {
    return request<ApiResponse<BranchOption[]>>(`v1/commission-periods-branches/${id}`);
  },

  async getEligibleDisbursements(
    periodId: number,
    branchId: string,
  ): Promise<ApiResponse<EligibleDisbursementsData>> {
    return request<ApiResponse<EligibleDisbursementsData>>(
      `v1/commission-periods/${periodId}/branches/${encodeURIComponent(branchId)}/eligible-disbursements`,
    );
  },

  // ── Commission Batches ─────────────────────────────────────────────────────────
  async getCommissionsList(params?: {
    period_id?: number;
    branch_id?: string;
    status?: string;
    dsa_code?: string;
    state?: string;
    sub_region_code?: string;
    search?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<PaginatedResponse<FinalizedCommission>>> {
    const qs = new URLSearchParams();
    if (params?.period_id) qs.append("period_id", String(params.period_id));
    if (params?.branch_id) qs.append("branch_id", params.branch_id);
    if (params?.status) qs.append("status", params.status);
    if (params?.dsa_code) qs.append("dsa_code", params.dsa_code);
    if (params?.state) qs.append("state", params.state);
    if (params?.sub_region_code) qs.append("sub_region_code", params.sub_region_code);
    if (params?.search) qs.append("search", params.search);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/commissions-list${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<PaginatedResponse<FinalizedCommission>>>(endpoint);
  },

  async getCommissionDetails(id: number): Promise<ApiResponse<FinalizedCommission>> {
    return request<ApiResponse<FinalizedCommission>>(`v1/commissions-details/${id}`);
  },

  async getMakerBucketCommissions(params?: {
    status?: string;
    period_id?: number;
    dsa_code?: string;
    state?: string;
    sub_region_code?: string;
    search?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<MakerBucketResponse>> {
    const qs = new URLSearchParams();
    if (params?.status) qs.append("status", params.status);
    if (params?.period_id) qs.append("period_id", String(params.period_id));
    if (params?.dsa_code) qs.append("dsa_code", params.dsa_code);
    if (params?.state) qs.append("state", params.state);
    if (params?.sub_region_code) qs.append("sub_region_code", params.sub_region_code);
    if (params?.search) qs.append("search", params.search);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/commissions/maker-bucket${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<MakerBucketResponse>>(endpoint);
  },

  async downloadDsaInvoiceFile(id: number): Promise<{ blob: Blob; fileName?: string }> {
    return requestBlob(`v1/dsa-invoices/${id}/file`, { method: "GET" });
  },

  async viewDsaInvoiceFile(id: number): Promise<{ blob: Blob; fileName?: string }> {
    return requestBlob(`v1/dsa-invoices/${id}/file?inline=1`, { method: "GET" });
  },

  async makerForwardToChecker(
    id: number,
    data: {
      verification_checklist: MakerVerificationChecklist;
      remarks: string;
      expected_invoice_id: number;
      expected_submitted_at: string | null;
      expected_submission_event_id: number;
      expected_checker_return_event_id?: number | null;
    },
  ): Promise<ApiResponse<FinalizedCommission>> {
    return request<ApiResponse<FinalizedCommission>>(`v1/commissions/${id}/maker-forward-to-checker`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async makerForwardZeroToChecker(
    id: number,
    data: {
      remarks: string;
      expected_acceptance_event_id: number;
      expected_checker_return_event_id?: number | null;
    },
  ): Promise<ApiResponse<FinalizedCommission>> {
    return request<ApiResponse<FinalizedCommission>>(`v1/commissions/${id}/maker-forward-zero-to-checker`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async makerReturnToDsa(
    id: number,
    data: {
      verification_checklist: MakerVerificationChecklist;
      remarks: string;
      expected_invoice_id: number;
      expected_submitted_at: string | null;
      expected_submission_event_id: number;
      expected_checker_return_event_id?: number | null;
    },
  ): Promise<
    ApiResponse<{
      commission: FinalizedCommission;
      notification_sent: boolean;
      notification_status: string;
      notification_error?: string | null;
    }>
  > {
    return request<
      ApiResponse<{
        commission: FinalizedCommission;
        notification_sent: boolean;
        notification_status: string;
        notification_error?: string | null;
      }>
    >(`v1/commissions/${id}/maker-return-to-dsa`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async makerResolveQuery(
    id: number,
    data: {
      remarks: string;
      expected_query_event_id: number;
    },
  ): Promise<
    ApiResponse<{
      commission: FinalizedCommission;
      notification_sent: boolean;
      notification_status: string;
      notification_error?: string | null;
    }>
  > {
    return request<
      ApiResponse<{
        commission: FinalizedCommission;
        notification_sent: boolean;
        notification_status: string;
        notification_error?: string | null;
      }>
    >(`v1/commissions/${id}/maker-resolve-query`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async getCheckerBucketCommissions(params?: {
    status?: string;
    payout_type?: string;
    period_id?: number;
    dsa_code?: string;
    state?: string;
    sub_region_code?: string;
    search?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<CheckerBucketResponse>> {
    const qs = new URLSearchParams();
    if (params?.status) qs.append("status", params.status);
    if (params?.payout_type) qs.append("payout_type", params.payout_type);
    if (params?.period_id) qs.append("period_id", String(params.period_id));
    if (params?.dsa_code) qs.append("dsa_code", params.dsa_code);
    if (params?.state) qs.append("state", params.state);
    if (params?.sub_region_code) qs.append("sub_region_code", params.sub_region_code);
    if (params?.search) qs.append("search", params.search);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/commissions/checker-bucket${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<CheckerBucketResponse>>(endpoint);
  },

  async checkerApprove(
    id: number,
    data: {
      remarks: string;
      expected_maker_event_id: number;
    },
  ): Promise<ApiResponse<FinalizedCommission>> {
    return request<ApiResponse<FinalizedCommission>>(`v1/commissions/${id}/checker-approve`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async checkerReturnToMaker(
    id: number,
    data: {
      remarks: string;
      expected_maker_event_id: number;
    },
  ): Promise<ApiResponse<FinalizedCommission>> {
    return request<ApiResponse<FinalizedCommission>>(`v1/commissions/${id}/checker-return-to-maker`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // ── DSA Invoices ───────────────────────────────────────────────────────────────
  async getDsaInvoicesList(params?: {
    status?: string;
    dsa_code?: string;
    branch_code?: string;
    period_id?: number;
    from_date?: string;
    to_date?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<PaginatedResponse<DsaInvoice>>> {
    const qs = new URLSearchParams();
    if (params?.status) qs.append("status", params.status);
    if (params?.dsa_code) qs.append("dsa_code", params.dsa_code);
    if (params?.branch_code) qs.append("branch_code", params.branch_code);
    if (params?.period_id) qs.append("period_id", String(params.period_id));
    if (params?.from_date) qs.append("from_date", params.from_date);
    if (params?.to_date) qs.append("to_date", params.to_date);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/dsa-invoices-list${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<PaginatedResponse<DsaInvoice>>>(endpoint);
  },

  async getDsaInvoiceDetails(id: number | string): Promise<ApiResponse<DsaInvoice>> {
    return request<ApiResponse<DsaInvoice>>(`v1/dsa-invoices-details/${encodeURIComponent(String(id))}`);
  },

  async updateDsaInvoiceStatus(
    id: number | string,
    data: {
      status: "SUBMITTED" | "RECOMMENDED" | "APPROVED" | "REJECTED" | "PAID";
      remarks?: string;
      payment_reference?: string;
      payment_mode?: string;
    },
  ): Promise<ApiResponse<DsaInvoice>> {
    return request<ApiResponse<DsaInvoice>>(
      `v1/dsa-invoices/${encodeURIComponent(String(id))}/update-status`,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    );
  },

  async addDsaInvoiceEvent(
    id: number | string,
    data: { action: string; remarks: string },
  ): Promise<ApiResponse<{ id: number; action: string; remarks: string }>> {
    return request<ApiResponse<{ id: number; action: string; remarks: string }>>(
      `v1/dsa-invoices/${encodeURIComponent(String(id))}/events`,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    );
  },

  // ── CBS Reconciliation ─────────────────────────────────────────────────────────
  async syncCbsDisbursements(data?: {
    from_date?: string;
    to_date?: string;
    branch_code?: string;
    loan_account_no?: string;
    dsa_code?: string;
  }): Promise<ApiResponse<CbsSyncResult>> {
    return request<ApiResponse<CbsSyncResult>>("v1/cbs/sync-disbursements", {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  async getCbsDisbursementEvents(params?: {
    sync_status?: string;
    branch_code?: string;
    dsa_code?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<PaginatedResponse<CbsDisbursementEvent>>> {
    const qs = new URLSearchParams();
    if (params?.sync_status) qs.append("sync_status", params.sync_status);
    if (params?.branch_code) qs.append("branch_code", params.branch_code);
    if (params?.dsa_code) qs.append("dsa_code", params.dsa_code);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/cbs/disbursement-events${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<PaginatedResponse<CbsDisbursementEvent>>>(endpoint);
  },

  // ── Commission Report & Lower TDS Certificates ─────────────────────────────────
  async downloadCommissionReport(id: number): Promise<{ blob: Blob; fileName?: string }> {
    return requestBlob(`v1/commissions/${id}/report`, { method: "GET" });
  },

  async getDsasDropdown(): Promise<ApiResponse<DsaDropdownOption[]>> {
    return request<ApiResponse<DsaDropdownOption[]>>("dsas/dropdown", { method: "GET" });
  },

  async getLowerTdsCertificates(params?: {
    dsa_code?: string;
    financial_year?: string;
    status?: string;
    search?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<PaginatedResponse<LowerTdsCertificate>>> {
    const qs = new URLSearchParams();
    if (params?.dsa_code) qs.append("dsa_code", params.dsa_code);
    if (params?.financial_year) qs.append("financial_year", params.financial_year);
    if (params?.status) qs.append("status", params.status);
    if (params?.search) qs.append("search", params.search);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/tds/lower-certificates${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<PaginatedResponse<LowerTdsCertificate>>>(endpoint);
  },

  async uploadLowerTdsCertificate(formData: FormData): Promise<ApiResponse<LowerTdsCertificate>> {
    return request<ApiResponse<LowerTdsCertificate>>("v1/tds/lower-certificates", {
      method: "POST",
      body: formData,
    });
  },

  async verifyLowerTdsCertificate(
    id: number,
    data: { status: "VERIFIED" | "REJECTED"; remarks?: string },
  ): Promise<ApiResponse<LowerTdsCertificate>> {
    return request<ApiResponse<LowerTdsCertificate>>(`v1/tds/lower-certificates/${id}/verify`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async downloadLowerTdsCertificate(id: number): Promise<{ blob: Blob; fileName?: string }> {
    return requestBlob(`v1/tds/lower-certificates/${id}/download`, { method: "GET" });
  },

  // ── Quarterly TDS Certificates (Form 16A) ──────────────────────────────────────
  async getQuarterlyTdsCertificates(params?: {
    dsa_code?: string;
    financial_year?: string;
    quarter?: string;
    search?: string;
    per_page?: number;
    page?: number;
  }): Promise<ApiResponse<PaginatedResponse<QuarterlyTdsCertificate>>> {
    const qs = new URLSearchParams();
    if (params?.dsa_code) qs.append("dsa_code", params.dsa_code);
    if (params?.financial_year) qs.append("financial_year", params.financial_year);
    if (params?.quarter) qs.append("quarter", params.quarter);
    if (params?.search) qs.append("search", params.search);
    if (params?.per_page) qs.append("per_page", String(params.per_page));
    if (params?.page) qs.append("page", String(params.page));
    const endpoint = `v1/tds/quarterly-certificates${qs.toString() ? `?${qs.toString()}` : ""}`;
    return request<ApiResponse<PaginatedResponse<QuarterlyTdsCertificate>>>(endpoint);
  },

  async uploadQuarterlyTdsCertificate(formData: FormData): Promise<ApiResponse<QuarterlyTdsCertificate>> {
    return request<ApiResponse<QuarterlyTdsCertificate>>("v1/tds/quarterly-certificates", {
      method: "POST",
      body: formData,
    });
  },

  async downloadQuarterlyTdsCertificate(id: number): Promise<{ blob: Blob; fileName?: string }> {
    return requestBlob(`v1/tds/quarterly-certificates/${id}/download`, { method: "GET" });
  },

  async deleteQuarterlyTdsCertificate(id: number): Promise<ApiResponse<null>> {
    return request<ApiResponse<null>>(`v1/tds/quarterly-certificates/${id}`, {
      method: "DELETE",
    });
  },
};
