export type FacilityTypeValue = "term_loan" | "cash_credit" | "overdraft";
export type ApplicantConstitutionValue = "individual" | "entity" | "both";

export interface LoanProductDropdownOption {
  id: number;
  name: string;
}

export interface LoanTypeDropdownOption {
  id: number;
  loan_product_id: number;
  name: string;
}

export interface CommissionConfigRecord {
  id: number;
  commission_code: string;
  loan_product_id: number;
  loan_product_name: string | null;
  loan_type_id: number | null;
  loan_type_name: string | null;
  facility_type: FacilityTypeValue;
  facility_type_label: string;
  applicant_constitution: ApplicantConstitutionValue;
  applicant_constitution_label: string;
  commission_percentage: number;
  max_loan_amount: number | null;
  calculation_basis: string;
  calculation_basis_label: string;
  commission_frequency: string;
  commission_frequency_label: string;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  status_label: string;
  remarks: string | null;
  superseded_by_id: number | null;
  created_by: number | null;
  created_by_name: string | null;
  updated_by: number | null;
  updated_by_name: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface CommissionConfigPayload {
  loan_product_id: number;
  loan_type_id: number | null;
  facility_type: FacilityTypeValue;
  applicant_constitution: ApplicantConstitutionValue;
  commission_percentage: number;
  max_loan_amount: number | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  remarks: string | null;
}

export interface TdsConfigRecord {
  id: number;
  config_code: string;
  default_tds_percentage: number;
  calculation_basis: string;
  calculation_basis_label: string;
  annual_threshold_enabled: boolean;
  annual_threshold_amount: number;
  lower_tds_certificate_enabled: boolean;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  status_label: string;
  remarks: string | null;
  superseded_by_id: number | null;
  created_by: number | null;
  created_by_name: string | null;
  updated_by: number | null;
  updated_by_name: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TdsConfigPayload {
  default_tds_percentage: number;
  annual_threshold_enabled: boolean;
  annual_threshold_amount: number | null;
  lower_tds_certificate_enabled: boolean;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  remarks: string | null;
}

export interface ConfigAuditLogEntry {
  id: number;
  record_id: number;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  ip_address: string | null;
  user_name: string | null;
  user_roles: string[];
  created_at: string | null;
}

export interface ConfigHistoryResponse<T> {
  status: string;
  data: {
    revisions: T[];
    audit_logs: ConfigAuditLogEntry[];
  };
}

export interface PaginatedConfigResponse<T> {
  status: string;
  data: T[];
  meta: {
    total: number;
    per_page: number;
    current_page: number;
    last_page: number;
  };
}
