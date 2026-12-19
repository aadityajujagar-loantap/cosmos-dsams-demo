"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Upload,
} from "lucide-react";
import { financeApi } from "@/apis/finance";
import type { CommissionStatus, DsaInvoice, FinalizedCommission } from "@/types/finance";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  DatePicker,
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

const formatInr = (value: number | string | null | undefined): string => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
};

const formatGstTag = (chargeType?: string | null): string => {
  if (!chargeType || chargeType === "NOT_APPLICABLE" || chargeType === "NOT_CALCULATED") {
    return "N/A";
  }
  return chargeType;
};

const formatEventStatus = (status?: string | null): string => {
  if (!status) return "";
  return status
    .toLowerCase()
    .split("_")
    .map((w) => (w === "dsa" ? "DSA" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
};

const DSA_INVOICE_NO_REGEX = /^[A-Za-z0-9\-/_.]+$/;

const getTodayIsoDate = (): string => new Date().toLocaleDateString("en-CA");

const getIndianFyStartDate = (periodStart?: string | null): string | undefined => {
  if (!periodStart) return undefined;
  const parsed = new Date(periodStart);
  if (Number.isNaN(parsed.getTime())) return undefined;
  const month = parsed.getMonth() + 1;
  const fyStartYear = month >= 4 ? parsed.getFullYear() : parsed.getFullYear() - 1;
  return `${fyStartYear}-04-01`;
};

const CHECKER_RELEVANT_TRANSITIONS = new Set([
  "DSA_SUBMITTED_INVOICE",
  "DSA_RESUBMITTED_INVOICE",
  "DSA_ACCEPTED_ZERO_COMMISSION",
  "DSA_RAISED_QUERY",
  "MAKER_FORWARDED_TO_CHECKER",
  "MAKER_RETURNED_TO_DSA",
  "MAKER_QUERY_REVERTED",
  "CHECKER_APPROVED",
  "CHECKER_COMPLETED_ZERO_PAYOUT",
  "CHECKER_RETURNED_TO_MAKER",
]);

function isUnderBankReReview(batch?: FinalizedCommission): boolean {
  if (!batch) return false;
  if (batch.status !== "DSA_APPROVED" && batch.status !== "DSA_ZERO_PAYOUT_ACCEPTED") {
    return false;
  }
  const transitions = (batch.workflow_events ?? []).filter((ev) => CHECKER_RELEVANT_TRANSITIONS.has(ev.action));
  if (transitions.length === 0) return false;
  const latest = transitions.reduce((prev, cur) => (cur.id > prev.id ? cur : prev), transitions[0]);
  return latest.action === "CHECKER_RETURNED_TO_MAKER";
}

function CommissionStatusBadge({ status, batch }: { status: CommissionStatus | string; batch?: FinalizedCommission }) {
  if (isUnderBankReReview(batch)) {
    return <Badge tone="amber">Under Bank Re-Review</Badge>;
  }
  switch (status) {
    case "COMPUTED":
      return <Badge tone="slate">Computed</Badge>;
    case "PENDING_DSA_REVIEW":
      return <Badge tone="amber">Pending DSA Review</Badge>;
    case "DSA_APPROVED":
      return <Badge tone="green">DSA Approved</Badge>;
    case "RETURNED_TO_DSA":
      return <Badge tone="amber">Invoice Returned for Correction</Badge>;
    case "DSA_ZERO_PAYOUT_ACCEPTED":
      return <Badge tone="blue">Zero Payout Accepted</Badge>;
    case "DSA_QUERY_RAISED":
      return <Badge tone="rose">Query Raised</Badge>;
    case "MAKER_REVIEWED":
      return <Badge tone="blue">Maker Reviewed / Awaiting Checker</Badge>;
    case "COMPLETED_ZERO_PAYOUT":
      return <Badge tone="green">Completed — Zero Payout</Badge>;
    case "CHECKER_APPROVED":
      return <Badge tone="green">Checker Approved — Awaiting Payout</Badge>;
    case "FINALIZED":
    case "PAID":
      return <Badge tone="green">{status.replace(/_/g, " ")}</Badge>;
    case "REJECTED":
      return <Badge tone="rose">Rejected</Badge>;
    case "ON_HOLD":
      return <Badge tone="amber">On Hold</Badge>;
    default:
      return <StatusBadge status={status} />;
  }
}

export function CommissionBatchesView({
  isDsaUser = false,
  onInvoicesGenerated,
}: {
  isDsaUser?: boolean;
  onInvoicesGenerated?: () => void;
}) {
  const { toast } = useToast();
  const [commissions, setCommissions] = useState<FinalizedCommission[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const [selectedBatch, setSelectedBatch] = useState<FinalizedCommission | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // DSA Approve + Invoice Upload modal state
  const [approveTarget, setApproveTarget] = useState<FinalizedCommission | null>(null);
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [dsaInvoiceNo, setDsaInvoiceNo] = useState<string>("");
  const [invoiceDate, setInvoiceDate] = useState<string>("");
  const [approveRemarks, setApproveRemarks] = useState<string>("");
  const [submittingApprove, setSubmittingApprove] = useState(false);

  // DSA Corrected Invoice Resubmission modal state
  const [resubmitTarget, setResubmitTarget] = useState<FinalizedCommission | null>(null);
  const [resubmitFile, setResubmitFile] = useState<File | null>(null);
  const [resubmitInvoiceNo, setResubmitInvoiceNo] = useState<string>("");
  const [resubmitInvoiceDate, setResubmitInvoiceDate] = useState<string>("");
  const [resubmitRemarks, setResubmitRemarks] = useState<string>("");
  const [submittingResubmit, setSubmittingResubmit] = useState(false);

  // DSA Raise Query modal state
  const [queryTarget, setQueryTarget] = useState<FinalizedCommission | null>(null);
  const [queryRemarks, setQueryRemarks] = useState<string>("");
  const [submittingQuery, setSubmittingQuery] = useState(false);

  // DSA Zero Commission Accept modal state
  const [zeroTarget, setZeroTarget] = useState<FinalizedCommission | null>(null);
  const [zeroRemarks, setZeroRemarks] = useState<string>("");
  const [submittingZero, setSubmittingZero] = useState(false);

  const loadCommissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.getCommissionsList({
        per_page: 50,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        search: searchTerm.trim() || undefined,
      });
      setCommissions(res.data.items || []);
    } catch (err: unknown) {
      toast({
        title: "Failed to Load Commission Batches",
        description: err instanceof Error ? err.message : "Could not fetch commission records.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchTerm, toast]);

  useEffect(() => {
    loadCommissions();
  }, [loadCommissions]);

  const openDetails = async (id: number) => {
    setDetailLoading(true);
    try {
      const res = await financeApi.getCommissionDetails(id);
      setSelectedBatch(res.data);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err: unknown) {
      toast({
        title: "Failed to Load Details",
        description: err instanceof Error ? err.message : "Could not load batch details.",
        variant: "error",
      });
    } finally {
      setDetailLoading(false);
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
        title: "Invoice File Download Failed",
        description: err instanceof Error ? err.message : "Failed to download invoice file.",
        variant: "error",
      });
    }
  };

  const openApproveModal = (batch: FinalizedCommission) => {
    setApproveTarget(batch);
    setInvoiceFile(null);
    setDsaInvoiceNo("");
    setInvoiceDate("");
    setApproveRemarks("");
  };

  const validateInvoiceMetadata = (no: string, date: string, file: File | null, periodStart?: string | null): string | null => {
    const trimmed = no.trim();
    if (!trimmed) {
      return "Please enter your invoice number.";
    }
    if (trimmed.length > 100 || !DSA_INVOICE_NO_REGEX.test(trimmed)) {
      return "Invoice number must be up to 100 characters and use only letters, numbers, -, /, _, or .";
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return "Please select a valid invoice date.";
    }
    const today = getTodayIsoDate();
    if (date > today) {
      return "Invoice date cannot be in the future.";
    }
    const fyStart = getIndianFyStartDate(periodStart);
    if (fyStart && date < fyStart) {
      return `Invoice date cannot be earlier than the financial year start (${fyStart}).`;
    }
    if (!file) {
      return "Please upload your signed tax invoice (PDF/JPG/PNG).";
    }
    return null;
  };

  const handleSubmitApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget || submittingApprove) return;

    const validationError = validateInvoiceMetadata(
      dsaInvoiceNo,
      invoiceDate,
      invoiceFile,
      approveTarget.period?.start_date,
    );
    if (validationError || !invoiceFile) {
      toast({
        title: "Validation Required",
        description: validationError || "Please complete all mandatory invoice fields.",
        variant: "error",
      });
      return;
    }

    setSubmittingApprove(true);
    try {
      const fd = new FormData();
      fd.append("invoice_file", invoiceFile);
      fd.append("dsa_invoice_no", dsaInvoiceNo.trim());
      fd.append("invoice_date", invoiceDate);
      if (approveRemarks.trim()) fd.append("remarks", approveRemarks.trim());

      const res = await financeApi.dsaApproveCommission(approveTarget.id, fd);
      toast({
        title: "Report Approved & Invoice Submitted",
        description:
          res.message ||
          `Invoice ${res.data.invoice.dsa_invoice_no || res.data.invoice.invoice_no} submitted and routed to Bank Maker bucket.`,
        variant: "success",
      });
      setApproveTarget(null);
      await loadCommissions();
      if (selectedBatch?.id === approveTarget.id) {
        await openDetails(approveTarget.id);
      }
      onInvoicesGenerated?.();
    } catch (err: unknown) {
      toast({
        title: "Approval Failed",
        description: err instanceof Error ? err.message : "Could not approve commission report.",
        variant: "error",
      });
    } finally {
      setSubmittingApprove(false);
    }
  };

  const openResubmitModal = async (batch: FinalizedCommission) => {
    let targetBatch = batch;
    if (!batch.latest_return_event_id || !batch.invoices || batch.invoices.length === 0) {
      try {
        const res = await financeApi.getCommissionDetails(batch.id);
        targetBatch = res.data;
      } catch {
        // Fallback to existing batch snapshot if detail fetch fails
      }
    }
    const latestInv = targetBatch.invoices?.[0];
    setResubmitTarget(targetBatch);
    setResubmitFile(null);
    setResubmitInvoiceNo(latestInv?.dsa_invoice_no || "");
    setResubmitInvoiceDate(latestInv?.invoice_date ? String(latestInv.invoice_date).slice(0, 10) : "");
    setResubmitRemarks("");
  };

  const handleSubmitResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resubmitTarget || submittingResubmit) return;

    const validationError = validateInvoiceMetadata(
      resubmitInvoiceNo,
      resubmitInvoiceDate,
      resubmitFile,
      resubmitTarget.period?.start_date,
    );
    if (validationError || !resubmitFile) {
      toast({
        title: "Validation Required",
        description: validationError || "Please upload your corrected invoice and complete all mandatory fields.",
        variant: "error",
      });
      return;
    }

    const latestInv = resubmitTarget.invoices?.[0];
    if (!latestInv?.id || !resubmitTarget.latest_return_event_id) {
      toast({
        title: "Missing Submission Context",
        description: "Please refresh the commission statement before resubmitting.",
        variant: "error",
      });
      return;
    }

    setSubmittingResubmit(true);
    try {
      const fd = new FormData();
      fd.append("invoice_file", resubmitFile);
      fd.append("dsa_invoice_no", resubmitInvoiceNo.trim());
      fd.append("invoice_date", resubmitInvoiceDate);
      fd.append("expected_invoice_id", String(latestInv.id));
      fd.append("expected_submitted_at", latestInv.submitted_at ? String(latestInv.submitted_at) : "");
      fd.append("expected_return_event_id", String(resubmitTarget.latest_return_event_id));
      if (resubmitRemarks.trim()) fd.append("remarks", resubmitRemarks.trim());

      const res = await financeApi.dsaResubmitInvoice(resubmitTarget.id, fd);
      toast({
        title: "Corrected Invoice Submitted",
        description:
          res.message ||
          `Corrected invoice ${res.data.invoice.dsa_invoice_no || res.data.invoice.invoice_no} sent to Bank Maker for fresh verification.`,
        variant: "success",
      });
      setResubmitTarget(null);
      await loadCommissions();
      if (selectedBatch?.id === resubmitTarget.id) {
        await openDetails(resubmitTarget.id);
      }
      onInvoicesGenerated?.();
    } catch (err: unknown) {
      toast({
        title: "Resubmission Failed",
        description: err instanceof Error ? err.message : "Could not resubmit corrected invoice.",
        variant: "error",
      });
    } finally {
      setSubmittingResubmit(false);
    }
  };

  const openQueryModal = (batch: FinalizedCommission) => {
    setQueryTarget(batch);
    setQueryRemarks("");
  };

  const handleSubmitQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryTarget) return;
    if (!queryRemarks.trim()) {
      toast({
        title: "Query Remarks Required",
        description: "Please describe the discrepancy or query before submitting.",
        variant: "error",
      });
      return;
    }

    setSubmittingQuery(true);
    try {
      const res = await financeApi.dsaRaiseCommissionQuery(queryTarget.id, {
        remarks: queryRemarks.trim(),
      });
      toast({
        title: "Query Raised",
        description: res.message || "Your query has been routed to the Bank Maker bucket for review.",
        variant: "success",
      });
      setQueryTarget(null);
      await loadCommissions();
      if (selectedBatch?.id === queryTarget.id) {
        await openDetails(queryTarget.id);
      }
    } catch (err: unknown) {
      toast({
        title: "Query Submission Failed",
        description: err instanceof Error ? err.message : "Could not submit query.",
        variant: "error",
      });
    } finally {
      setSubmittingQuery(false);
    }
  };

  const openZeroModal = (batch: FinalizedCommission) => {
    setZeroTarget(batch);
    setZeroRemarks("");
  };

  const handleSubmitZeroAcknowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zeroTarget) return;

    setSubmittingZero(true);
    try {
      const res = await financeApi.dsaAcknowledgeZeroCommission(zeroTarget.id, {
        remarks: zeroRemarks.trim() || undefined,
      });
      toast({
        title: "Zero Commission Accepted",
        description:
          res.message || "Statement accepted without invoice and routed to Maker bucket for closure.",
        variant: "success",
      });
      setZeroTarget(null);
      await loadCommissions();
      if (selectedBatch?.id === zeroTarget.id) {
        await openDetails(zeroTarget.id);
      }
    } catch (err: unknown) {
      toast({
        title: "Acknowledgement Failed",
        description: err instanceof Error ? err.message : "Could not acknowledge zero-commission statement.",
        variant: "error",
      });
    } finally {
      setSubmittingZero(false);
    }
  };

  const canDsaAct = (batch: FinalizedCommission) =>
    isDsaUser && (batch.status === "COMPUTED" || batch.status === "PENDING_DSA_REVIEW");

  const canDsaRaiseQuery = (batch: FinalizedCommission) =>
    canDsaAct(batch) && batch.maker_bucket_status !== "QUERY_REVERTED" && !batch.has_resolved_query;

  const canDsaResubmit = (batch: FinalizedCommission) =>
    isDsaUser && batch.status === "RETURNED_TO_DSA";

  const hasPositivePayout = (batch: FinalizedCommission) => Number(batch.net_payable_amount ?? 0) > 0;

  const pendingReviewCount = commissions.filter(
    (c) => c.status === "COMPUTED" || c.status === "PENDING_DSA_REVIEW",
  ).length;
  const approvedCount = commissions.filter(
    (c) =>
      c.status === "DSA_APPROVED" ||
      c.status === "DSA_ZERO_PAYOUT_ACCEPTED" ||
      c.status === "MAKER_REVIEWED" ||
      c.status === "CHECKER_APPROVED" ||
      c.status === "COMPLETED_ZERO_PAYOUT",
  ).length;
  const queryCount = commissions.filter((c) => c.status === "DSA_QUERY_RAISED").length;

  return (
    <div className="space-y-5">
      {selectedBatch ? (
        <div className="space-y-6">
          {/* Single-Page Batch Header */}
          <div className="space-y-3 border-b border-slate-200 pb-4">
            <div className="flex items-center justify-between gap-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setSelectedBatch(null)}>
                <ArrowLeft className="h-4 w-4" /> Back to Statements
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                {selectedBatch.report_path && (
                  <Button size="sm" variant="outline" onClick={() => handleDownloadReport(selectedBatch)}>
                    <Download className="h-3.5 w-3.5" /> Download XLSX
                  </Button>
                )}
                {canDsaAct(selectedBatch) && (
                  <>
                    {hasPositivePayout(selectedBatch) ? (
                      <Button size="sm" onClick={() => openApproveModal(selectedBatch)}>
                        <Upload className="h-3.5 w-3.5" /> Approve &amp; Invoice
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => openZeroModal(selectedBatch)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept (No Commission)
                      </Button>
                    )}
                    {canDsaRaiseQuery(selectedBatch) && (
                      <Button size="sm" variant="outline" onClick={() => openQueryModal(selectedBatch)}>
                        <HelpCircle className="h-3.5 w-3.5" /> Raise Query
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Commission Batch #{selectedBatch.id}</h2>
                <p className="text-sm text-slate-500 mt-0.5 whitespace-nowrap">
                  {selectedBatch.period?.period_name || `Period #${selectedBatch.commission_period_id}`} &middot;{" "}
                  Calculated on {formatDate(selectedBatch.calculated_at)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(selectedBatch.status === "MAKER_REVIEWED" || selectedBatch.status === "COMPLETED_ZERO_PAYOUT") &&
                  selectedBatch.dsa_action === "ACKNOWLEDGED_ZERO_COMMISSION" && (
                    <Badge tone="slate">Zero Payout</Badge>
                  )}
                <CommissionStatusBadge status={selectedBatch.status} batch={selectedBatch} />
                {selectedBatch.maker_bucket_status && (
                  <Badge tone="blue">Maker: {formatEventStatus(selectedBatch.maker_bucket_status)}</Badge>
                )}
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
                    <span className="text-slate-500">Commission Period</span>
                    <span className="font-medium text-slate-900">
                      {selectedBatch.period?.period_name || `Period #${selectedBatch.commission_period_id}`}
                    </span>
                  </div>
                </div>
                <div className="divide-y divide-slate-100 px-5 border-t border-slate-100 md:border-t-0">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-slate-500">Sub-Region</span>
                    <span className="font-medium text-slate-900">{selectedBatch.sub_region_code || "—"}</span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-slate-500">Commission State</span>
                    <span className="font-medium text-slate-900">{selectedBatch.state || selectedBatch.branch_id}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Latest Uploaded Invoice */}
          {selectedBatch.invoices && selectedBatch.invoices.length > 0 && (
            <Card>
              <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-900">Latest Uploaded Invoice</span>
                {selectedBatch.invoices[0] &&
                  Boolean(
                    selectedBatch.invoices[0].has_invoice_file ||
                      selectedBatch.invoices[0].invoice_file_name ||
                      selectedBatch.invoices[0].invoice_file_path,
                  ) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadInvoiceFile(selectedBatch.invoices![0])}
                    >
                      <Download className="h-3.5 w-3.5" /> Download File
                    </Button>
                  )}
              </CardHeader>
              <CardContent className="p-0 text-xs sm:text-[13px]">
                {selectedBatch.invoices.map((inv) => (
                  <div key={inv.id} className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100">
                    <div className="divide-y divide-slate-100 px-5">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">DSA Invoice No.</span>
                        <span className="font-semibold text-slate-900">{inv.dsa_invoice_no || "Pending"}</span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Invoice Date</span>
                        <span className="font-medium text-slate-900">
                          {inv.invoice_date ? formatDate(inv.invoice_date) : "—"}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">System Reference</span>
                        <span className="font-mono font-medium text-slate-900">{inv.invoice_no}</span>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100 px-5 border-t border-slate-100 md:border-t-0">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Net Amount</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatInr(inv.net_payable_amount)}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Status</span>
                        <span className="font-medium text-slate-900">{formatEventStatus(inv.status)}</span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Uploaded File</span>
                        <span className="font-medium text-slate-900 truncate max-w-[240px]">
                          {inv.invoice_file_name || "—"}
                        </span>
                      </div>
                      {inv.submitted_at && (
                        <div className="py-3 flex items-center justify-between gap-4">
                          <span className="text-slate-500">Submitted Date</span>
                          <span className="font-medium text-slate-900">{formatDate(inv.submitted_at)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* 3. Commission Calculation Summary */}
          <Card className="overflow-hidden">
            <CardHeader className="py-3.5 px-5 border-b border-slate-100 font-semibold text-sm text-slate-900">
              Commission Calculation Summary
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100 px-5 text-xs sm:text-[13px]">
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Total Disbursed Amount</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.total_disbursed_amount)}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Gross Commission Amount</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {formatInr(selectedBatch.total_commission_amount)}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">TDS Deducted</span>
                  <span className="font-medium text-rose-600 tabular-nums">
                    {`-${formatInr(selectedBatch.total_tds_amount)}`}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">GST ({formatGstTag(selectedBatch.gst_charge_type)})</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.total_gst_amount ?? 0)}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-t border-slate-200">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">Net Payable</span>
                <span className="text-base font-bold text-blue-700 tabular-nums">
                  {formatInr(selectedBatch.net_payable_amount)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* 4. Commission Line Items */}
          <Card>
            <CardHeader className="py-3.5 px-5 border-b border-slate-100 font-semibold text-sm text-slate-900">
              Commission Line Items ({selectedBatch.items?.length || 0})
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-xs sm:text-[13px] text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold uppercase text-[11px] text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-3 px-5">Customer / Loan A/C</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Disbursed</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Commission</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">TDS</th>
                      <th className="py-3 px-5 text-right whitespace-nowrap">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {selectedBatch.items?.map((it) => (
                      <tr key={it.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-5 align-middle">
                          <div className="font-medium text-slate-900">
                            {it.customer_name || it.lead?.CustName || "Customer"}
                          </div>
                          {it.loan_account_no && (
                            <div className="font-mono text-xs text-slate-500 mt-0.5">{it.loan_account_no}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums align-middle text-slate-700">
                          {formatInr(it.disbursed_amount)}
                        </td>
                        <td className="py-3 px-3 text-right text-emerald-700 font-medium whitespace-nowrap tabular-nums align-middle">
                          {formatInr(it.gross_commission)}
                        </td>
                        <td className="py-3 px-3 text-right text-rose-600 whitespace-nowrap tabular-nums align-middle">
                          <div>{`-${formatInr(it.tds_amount)}`}</div>
                          {it.tds_rate !== undefined && (
                            <div className="text-[11px] text-slate-400">{Number(it.tds_rate).toFixed(2)}%</div>
                          )}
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

          {/* 5. Remarks & Workflow History */}
          {(selectedBatch.dsa_remarks ||
            (selectedBatch.workflow_events && selectedBatch.workflow_events.length > 0)) && (
            <Card>
              <CardHeader className="py-3.5 px-5 border-b border-slate-100 font-semibold text-sm text-slate-900">
                Remarks &amp; Workflow History
              </CardHeader>
              <CardContent className="p-0">
                {selectedBatch.dsa_remarks && (
                  <div className="px-5 py-3.5 bg-slate-50/60 border-b border-slate-100 text-xs sm:text-[13px] flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
                    <span className="text-slate-500 font-medium shrink-0">
                      DSA {selectedBatch.dsa_action === "QUERY_RAISED" ? "Query Remarks:" : "Approval Remarks:"}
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
                              {ev.actor?.name || "Bank Review"}
                            </td>
                            <td className="py-3 px-5 text-slate-700 align-top">{ev.remarks || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* 5b. Bank Maker Query Response (When reverted from DSA query for approval) */}
          {selectedBatch.status === "PENDING_DSA_REVIEW" &&
            selectedBatch.maker_bucket_status === "QUERY_REVERTED" && (
              <Card className="border-blue-300 bg-blue-50/40">
                <CardHeader className="py-3.5 px-5 border-b border-blue-200 bg-blue-50 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-blue-900 flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-blue-600" />
                    Bank Maker Query Response — Action Required
                  </span>
                  {selectedBatch.maker_reviewed_at && (
                    <span className="text-xs font-medium text-blue-800">
                      Responded on {formatDate(selectedBatch.maker_reviewed_at)}
                    </span>
                  )}
                </CardHeader>
                <CardContent className="p-5 space-y-4 text-xs sm:text-[13px]">
                  <div className="divide-y divide-blue-200/70 rounded-lg border border-blue-200 bg-white px-4">
                    <div className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <span className="text-slate-500 font-medium shrink-0">Your Original Query</span>
                      <span className="text-slate-700 sm:text-right whitespace-pre-wrap">
                        {selectedBatch.dsa_remarks || "—"}
                      </span>
                    </div>
                    <div className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <span className="text-slate-500 font-medium shrink-0">Bank Maker Response</span>
                      <span className="font-semibold text-slate-900 sm:text-right whitespace-pre-wrap">
                        {selectedBatch.maker_remarks || "—"}
                      </span>
                    </div>
                    <div className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <span className="text-slate-500 font-medium shrink-0">Status</span>
                      <Badge tone="blue">Query Reverted — Awaiting DSA Approval</Badge>
                    </div>
                    <div className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <span className="text-slate-500 font-medium shrink-0">Next Step</span>
                      <span className="text-slate-700 sm:text-right">
                        {hasPositivePayout(selectedBatch)
                          ? "Review the Bank Maker's response and approve the commission statement by entering your invoice details and uploading your signed tax invoice."
                          : "Review the Bank Maker's response and accept the zero-commission statement."}
                      </span>
                    </div>
                  </div>
                  {canDsaAct(selectedBatch) && (
                    <div className="flex justify-end">
                      {hasPositivePayout(selectedBatch) ? (
                        <Button size="sm" onClick={() => openApproveModal(selectedBatch)}>
                          <Upload className="h-4 w-4" /> Approve &amp; Invoice
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => openZeroModal(selectedBatch)}>
                          <CheckCircle2 className="h-4 w-4" /> Accept (No Commission)
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

          {/* 6. Invoice Returned for Correction (Moved to end of page) */}
          {selectedBatch.status === "RETURNED_TO_DSA" && (
            <Card className="border-amber-300 bg-amber-50/40">
              <CardHeader className="py-3.5 px-5 border-b border-amber-200 bg-amber-50 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Invoice Returned for Correction
                </span>
                {selectedBatch.maker_reviewed_at && (
                  <span className="text-xs font-medium text-amber-800">
                    Returned on {formatDate(selectedBatch.maker_reviewed_at)}
                  </span>
                )}
              </CardHeader>
              <CardContent className="p-5 space-y-4 text-xs sm:text-[13px]">
                <div className="divide-y divide-amber-200/70 rounded-lg border border-amber-200 bg-white px-4">
                  <div className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <span className="text-slate-500 font-medium shrink-0">Correction Required (Maker Remarks)</span>
                    <span className="font-semibold text-slate-900 sm:text-right whitespace-pre-wrap">
                      {selectedBatch.maker_remarks || "Please review and resubmit complete invoice details."}
                    </span>
                  </div>
                  <div className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <span className="text-slate-500 font-medium shrink-0">Next Step</span>
                    <span className="text-slate-700 sm:text-right">
                      Enter a valid DSA Invoice Number and Invoice Date, and upload the corrected signed tax invoice.
                    </span>
                  </div>
                </div>
                {canDsaResubmit(selectedBatch) && (
                  <div className="flex justify-end">
                    <Button size="sm" onClick={() => openResubmitModal(selectedBatch)}>
                      <RotateCcw className="h-4 w-4" /> Submit Corrected Invoice
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              {isDsaUser ? "Commission Calculation Reports & Review" : "Finalized Commission Batches"}
            </h2>
            <Button onClick={loadCommissions} variant="outline" size="sm" disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Awaiting DSA Review</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{pendingReviewCount}</p>
            </div>
            <Badge tone="amber">Pending Review</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Approved &amp; Invoiced</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{approvedCount}</p>
            </div>
            <Badge tone="green">DSA Approved</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Queries Raised</p>
              <p className="text-2xl font-bold text-rose-700 mt-1">{queryCount}</p>
            </div>
            <Badge tone="rose">Query Raised</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
          <div className="w-full sm:w-60">
            <Label className="text-xs font-semibold text-slate-600 mb-1.5 block">Filter by Status</Label>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="PENDING_DSA_REVIEW">Pending DSA Review</option>
              <option value="COMPUTED">Computed</option>
              <option value="DSA_APPROVED">DSA Approved</option>
              <option value="RETURNED_TO_DSA">Invoice Returned for Correction</option>
              <option value="MAKER_REVIEWED">Maker Reviewed / Awaiting Checker</option>
              <option value="CHECKER_APPROVED">Checker Approved — Awaiting Payout</option>
              <option value="COMPLETED_ZERO_PAYOUT">Completed — Zero Payout</option>
              <option value="DSA_ZERO_PAYOUT_ACCEPTED">Zero Payout Accepted</option>
              <option value="DSA_QUERY_RAISED">Query Raised</option>
            </Select>
          </div>
          <div className="flex-1">
            <Label className="text-xs font-semibold text-slate-600 mb-1.5 block">Search</Label>
            <Input
              placeholder="State, sub-region, or DSA code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3.5 px-4 font-semibold text-slate-800 flex items-center justify-between">
          <span>Commission Statements ({commissions.length})</span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-[13px] text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="py-3 px-3 whitespace-nowrap">Batch</th>
                  <th className="py-3 px-3 whitespace-nowrap">Period &amp; State</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Disbursed</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Commission</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">TDS</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">GST</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Net Payable</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissions.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400">
                      No commission calculation reports found.
                    </td>
                  </tr>
                ) : (
                  commissions.map((c) => {
                    const uploadedInvoice = c.invoices?.find((inv) =>
                      Boolean(inv.has_invoice_file || inv.invoice_file_name || inv.invoice_file_path),
                    );
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-3 whitespace-nowrap align-middle">
                          <div className="font-mono font-semibold text-slate-900">#{c.id}</div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">{c.dsa_code || c.branch_id}</div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap align-middle">
                          <div className="font-medium text-slate-900">{c.period?.period_name || `Period #${c.commission_period_id}`}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {c.sub_region_code || "—"} &middot; {c.state || c.branch_id}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums align-middle text-slate-700">
                          {formatInr(c.total_disbursed_amount)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-semibold text-emerald-600 whitespace-nowrap tabular-nums align-middle">
                          {formatInr(c.total_commission_amount)}
                        </td>
                        <td className="py-3.5 px-3 text-right text-rose-600 whitespace-nowrap tabular-nums align-middle">
                          {`-${formatInr(c.total_tds_amount)}`}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums align-middle">
                          <div>{formatInr(c.total_gst_amount ?? 0)}</div>
                          {c.gst_charge_type && c.gst_charge_type !== "NOT_APPLICABLE" && (
                            <div className="text-[10px] text-slate-400 mt-0.5">{c.gst_charge_type}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold text-blue-700 whitespace-nowrap tabular-nums align-middle">
                          {formatInr(c.net_payable_amount)}
                        </td>
                        <td className="py-3.5 px-3 text-center whitespace-nowrap align-middle space-y-1">
                          <div>
                            <CommissionStatusBadge status={c.status} batch={c} />
                          </div>
                          {(c.status === "MAKER_REVIEWED" || c.status === "COMPLETED_ZERO_PAYOUT") &&
                            c.dsa_action === "ACKNOWLEDGED_ZERO_COMMISSION" && (
                              <div>
                                <Badge tone="slate">Zero Payout</Badge>
                              </div>
                            )}
                          {c.status === "PENDING_DSA_REVIEW" &&
                            c.maker_bucket_status === "QUERY_REVERTED" && (
                              <div>
                                <Badge tone="blue">Query Reverted</Badge>
                              </div>
                            )}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap align-middle">
                          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                            <Button size="sm" variant="ghost" disabled={detailLoading} onClick={() => openDetails(c.id)}>
                              <Eye className="h-3.5 w-3.5" /> Details
                            </Button>
                            {c.report_path && (
                              <Button size="sm" variant="outline" onClick={() => handleDownloadReport(c)}>
                                <Download className="h-3.5 w-3.5" /> XLSX
                              </Button>
                            )}
                            {canDsaAct(c) && (
                              <>
                                {hasPositivePayout(c) ? (
                                  <Button size="sm" onClick={() => openApproveModal(c)}>
                                    <Upload className="h-3.5 w-3.5" /> Approve &amp; Invoice
                                  </Button>
                                ) : (
                                  <Button size="sm" onClick={() => openZeroModal(c)}>
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Accept (No Commission)
                                  </Button>
                                )}
                                {canDsaRaiseQuery(c) && (
                                  <Button size="sm" variant="outline" onClick={() => openQueryModal(c)}>
                                    <HelpCircle className="h-3.5 w-3.5" /> Raise Query
                                  </Button>
                                )}
                              </>
                            )}
                            {canDsaResubmit(c) && (
                              <Button size="sm" onClick={() => openResubmitModal(c)}>
                                <RotateCcw className="h-3.5 w-3.5" /> Submit Corrected Invoice
                              </Button>
                            )}
                            {uploadedInvoice && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDownloadInvoiceFile(uploadedInvoice)}
                              >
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
        </CardContent>
      </Card>
        </>
      )}

      {/* DSA Approve & Upload Invoice Modal */}
      <Modal
        open={Boolean(approveTarget)}
        onClose={() => !submittingApprove && setApproveTarget(null)}
        title={`Approve & Upload Invoice — Batch #${approveTarget?.id || ""}`}
      >
        {approveTarget && (
          <form onSubmit={handleSubmitApprove} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500 font-medium">DSA Code</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{approveTarget.dsa_code || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">DSA Name</div>
                <div className="font-semibold text-slate-900 mt-0.5 truncate">
                  {approveTarget.dsa_profile?.entity_name ||
                    [approveTarget.dsa_profile?.first_name, approveTarget.dsa_profile?.last_name]
                      .filter(Boolean)
                      .join(" ") ||
                    approveTarget.dsa_profile?.contact_person ||
                    "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Commission Period</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {approveTarget.period?.period_name || `Period #${approveTarget.commission_period_id}`}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Commission State</div>
                <div className="font-semibold text-slate-900 mt-0.5">{approveTarget.state || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Base Comm.</div>
                <div className="font-semibold text-emerald-700 mt-0.5 tabular-nums">
                  {formatInr(approveTarget.total_commission_amount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">TDS Deducted</div>
                <div className="font-semibold text-rose-600 mt-0.5 tabular-nums">
                  {`-${formatInr(approveTarget.total_tds_amount)}`}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">
                  GST ({formatGstTag(approveTarget.gst_charge_type)})
                </div>
                <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatInr(approveTarget.total_gst_amount ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Net Payable</div>
                <div className="font-bold text-blue-700 mt-0.5 tabular-nums">
                  {formatInr(approveTarget.net_payable_amount)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <Label className="text-xs">DSA Invoice Number *</Label>
                <Input
                  placeholder="e.g. DSA/2026-27/001"
                  value={dsaInvoiceNo}
                  onChange={(e) => setDsaInvoiceNo(e.target.value)}
                  maxLength={100}
                  required
                />
              </Field>
              <Field>
                <Label className="text-xs">DSA Invoice Date *</Label>
                <DatePicker
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  min={getIndianFyStartDate(approveTarget.period?.start_date)}
                  max={getTodayIsoDate()}
                  displayFormat="DD/MM/YYYY"
                  required
                />
              </Field>
            </div>

            <Field>
              <Label className="text-xs">Signed Tax Invoice File (PDF / JPG / PNG, max 5 MB) *</Label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
                required
                className="block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200 cursor-pointer focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </Field>

            <Field>
              <Label className="text-xs">Approval Remarks (Optional)</Label>
              <Textarea
                rows={3}
                placeholder="Any notes for the Bank Maker team..."
                value={approveRemarks}
                onChange={(e) => setApproveRemarks(e.target.value)}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setApproveTarget(null)}
                disabled={submittingApprove}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submittingApprove}>
                <CheckCircle2 className="h-4 w-4" />
                {submittingApprove ? "Submitting..." : "Approve & Submit Invoice"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* DSA Corrected Invoice Resubmission Modal */}
      <Modal
        open={Boolean(resubmitTarget)}
        onClose={() => !submittingResubmit && setResubmitTarget(null)}
        title={`Submit Corrected Invoice — Batch #${resubmitTarget?.id || ""}`}
      >
        {resubmitTarget && (
          <form onSubmit={handleSubmitResubmit} className="space-y-4">
            {resubmitTarget.maker_remarks && (
              <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-xs space-y-1">
                <div className="font-semibold text-amber-900 flex items-center justify-between gap-2">
                  <span>Maker Return Remarks</span>
                  {resubmitTarget.maker_reviewed_at && (
                    <span className="font-normal text-amber-700">
                      Returned: {formatDate(resubmitTarget.maker_reviewed_at)}
                    </span>
                  )}
                </div>
                <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">{resubmitTarget.maker_remarks}</p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500 font-medium">DSA Code</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{resubmitTarget.dsa_code || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Commission Period</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {resubmitTarget.period?.period_name || `Period #${resubmitTarget.commission_period_id}`}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Commission State</div>
                <div className="font-semibold text-slate-900 mt-0.5">{resubmitTarget.state || "—"}</div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Net Payable</div>
                <div className="font-bold text-blue-700 mt-0.5 tabular-nums">
                  {formatInr(resubmitTarget.net_payable_amount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Base Comm.</div>
                <div className="font-semibold text-emerald-700 mt-0.5 tabular-nums">
                  {formatInr(resubmitTarget.total_commission_amount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">TDS Deducted</div>
                <div className="font-semibold text-rose-600 mt-0.5 tabular-nums">
                  {`-${formatInr(resubmitTarget.total_tds_amount)}`}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">
                  GST ({formatGstTag(resubmitTarget.gst_charge_type)})
                </div>
                <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatInr(resubmitTarget.total_gst_amount ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Latest File</div>
                <div className="font-medium text-slate-700 mt-0.5 truncate">
                  {resubmitTarget.invoices?.[0]?.invoice_file_name || "On file"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <Label className="text-xs">DSA Invoice Number *</Label>
                <Input
                  placeholder="e.g. DSA/2026-27/001"
                  value={resubmitInvoiceNo}
                  onChange={(e) => setResubmitInvoiceNo(e.target.value)}
                  maxLength={100}
                  required
                />
              </Field>
              <Field>
                <Label className="text-xs">DSA Invoice Date *</Label>
                <DatePicker
                  value={resubmitInvoiceDate}
                  onChange={(e) => setResubmitInvoiceDate(e.target.value)}
                  min={getIndianFyStartDate(resubmitTarget.period?.start_date)}
                  max={getTodayIsoDate()}
                  displayFormat="DD/MM/YYYY"
                  required
                />
              </Field>
            </div>

            <Field>
              <Label className="text-xs">Upload Corrected Tax Invoice File (PDF / JPG / PNG, max 5 MB) *</Label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setResubmitFile(e.target.files?.[0] || null)}
                required
                className="block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200 cursor-pointer focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </Field>

            <Field>
              <Label className="text-xs">Resubmission Note (Optional)</Label>
              <Textarea
                rows={3}
                placeholder="Briefly describe the correction made..."
                value={resubmitRemarks}
                onChange={(e) => setResubmitRemarks(e.target.value)}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setResubmitTarget(null)}
                disabled={submittingResubmit}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submittingResubmit}>
                <RotateCcw className="h-4 w-4" />
                {submittingResubmit ? "Submitting..." : "Submit Corrected Invoice"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* DSA Raise Query Modal */}
      <Modal
        open={Boolean(queryTarget)}
        onClose={() => !submittingQuery && setQueryTarget(null)}
        title={`Raise Query — Batch #${queryTarget?.id || ""}`}
      >
        {queryTarget && (
          <form onSubmit={handleSubmitQuery} className="space-y-4">
            <Field>
              <Label className="text-xs">Query Remarks *</Label>
              <Textarea
                rows={4}
                placeholder="Enter details of the discrepancy or query..."
                value={queryRemarks}
                onChange={(e) => setQueryRemarks(e.target.value)}
                required
              />
            </Field>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQueryTarget(null)}
                disabled={submittingQuery}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" disabled={submittingQuery}>
                <HelpCircle className="h-4 w-4" />
                {submittingQuery ? "Submitting..." : "Submit Query to Maker"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* DSA Zero Commission Acknowledge Modal */}
      <Modal
        open={Boolean(zeroTarget)}
        onClose={() => !submittingZero && setZeroTarget(null)}
        title={`Accept Zero Commission — Batch #${zeroTarget?.id || ""}`}
      >
        {zeroTarget && (
          <form onSubmit={handleSubmitZeroAcknowledge} className="space-y-4">
            <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500 font-medium">Disbursed Total</div>
                <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatInr(zeroTarget.total_disbursed_amount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Gross Commission</div>
                <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatInr(zeroTarget.total_commission_amount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 font-medium">Net Payable</div>
                <div className="font-bold text-blue-700 mt-0.5 tabular-nums">
                  {formatInr(zeroTarget.net_payable_amount)}
                </div>
              </div>
            </div>

            <Field>
              <Label className="text-xs">Acknowledgement Remarks (Optional)</Label>
              <Textarea
                rows={3}
                placeholder="Optional note (e.g., Reviewed and accepted zero commission for this period)..."
                value={zeroRemarks}
                onChange={(e) => setZeroRemarks(e.target.value)}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setZeroTarget(null)}
                disabled={submittingZero}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submittingZero}>
                <CheckCircle2 className="h-4 w-4" />
                {submittingZero ? "Submitting..." : "Confirm & Route to Maker"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
