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
  Send,
} from "lucide-react";
import { financeApi } from "@/apis/finance";
import type {
  CommissionStatus,
  DsaInvoice,
  FinalizedCommission,
  MakerBucketResponse,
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

const createEmptyChecklist = (): MakerVerificationChecklist => ({
  dsa_details_verified: false,
  commission_period_state_verified: false,
  invoice_details_verified: false,
  commission_amount_verified: false,
  gst_details_verified: false,
  tds_amount_verified: false,
  net_payable_verified: false,
  invoice_document_verified: false,
});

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

function BucketStatusBadge({ status }: { status: CommissionStatus | string }) {
  switch (status) {
    case "PENDING_DSA_REVIEW":
      return <Badge tone="amber">Pending DSA Review</Badge>;
    case "DSA_APPROVED":
      return <Badge tone="green">DSA Approved</Badge>;
    case "MAKER_REVIEWED":
      return <Badge tone="blue">Forwarded to Checker</Badge>;
    case "CHECKER_APPROVED":
      return <Badge tone="green">Checker Approved</Badge>;
    case "COMPLETED_ZERO_PAYOUT":
      return <Badge tone="green">Zero Payout Closed</Badge>;
    case "RETURNED_TO_DSA":
      return <Badge tone="amber">Returned to DSA</Badge>;
    case "DSA_ZERO_PAYOUT_ACCEPTED":
      return <Badge tone="blue">Zero Payout Accepted</Badge>;
    case "DSA_QUERY_RAISED":
      return <Badge tone="rose">Query Raised</Badge>;
    default:
      return <StatusBadge status={status} />;
  }
}

function MakerReviewStatusBadge({ bucketStatus }: { bucketStatus?: string | null }) {
  switch (bucketStatus) {
    case "PENDING_REVIEW":
      return <Badge tone="amber">Pending Review</Badge>;
    case "FORWARDED_TO_CHECKER":
      return <Badge tone="blue">Forwarded to Checker</Badge>;
    case "RETURNED_TO_DSA":
      return <Badge tone="rose">Returned to DSA</Badge>;
    case "QUERY_REVERTED":
      return <Badge tone="blue">Query Reverted</Badge>;
    default:
      return <Badge tone="slate">{formatEventStatus(bucketStatus) || "—"}</Badge>;
  }
}

export function CommissionMakerBucketView() {
  const { toast } = useToast();
  const [items, setItems] = useState<FinalizedCommission[]>([]);
  const [counts, setCounts] = useState<MakerBucketResponse["counts"]>({
    total_pending: 0,
    dsa_approved_count: 0,
    dsa_zero_payout_accepted_count: 0,
    dsa_query_raised_count: 0,
    query_reverted_count: 0,
    forwarded_to_checker_count: 0,
    returned_to_dsa_count: 0,
  });
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const [selectedBatch, setSelectedBatch] = useState<FinalizedCommission | null>(null);
  const [loadingBatchId, setLoadingBatchId] = useState<number | null>(null);

  // Maker Verification Checklist & Remarks state
  const [checklist, setChecklist] = useState<MakerVerificationChecklist>(createEmptyChecklist);
  const [makerRemarks, setMakerRemarks] = useState<string>("");
  const [confirmAction, setConfirmAction] = useState<
    "forward" | "return" | "forward-zero" | "resolve-query" | null
  >(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const loadBucket = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.getMakerBucketCommissions({
        per_page: 50,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        search: searchTerm.trim() || undefined,
      });
      setItems(res.data.items || []);
      if (res.data.counts) {
        setCounts(res.data.counts);
      }
    } catch (err: unknown) {
      toast({
        title: "Failed to Load Maker Bucket",
        description: err instanceof Error ? err.message : "Could not load commission Maker bucket cases.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchTerm, toast]);

  useEffect(() => {
    loadBucket();
  }, [loadBucket]);

  const syncReviewFormState = (commission: FinalizedCommission) => {
    if (
      (commission.status === "DSA_APPROVED" ||
        commission.status === "DSA_ZERO_PAYOUT_ACCEPTED" ||
        commission.status === "DSA_QUERY_RAISED") &&
      commission.maker_bucket_status === "PENDING_REVIEW"
    ) {
      setChecklist(createEmptyChecklist());
      setMakerRemarks("");
    } else {
      setChecklist(
        commission.maker_verification_checklist
          ? { ...createEmptyChecklist(), ...commission.maker_verification_checklist }
          : createEmptyChecklist(),
      );
      setMakerRemarks(commission.maker_remarks || "");
    }
    setConfirmAction(null);
  };

  const openDetails = async (id: number) => {
    if (loadingBatchId !== null) return;
    setLoadingBatchId(id);
    try {
      const res = await financeApi.getCommissionDetails(id);
      setSelectedBatch(res.data);
      syncReviewFormState(res.data);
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
        title: "Invoice File Download Failed",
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
  const isActionableInvoiceReview = Boolean(
    selectedBatch &&
      selectedBatch.can_maker_act &&
      selectedBatch.status === "DSA_APPROVED" &&
      selectedBatch.maker_bucket_status === "PENDING_REVIEW" &&
      Number(selectedBatch.net_payable_amount ?? 0) > 0 &&
      latestInvoice?.id,
  );
  const completedChecklistCount = CHECKLIST_ITEMS.filter((item) => checklist[item.key]).length;
  const isChecklistComplete = completedChecklistCount === CHECKLIST_ITEMS.length;
  const trimmedRemarks = makerRemarks.trim();
  const canForwardToChecker = Boolean(
    isActionableInvoiceReview &&
      isChecklistComplete &&
      trimmedRemarks.length > 0 &&
      !selectedBatch?.has_incomplete_invoice_metadata &&
      selectedBatch?.latest_submission_event_id,
  );
  const canReturnToDsa = Boolean(
    isActionableInvoiceReview &&
      trimmedRemarks.length > 0 &&
      selectedBatch?.latest_submission_event_id,
  );

  const hasValidNonPositivePayout =
    selectedBatch !== null &&
    selectedBatch.net_payable_amount !== null &&
    selectedBatch.net_payable_amount !== "" &&
    Number.isFinite(Number(selectedBatch.net_payable_amount)) &&
    Number(selectedBatch.net_payable_amount) <= 0;

  const isZeroCommissionAcceptanceCase = Boolean(
    selectedBatch &&
      selectedBatch.dsa_action === "ACKNOWLEDGED_ZERO_COMMISSION" &&
      hasValidNonPositivePayout &&
      (selectedBatch.status === "DSA_ZERO_PAYOUT_ACCEPTED" || selectedBatch.status === "MAKER_REVIEWED"),
  );

  const isActionableZeroCommissionReview = Boolean(
    selectedBatch &&
      selectedBatch.can_maker_act &&
      selectedBatch.status === "DSA_ZERO_PAYOUT_ACCEPTED" &&
      selectedBatch.maker_bucket_status === "PENDING_REVIEW" &&
      selectedBatch.dsa_action === "ACKNOWLEDGED_ZERO_COMMISSION" &&
      hasValidNonPositivePayout &&
      !latestInvoice?.id &&
      Boolean(selectedBatch.latest_acceptance_event_id),
  );

  const canForwardZeroToChecker = Boolean(
    isActionableZeroCommissionReview && trimmedRemarks.length > 0 && trimmedRemarks.length <= 2000,
  );

  const isDsaQueryCase = Boolean(
    selectedBatch &&
      (selectedBatch.status === "DSA_QUERY_RAISED" ||
        selectedBatch.maker_bucket_status === "QUERY_REVERTED" ||
        (selectedBatch.status === "PENDING_DSA_REVIEW" && selectedBatch.dsa_action === "QUERY_RAISED")),
  );

  const isActionableQueryReview = Boolean(
    selectedBatch &&
      selectedBatch.can_maker_act &&
      selectedBatch.status === "DSA_QUERY_RAISED" &&
      selectedBatch.maker_bucket_status === "PENDING_REVIEW" &&
      selectedBatch.dsa_action === "QUERY_RAISED" &&
      selectedBatch.latest_query_event_id,
  );

  const canResolveQuery = Boolean(
    isActionableQueryReview && trimmedRemarks.length > 0 && trimmedRemarks.length <= 2000,
  );

  const handleConfirmMakerAction = async () => {
    if (!selectedBatch || !confirmAction || submittingAction) return;

    if (!trimmedRemarks) {
      toast({
        title: "Maker Remarks Required",
        description: "Please enter verification remarks before proceeding.",
        variant: "error",
      });
      return;
    }

    if (confirmAction === "forward-zero") {
      if (!selectedBatch.latest_acceptance_event_id) {
        toast({
          title: "Missing Acceptance Context",
          description: "Please refresh the commission case before submitting your decision.",
          variant: "error",
        });
        return;
      }

      setSubmittingAction(true);
      try {
        const res = await financeApi.makerForwardZeroToChecker(selectedBatch.id, {
          remarks: trimmedRemarks,
          expected_acceptance_event_id: selectedBatch.latest_acceptance_event_id,
          expected_checker_return_event_id:
            selectedBatch.checker_bucket_status === "RETURNED_TO_MAKER"
              ? selectedBatch.latest_checker_return_event_id ?? null
              : null,
        });
        toast({
          title: "Forwarded to Checker",
          description:
            res.message || `Zero commission batch #${selectedBatch.id} verified and forwarded to Checker.`,
          variant: "success",
        });
        setSelectedBatch(res.data);
        syncReviewFormState(res.data);
        setConfirmAction(null);
        await loadBucket();
      } catch (err: unknown) {
        toast({
          title: "Forwarding Failed",
          description: err instanceof Error ? err.message : "Could not forward zero commission record.",
          variant: "error",
        });
      } finally {
        setSubmittingAction(false);
      }
      return;
    }

    if (confirmAction === "resolve-query") {
      if (!selectedBatch.latest_query_event_id) {
        toast({
          title: "Missing Query Context",
          description: "Please refresh the commission case before submitting your reply.",
          variant: "error",
        });
        return;
      }

      setSubmittingAction(true);
      try {
        const res = await financeApi.makerResolveQuery(selectedBatch.id, {
          remarks: trimmedRemarks,
          expected_query_event_id: selectedBatch.latest_query_event_id,
        });
        const notifySent = res.data.notification_sent;
        toast({
          title: notifySent ? "Query Reverted & DSA Emailed" : "Query Reverted to DSA",
          description: notifySent
            ? `Batch #${selectedBatch.id} has been reverted to DSA review and notification email was sent.`
            : `Batch #${selectedBatch.id} was reverted to DSA review, but email delivery failed (${res.data.notification_error || "mail error"}).`,
          variant: notifySent ? "success" : "warning",
        });
        setSelectedBatch(res.data.commission);
        syncReviewFormState(res.data.commission);
        setConfirmAction(null);
        await loadBucket();
      } catch (err: unknown) {
        toast({
          title: "Query Revert Failed",
          description: err instanceof Error ? err.message : "Could not revert DSA query.",
          variant: "error",
        });
      } finally {
        setSubmittingAction(false);
      }
      return;
    }

    const inv = selectedBatch.invoices?.[0];
    if (!inv?.id || !selectedBatch.latest_submission_event_id) {
      toast({
        title: "Missing Review Context",
        description: "Please refresh the commission case before submitting your decision.",
        variant: "error",
      });
      return;
    }

    setSubmittingAction(true);
    try {
      const payload = {
        verification_checklist: checklist,
        remarks: trimmedRemarks,
        expected_invoice_id: inv.id,
        expected_submitted_at: inv.submitted_at ? String(inv.submitted_at) : null,
        expected_submission_event_id: selectedBatch.latest_submission_event_id,
        expected_checker_return_event_id:
          selectedBatch.checker_bucket_status === "RETURNED_TO_MAKER"
            ? selectedBatch.latest_checker_return_event_id ?? null
            : null,
      };

      if (confirmAction === "forward") {
        const res = await financeApi.makerForwardToChecker(selectedBatch.id, payload);
        toast({
          title: "Forwarded to Checker",
          description: res.message || `Commission batch #${selectedBatch.id} verified and forwarded to Checker.`,
          variant: "success",
        });
        setSelectedBatch(res.data);
        syncReviewFormState(res.data);
      } else {
        const res = await financeApi.makerReturnToDsa(selectedBatch.id, payload);
        toast({
          title: "Returned to DSA",
          description: res.message || `Commission batch #${selectedBatch.id} returned to DSA for correction.`,
          variant: res.data.notification_sent ? "success" : "info",
        });
        setSelectedBatch(res.data.commission);
        syncReviewFormState(res.data.commission);
      }

      setConfirmAction(null);
      await loadBucket();
    } catch (err: unknown) {
      toast({
        title: confirmAction === "forward" ? "Forwarding Failed" : "Return Action Failed",
        description: err instanceof Error ? err.message : "Could not complete Maker review action.",
        variant: "error",
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  if (selectedBatch) {
    return (
      <div className="space-y-6">
        {/* Single-Page Maker Review Header */}
        <div className="space-y-3 border-b border-slate-200 pb-4">
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submittingAction}
              onClick={() => setSelectedBatch(null)}
            >
              <ArrowLeft className="h-4 w-4" /> Back to Maker Bucket
            </Button>
            {selectedBatch.report_path && (
              <Button size="sm" variant="outline" onClick={() => handleDownloadReport(selectedBatch)}>
                <Download className="h-3.5 w-3.5" /> Download XLSX
              </Button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Maker Review — Batch #{selectedBatch.id}
              </h2>
              <p className="text-sm text-slate-500 mt-0.5 whitespace-nowrap">
                {selectedBatch.dsa_code || "—"} &middot;{" "}
                {selectedBatch.period?.period_name || `Period #${selectedBatch.commission_period_id}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedBatch.status === "MAKER_REVIEWED" &&
                selectedBatch.dsa_action === "ACKNOWLEDGED_ZERO_COMMISSION" && (
                  <Badge tone="slate">Zero Payout</Badge>
                )}
              <BucketStatusBadge status={selectedBatch.status} />
              {selectedBatch.maker_bucket_status &&
                selectedBatch.status !== "RETURNED_TO_DSA" &&
                selectedBatch.status !== "MAKER_REVIEWED" && (
                  <MakerReviewStatusBadge bucketStatus={selectedBatch.maker_bucket_status} />
                )}
            </div>
          </div>
        </div>

        {/* Full-Width Row-Wise Sections */}
        <div className="space-y-6">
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

          {/* 2. Uploaded DSA Invoice Details */}
          {selectedBatch.invoices && selectedBatch.invoices.length > 0 && (
            <Card>
              <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-900">Uploaded DSA Invoice Details</span>
                {selectedBatch.invoices[0] &&
                  Boolean(selectedBatch.invoices[0].has_invoice_file || selectedBatch.invoices[0].invoice_file_path) && (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleViewInvoiceFile(selectedBatch.invoices![0])}
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> View Invoice
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadInvoiceFile(selectedBatch.invoices![0])}
                      >
                        <Download className="h-3.5 w-3.5" /> Download
                      </Button>
                    </div>
                  )}
              </CardHeader>
              <CardContent className="p-0 text-xs sm:text-[13px]">
                {selectedBatch.has_incomplete_invoice_metadata && (
                  <div className="m-5 mb-0 p-3 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Incomplete Invoice Metadata:</span> Missing invoice number,
                      date, or submission timestamp. Return to DSA before forwarding.
                    </div>
                  </div>
                )}
                {selectedBatch.invoices.map((inv) => (
                  <div key={inv.id} className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100">
                    <div className="divide-y divide-slate-100 px-5">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">DSA Invoice No.</span>
                        <span className="font-semibold text-slate-900">{inv.dsa_invoice_no || "Missing"}</span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">DSA Invoice Date</span>
                        <span className="font-medium text-slate-900">
                          {inv.invoice_date ? formatDate(inv.invoice_date) : "Missing"}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">System Reference</span>
                        <span className="font-mono font-medium text-slate-900">{inv.invoice_no}</span>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100 px-5 border-t border-slate-100 md:border-t-0">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">File Name</span>
                        <span className="font-medium text-slate-900 truncate max-w-[240px]">
                          {inv.invoice_file_name || "—"}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Submitted By</span>
                        <span className="font-medium text-slate-900">{inv.submitted_by_user?.name || "—"}</span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Submitted At</span>
                        <span className="font-medium text-slate-900">
                          {inv.submitted_at ? formatDate(inv.submitted_at) : "Missing"}
                        </span>
                      </div>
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
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Eligible Loan Accounts</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {selectedBatch.items_count ?? selectedBatch.items?.length ?? 0}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Total Disbursed Amount</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.total_disbursed_amount)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Base Commission Amount</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {formatInr(selectedBatch.total_commission_amount)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">GST Applicability &amp; Mechanism</span>
                  <span className="font-medium text-slate-900">
                    {selectedBatch.gst_applicable ? `Applicable (${formatGstTag(selectedBatch.gst_charge_type)})` : "Not Applicable"}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">CGST ({Number(selectedBatch.cgst_rate ?? 0)}%)</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.cgst_amount ?? 0)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">SGST ({Number(selectedBatch.sgst_rate ?? 0)}%)</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.sgst_amount ?? 0)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">IGST ({Number(selectedBatch.igst_rate ?? 0)}%)</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.igst_amount ?? 0)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Total GST Amount</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.total_gst_amount ?? 0)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Reverse Charge GST Liability</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.reverse_charge_gst_amount ?? 0)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">GST Adjustment to Payout</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatInr(selectedBatch.gst_adjustment_amount ?? 0)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-slate-600">
                    TDS Deducted
                    {selectedBatch.items?.[0]?.tds_rate !== undefined
                      ? ` (${Number(selectedBatch.items[0].tds_rate).toFixed(2)}%)`
                      : ""}
                  </span>
                  <span className="font-medium text-rose-600 tabular-nums">
                    {`-${formatInr(selectedBatch.total_tds_amount)}`}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-t border-slate-200">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">Net Payable Amount</span>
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
                    {!selectedBatch.items || selectedBatch.items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 px-5 text-center text-slate-400">
                          No commission line items available.
                        </td>
                      </tr>
                    ) : (
                      selectedBatch.items.map((it) => (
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
                            {`-${formatInr(it.tds_amount)}`}
                          </td>
                          <td className="py-3 px-5 text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums align-middle">
                            {formatInr(it.net_commission)}
                          </td>
                        </tr>
                      ))
                    )}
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
                {selectedBatch.checker_bucket_status === "RETURNED_TO_MAKER" && (
                  <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 text-xs sm:text-[13px] space-y-1">
                    <div className="font-semibold text-amber-900 flex flex-wrap items-center justify-between gap-2">
                      <span>Returned by Bank Checker — Re-review Required</span>
                      {selectedBatch.checker_reviewed_at && (
                        <span className="text-[11px] font-medium text-amber-800">
                          Returned on {formatDate(selectedBatch.checker_reviewed_at)}
                          {selectedBatch.checker_reviewed_user?.name
                            ? ` by ${selectedBatch.checker_reviewed_user.name}`
                            : ""}
                        </span>
                      )}
                    </div>
                    <div className="text-amber-950 whitespace-pre-wrap">
                      Checker Remarks: {selectedBatch.checker_remarks || "—"}
                    </div>
                  </div>
                )}

                {selectedBatch.dsa_remarks && (
                  <div className="px-5 py-3.5 bg-slate-50/60 border-b border-slate-100 text-xs sm:text-[13px] flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
                    <span className="text-slate-500 font-medium shrink-0">
                      DSA {selectedBatch.dsa_action === "QUERY_RAISED" ? "Query Remarks:" : "Remarks:"}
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

          {/* 6. Maker Verification Checklist & Decision (Full Width at Bottom) */}
          {Number(selectedBatch.net_payable_amount ?? 0) > 0 &&
            (selectedBatch.status === "DSA_APPROVED" ||
              selectedBatch.status === "MAKER_REVIEWED" ||
              selectedBatch.status === "RETURNED_TO_DSA") && (
              <Card>
                <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-row items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-900">Maker Verification Checklist</span>
                  <Badge tone={isChecklistComplete ? "green" : "amber"}>
                    {completedChecklistCount} / {CHECKLIST_ITEMS.length} Verified
                  </Badge>
                </CardHeader>
                <CardContent className="p-5 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {CHECKLIST_ITEMS.map((item, idx) => (
                      <label
                        key={item.key}
                        className={`flex items-start gap-2.5 rounded-md border p-3 text-xs sm:text-[13px] ${
                          isActionableInvoiceReview
                            ? "cursor-pointer bg-white border-slate-200 hover:border-blue-300"
                            : "bg-slate-50 border-slate-200 text-slate-600"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checklist[item.key]}
                          disabled={!isActionableInvoiceReview || submittingAction}
                          onChange={(e) =>
                            setChecklist((prev) => ({ ...prev, [item.key]: e.target.checked }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="leading-relaxed text-slate-800">
                          <span className="font-semibold mr-1">{idx + 1}.</span>
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>

                  {isActionableInvoiceReview ? (
                    <div className="space-y-4 pt-4 border-t border-slate-200">
                      <Field>
                        <Label className="text-xs font-semibold text-slate-700">Maker Review Remarks *</Label>
                        <Textarea
                          rows={3}
                          maxLength={2000}
                          placeholder="Enter verification or return remarks..."
                          value={makerRemarks}
                          onChange={(e) => setMakerRemarks(e.target.value)}
                          disabled={submittingAction}
                        />
                      </Field>

                      <div className="flex flex-wrap items-center justify-end gap-2.5">
                        <Button
                          type="button"
                          variant="danger"
                          disabled={!canReturnToDsa || submittingAction}
                          onClick={() => setConfirmAction("return")}
                        >
                          <RotateCcw className="h-4 w-4" /> Return to DSA
                        </Button>
                        <Button
                          type="button"
                          disabled={!canForwardToChecker || submittingAction}
                          onClick={() => setConfirmAction("forward")}
                        >
                          <Send className="h-4 w-4" /> Verify &amp; Forward to Checker
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 text-xs sm:text-[13px]">
                      <div className="divide-y divide-slate-100 px-4">
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <span className="text-slate-500">Reviewed By</span>
                          <span className="font-semibold text-slate-900">
                            {selectedBatch.maker_reviewed_user?.name || "—"}
                          </span>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <span className="text-slate-500">Reviewed At</span>
                          <span className="font-medium text-slate-900">
                            {selectedBatch.maker_reviewed_at ? formatDate(selectedBatch.maker_reviewed_at) : "—"}
                          </span>
                        </div>
                      </div>
                      <div className="divide-y divide-slate-100 px-4 border-t border-slate-100 md:border-t-0">
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <span className="text-slate-500">Maker Review Remarks</span>
                          <span className="font-medium text-slate-900 text-right whitespace-pre-wrap">
                            {selectedBatch.maker_remarks || "—"}
                          </span>
                        </div>
                        {selectedBatch.return_notification_status && (
                          <div className="py-2.5 flex items-center justify-between gap-4">
                            <span className="text-slate-500">Return Notification</span>
                            <span className="font-semibold text-slate-900">
                              {selectedBatch.return_notification_status}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          {/* 6b. Zero Commission Maker Review (Remarks Only, Forward Only — No Checklist) */}
          {isZeroCommissionAcceptanceCase && (
            <Card>
              <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-row items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-900">Zero Commission Maker Review</span>
                <Badge tone="blue">Zero Payout Acceptance</Badge>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {selectedBatch.status === "DSA_ZERO_PAYOUT_ACCEPTED" && latestInvoice && (
                  <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      An unexpected invoice record is associated with this zero-commission batch. Forwarding is
                      blocked until the discrepancy is reconciled.
                    </div>
                  </div>
                )}

                {isActionableZeroCommissionReview ? (
                  <div className="space-y-4">
                    <Field>
                      <Label className="text-xs font-semibold text-slate-700">Maker Review Remarks *</Label>
                      <Textarea
                        rows={3}
                        maxLength={2000}
                        placeholder="Enter verification remarks for forwarding this zero commission acceptance to Checker..."
                        value={makerRemarks}
                        onChange={(e) => setMakerRemarks(e.target.value)}
                        disabled={submittingAction}
                      />
                    </Field>

                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      <Button
                        type="button"
                        disabled={!canForwardZeroToChecker || submittingAction}
                        onClick={() => setConfirmAction("forward-zero")}
                      >
                        <Send className="h-4 w-4" /> Forward to Checker
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 text-xs sm:text-[13px]">
                    <div className="divide-y divide-slate-100 px-4">
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Reviewed By</span>
                        <span className="font-semibold text-slate-900">
                          {selectedBatch.maker_reviewed_user?.name || "—"}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Reviewed At</span>
                        <span className="font-medium text-slate-900">
                          {selectedBatch.maker_reviewed_at ? formatDate(selectedBatch.maker_reviewed_at) : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100 px-4 border-t border-slate-100 md:border-t-0">
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <span className="text-slate-500">Maker Review Remarks</span>
                        <span className="font-medium text-slate-900 text-right whitespace-pre-wrap">
                          {selectedBatch.maker_remarks || "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {/* 6c. DSA Query Review & Resolution (No Checklist, Reply & Revert Only) */}
          {isDsaQueryCase && (
            <Card>
              <CardHeader className="py-3.5 px-5 border-b border-slate-100 flex flex-row items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-900">DSA Query Review &amp; Resolution</span>
                <Badge tone={selectedBatch.status === "DSA_QUERY_RAISED" ? "rose" : "blue"}>
                  {selectedBatch.status === "DSA_QUERY_RAISED"
                    ? "Pending Maker Response"
                    : "Query Reverted — Awaiting DSA"}
                </Badge>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:text-[13px] space-y-1.5">
                  <div className="font-semibold text-slate-700 uppercase text-[11px] tracking-wide">
                    Original DSA Query
                  </div>
                  <div className="text-slate-900 whitespace-pre-wrap leading-relaxed">
                    {selectedBatch.dsa_remarks || "—"}
                  </div>
                  {selectedBatch.dsa_action_at && (
                    <div className="text-[11px] text-slate-500 pt-1">
                      Raised on {formatDate(selectedBatch.dsa_action_at)}
                    </div>
                  )}
                </div>

                {isActionableQueryReview ? (
                  <div className="space-y-4">
                    <Field>
                      <Label className="text-xs font-semibold text-slate-700">
                        Maker Resolution Remarks *
                      </Label>
                      <Textarea
                        rows={4}
                        maxLength={2000}
                        placeholder="Enter your clarification/response for the DSA (e.g., missed CBS disbursements will be considered in next month once marked disbursed)..."
                        value={makerRemarks}
                        onChange={(e) => setMakerRemarks(e.target.value)}
                        disabled={submittingAction}
                      />
                      <div className="text-[11px] text-slate-500 text-right mt-1">
                        {makerRemarks.trim().length} / 2000
                      </div>
                    </Field>

                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      <Button
                        type="button"
                        disabled={!canResolveQuery || submittingAction}
                        onClick={() => setConfirmAction("resolve-query")}
                      >
                        <RotateCcw className="h-4 w-4" /> Reply &amp; Revert to DSA
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x md:divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 text-xs sm:text-[13px]">
                      <div className="divide-y divide-slate-100 px-4">
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <span className="text-slate-500">Replied By</span>
                          <span className="font-semibold text-slate-900">
                            {selectedBatch.maker_reviewed_user?.name || "—"}
                          </span>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <span className="text-slate-500">Replied At</span>
                          <span className="font-medium text-slate-900">
                            {selectedBatch.maker_reviewed_at ? formatDate(selectedBatch.maker_reviewed_at) : "—"}
                          </span>
                        </div>
                        {selectedBatch.return_notification_status && (
                          <div className="py-2.5 flex items-center justify-between gap-4">
                            <span className="text-slate-500">Email Notification</span>
                            <Badge
                              tone={
                                selectedBatch.return_notification_status === "SENT"
                                  ? "green"
                                  : selectedBatch.return_notification_status === "FAILED"
                                    ? "rose"
                                    : "amber"
                              }
                            >
                              {selectedBatch.return_notification_status}
                            </Badge>
                          </div>
                        )}
                      </div>
                      <div className="divide-y divide-slate-100 px-4 border-t border-slate-100 md:border-t-0">
                        <div className="py-2.5 flex flex-col gap-1">
                          <span className="text-slate-500">Maker Resolution Remarks</span>
                          <span className="font-medium text-slate-900 whitespace-pre-wrap">
                            {selectedBatch.maker_remarks || "—"}
                          </span>
                        </div>
                        {selectedBatch.return_notification_status === "FAILED" &&
                          selectedBatch.return_notification_error && (
                            <div className="py-2.5 text-xs text-rose-700">
                              Notification Error: {selectedBatch.return_notification_error}
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Maker Confirmation Dialog */}
        <Modal
          open={Boolean(confirmAction)}
          onClose={() => !submittingAction && setConfirmAction(null)}
          title={
            confirmAction === "forward-zero"
              ? `Forward Zero Commission to Checker — Batch #${selectedBatch.id}`
              : confirmAction === "forward"
                ? `Verify & Forward to Checker — Batch #${selectedBatch.id}`
                : confirmAction === "resolve-query"
                  ? `Reply & Revert Query to DSA — Batch #${selectedBatch.id}`
                  : `Return Invoice to DSA — Batch #${selectedBatch.id}`
          }
        >
          <div className="space-y-4 text-sm text-slate-700">
            <p className="leading-relaxed">
              {confirmAction === "forward-zero"
                ? "Are you sure you want to forward this zero commission acceptance record to the Checker for closure? No invoice or payment will be generated."
                : confirmAction === "forward"
                  ? "Are you sure you want to forward this verified DSA commission invoice to the Checker for approval? Please ensure that all invoice details, financial amounts and verification requirements have been reviewed."
                  : confirmAction === "resolve-query"
                    ? "Are you sure you want to send this response and revert the commission batch to the DSA for approval? An email notification will be sent to the DSA, and the batch will remain in the Maker Bucket awaiting DSA approval."
                    : "Are you sure you want to return this commission invoice to the DSA for correction? The DSA will be notified and will be required to submit the corrected invoice."}
            </p>

            <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-800">Maker Remarks</div>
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
                onClick={handleConfirmMakerAction}
                disabled={submittingAction}
              >
                {confirmAction === "forward" || confirmAction === "forward-zero" ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    {submittingAction ? "Forwarding..." : "Confirm & Forward"}
                  </>
                ) : confirmAction === "resolve-query" ? (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    {submittingAction ? "Reverting..." : "Confirm Reply & Revert"}
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    {submittingAction ? "Returning..." : "Confirm Return"}
                  </>
                )}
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
        <h2 className="text-lg font-semibold text-slate-900">Commission Payout Maker Bucket</h2>
        <Button onClick={loadBucket} variant="outline" size="sm" disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Total Pending Review</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{counts.total_pending}</p>
            </div>
            <Badge tone="blue">Pending</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">DSA Approved</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{counts.dsa_approved_count}</p>
            </div>
            <Badge tone="green">Approved</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Zero Payout</p>
              <p className="text-2xl font-bold text-blue-700 mt-1">{counts.dsa_zero_payout_accepted_count ?? 0}</p>
            </div>
            <Badge tone="blue">Zero</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Queries Raised</p>
              <p className="text-2xl font-bold text-rose-700 mt-1">{counts.dsa_query_raised_count}</p>
            </div>
            <Badge tone="rose">Queries</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Query Reverted — Awaiting DSA</p>
              <p className="text-2xl font-bold text-sky-700 mt-1">{counts.query_reverted_count ?? 0}</p>
            </div>
            <Badge tone="blue">Query Reverted</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Forwarded to Checker</p>
              <p className="text-2xl font-bold text-indigo-700 mt-1">{counts.forwarded_to_checker_count ?? 0}</p>
            </div>
            <Badge tone="blue">Forwarded</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Returned to DSA</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">{counts.returned_to_dsa_count ?? 0}</p>
            </div>
            <Badge tone="amber">Returned</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
          <div className="w-full sm:w-64">
            <Label className="text-xs font-semibold text-slate-600 mb-1.5 block">Case Status</Label>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Maker Bucket Cases</option>
              <option value="PENDING_REVIEW">Pending Maker Review</option>
              <option value="DSA_APPROVED">DSA Approved</option>
              <option value="FORWARDED_TO_CHECKER">Forwarded to Checker</option>
              <option value="RETURNED_TO_DSA">Returned to DSA</option>
              <option value="DSA_ZERO_PAYOUT_ACCEPTED">Zero Payout Accepted</option>
              <option value="DSA_QUERY_RAISED">DSA Query Raised</option>
              <option value="QUERY_REVERTED">Query Reverted — Awaiting DSA</option>
            </Select>
          </div>
          <div className="flex-1">
            <Label className="text-xs font-semibold text-slate-600 mb-1.5 block">Search</Label>
            <Input
              placeholder="DSA code, invoice number, state, or sub-region..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3.5 px-4 font-semibold text-slate-800">
          Maker Review Queue ({items.length})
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
                  <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No commission cases found in Maker bucket.
                    </td>
                  </tr>
                ) : (
                  items.map((c) => {
                    const inv = c.invoices?.[0];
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
                          <div className="font-medium text-slate-800">{c.sub_region_code || "—"}</div>
                          <div className="text-slate-500 mt-0.5">{c.state || c.branch_id}</div>
                        </td>
                        <td className="py-3.5 px-3 text-xs whitespace-nowrap align-middle">
                          {inv ? (
                            <>
                              <div className="font-semibold text-slate-800">
                                {inv.dsa_invoice_no ? inv.dsa_invoice_no : "Pending"}
                              </div>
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
                        <td className="py-3.5 px-3 text-center whitespace-nowrap align-middle space-y-1">
                          <div>
                            <BucketStatusBadge status={c.status} />
                          </div>
                          {c.status === "MAKER_REVIEWED" &&
                            c.dsa_action === "ACKNOWLEDGED_ZERO_COMMISSION" && (
                              <div>
                                <Badge tone="slate">Zero Payout</Badge>
                              </div>
                            )}
                          {c.checker_bucket_status === "RETURNED_TO_MAKER" &&
                            c.maker_bucket_status === "PENDING_REVIEW" && (
                              <div>
                                <Badge tone="amber">Returned by Checker</Badge>
                              </div>
                            )}
                          {c.maker_bucket_status &&
                            c.status !== "RETURNED_TO_DSA" &&
                            c.status !== "MAKER_REVIEWED" &&
                            c.status !== "CHECKER_APPROVED" &&
                            c.status !== "COMPLETED_ZERO_PAYOUT" && (
                              <div>
                                <MakerReviewStatusBadge bucketStatus={c.maker_bucket_status} />
                              </div>
                            )}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap align-middle">
                          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                            {(() => {
                              const isPendingReview = c.maker_bucket_status === "PENDING_REVIEW";
                              return (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={isPendingReview ? "primary" : "outline"}
                                  disabled={loadingBatchId === c.id}
                                  onClick={() => openDetails(c.id)}
                                >
                                  <Eye className="h-3.5 w-3.5" />{" "}
                                  {loadingBatchId === c.id ? "Opening..." : isPendingReview ? "Review" : "View"}
                                </Button>
                              );
                            })()}
                            {c.report_path && (
                              <Button size="sm" variant="outline" onClick={() => handleDownloadReport(c)}>
                                <Download className="h-3.5 w-3.5" /> XLSX
                              </Button>
                            )}
                            {(inv?.has_invoice_file || inv?.invoice_file_path) && inv && (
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
        </CardContent>
      </Card>
    </div>
  );
}
