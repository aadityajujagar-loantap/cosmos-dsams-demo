"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { financeApi } from "@/apis/finance";
import type {
  CheckerBucketResponse,
  CommissionPeriod,
  CommissionStatus,
  DsaInvoice,
  FinalizedCommission,
  MakerVerificationChecklist,
} from "@/types/finance";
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
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";

const CHECKLIST_ITEMS: Array<{ key: keyof MakerVerificationChecklist; label: string }> = [
  { key: "dsa_details_verified", label: "DSA details verified against the uploaded invoice." },
  { key: "commission_period_state_verified", label: "Commission period and applicable commission state verified." },
  { key: "invoice_details_verified", label: "DSA invoice number and invoice date verified." },
  { key: "commission_amount_verified", label: "Base commission amount verified against the existing commission statement." },
  { key: "gst_details_verified", label: "Applicable GST details and amounts verified." },
  { key: "tds_amount_verified", label: "Calculated TDS amount verified against the existing commission statement." },
  { key: "net_payable_verified", label: "Net payable amount verified." },
  { key: "invoice_document_verified", label: "Uploaded invoice is readable, complete and appropriately signed." },
];

const formatInr = (value: number | string | null | undefined): string => {
  const num = Number(value ?? 0);
  return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatEventStatus = (status?: string | null): string => {
  if (!status) return "";
  return status
    .toLowerCase()
    .split("_")
    .map((w) => (w === "dsa" ? "DSA" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
};

function CheckerStatusBadge({ batch }: { batch: FinalizedCommission }) {
  if (batch.checker_bucket_status === "RETURNED_TO_MAKER" && batch.status !== "MAKER_REVIEWED") {
    return <Badge tone="rose">Returned to Maker</Badge>;
  }
  switch (batch.status) {
    case "MAKER_REVIEWED":
      return <Badge tone="amber">Pending Checker Review</Badge>;
    case "CHECKER_APPROVED":
      return <Badge tone="green">Checker Approved</Badge>;
    case "COMPLETED_ZERO_PAYOUT":
      return <Badge tone="green">Zero Payout Closed</Badge>;
    case "FINALIZED":
    case "PAID":
      return <Badge tone="green">{formatEventStatus(batch.status)}</Badge>;
    default:
      return <StatusBadge status={batch.status as CommissionStatus} />;
  }
}

export function CommissionCheckerBucketView() {
  const { toast } = useToast();
  const [items, setItems] = useState<FinalizedCommission[]>([]);
  const [periods, setPeriods] = useState<CommissionPeriod[]>([]);
  const [counts, setCounts] = useState<CheckerBucketResponse["counts"]>({
    total_pending: 0,
    positive_invoice_pending_count: 0,
    zero_payout_pending_count: 0,
    checker_approved_count: 0,
    zero_payout_closed_count: 0,
    returned_to_maker_count: 0,
  });
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [payoutFilter, setPayoutFilter] = useState<string>("ALL");
  const [periodFilter, setPeriodFilter] = useState<string>("");
  const [stateFilter, setStateFilter] = useState<string>("");
  const [subRegionFilter, setSubRegionFilter] = useState<string>("");
  const [dsaCodeFilter, setDsaCodeFilter] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [pagination, setPagination] = useState({ total: 0, current_page: 1, total_pages: 1, per_page: 15 });

  const [selectedBatch, setSelectedBatch] = useState<FinalizedCommission | null>(null);
  const [loadingBatchId, setLoadingBatchId] = useState<number | null>(null);
  const [checkerRemarks, setCheckerRemarks] = useState<string>("");
  const [confirmAction, setConfirmAction] = useState<"approve" | "return" | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    financeApi
      .getCommissionPeriods({ per_page: 50 })
      .then((res) => setPeriods(res.data?.items || []))
      .catch(() => {});
  }, []);

  const loadBucket = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.getCheckerBucketCommissions({
        per_page: 15,
        page,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        payout_type: payoutFilter !== "ALL" ? payoutFilter : undefined,
        period_id: periodFilter ? Number(periodFilter) : undefined,
        state: stateFilter.trim() || undefined,
        sub_region_code: subRegionFilter.trim() || undefined,
        dsa_code: dsaCodeFilter.trim() || undefined,
        search: searchTerm.trim() || undefined,
      });
      setItems(res.data.items || []);
      if (res.data.counts) {
        setCounts(res.data.counts);
      }
      if (res.data.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err: unknown) {
      toast({
        title: "Failed to Load Checker Bucket",
        description: err instanceof Error ? err.message : "Could not load Checker commission queue.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, payoutFilter, periodFilter, stateFilter, subRegionFilter, dsaCodeFilter, searchTerm, page, toast]);

  useEffect(() => {
    loadBucket();
  }, [loadBucket]);

  const syncFormState = (batch: FinalizedCommission) => {
    const isPending =
      batch.status === "MAKER_REVIEWED" &&
      batch.maker_bucket_status === "FORWARDED_TO_CHECKER" &&
      (batch.checker_bucket_status === "PENDING_REVIEW" || !batch.checker_bucket_status);
    setCheckerRemarks(isPending ? "" : batch.checker_remarks || "");
    setConfirmAction(null);
  };

  const openDetails = async (id: number) => {
    if (loadingBatchId !== null) return;
    setLoadingBatchId(id);
    try {
      const res = await financeApi.getCommissionDetails(id);
      setSelectedBatch(res.data);
      syncFormState(res.data);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err: unknown) {
      toast({
        title: "Failed to Load Case Details",
        description: err instanceof Error ? err.message : "Could not load commission case details.",
        variant: "error",
      });
    } finally {
      setLoadingBatchId(null);
    }
  };

  const handleDownloadReport = async (batch: FinalizedCommission) => {
    try {
      const { blob, fileName } = await financeApi.downloadCommissionReport(batch.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName || `commission_${batch.id}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      toast({
        title: "Download Failed",
        description: err instanceof Error ? err.message : "Failed to download XLSX report.",
        variant: "error",
      });
    }
  };

  const handleViewInvoiceFile = async (invoice: DsaInvoice) => {
    try {
      const { blob } = await financeApi.viewDsaInvoiceFile(invoice.id);
      const url = URL.createObjectURL(blob);
      const win = window.open(url, "_blank", "noopener,noreferrer");
      if (!win) {
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err: unknown) {
      toast({
        title: "Invoice Preview Failed",
        description: err instanceof Error ? err.message : "Failed to view uploaded invoice.",
        variant: "error",
      });
    }
  };

  const handleDownloadInvoiceFile = async (invoice: DsaInvoice) => {
    try {
      const { blob, fileName } = await financeApi.downloadDsaInvoiceFile(invoice.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName || invoice.invoice_file_name || `invoice_${invoice.invoice_no}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      toast({
        title: "Invoice Download Failed",
        description: err instanceof Error ? err.message : "Failed to download uploaded invoice.",
        variant: "error",
      });
    }
  };

  const getDsaDisplayName = (c: FinalizedCommission): string => {
    const p = c.dsa_profile;
    if (!p) return c.dsa_code || "DSA Partner";
    return (
      p.entity_name ||
      [p.first_name, p.last_name].filter(Boolean).join(" ") ||
      p.contact_person ||
      c.dsa_code ||
      "DSA Partner"
    );
  };

  const latestInvoice = selectedBatch?.invoices?.[0] ?? null;
  const hasValidNetPayable =
    selectedBatch !== null &&
    selectedBatch.net_payable_amount !== null &&
    selectedBatch.net_payable_amount !== "" &&
    Number.isFinite(Number(selectedBatch.net_payable_amount));
  const isPositivePayout = Boolean(hasValidNetPayable && Number(selectedBatch?.net_payable_amount) > 0);
  const isNonPositivePayout = Boolean(hasValidNetPayable && Number(selectedBatch?.net_payable_amount) <= 0);

  const isPendingCheckerReview = Boolean(
    selectedBatch &&
      selectedBatch.status === "MAKER_REVIEWED" &&
      selectedBatch.maker_bucket_status === "FORWARDED_TO_CHECKER" &&
      (selectedBatch.checker_bucket_status === "PENDING_REVIEW" || !selectedBatch.checker_bucket_status),
  );

  const makerChecklistComplete = Boolean(
    selectedBatch?.maker_verification_checklist &&
      CHECKLIST_ITEMS.every((item) => selectedBatch.maker_verification_checklist?.[item.key] === true),
  );

  const hasHistoricalDataIssue = Boolean(
    isPendingCheckerReview &&
      ((!hasValidNetPayable && "Missing valid net payable amount.") ||
        (isPositivePayout &&
          (!latestInvoice ||
            selectedBatch?.has_incomplete_invoice_metadata ||
            !latestInvoice.has_invoice_file && !latestInvoice.invoice_file_path ||
            !makerChecklistComplete)) ||
        (isNonPositivePayout && (latestInvoice !== null || selectedBatch?.dsa_action !== "ACKNOWLEDGED_ZERO_COMMISSION"))),
  );

  const canRenderDecisionForm = Boolean(
    isPendingCheckerReview && selectedBatch?.can_checker_act && !selectedBatch?.maker_checker_separation_blocked,
  );

  const trimmedRemarks = checkerRemarks.trim();
  const canSubmitReturn = Boolean(
    canRenderDecisionForm &&
      trimmedRemarks.length > 0 &&
      trimmedRemarks.length <= 2000 &&
      selectedBatch?.latest_maker_event_id,
  );
  const canSubmitApprove = Boolean(canSubmitReturn && !hasHistoricalDataIssue);

  const handleConfirmCheckerAction = async () => {
    if (!selectedBatch || !confirmAction || submittingAction) return;

    if (!trimmedRemarks) {
      toast({
        title: "Checker Remarks Required",
        description: "Please enter verification remarks before submitting.",
        variant: "error",
      });
      return;
    }

    if (!selectedBatch.latest_maker_event_id) {
      toast({
        title: "Missing Maker Context",
        description: "Please refresh this commission batch before acting.",
        variant: "error",
      });
      return;
    }

    setSubmittingAction(true);
    try {
      const payload = {
        remarks: trimmedRemarks,
        expected_maker_event_id: selectedBatch.latest_maker_event_id,
      };
      const res =
        confirmAction === "approve"
          ? await financeApi.checkerApprove(selectedBatch.id, payload)
          : await financeApi.checkerReturnToMaker(selectedBatch.id, payload);

      toast({
        title:
          confirmAction === "approve"
            ? res.data.status === "COMPLETED_ZERO_PAYOUT"
              ? "Zero Payout Closed"
              : "Approved by Checker"
            : "Returned to Maker",
        description: res.message || "Checker decision recorded successfully.",
        variant: "success",
      });

      setSelectedBatch(res.data);
      syncFormState(res.data);
      setConfirmAction(null);
      await loadBucket();
    } catch (err: unknown) {
      toast({
        title: confirmAction === "approve" ? "Approval Failed" : "Return Action Failed",
        description: err instanceof Error ? err.message : "Could not complete Checker decision.",
        variant: "error",
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  if (selectedBatch) {
    const checklist = selectedBatch.maker_verification_checklist;
    const verifiedCount = checklist ? CHECKLIST_ITEMS.filter((it) => checklist[it.key] === true).length : 0;

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="space-y-3 border-b border-slate-200 pb-4">
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submittingAction}
              onClick={() => setSelectedBatch(null)}
            >
              <ArrowLeft className="h-4 w-4" /> Back to Checker Bucket
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {selectedBatch.report_path && (
                <Button size="sm" variant="outline" onClick={() => handleDownloadReport(selectedBatch)}>
                  <Download className="h-3.5 w-3.5" /> XLSX Report
                </Button>
              )}
              {latestInvoice && (latestInvoice.has_invoice_file || latestInvoice.invoice_file_path) && (
                <>
                  <Button size="sm" variant="outline" onClick={() => handleViewInvoiceFile(latestInvoice)}>
                    <ExternalLink className="h-3.5 w-3.5" /> View Invoice
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleDownloadInvoiceFile(latestInvoice)}>
                    <Download className="h-3.5 w-3.5" /> Download Invoice
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Checker Review — Batch #{selectedBatch.id}</h2>
              <p className="text-sm text-slate-500 mt-0.5 whitespace-nowrap">
                {selectedBatch.dsa_code || "—"} &middot;{" "}
                {selectedBatch.period?.period_name || `Period #${selectedBatch.commission_period_id}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={isPositivePayout ? "blue" : "slate"}>
                {isPositivePayout ? "Positive Payout" : "Zero / Non-Positive Payout"}
              </Badge>
              <CheckerStatusBadge batch={selectedBatch} />
            </div>
          </div>
        </div>

        {/* 1. DSA Details */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-slate-100 font-semibold text-sm text-slate-900">
            DSA Details
          </CardHeader>
          <CardContent className="p-0">
            <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100 text-xs sm:text-[13px]">
              <div className="divide-y divide-slate-100 px-5">
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">DSA Code</span>
                  <span className="font-mono font-semibold text-slate-900">{selectedBatch.dsa_code || "—"}</span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">DSA Name</span>
                  <span className="font-medium text-slate-900 text-right">{getDsaDisplayName(selectedBatch)}</span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">DSA Type</span>
                  <span className="font-medium text-slate-900">
                    {selectedBatch.dsa_profile?.dsa_type || selectedBatch.dsa_profile?.constitution || "—"}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">PAN</span>
                  <span className="font-mono font-medium text-slate-900">
                    {selectedBatch.dsa_profile?.pan_masked || "—"}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">GSTIN</span>
                  <span className="font-mono font-medium text-slate-900">
                    {selectedBatch.dsa_profile?.gst || "Not Registered"}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-slate-100 px-5 border-t border-slate-100 md:border-t-0">
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Region</span>
                  <span className="font-medium text-slate-900 text-right">
                    {selectedBatch.branch?.region?.region_name || selectedBatch.branch?.region_code || "—"}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Sub-Region</span>
                  <span className="font-medium text-slate-900">{selectedBatch.sub_region_code || "—"}</span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Commission State</span>
                  <span className="font-medium text-slate-900">{selectedBatch.state || selectedBatch.branch_id}</span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Commission Period</span>
                  <span className="font-medium text-slate-900">
                    {selectedBatch.period?.period_name || `Period #${selectedBatch.commission_period_id}`}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2. Commission Calculation Summary (Read-only) */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-slate-100 font-semibold text-sm text-slate-900">
            Commission Calculation Summary (Persisted Read-Only)
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 px-5 text-xs sm:text-[13px]">
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500">Eligible Loan Accounts</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {selectedBatch.items_count ?? selectedBatch.items?.length ?? 0}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500">Total Disbursed Amount</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatInr(selectedBatch.total_disbursed_amount)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500">Gross Commission</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {formatInr(selectedBatch.total_commission_amount)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500">GST Applicability &amp; Mechanism</span>
                <span className="font-medium text-slate-900">
                  {selectedBatch.gst_applicable ? `Applicable (${selectedBatch.gst_charge_type || "FCM"})` : "Not Applicable"}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500">Total GST Amount</span>
                <span className="font-medium text-slate-900 tabular-nums">
                  {formatInr(selectedBatch.total_gst_amount)} (CGST {formatInr(selectedBatch.cgst_amount)} / SGST{" "}
                  {formatInr(selectedBatch.sgst_amount)} / IGST {formatInr(selectedBatch.igst_amount)})
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500">TDS Deducted</span>
                <span className="font-medium text-rose-600 tabular-nums">-{formatInr(selectedBatch.total_tds_amount)}</span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4 bg-slate-50/70 -mx-5 px-5">
                <span className="font-semibold text-slate-900 uppercase text-xs">Net Payable Amount</span>
                <span className="text-base font-bold text-blue-700 tabular-nums">
                  {hasValidNetPayable ? formatInr(selectedBatch.net_payable_amount) : "Missing"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 3. Uploaded DSA Invoice (Positive payout) or Unexpected Invoice Warning (Non-positive) */}
        {isPositivePayout && (
          <Card>
            <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-sm text-slate-900">Uploaded DSA Invoice Details</span>
              {latestInvoice && (latestInvoice.has_invoice_file || latestInvoice.invoice_file_path) && (
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleViewInvoiceFile(latestInvoice)}>
                    <ExternalLink className="h-3.5 w-3.5" /> View Invoice
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleDownloadInvoiceFile(latestInvoice)}>
                    <Download className="h-3.5 w-3.5" /> Download
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {!latestInvoice ? (
                <div className="p-4 text-xs text-rose-700 bg-rose-50 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>No DSA invoice record is linked to this positive-payout commission batch.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100 text-xs sm:text-[13px]">
                  <div className="divide-y divide-slate-100 px-5">
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-slate-500">DSA Invoice No.</span>
                      <span className="font-semibold text-slate-900">{latestInvoice.dsa_invoice_no || "Missing"}</span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-slate-500">DSA Invoice Date</span>
                      <span className="font-medium text-slate-900">
                        {latestInvoice.invoice_date ? formatDate(latestInvoice.invoice_date) : "Missing"}
                      </span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-slate-500">Invoice Status</span>
                      <Badge tone={latestInvoice.status === "APPROVED" ? "green" : "blue"}>
                        {latestInvoice.status}
                      </Badge>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 px-5 border-t border-slate-100 md:border-t-0">
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-slate-500">System Reference</span>
                      <span className="font-mono font-semibold text-slate-900">{latestInvoice.invoice_no}</span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-slate-500">File Name</span>
                      <span className="font-medium text-slate-900">{latestInvoice.invoice_file_name || "Missing"}</span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-slate-500">Submitted By / At</span>
                      <span className="font-medium text-slate-900">
                        {latestInvoice.submitted_by_user?.name || "—"}
                        {latestInvoice.submitted_at ? ` · ${formatDate(latestInvoice.submitted_at)}` : ""}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {isNonPositivePayout && latestInvoice && (
          <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              Unexpected invoice ({latestInvoice.invoice_no}) exists against this zero/non-positive batch. Checker closure
              is blocked until resolved or returned to Maker.
            </div>
          </div>
        )}

        {/* 4. Maker Verification Summary (Read-only) */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-row items-center justify-between gap-2">
            <span className="font-semibold text-sm text-slate-900">
              {isPositivePayout ? "Maker Verification Summary (Read-Only)" : "Zero Commission Maker Review Summary"}
            </span>
            {isPositivePayout ? (
              <Badge tone={makerChecklistComplete ? "green" : "amber"}>
                {verifiedCount} / {CHECKLIST_ITEMS.length} Verified
              </Badge>
            ) : (
              <Badge tone="blue">Zero Payout Acceptance</Badge>
            )}
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            {isPositivePayout && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {CHECKLIST_ITEMS.map((item, idx) => (
                  <label
                    key={item.key}
                    className="flex items-start gap-2.5 rounded-md border p-3 text-xs sm:text-[13px] bg-slate-50 border-slate-200 text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checklist?.[item.key])}
                      disabled
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span className="leading-relaxed">
                      <span className="font-semibold mr-1">{idx + 1}.</span>
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 text-xs sm:text-[13px]">
              <div className="divide-y divide-slate-100 px-4">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Maker Reviewed By</span>
                  <span className="font-semibold text-slate-900">{selectedBatch.maker_reviewed_user?.name || "—"}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-500">Maker Reviewed At</span>
                  <span className="font-medium text-slate-900">
                    {selectedBatch.maker_reviewed_at ? formatDate(selectedBatch.maker_reviewed_at) : "—"}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-slate-100 px-4 border-t border-slate-100 md:border-t-0">
                <div className="py-2.5 flex flex-col gap-1">
                  <span className="text-slate-500">Maker Remarks</span>
                  <span className="font-medium text-slate-900 whitespace-pre-wrap">
                    {selectedBatch.maker_remarks || "—"}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 5. Commission Line Items */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-slate-100 font-semibold text-sm text-slate-900">
            Commission Line Items ({selectedBatch.items?.length ?? 0})
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-[13px] text-left">
                <thead className="bg-slate-50 border-b border-slate-200 font-semibold uppercase text-[11px] text-slate-600">
                  <tr>
                    <th className="py-2.5 px-5 whitespace-nowrap">Customer / Loan A/C</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Branch</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Disbursed</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Commission</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">TDS</th>
                    <th className="py-2.5 px-5 text-right whitespace-nowrap">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {(selectedBatch.items || []).map((it) => (
                    <tr key={it.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5 align-middle">
                        <div className="font-medium text-slate-900">
                          {it.customer_name || it.lead?.CustName || "Customer"}
                        </div>
                        {it.loan_account_no && (
                          <div className="font-mono text-xs text-slate-500 mt-0.5">{it.loan_account_no}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-slate-700 align-middle">
                        {it.branch_code || it.lead?.Branch_id || "—"}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-slate-700 align-middle">
                        {formatInr(it.disbursed_amount)}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-700 font-medium whitespace-nowrap tabular-nums align-middle">
                        {formatInr(it.gross_commission)}
                      </td>
                      <td className="py-3 px-3 text-right text-rose-600 whitespace-nowrap tabular-nums align-middle">
                        -{formatInr(it.tds_amount)}
                      </td>
                      <td className="py-3 px-5 text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums align-middle">
                        {formatInr(it.net_commission)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* 6. Remarks & Workflow History */}
        {(selectedBatch.dsa_remarks || (selectedBatch.workflow_events && selectedBatch.workflow_events.length > 0)) && (
          <Card>
            <CardHeader className="py-3.5 px-5 border-b border-slate-100 font-semibold text-sm text-slate-900">
              Remarks &amp; Workflow History
            </CardHeader>
            <CardContent className="p-0">
              {selectedBatch.dsa_remarks && (
                <div className="px-5 py-3.5 bg-slate-50/60 border-b border-slate-100 text-xs sm:text-[13px] flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
                  <span className="text-slate-500 font-medium shrink-0">
                    DSA {selectedBatch.dsa_action === "ACKNOWLEDGED_ZERO_COMMISSION" ? "Acceptance Remarks:" : "Remarks:"}
                  </span>
                  <span className="text-slate-800 whitespace-pre-wrap">{selectedBatch.dsa_remarks}</span>
                </div>
              )}
              {selectedBatch.workflow_events && selectedBatch.workflow_events.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-[13px] text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 font-semibold uppercase text-[11px] text-slate-600">
                      <tr>
                        <th className="py-2.5 px-5 whitespace-nowrap">Date</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Action</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">By</th>
                        <th className="py-2.5 px-5">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {selectedBatch.workflow_events.map((ev) => (
                        <tr key={ev.id}>
                          <td className="py-3 px-5 whitespace-nowrap text-slate-600 align-top">
                            {formatDate(ev.created_at)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-900 align-top">
                            {formatEventStatus(ev.action)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-slate-700 align-top">
                            {ev.actor?.name || "System"}
                          </td>
                          <td className="py-3 px-5 text-slate-700 align-top whitespace-pre-wrap">
                            {ev.remarks || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* 7. Checker Decision Panel */}
        <Card>
          <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-row items-center justify-between gap-2">
            <span className="font-semibold text-sm text-slate-900">Checker Review &amp; Approval Decision</span>
            <CheckerStatusBadge batch={selectedBatch} />
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            {isPendingCheckerReview && selectedBatch.maker_checker_separation_blocked && (
              <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  Maker–Checker separation enforced: you forwarded this review cycle as Bank Maker, so a different
                  authorized Checker user must approve or return this commission batch.
                </div>
              </div>
            )}

            {isPendingCheckerReview && hasHistoricalDataIssue && (
              <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  Approval is disabled due to missing or inconsistent historical verification/invoice data. Return this
                  batch to Maker to resolve the discrepancy.
                </div>
              </div>
            )}

            {canRenderDecisionForm ? (
              <div className="space-y-4">
                <Field>
                  <Label className="text-xs font-semibold text-slate-700">Checker Review Remarks *</Label>
                  <Textarea
                    rows={3}
                    maxLength={2000}
                    placeholder="Enter your approval or return-to-Maker remarks..."
                    value={checkerRemarks}
                    onChange={(e) => setCheckerRemarks(e.target.value)}
                    disabled={submittingAction}
                  />
                  <div className="text-[11px] text-slate-500 text-right mt-1">{trimmedRemarks.length} / 2000</div>
                </Field>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <Button
                    type="button"
                    variant="danger"
                    disabled={!canSubmitReturn || submittingAction}
                    onClick={() => setConfirmAction("return")}
                  >
                    <RotateCcw className="h-4 w-4" /> Return to Maker
                  </Button>
                  <Button
                    type="button"
                    disabled={!canSubmitApprove || submittingAction}
                    onClick={() => setConfirmAction("approve")}
                  >
                    <CheckCircle2 className="h-4 w-4" />{" "}
                    {isPositivePayout ? "Approve Invoice" : "Approve & Close Zero Payout"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedBatch.status === "CHECKER_APPROVED" && (
                  <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
                    Approved by Bank Checker. BAV, payout execution, and UTR settlement remain disabled in the current
                    release.
                  </div>
                )}
                {!isPendingCheckerReview && (
                  <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 text-xs sm:text-[13px]">
                    <div className="divide-y divide-slate-100 px-4">
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Checker Reviewed By</span>
                        <span className="font-semibold text-slate-900">
                          {selectedBatch.checker_reviewed_user?.name || "—"}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Checker Reviewed At</span>
                        <span className="font-medium text-slate-900">
                          {selectedBatch.checker_reviewed_at ? formatDate(selectedBatch.checker_reviewed_at) : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100 px-4 border-t border-slate-100 md:border-t-0">
                      <div className="py-2.5 flex flex-col gap-1">
                        <span className="text-slate-500">Checker Remarks</span>
                        <span className="font-medium text-slate-900 whitespace-pre-wrap">
                          {selectedBatch.checker_remarks || "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Confirmation Modal */}
        <Modal
          open={Boolean(confirmAction)}
          onClose={() => !submittingAction && setConfirmAction(null)}
          title={
            confirmAction === "approve"
              ? isPositivePayout
                ? `Approve Commission & Invoice — Batch #${selectedBatch.id}`
                : `Approve & Close Zero Payout — Batch #${selectedBatch.id}`
              : `Return to Maker — Batch #${selectedBatch.id}`
          }
        >
          <div className="space-y-4 text-sm text-slate-700">
            <p className="leading-relaxed">
              {confirmAction === "approve"
                ? isPositivePayout
                  ? "Are you sure you want to approve this Maker-verified commission statement and uploaded DSA invoice? No payment or UTR transaction will be executed at this stage."
                  : "Are you sure you want to approve and close this zero/non-positive commission statement? No invoice or payment will be created."
                : "Are you sure you want to return this commission batch to the Bank Maker for re-review? The Maker will be required to verify and forward the batch again."}
            </p>
            <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-800">Checker Remarks</div>
              <p className="text-slate-700 whitespace-pre-wrap">{trimmedRemarks}</p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmAction(null)}
                disabled={submittingAction}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={confirmAction === "return" ? "danger" : "primary"}
                onClick={handleConfirmCheckerAction}
                disabled={submittingAction}
              >
                {confirmAction === "approve"
                  ? submittingAction
                    ? "Approving..."
                    : isPositivePayout
                      ? "Confirm Approval"
                      : "Confirm Closure"
                  : submittingAction
                    ? "Returning..."
                    : "Confirm Return"}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-slate-900">Commission Payout Checker Bucket</h2>
        <Button onClick={loadBucket} variant="outline" size="sm" disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Total Pending Checker</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{counts.total_pending}</p>
            </div>
            <Badge tone="amber">Pending</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Pending Invoice Approval</p>
              <p className="text-2xl font-bold text-blue-700 mt-1">{counts.positive_invoice_pending_count}</p>
            </div>
            <Badge tone="blue">Positive</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Pending Zero Payout</p>
              <p className="text-2xl font-bold text-slate-700 mt-1">{counts.zero_payout_pending_count}</p>
            </div>
            <Badge tone="slate">Zero Payout</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Checker Approved</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{counts.checker_approved_count}</p>
            </div>
            <Badge tone="green">Approved</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Zero Payout Closed</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{counts.zero_payout_closed_count}</p>
            </div>
            <Badge tone="green">Closed</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Returned to Maker</p>
              <p className="text-2xl font-bold text-rose-700 mt-1">{counts.returned_to_maker_count}</p>
            </div>
            <Badge tone="rose">Returned</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <Label className="text-xs font-semibold text-slate-600 mb-1 block">Checker Status</Label>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Checker Bucket Cases</option>
              <option value="PENDING_REVIEW">Pending Checker Review</option>
              <option value="POSITIVE_PENDING">Pending Invoice Approval</option>
              <option value="ZERO_PENDING">Pending Zero Payout Closure</option>
              <option value="CHECKER_APPROVED">Checker Approved</option>
              <option value="COMPLETED_ZERO_PAYOUT">Zero Payout Closed</option>
              <option value="RETURNED_TO_MAKER">Returned to Maker</option>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-600 mb-1 block">Payout Type</Label>
            <Select
              value={payoutFilter}
              onChange={(e) => {
                setPayoutFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Payout Types</option>
              <option value="POSITIVE">Positive Payout</option>
              <option value="ZERO">Zero / Non-Positive</option>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-600 mb-1 block">Commission Period</Label>
            <Select
              value={periodFilter}
              onChange={(e) => {
                setPeriodFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Periods</option>
              {periods.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.period_name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-600 mb-1 block">DSA Code</Label>
            <Input
              placeholder="e.g. PRO2026C0104"
              value={dsaCodeFilter}
              onChange={(e) => {
                setDsaCodeFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-600 mb-1 block">State</Label>
            <Input
              placeholder="e.g. MAHARASHTRA"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-600 mb-1 block">Sub-Region</Label>
            <Input
              placeholder="e.g. PRO-RO4"
              value={subRegionFilter}
              onChange={(e) => {
                setSubRegionFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs font-semibold text-slate-600 mb-1 block">Search</Label>
            <Input
              placeholder="DSA name/code, invoice number, state, sub-region, or remarks..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Listing Table */}
      <Card>
        <CardHeader className="py-3.5 px-4 font-semibold text-slate-800 flex items-center justify-between">
          <span>Checker Review Queue ({pagination.total})</span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-[13px] text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="py-3 px-3 whitespace-nowrap">Batch &amp; Period</th>
                  <th className="py-3 px-3 whitespace-nowrap">DSA Partner</th>
                  <th className="py-3 px-3 whitespace-nowrap">Territory</th>
                  <th className="py-3 px-3 whitespace-nowrap">DSA Invoice</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Net Payable</th>
                  <th className="py-3 px-3 whitespace-nowrap">Maker / Checker</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No commission cases found in Checker bucket for your assigned sub-region scope.
                    </td>
                  </tr>
                ) : (
                  items.map((c) => {
                    const inv = c.invoices?.[0];
                    const isPositive = Number(c.net_payable_amount ?? 0) > 0;
                    const isPending =
                      c.status === "MAKER_REVIEWED" &&
                      c.maker_bucket_status === "FORWARDED_TO_CHECKER" &&
                      (c.checker_bucket_status === "PENDING_REVIEW" || !c.checker_bucket_status);

                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-3 whitespace-nowrap align-middle">
                          <div className="font-mono font-semibold text-slate-900">#{c.id}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {c.period?.period_name || `Period #${c.commission_period_id}`}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 align-middle">
                          <div className="font-medium text-slate-900 leading-snug">{getDsaDisplayName(c)}</div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">{c.dsa_code || "—"}</div>
                        </td>
                        <td className="py-3.5 px-3 text-xs whitespace-nowrap align-middle">
                          <div className="font-medium text-slate-800">
                            {c.branch?.region?.region_code || c.branch?.region_code || "—"} · {c.sub_region_code || "—"}
                          </div>
                          <div className="text-slate-500 mt-0.5">{c.state || c.branch_id}</div>
                        </td>
                        <td className="py-3.5 px-3 text-xs whitespace-nowrap align-middle">
                          {inv ? (
                            <>
                              <div className="font-semibold text-slate-800">{inv.dsa_invoice_no || inv.invoice_no}</div>
                              <div className="text-slate-500 mt-0.5">
                                {inv.invoice_date ? formatDate(inv.invoice_date) : "—"}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums align-middle">
                          <div className="font-bold text-blue-700">{formatInr(c.net_payable_amount)}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Gross {formatInr(c.total_commission_amount)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs whitespace-nowrap align-middle">
                          <div className="text-slate-800">
                            Maker: {c.maker_reviewed_user?.name || "—"}
                            {c.maker_reviewed_at ? ` (${formatDate(c.maker_reviewed_at)})` : ""}
                          </div>
                          {c.checker_reviewed_at && (
                            <div className="text-slate-500 mt-0.5">
                              Checker: {c.checker_reviewed_user?.name || "—"} ({formatDate(c.checker_reviewed_at)})
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap align-middle space-y-1">
                          <div>
                            <CheckerStatusBadge batch={c} />
                          </div>
                          <div>
                            <Badge tone={isPositive ? "blue" : "slate"}>
                              {isPositive ? "Positive" : "Zero Payout"}
                            </Badge>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap align-middle">
                          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant={isPending ? "primary" : "outline"}
                              disabled={loadingBatchId === c.id}
                              onClick={() => openDetails(c.id)}
                            >
                              <Eye className="h-3.5 w-3.5" />{" "}
                              {loadingBatchId === c.id ? "Opening..." : isPending ? "Review" : "View"}
                            </Button>
                            {c.report_path && (
                              <Button size="sm" variant="outline" onClick={() => handleDownloadReport(c)}>
                                <Download className="h-3.5 w-3.5" /> XLSX
                              </Button>
                            )}
                            {inv && (inv.has_invoice_file || inv.invoice_file_path) && (
                              <Button size="sm" variant="outline" onClick={() => handleDownloadInvoiceFile(inv)}>
                                <FileText className="h-3.5 w-3.5" /> Invoice
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {pagination.total_pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-600">
              <span>
                Page {pagination.current_page} of {pagination.total_pages} ({pagination.total} records)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagination.current_page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagination.current_page >= pagination.total_pages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
