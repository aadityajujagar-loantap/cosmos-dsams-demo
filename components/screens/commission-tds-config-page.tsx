"use client";

import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  History,
  Info,
  Pencil,
  Percent,
  Power,
  RotateCcw,
  Save,
  ShieldAlert,
} from "lucide-react";

import { commissionTdsConfigApi } from "@/apis/commissionTdsConfig";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Field,
  Input,
  Label,
  Modal,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type {
  ApplicantConstitutionValue,
  CommissionConfigPayload,
  CommissionConfigRecord,
  ConfigAuditLogEntry,
  FacilityTypeValue,
  LoanProductDropdownOption,
  LoanTypeDropdownOption,
  TdsConfigPayload,
  TdsConfigRecord,
} from "@/types/commissionTdsConfig";

const FACILITY_OPTIONS: { value: FacilityTypeValue; label: string; basis: string }[] = [
  {
    value: "term_loan",
    label: "Term Loan (TL)",
    basis: "Actual amount disbursed during the applicable month",
  },
  {
    value: "cash_credit",
    label: "Cash Credit (CC)",
    basis: "Sanctioned amount after the first customer-induced debit transaction",
  },
  {
    value: "overdraft",
    label: "Overdraft (OD)",
    basis: "Sanctioned amount after the first customer-induced debit transaction",
  },
];

const CONSTITUTION_OPTIONS: { value: ApplicantConstitutionValue; label: string }[] = [
  { value: "individual", label: "Individual" },
  { value: "entity", label: "Entity" },
  { value: "both", label: "Both (Individual & Entity)" },
];

const formatInr = (value: number | null | undefined): string => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
};

const todayYmd = (): string => new Date().toISOString().slice(0, 10);

export function CommissionTdsConfigPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"commission" | "tds">("commission");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Commission &amp; TDS Configuration
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Maintain product and facility-wise DSA commission percentages, maximum loan caps, and common TDS configuration directly (no Maker-Checker approval required).
          </p>
        </div>
        <Badge tone="blue" className="self-start sm:self-auto">
          <Percent className="h-3.5 w-3.5 mr-1" /> Direct Admin Governance
        </Badge>
      </div>

      <Tabs
        tabs={[
          { label: "Commission Configuration", value: "commission" },
          { label: "TDS Configuration", value: "tds" },
        ]}
        value={activeTab}
        onChange={(v) => setActiveTab(v as "commission" | "tds")}
      />

      {activeTab === "commission" ? (
        <CommissionConfigurationSection toast={toast} />
      ) : (
        <TdsConfigurationSection toast={toast} />
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. COMMISSION CONFIGURATION SECTION
// ═════════════════════════════════════════════════════════════════════════════
function CommissionConfigurationSection({ toast }: { toast: ReturnType<typeof useToast>["toast"] }) {
  const [products, setProducts] = useState<LoanProductDropdownOption[]>([]);
  const [formLoanTypes, setFormLoanTypes] = useState<LoanTypeDropdownOption[]>([]);
  const [filterLoanTypes, setFilterLoanTypes] = useState<LoanTypeDropdownOption[]>([]);

  // Form state
  const [editingRecord, setEditingRecord] = useState<CommissionConfigRecord | null>(null);
  const [loanProductId, setLoanProductId] = useState<string>("");
  const [loanTypeId, setLoanTypeId] = useState<string>("");
  const [facilityType, setFacilityType] = useState<FacilityTypeValue>("term_loan");
  const [constitution, setConstitution] = useState<ApplicantConstitutionValue>("both");
  const [commissionPct, setCommissionPct] = useState<string>("");
  const [maxLoanAmount, setMaxLoanAmount] = useState<string>("30000000");
  const [effectiveFrom, setEffectiveFrom] = useState<string>(todayYmd());
  const [effectiveTo, setEffectiveTo] = useState<string>("");
  const [isActive, setIsActive] = useState<string>("true");
  const [remarks, setRemarks] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // List & filter state
  const [items, setItems] = useState<CommissionConfigRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [lastPage, setLastPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);

  const [filterProductId, setFilterProductId] = useState<string>("");
  const [filterLoanTypeId, setFilterLoanTypeId] = useState<string>("");
  const [filterFacility, setFilterFacility] = useState<string>("");
  const [filterConstitution, setFilterConstitution] = useState<string>("");
  const [filterEffectiveDate, setFilterEffectiveDate] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");

  // Modals
  const [viewRecord, setViewRecord] = useState<CommissionConfigRecord | null>(null);
  const [historyModal, setHistoryModal] = useState<{
    open: boolean;
    code: string;
    revisions: CommissionConfigRecord[];
    auditLogs: ConfigAuditLogEntry[];
    loading: boolean;
  }>({ open: false, code: "", revisions: [], auditLogs: [], loading: false });

  useEffect(() => {
    commissionTdsConfigApi
      .getLoanProductsDropdown()
      .then(setProducts)
      .catch(() => {});
  }, []);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await commissionTdsConfigApi.listCommissionConfigs({
        loan_product_id: filterProductId,
        loan_type_id: filterLoanTypeId,
        facility_type: filterFacility,
        applicant_constitution: filterConstitution,
        effective_date: filterEffectiveDate,
        is_active: filterStatus,
        page,
        per_page: 15,
      });
      setItems(res.data || []);
      setTotal(res.meta?.total || 0);
      setLastPage(res.meta?.last_page || 1);
    } catch (err: unknown) {
      toast({
        title: "Failed to Load Configurations",
        description: err instanceof Error ? err.message : "Could not fetch commission configurations.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [
    filterProductId,
    filterLoanTypeId,
    filterFacility,
    filterConstitution,
    filterEffectiveDate,
    filterStatus,
    page,
    toast,
  ]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (!filterProductId) {
      setFilterLoanTypes([]);
      return;
    }
    commissionTdsConfigApi
      .getLoanTypesByProduct(Number(filterProductId))
      .then(setFilterLoanTypes)
      .catch(() => setFilterLoanTypes([]));
  }, [filterProductId]);

  const handleFormProductChange = async (nextProductId: string) => {
    setLoanProductId(nextProductId);
    setLoanTypeId("");
    setFacilityType("term_loan");
    setFormError(null);
    if (!nextProductId) {
      setFormLoanTypes([]);
      return;
    }
    try {
      const types = await commissionTdsConfigApi.getLoanTypesByProduct(Number(nextProductId));
      setFormLoanTypes(types);
    } catch {
      setFormLoanTypes([]);
    }
  };

  const handleFormLoanTypeChange = async (nextTypeId: string) => {
    setLoanTypeId(nextTypeId);
    setFormError(null);
    if (!nextTypeId) return;

    const selected = formLoanTypes.find((t) => String(t.id) === nextTypeId);
    if (selected) {
      const lower = selected.name.toLowerCase();
      if (lower.includes("cash credit")) setFacilityType("cash_credit");
      else if (lower.includes("term loan")) setFacilityType("term_loan");
    }

    const maxAmt = await commissionTdsConfigApi.getLoanTypeMaxLoanAmount(Number(nextTypeId));
    if (maxAmt !== null) {
      setMaxLoanAmount(String(maxAmt));
    }
  };

  const availableFacilityOptions = useMemo(() => {
    const selected = formLoanTypes.find((t) => String(t.id) === loanTypeId);
    if (!selected) return FACILITY_OPTIONS;
    const lower = selected.name.toLowerCase();
    if (lower.includes("cash credit")) {
      return FACILITY_OPTIONS.filter((o) => o.value === "cash_credit");
    }
    if (lower.includes("term loan")) {
      return FACILITY_OPTIONS.filter((o) => o.value === "term_loan");
    }
    return FACILITY_OPTIONS;
  }, [formLoanTypes, loanTypeId]);

  const calculationBasisText =
    FACILITY_OPTIONS.find((f) => f.value === facilityType)?.basis ||
    "Actual amount disbursed during the applicable month";

  const resetForm = () => {
    setEditingRecord(null);
    setLoanProductId("");
    setFormLoanTypes([]);
    setLoanTypeId("");
    setFacilityType("term_loan");
    setConstitution("both");
    setCommissionPct("");
    setMaxLoanAmount("30000000");
    setEffectiveFrom(todayYmd());
    setEffectiveTo("");
    setIsActive("true");
    setRemarks("");
    setFormError(null);
  };

  const startEdit = async (record: CommissionConfigRecord) => {
    setEditingRecord(record);
    setLoanProductId(String(record.loan_product_id));
    setFormError(null);

    try {
      const types = await commissionTdsConfigApi.getLoanTypesByProduct(record.loan_product_id);
      setFormLoanTypes(types);
    } catch {
      setFormLoanTypes([]);
    }

    setLoanTypeId(record.loan_type_id ? String(record.loan_type_id) : "");
    setFacilityType(record.facility_type);
    setConstitution(record.applicant_constitution);
    setCommissionPct(String(record.commission_percentage));
    setMaxLoanAmount(record.max_loan_amount !== null ? String(record.max_loan_amount) : "30000000");
    setEffectiveFrom(record.effective_from);
    setEffectiveTo(record.effective_to || "");
    setIsActive(record.is_active ? "true" : "false");
    setRemarks(record.remarks || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isStartedRevision = Boolean(
    editingRecord && editingRecord.is_active && editingRecord.effective_from <= todayYmd(),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!loanProductId) {
      setFormError("Loan Product is mandatory.");
      return;
    }
    if (formLoanTypes.length > 0 && !loanTypeId) {
      setFormError("Loan Type / Scheme is mandatory for the selected product.");
      return;
    }
    const pctNum = Number(commissionPct);
    if (!Number.isFinite(pctNum) || pctNum <= 0 || pctNum > 100) {
      setFormError("Commission Percentage must be greater than 0% and at most 100%.");
      return;
    }
    const maxAmtNum = Number(maxLoanAmount);
    if (loanTypeId && (!Number.isFinite(maxAmtNum) || maxAmtNum <= 0)) {
      setFormError("Maximum Loan Amount must be a positive number.");
      return;
    }
    if (!effectiveFrom) {
      setFormError("Effective From date is mandatory.");
      return;
    }
    if (effectiveTo && effectiveTo < effectiveFrom) {
      setFormError("Effective To date cannot be earlier than Effective From date.");
      return;
    }

    const payload: CommissionConfigPayload = {
      loan_product_id: Number(loanProductId),
      loan_type_id: loanTypeId ? Number(loanTypeId) : null,
      facility_type: facilityType,
      applicant_constitution: constitution,
      commission_percentage: Number(pctNum.toFixed(2)),
      max_loan_amount: loanTypeId ? Number(maxAmtNum.toFixed(2)) : null,
      effective_from: effectiveFrom,
      effective_to: effectiveTo || null,
      is_active: isActive === "true",
      remarks: remarks.trim() || null,
    };

    setSubmitting(true);
    try {
      if (editingRecord) {
        const res = await commissionTdsConfigApi.updateCommissionConfig(editingRecord.id, payload);
        toast({
          title: res.revised ? "Configuration Revised" : "Configuration Updated",
          description: res.message || "Commission configuration saved.",
          variant: "success",
        });
      } else {
        const res = await commissionTdsConfigApi.createCommissionConfig(payload);
        toast({
          title: "Configuration Created",
          description: res.message || "Commission configuration created.",
          variant: "success",
        });
      }
      resetForm();
      fetchList();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save configuration.";
      setFormError(msg);
      toast({ title: "Validation / Save Error", description: msg, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (record: CommissionConfigRecord) => {
    try {
      const res = await commissionTdsConfigApi.toggleCommissionConfigStatus(record.id);
      toast({
        title: record.is_active ? "Configuration Deactivated" : "Configuration Activated",
        description: res.message || `${record.commission_code} status updated.`,
        variant: "success",
      });
      fetchList();
    } catch (err: unknown) {
      toast({
        title: "Status Update Failed",
        description: err instanceof Error ? err.message : "Could not change configuration status.",
        variant: "error",
      });
    }
  };

  const openHistory = async (record: CommissionConfigRecord) => {
    setHistoryModal({
      open: true,
      code: record.commission_code,
      revisions: [],
      auditLogs: [],
      loading: true,
    });
    try {
      const res = await commissionTdsConfigApi.getCommissionConfigHistory(record.id);
      setHistoryModal({
        open: true,
        code: record.commission_code,
        revisions: res.data?.revisions || [],
        auditLogs: res.data?.audit_logs || [],
        loading: false,
      });
    } catch (err: unknown) {
      toast({
        title: "Failed to Load History",
        description: err instanceof Error ? err.message : "Could not load configuration history.",
        variant: "error",
      });
      setHistoryModal((prev) => ({ ...prev, open: false, loading: false }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Form */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {editingRecord
                  ? `Edit / Revise Commission Configuration (${editingRecord.commission_code})`
                  : "Create Commission Configuration"}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-mono text-slate-700">
                Code: {editingRecord ? editingRecord.commission_code : "Auto-generated"}
              </span>
              {editingRecord && (
                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                  <RotateCcw className="h-3.5 w-3.5" /> Cancel Edit
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isStartedRevision && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                This configuration is already in effect (Effective From {formatDate(editingRecord!.effective_from)}). Changing rate or applicability creates a new revision and auto-closes this row on{" "}
                <strong>new Effective From - 1 day</strong>. Choose a new Effective From date strictly after {editingRecord!.effective_from}.
              </span>
            </div>
          )}

          {formError && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="pt-1">
            {/* Group 1 */}
            <div style={{ marginBlockEnd: "1.5rem" }}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Product and Applicability Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "1.5rem" }}>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Loan Product <span className="text-rose-600">*</span>
                  </Label>
                  <Select
                    value={loanProductId}
                    onChange={(e) => handleFormProductChange(e.target.value)}
                    placeholder="-- Select Loan Product --"
                  >
                    <option value="">-- Select Loan Product --</option>
                    {products.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Loan Type / Scheme {formLoanTypes.length > 0 && <span className="text-rose-600">*</span>}
                  </Label>
                  <Select
                    value={loanTypeId}
                    onChange={(e) => handleFormLoanTypeChange(e.target.value)}
                    disabled={!loanProductId || formLoanTypes.length === 0}
                    placeholder={
                      !loanProductId
                        ? "Select Product First"
                        : formLoanTypes.length === 0
                          ? "No Loan Types"
                          : "-- Select Loan Type --"
                    }
                  >
                    <option value="">-- Select Loan Type --</option>
                    {formLoanTypes.map((lt) => (
                      <option key={lt.id} value={String(lt.id)}>
                        {lt.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Facility Type <span className="text-rose-600">*</span>
                  </Label>
                  <Select
                    value={facilityType}
                    onChange={(e) => setFacilityType(e.target.value as FacilityTypeValue)}
                  >
                    {availableFacilityOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Applicant Constitution <span className="text-rose-600">*</span>
                  </Label>
                  <Select
                    value={constitution}
                    onChange={(e) => setConstitution(e.target.value as ApplicantConstitutionValue)}
                  >
                    {CONSTITUTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </div>

            {/* Group 2 */}
            <div className="border-t border-slate-100 pt-5" style={{ marginBlockEnd: "1.5rem" }}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Commission Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "1.5rem", marginBlockEnd: "1.5rem" }}>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Commission Percentage (%) <span className="text-rose-600">*</span>
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="100"
                    placeholder="e.g. 0.75"
                    className="h-10"
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Maximum Loan Amount (₹) <span className="text-rose-600">*</span>
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="1"
                    className="h-10"
                    value={maxLoanAmount}
                    onChange={(e) => setMaxLoanAmount(e.target.value)}
                    disabled={!loanTypeId}
                  />
                </Field>
              </div>

              <div
                className="grid grid-cols-1 md:grid-cols-2 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3"
                style={{ gap: "1.5rem" }}
              >
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Commission Calculation Basis
                  </span>
                  <p className="mt-1 text-sm font-medium text-slate-800">{calculationBasisText}</p>
                </div>
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Commission Frequency
                  </span>
                  <p className="mt-1 text-sm font-medium text-slate-800">Monthly</p>
                </div>
              </div>
            </div>

            {/* Group 3 */}
            <div className="border-t border-slate-100 pt-5" style={{ marginBlockEnd: "1.5rem" }}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Configuration Validity
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "1.5rem" }}>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Effective From <span className="text-rose-600">*</span>
                  </Label>
                  <Input
                    type="date"
                    className="h-10"
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">Effective To</Label>
                  <Input
                    type="date"
                    className="h-10"
                    value={effectiveTo}
                    min={effectiveFrom || undefined}
                    onChange={(e) => setEffectiveTo(e.target.value)}
                  />
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Status <span className="text-rose-600">*</span>
                  </Label>
                  <Select value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </Select>
                </Field>
                <Field className="md:col-span-2">
                  <Label className="block mb-1.5">Remarks</Label>
                  <Textarea
                    rows={2}
                    placeholder="Enter revision or circular reference notes..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </Field>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <Button type="button" variant="outline" onClick={resetForm} disabled={submitting}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
              <Button type="submit" disabled={submitting}>
                <Save className="h-4 w-4" />
                {submitting
                  ? "Saving..."
                  : editingRecord
                    ? "Update Configuration"
                    : "Save Configuration"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Listing & Filters */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Commission Configurations ({total})
              </h3>
              <p className="text-xs text-slate-500">
                Filter active, future-dated, expired, and historical rate revisions.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFilterProductId("");
                setFilterLoanTypeId("");
                setFilterFacility("");
                setFilterConstitution("");
                setFilterEffectiveDate("");
                setFilterStatus("");
                setPage(1);
              }}
            >
              Clear Filters
            </Button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 pt-3">
            <Select
              value={filterProductId}
              onChange={(e) => {
                setFilterProductId(e.target.value);
                setFilterLoanTypeId("");
                setPage(1);
              }}
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Select
              value={filterLoanTypeId}
              onChange={(e) => {
                setFilterLoanTypeId(e.target.value);
                setPage(1);
              }}
              disabled={!filterProductId}
            >
              <option value="">All Loan Types</option>
              {filterLoanTypes.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </Select>
            <Select
              value={filterFacility}
              onChange={(e) => {
                setFilterFacility(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Facilities</option>
              {FACILITY_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
            <Select
              value={filterConstitution}
              onChange={(e) => {
                setFilterConstitution(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Constitutions</option>
              {CONSTITUTION_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              title="Effective on date"
              value={filterEffectiveDate}
              onChange={(e) => {
                setFilterEffectiveDate(e.target.value);
                setPage(1);
              }}
            />
            <Select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Code</th>
                  <th className="px-3 py-2.5">Loan Product</th>
                  <th className="px-3 py-2.5">Loan Type / Scheme</th>
                  <th className="px-3 py-2.5">Facility</th>
                  <th className="px-3 py-2.5">Constitution</th>
                  <th className="px-3 py-2.5 text-right">Rate (%)</th>
                  <th className="px-3 py-2.5 text-right">Max Loan Amt</th>
                  <th className="px-3 py-2.5">Freq</th>
                  <th className="px-3 py-2.5">Effective From</th>
                  <th className="px-3 py-2.5">Effective To</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Updated By</th>
                  <th className="px-3 py-2.5">Updated At</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-slate-500">
                      Loading commission configurations...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-8 text-center text-slate-500">
                      No commission configurations found.
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-mono font-medium text-slate-800">{row.commission_code}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">{row.loan_product_name || "—"}</td>
                      <td className="px-3 py-2.5 text-slate-700">{row.loan_type_name || "All Types"}</td>
                      <td className="px-3 py-2.5 text-slate-700">{row.facility_type_label}</td>
                      <td className="px-3 py-2.5 text-slate-700">{row.applicant_constitution_label}</td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                        {row.commission_percentage.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">{formatInr(row.max_loan_amount)}</td>
                      <td className="px-3 py-2.5 text-slate-600">{row.commission_frequency_label}</td>
                      <td className="px-3 py-2.5 text-slate-700">{formatDate(row.effective_from)}</td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {row.effective_to ? formatDate(row.effective_to) : "Open-ended"}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={row.status_label} />
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{row.updated_by_name || "System"}</td>
                      <td className="px-3 py-2.5 text-slate-500">
                        {row.updated_at ? formatDate(row.updated_at) : "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" size="sm" variant="ghost" title="View" onClick={() => setViewRecord(row)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" title="Edit / Revise" onClick={() => startEdit(row)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            title={row.is_active ? "Deactivate" : "Activate"}
                            onClick={() => handleToggleStatus(row)}
                          >
                            <Power className={`h-3.5 w-3.5 ${row.is_active ? "text-amber-600" : "text-emerald-600"}`} />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" title="History" onClick={() => openHistory(row)}>
                            <History className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {lastPage > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-600">
              <span>
                Page {page} of {lastPage} ({total} records)
              </span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Modal */}
      <Modal
        open={Boolean(viewRecord)}
        title={`Commission Configuration Details (${viewRecord?.commission_code || ""})`}
        description="Product, facility applicability, rate, and validity overview"
        onClose={() => setViewRecord(null)}
        width="max-w-3xl"
      >
        {viewRecord && (
          <FormalDetailTable
            rows={[
              [
                { label: "Commission Code", value: viewRecord.commission_code },
                { label: "Status", value: <StatusBadge status={viewRecord.status_label} /> },
              ],
              [
                { label: "Loan Product", value: viewRecord.loan_product_name || "—" },
                { label: "Loan Type / Scheme", value: viewRecord.loan_type_name || "All Types" },
              ],
              [
                { label: "Facility Type", value: viewRecord.facility_type_label },
                { label: "Applicant Constitution", value: viewRecord.applicant_constitution_label },
              ],
              [
                { label: "Commission Percentage", value: `${viewRecord.commission_percentage.toFixed(2)}%` },
                { label: "Maximum Loan Amount", value: formatInr(viewRecord.max_loan_amount) },
              ],
              [
                { label: "Commission Frequency", value: viewRecord.commission_frequency_label },
                { label: "Updated By", value: viewRecord.updated_by_name || "System" },
              ],
              [
                { label: "Effective From", value: formatDate(viewRecord.effective_from) },
                { label: "Effective To", value: viewRecord.effective_to ? formatDate(viewRecord.effective_to) : "Open-ended" },
              ],
              [
                { label: "Calculation Basis", value: viewRecord.calculation_basis_label, fullWidth: true },
              ],
              [
                { label: "Remarks", value: viewRecord.remarks || "—", fullWidth: true },
              ],
            ]}
          />
        )}
      </Modal>

      {/* History Modal */}
      <HistoryAuditModal
        open={historyModal.open}
        title={`Configuration History — ${historyModal.code}`}
        loading={historyModal.loading}
        onClose={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
        revisions={historyModal.revisions.map((r) => ({
          id: r.id,
          code: r.commission_code,
          summary: `${r.commission_percentage.toFixed(2)}% | ${r.facility_type_label} | ${r.applicant_constitution_label}`,
          period: `${formatDate(r.effective_from)} to ${r.effective_to ? formatDate(r.effective_to) : "Open-ended"}`,
          status: r.status_label,
          updatedBy: r.updated_by_name || "System",
        }))}
        auditLogs={historyModal.auditLogs}
      />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// 2. TDS CONFIGURATION SECTION
// ═════════════════════════════════════════════════════════════════════════════
function TdsConfigurationSection({ toast }: { toast: ReturnType<typeof useToast>["toast"] }) {
  const [editingRecord, setEditingRecord] = useState<TdsConfigRecord | null>(null);
  const [defaultPct, setDefaultPct] = useState<string>("2.00");
  const [thresholdEnabled, setThresholdEnabled] = useState<boolean>(false);
  const [thresholdAmount, setThresholdAmount] = useState<string>("20000");
  const [lowerCertEnabled, setLowerCertEnabled] = useState<boolean>(false);
  const [effectiveFrom, setEffectiveFrom] = useState<string>(todayYmd());
  const [effectiveTo, setEffectiveTo] = useState<string>("");
  const [isActive, setIsActive] = useState<string>("true");
  const [remarks, setRemarks] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [items, setItems] = useState<TdsConfigRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [lastPage, setLastPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);

  const [filterEffectiveDate, setFilterEffectiveDate] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [viewRecord, setViewRecord] = useState<TdsConfigRecord | null>(null);
  const [historyModal, setHistoryModal] = useState<{
    open: boolean;
    code: string;
    revisions: TdsConfigRecord[];
    auditLogs: ConfigAuditLogEntry[];
    loading: boolean;
  }>({ open: false, code: "", revisions: [], auditLogs: [], loading: false });

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await commissionTdsConfigApi.listTdsConfigs({
        effective_date: filterEffectiveDate,
        is_active: filterStatus,
        page,
        per_page: 15,
      });
      setItems(res.data || []);
      setTotal(res.meta?.total || 0);
      setLastPage(res.meta?.last_page || 1);
    } catch (err: unknown) {
      toast({
        title: "Failed to Load TDS Configurations",
        description: err instanceof Error ? err.message : "Could not fetch TDS configurations.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [filterEffectiveDate, filterStatus, page, toast]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const resetForm = () => {
    setEditingRecord(null);
    setDefaultPct("2.00");
    setThresholdEnabled(false);
    setThresholdAmount("20000");
    setLowerCertEnabled(false);
    setEffectiveFrom(todayYmd());
    setEffectiveTo("");
    setIsActive("true");
    setRemarks("");
    setFormError(null);
  };

  const startEdit = (record: TdsConfigRecord) => {
    setEditingRecord(record);
    setDefaultPct(String(record.default_tds_percentage));
    setThresholdEnabled(Boolean(record.annual_threshold_enabled));
    setThresholdAmount(String(record.annual_threshold_amount || 20000));
    setLowerCertEnabled(Boolean(record.lower_tds_certificate_enabled));
    setEffectiveFrom(record.effective_from);
    setEffectiveTo(record.effective_to || "");
    setIsActive(record.is_active ? "true" : "false");
    setRemarks(record.remarks || "");
    setFormError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isStartedRevision = Boolean(
    editingRecord && editingRecord.is_active && editingRecord.effective_from <= todayYmd(),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    const pct = Number(defaultPct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setFormError("Default TDS Percentage must be between 0% and 100%.");
      return;
    }

    const threshAmt = thresholdAmount ? Number(thresholdAmount) : 20000;
    if (thresholdEnabled && (!Number.isFinite(threshAmt) || threshAmt <= 0)) {
      setFormError("Annual Threshold Amount is mandatory and must be positive when enabled.");
      return;
    }
    if (!effectiveFrom) {
      setFormError("Effective From date is mandatory.");
      return;
    }
    if (effectiveTo && effectiveTo < effectiveFrom) {
      setFormError("Effective To date cannot be earlier than Effective From.");
      return;
    }

    const payload: TdsConfigPayload = {
      default_tds_percentage: Number(pct.toFixed(2)),
      annual_threshold_enabled: thresholdEnabled,
      annual_threshold_amount: Number(threshAmt.toFixed(2)),
      lower_tds_certificate_enabled: lowerCertEnabled,
      effective_from: effectiveFrom,
      effective_to: effectiveTo || null,
      is_active: isActive === "true",
      remarks: remarks.trim() || null,
    };

    setSubmitting(true);
    try {
      if (editingRecord) {
        const res = await commissionTdsConfigApi.updateTdsConfig(editingRecord.id, payload);
        toast({
          title: res.revised ? "TDS Configuration Revised" : "TDS Configuration Updated",
          description: res.message || "TDS configuration saved.",
          variant: "success",
        });
      } else {
        const res = await commissionTdsConfigApi.createTdsConfig(payload);
        toast({
          title: "TDS Configuration Created",
          description: res.message || "TDS configuration created.",
          variant: "success",
        });
      }
      resetForm();
      fetchList();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save TDS configuration.";
      setFormError(msg);
      toast({ title: "Validation / Save Error", description: msg, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (record: TdsConfigRecord) => {
    try {
      const res = await commissionTdsConfigApi.toggleTdsConfigStatus(record.id);
      toast({
        title: record.is_active ? "TDS Configuration Deactivated" : "TDS Configuration Activated",
        description: res.message || `${record.config_code} status updated.`,
        variant: "success",
      });
      fetchList();
    } catch (err: unknown) {
      toast({
        title: "Status Update Failed",
        description: err instanceof Error ? err.message : "Could not change TDS configuration status.",
        variant: "error",
      });
    }
  };

  const openHistory = async (record: TdsConfigRecord) => {
    setHistoryModal({
      open: true,
      code: record.config_code,
      revisions: [],
      auditLogs: [],
      loading: true,
    });
    try {
      const res = await commissionTdsConfigApi.getTdsConfigHistory(record.id);
      setHistoryModal({
        open: true,
        code: record.config_code,
        revisions: res.data?.revisions || [],
        auditLogs: res.data?.audit_logs || [],
        loading: false,
      });
    } catch (err: unknown) {
      toast({
        title: "Failed to Load History",
        description: err instanceof Error ? err.message : "Could not load TDS history.",
        variant: "error",
      });
      setHistoryModal((prev) => ({ ...prev, open: false, loading: false }));
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {editingRecord
                  ? `Edit / Revise TDS Configuration (${editingRecord.config_code})`
                  : "Create Common TDS Configuration"}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-mono text-slate-700">
                Code: {editingRecord ? editingRecord.config_code : "Auto-generated"}
              </span>
              {editingRecord && (
                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                  <RotateCcw className="h-3.5 w-3.5" /> Cancel Edit
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isStartedRevision && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                This TDS configuration is already active (Effective From {formatDate(editingRecord!.effective_from)}). Revising rates or threshold flags creates a new revision and closes this record on{" "}
                <strong>new Effective From - 1 day</strong>.
              </span>
            </div>
          )}

          {formError && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="pt-1">
            <div style={{ marginBlockEnd: "1.5rem" }}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                TDS Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 items-end" style={{ gap: "1.5rem" }}>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Default TDS Percentage (%) <span className="text-rose-600">*</span>
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    className="h-10"
                    value={defaultPct}
                    onChange={(e) => setDefaultPct(e.target.value)}
                    required
                  />
                </Field>
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-2.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    TDS Calculation Basis
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    Base Commission Amount Excluding GST
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5" style={{ marginBlockEnd: "1.5rem" }}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Applicability Settings
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "1.5rem" }}>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Annual Threshold Applicable <span className="text-rose-600">*</span>
                  </Label>
                  <Select
                    value={thresholdEnabled ? "yes" : "no"}
                    onChange={(e) => setThresholdEnabled(e.target.value === "yes")}
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </Select>
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Annual Threshold Amount (₹){" "}
                    {thresholdEnabled && <span className="text-rose-600">*</span>}
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="1"
                    value={thresholdAmount}
                    onChange={(e) => setThresholdAmount(e.target.value)}
                    disabled={!thresholdEnabled}
                    required={thresholdEnabled}
                    className={`h-10 ${!thresholdEnabled ? "bg-slate-50 text-slate-400" : ""}`}
                  />
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Lower TDS Certificate Applicable <span className="text-rose-600">*</span>
                  </Label>
                  <Select
                    value={lowerCertEnabled ? "yes" : "no"}
                    onChange={(e) => setLowerCertEnabled(e.target.value === "yes")}
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </Select>
                </Field>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5" style={{ marginBlockEnd: "1.5rem" }}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Configuration Validity
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: "1.5rem" }}>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Effective From <span className="text-rose-600">*</span>
                  </Label>
                  <Input
                    type="date"
                    className="h-10"
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">Effective To</Label>
                  <Input
                    type="date"
                    className="h-10"
                    value={effectiveTo}
                    min={effectiveFrom || undefined}
                    onChange={(e) => setEffectiveTo(e.target.value)}
                  />
                </Field>
                <Field>
                  <Label className="block whitespace-nowrap mb-1.5">
                    Status <span className="text-rose-600">*</span>
                  </Label>
                  <Select value={isActive} onChange={(e) => setIsActive(e.target.value)}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </Select>
                </Field>
                <Field className="md:col-span-2">
                  <Label className="block mb-1.5">Remarks</Label>
                  <Textarea
                    rows={2}
                    placeholder="Enter circular or revision notes..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </Field>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <Button type="button" variant="outline" onClick={resetForm} disabled={submitting}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
              <Button type="submit" disabled={submitting}>
                <Save className="h-4 w-4" />
                {submitting
                  ? "Saving..."
                  : editingRecord
                    ? "Update Configuration"
                    : "Save Configuration"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                TDS Configurations ({total})
              </h3>
              <p className="text-xs text-slate-500">
                Only one active TDS configuration may cover any effective date.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                className="w-40"
                value={filterEffectiveDate}
                onChange={(e) => {
                  setFilterEffectiveDate(e.target.value);
                  setPage(1);
                }}
              />
              <Select
                className="w-36"
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Code</th>
                  <th className="px-3 py-2.5 text-right">Default TDS (%)</th>
                  <th className="px-3 py-2.5">Annual Threshold</th>
                  <th className="px-3 py-2.5 text-right">Threshold Amt</th>
                  <th className="px-3 py-2.5">Lower TDS Cert</th>
                  <th className="px-3 py-2.5">Effective From</th>
                  <th className="px-3 py-2.5">Effective To</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Updated By</th>
                  <th className="px-3 py-2.5">Updated At</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                      Loading TDS configurations...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-slate-500">
                      No TDS configurations found.
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-mono font-medium text-slate-800">{row.config_code}</td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                        {row.default_tds_percentage.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={row.annual_threshold_enabled ? "green" : "slate"}>
                          {row.annual_threshold_enabled ? "Yes" : "No"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">{formatInr(row.annual_threshold_amount)}</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={row.lower_tds_certificate_enabled ? "green" : "slate"}>
                          {row.lower_tds_certificate_enabled ? "Yes" : "No"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{formatDate(row.effective_from)}</td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {row.effective_to ? formatDate(row.effective_to) : "Open-ended"}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={row.status_label} />
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{row.updated_by_name || "System"}</td>
                      <td className="px-3 py-2.5 text-slate-500">
                        {row.updated_at ? formatDate(row.updated_at) : "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" size="sm" variant="ghost" title="View" onClick={() => setViewRecord(row)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" title="Edit / Revise" onClick={() => startEdit(row)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            title={row.is_active ? "Deactivate" : "Activate"}
                            onClick={() => handleToggleStatus(row)}
                          >
                            <Power className={`h-3.5 w-3.5 ${row.is_active ? "text-amber-600" : "text-emerald-600"}`} />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" title="History" onClick={() => openHistory(row)}>
                            <History className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={Boolean(viewRecord)}
        title={`TDS Configuration Details (${viewRecord?.config_code || ""})`}
        description="Common Bank-wide TDS percentage, threshold, and validity overview"
        onClose={() => setViewRecord(null)}
        width="max-w-3xl"
      >
        {viewRecord && (
          <FormalDetailTable
            rows={[
              [
                { label: "TDS Config Code", value: viewRecord.config_code },
                { label: "Status", value: <StatusBadge status={viewRecord.status_label} /> },
              ],
              [
                { label: "Default TDS (%)", value: `${viewRecord.default_tds_percentage.toFixed(2)}%` },
                { label: "Updated By", value: viewRecord.updated_by_name || "System" },
              ],
              [
                {
                  label: "Annual Threshold Applicable",
                  value: viewRecord.annual_threshold_enabled ? "Yes" : "No",
                },
                { label: "Annual Threshold Amount", value: formatInr(viewRecord.annual_threshold_amount) },
              ],
              [
                {
                  label: "Lower TDS Cert Applicable",
                  value: viewRecord.lower_tds_certificate_enabled ? "Yes" : "No",
                },
                {
                  label: "Last Updated",
                  value: viewRecord.updated_at ? formatDate(viewRecord.updated_at) : "—",
                },
              ],
              [
                { label: "Effective From", value: formatDate(viewRecord.effective_from) },
                { label: "Effective To", value: viewRecord.effective_to ? formatDate(viewRecord.effective_to) : "Open-ended" },
              ],
              [
                { label: "Calculation Basis", value: viewRecord.calculation_basis_label, fullWidth: true },
              ],
              [
                { label: "Remarks", value: viewRecord.remarks || "—", fullWidth: true },
              ],
            ]}
          />
        )}
      </Modal>

      <HistoryAuditModal
        open={historyModal.open}
        title={`TDS Configuration History — ${historyModal.code}`}
        loading={historyModal.loading}
        onClose={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
        revisions={historyModal.revisions.map((r) => ({
          id: r.id,
          code: r.config_code,
          summary: `${r.default_tds_percentage.toFixed(2)}% | Threshold: ${r.annual_threshold_enabled ? "Yes" : "No"} (${formatInr(r.annual_threshold_amount)}) | Lower Cert: ${r.lower_tds_certificate_enabled ? "Yes" : "No"}`,
          period: `${formatDate(r.effective_from)} to ${r.effective_to ? formatDate(r.effective_to) : "Open-ended"}`,
          status: r.status_label,
          updatedBy: r.updated_by_name || "System",
        }))}
        auditLogs={historyModal.auditLogs}
      />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// 3. SHARED FORMAL VIEW & HISTORY MODALS
// ═════════════════════════════════════════════════════════════════════════════
interface FormalDetailCell {
  label: string;
  value: ReactNode;
  fullWidth?: boolean;
}

function FormalDetailTable({ rows }: { rows: FormalDetailCell[][] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200">
      <table className="w-full border-collapse text-left text-xs">
        <tbody className="divide-y divide-slate-200">
          {rows.map((row, rowIdx) => {
            if (row.length === 1 && row[0].fullWidth) {
              return (
                <tr key={rowIdx}>
                  <th className="w-44 bg-slate-50 px-4 py-3 font-semibold uppercase tracking-wide text-slate-600 align-top">
                    {row[0].label}
                  </th>
                  <td colSpan={3} className="px-4 py-3 text-sm font-medium text-slate-900">
                    {row[0].value}
                  </td>
                </tr>
              );
            }
            return (
              <tr key={rowIdx} className="divide-x divide-slate-200">
                {row.map((cell, cellIdx) => (
                  <FragmentCell key={cellIdx} label={cell.label} value={cell.value} />
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function FragmentCell({ label, value }: { label: string; value: ReactNode }) {
  return (
    <>
      <th className="w-40 bg-slate-50 px-4 py-3 font-semibold uppercase tracking-wide text-slate-600 align-middle">
        {label}
      </th>
      <td className="px-4 py-3 text-sm font-medium text-slate-900 align-middle">
        {value}
      </td>
    </>
  );
}

function HistoryAuditModal({
  open,
  title,
  loading,
  onClose,
  revisions,
  auditLogs,
}: {
  open: boolean;
  title: string;
  loading: boolean;
  onClose: () => void;
  revisions: { id: number; code: string; summary: string; period: string; status: string; updatedBy: string }[];
  auditLogs: ConfigAuditLogEntry[];
}) {
  return (
    <Modal open={open} title={title} onClose={onClose} width="max-w-4xl">
      {loading ? (
        <div className="py-8 text-center text-xs text-slate-500">Loading revision history...</div>
      ) : (
        <div className="space-y-5 text-xs">
          <div>
            <h4 className="font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Effective-Dated Revisions ({revisions.length})
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Configuration</th>
                    <th className="px-3 py-2">Validity</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Updated By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {revisions.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-mono">{r.code}</td>
                      <td className="px-3 py-2">{r.summary}</td>
                      <td className="px-3 py-2">{r.period}</td>
                      <td className="px-3 py-2"><StatusBadge status={r.status} /></td>
                      <td className="px-3 py-2">{r.updatedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-slate-900 mb-2">Audit Trail ({auditLogs.length})</h4>
            {auditLogs.length === 0 ? (
              <p className="text-slate-500">No audit log records captured yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-medium text-slate-800">
                        {log.action.toUpperCase()} — {log.user_name || "System"}{" "}
                        {log.user_roles.length > 0 ? `(${log.user_roles.join(", ")})` : ""}
                      </div>
                      <div className="text-slate-500">
                        {log.created_at ? formatDate(log.created_at) : ""} {log.ip_address ? `• IP ${log.ip_address}` : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
