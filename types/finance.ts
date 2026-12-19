export interface ApiResponse<T> {
  status: "success" | "error";
  message: string;
  status_code: number;
  data: T;
}

export interface Pagination {
  total: number;
  per_page: number;
  current_page: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: Pagination;
}

export type CommissionPeriodStatus = "OPEN" | "COMPLETED" | "INVOICED";

export interface CommissionPeriod {
  id: number;
  period_name: string;
  start_date: string;
  end_date: string;
  status: CommissionPeriodStatus;
  completed_at: string | null;
  completed_by: number | null;
  created_by: number;
  created_at: string;
  updated_at: string;
  commissions_count?: number;
  commission_items_count?: number;
  invoices_count?: number;
  completed_by_user?: { id: number; name: string; email?: string } | null;
  created_by_user?: { id: number; name: string; email?: string } | null;
}

export interface BranchOption {
  branch_code: string;
  branch_name: string;
}

export interface EligibleDisbursement {
  lead_facility_id: number;
  lead_id: number;
  lead_uuid?: string;
  application_id: string;
  customer_name: string;
  branch_code: string;
  dsa_code: string;
  loan_product_id: number;
  product_name: string;
  facility_type?: string;
  sanctioned_amount?: number | string;
  loan_account_no: string;
  disbursed_amount: number | string;
  disbursement_date: string;
  has_deviation?: boolean;
  deviation_type?: string | null;
  deviation_label?: string;
  is_commission_eligible?: boolean;
}

export interface EligibleDisbursementsData {
  count: number;
  total_amount: number | string;
  items: EligibleDisbursement[];
}

export interface CommissionPreviewItem {
  lead_id: number;
  lead_facility_id: number;
  loan_product_id: number;
  loan_account_no: string;
  customer_name: string;
  dsa_id: number;
  dsa_code: string;
  disbursed_amount: number | string;
  commission_basis?: "DISBURSED_AMOUNT" | "SANCTIONED_AMOUNT" | string;
  commission_basis_amount?: number | string;
  disbursement_date: string;
  has_deviation?: boolean;
  deviation_type?: string | null;
  deviation_label?: string;
  is_commission_eligible?: boolean;
  rate_type: "PERCENTAGE" | "FIXED" | "INELIGIBLE_DEVIATION" | string;
  commission_rate: number | string;
  gross_commission: number | string;
  tds_rate: number | string;
  tds_amount: number | string;
  net_commission: number | string;
}

export interface CommissionPreview {
  period_id: number;
  period_name: string;
  branch_id: string;
  total_disbursed_amount: number | string;
  total_commission_amount: number | string;
  total_tds_amount: number | string;
  net_payable_amount: number | string;
  items_count: number;
  items: CommissionPreviewItem[];
}

export interface CommissionLineItem {
  id: number;
  commission_id: number;
  lead_id: number;
  lead_facility_id: number;
  dsa_id: number;
  dsa_code: string;
  branch_code?: string | null;
  loan_account_no: string;
  disbursed_amount: number | string;
  disbursement_date: string;
  gross_commission: number | string;
  tds_rate?: number | string;
  tds_amount: number | string;
  tds_rule_applied?: string | null;
  net_commission: number | string;
  rate_type: string;
  commission_rate: number | string;
  customer_name?: string;
  product_name?: string;
  lead?: {
    id: number;
    CustName: string;
    application_id: string;
    Branch_id?: string | null;
  };
}

export type CommissionStatus =
  | "COMPUTED"
  | "PENDING_DSA_REVIEW"
  | "DSA_APPROVED"
  | "RETURNED_TO_DSA"
  | "DSA_ZERO_PAYOUT_ACCEPTED"
  | "DSA_QUERY_RAISED"
  | "MAKER_REVIEWED"
  | "CHECKER_APPROVED"
  | "COMPLETED_ZERO_PAYOUT"
  | "FINALIZED"
  | "PAID"
  | "REJECTED"
  | "ON_HOLD";

export interface MakerVerificationChecklist {
  dsa_details_verified: boolean;
  commission_period_state_verified: boolean;
  invoice_details_verified: boolean;
  commission_amount_verified: boolean;
  gst_details_verified: boolean;
  tds_amount_verified: boolean;
  net_payable_verified: boolean;
  invoice_document_verified: boolean;
}

export interface CommissionWorkflowEvent {
  id: number;
  commission_id: number;
  action: string;
  from_status: string | null;
  to_status: string;
  actor_id?: number | null;
  actor_role?: string | null;
  remarks?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  actor?: {
    id: number;
    name: string;
    email?: string;
  } | null;
}

export interface FinalizedCommission {
  id: number;
  commission_period_id: number;
  dsa_profile_id?: number | null;
  dsa_code?: string | null;
  branch_id: string;
  sub_region_code?: string | null;
  state?: string | null;
  total_disbursed_amount: number | string;
  total_commission_amount: number | string;
  total_tds_amount: number | string;
  gst_applicable?: boolean;
  gst_status?: string | null;
  gst_charge_type?: string | null;
  supply_type?: string | null;
  cgst_rate?: number | string;
  cgst_amount?: number | string;
  sgst_rate?: number | string;
  sgst_amount?: number | string;
  igst_rate?: number | string;
  igst_amount?: number | string;
  total_gst_amount?: number | string;
  reverse_charge_gst_amount?: number | string;
  gst_adjustment_amount?: number | string;
  net_payable_amount: number | string;
  report_path?: string | null;
  status: CommissionStatus | string;
  calculated_by: number | null;
  calculated_at: string;
  dsa_notified_at?: string | null;
  notification_status?: "PENDING" | "SENT" | "FAILED" | string;
  dsa_action?: "APPROVED" | "ACKNOWLEDGED_ZERO_COMMISSION" | "QUERY_RAISED" | string | null;
  dsa_action_at?: string | null;
  dsa_remarks?: string | null;
  maker_bucket_status?:
    | "PENDING_REVIEW"
    | "IN_REVIEW"
    | "FORWARDED_TO_CHECKER"
    | "RETURNED_TO_DSA"
    | "QUERY_REVERTED"
    | "COMPLETED"
    | string
    | null;
  maker_bucket_entered_at?: string | null;
  maker_verification_checklist?: MakerVerificationChecklist | null;
  maker_reviewed_by?: number | null;
  maker_reviewed_at?: string | null;
  maker_remarks?: string | null;
  checker_bucket_status?:
    | "PENDING_REVIEW"
    | "APPROVED"
    | "RETURNED_TO_MAKER"
    | "COMPLETED_ZERO_PAYOUT"
    | string
    | null;
  checker_reviewed_by?: number | null;
  checker_reviewed_at?: string | null;
  checker_remarks?: string | null;
  return_notification_status?: "PENDING" | "SENT" | "FAILED" | string | null;
  return_notification_error?: string | null;
  return_notified_at?: string | null;
  can_maker_act?: boolean;
  can_checker_act?: boolean;
  maker_checker_separation_blocked?: boolean;
  latest_submission_event_id?: number | null;
  latest_acceptance_event_id?: number | null;
  latest_query_event_id?: number | null;
  latest_return_event_id?: number | null;
  latest_maker_event_id?: number | null;
  latest_checker_return_event_id?: number | null;
  has_resolved_query?: boolean;
  has_incomplete_invoice_metadata?: boolean;
  items_count?: number;
  items?: CommissionLineItem[];
  invoices?: DsaInvoice[];
  workflow_events?: CommissionWorkflowEvent[];
  dsa_profile?: {
    id: number;
    code?: string;
    dsa_code?: string;
    first_name?: string;
    last_name?: string;
    entity_name?: string;
    contact_person?: string;
    email?: string;
    mobile?: string;
    pan_masked?: string | null;
    gst?: string | null;
    gst_applicable?: boolean;
    dsa_type?: string | null;
    constitution?: string | null;
  } | null;
  dsa_action_user?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  maker_reviewed_user?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  checker_reviewed_user?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  branch?: {
    branch_code: string;
    branch_name: string;
    region_code?: string | null;
    sub_region_code?: string | null;
    region?: {
      region_code: string;
      region_name: string;
    } | null;
  };
  period?: {
    id: number;
    period_name: string;
    status: string;
  };
}

export interface MakerBucketResponse {
  items: FinalizedCommission[];
  pagination: Pagination;
  counts: {
    total_pending: number;
    dsa_approved_count: number;
    dsa_zero_payout_accepted_count?: number;
    dsa_query_raised_count: number;
    query_reverted_count?: number;
    forwarded_to_checker_count?: number;
    returned_to_dsa_count?: number;
  };
}

export interface CheckerBucketResponse {
  items: FinalizedCommission[];
  pagination: Pagination;
  counts: {
    total_pending: number;
    positive_invoice_pending_count: number;
    zero_payout_pending_count: number;
    checker_approved_count: number;
    zero_payout_closed_count: number;
    returned_to_maker_count: number;
  };
}

export type DsaInvoiceStatus = "DRAFT" | "SUBMITTED" | "RECOMMENDED" | "APPROVED" | "REJECTED" | "PAID";

export interface DsaProfile {
  code: string;
  name: string;
  constitution?: string;
  pan?: string;
  gst?: string;
  bav_status?: string;
  account_number?: string;
  ifsc?: string;
  bank_name?: string;
}

export interface DsaInvoiceItem {
  id: number;
  loan_account_no: string;
  disbursed_amount: number | string;
  disbursement_date: string;
  gross_commission: number | string;
  tds_rate?: number | string;
  tds_amount: number | string;
  tds_rule_applied?: string | null;
  net_commission: number | string;
  lead?: {
    id: number;
    CustName: string;
    application_id: string;
    product?: {
      id: number;
      name: string;
    };
  };
}

export interface DsaInvoiceEvent {
  id: number;
  action: string;
  from_status: string | null;
  to_status: string;
  remarks: string;
  created_at: string;
  created_by_user?: {
    id: number;
    name: string;
  };
}

export interface DsaInvoice {
  id: number;
  invoice_no: string;
  dsa_invoice_no?: string | null;
  commission_period_id: number;
  commission_id: number | null;
  dsa_id: number;
  dsa_code: string;
  branch_code: string;
  invoice_date: string;
  gross_amount: number | string;
  tds_amount: number | string;
  gst_amount: number | string;
  cgst_amount?: number | string;
  sgst_amount?: number | string;
  net_payable_amount: number | string;
  is_rcm?: boolean;
  dsa_category?: string;
  status: DsaInvoiceStatus;
  invoice_file_path?: string | null;
  invoice_file_name?: string | null;
  invoice_file_size?: number | null;
  has_invoice_file?: boolean;
  submitted_by?: number | null;
  submitted_at?: string | null;
  submitted_by_user?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  payment_reference: string | null;
  payment_mode?: string | null;
  paid_at: string | null;
  items_count?: number;
  commission?: FinalizedCommission | null;
  dsa_profile?: DsaProfile | null;
  items?: DsaInvoiceItem[];
  events?: DsaInvoiceEvent[];
}

export interface CbsDisbursementEvent {
  id: number;
  source_event_id: string;
  loan_account_no: string;
  disbursed_amount: number | string;
  disbursement_date: string;
  branch_code: string;
  dsa_code: string | null;
  sync_status: "MATCHED" | "UNMATCHED_EXCEPTION";
  matched_lead_id: number | null;
  matched_facility_id: number | null;
  exception_reason: string | null;
}

export interface CbsSyncResult {
  status: "success" | "error";
  total: number;
  matched: number;
  unmatched: number;
  events: CbsDisbursementEvent[];
}

export type LowerTdsCertificateStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface LowerTdsCertificate {
  id: number;
  dsa_id: number;
  dsa_code: string;
  certificate_no: string;
  financial_year: string;
  tds_rate: number | string;
  valid_from: string;
  valid_to: string;
  file_name: string;
  file_path: string;
  file_size?: number | null;
  status: LowerTdsCertificateStatus;
  remarks?: string | null;
  uploaded_by?: number | null;
  uploaded_by_type?: "dsa" | "bank" | string;
  verified_by?: number | null;
  verified_at?: string | null;
  is_expired?: boolean;
  created_at?: string;
  dsa?: {
    id: number;
    code?: string;
    dsa_code?: string;
    first_name?: string;
    last_name?: string;
    entity_name?: string;
    contact_person?: string;
  } | null;
  uploader?: { id: number; name: string; email?: string } | null;
  verifier?: { id: number; name: string; email?: string } | null;
}

export interface DsaDropdownOption {
  id: number;
  dsa_code: string;
  name: string;
  label: string;
  mobile?: string;
}

export type QuarterCode = "Q1" | "Q2" | "Q3" | "Q4";

export interface QuarterlyTdsCertificate {
  id: number;
  dsa_id: number;
  dsa_code: string;
  financial_year: string;
  quarter: QuarterCode | string;
  quarter_label?: string;
  version: number;
  certificate_no?: string | null;
  tan_no?: string | null;
  file_name: string;
  file_path: string;
  file_size?: number | null;
  remarks?: string | null;
  uploaded_by?: number | null;
  uploaded_at?: string | null;
  created_at?: string;
  dsa?: {
    id: number;
    code?: string;
    dsa_code?: string;
    first_name?: string;
    last_name?: string;
    entity_name?: string;
    contact_person?: string;
  } | null;
  uploader?: { id: number; name: string; email?: string } | null;
}
