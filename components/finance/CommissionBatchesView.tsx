"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  HelpCircle,
  RefreshCw,
  Send,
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
  Drawer,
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

function CommissionStatusBadge({ status }: { status: CommissionStatus | string }) {
  switch (status) {
    case "COMPUTED":
      return <Badge tone="slate">Computed</Badge>;
    case "PENDING_DSA_REVIEW":
      return <Badge tone="amber">Pending DSA Review</Badge>;
    case "DSA_APPROVED":
      return <Badge tone="green">DSA Approved</Badge>;
    case "DSA_ZERO_PAYOUT_ACCEPTED":
      return <Badge tone="blue">Zero Payout Accepted</Badge>;
    case "DSA_QUERY_RAISED":
      return <Badge tone="rose">Query Raised</Badge>;
    case "MAKER_REVIEWED":
      return <Badge tone="blue">Maker Reviewed</Badge>;
    case "COMPLETED_ZERO_PAYOUT":
      return <Badge tone="green">Closed (Zero Payout)</Badge>;
    case "CHECKER_APPROVED":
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
  const [generatingForId, setGeneratingForId] = useState<number | null>(null);

  // DSA Approve + Invoice Upload modal state
  const [approveTarget, setApproveTarget] = useState<FinalizedCommission | null>(null);
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [dsaInvoiceNo, setDsaInvoiceNo] = useState<string>("");
  const [invoiceDate, setInvoiceDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [approveRemarks, setApproveRemarks] = useState<string>("");
  const [submittingApprove, setSubmittingApprove] = useState(false);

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

  const handleGenerateInvoices = async (batch: FinalizedCommission) => {
    if (!confirm(`Generate individual DSA invoices for Commission Batch #${batch.id}?`)) return;
    setGeneratingForId(batch.id);
    try {
      const res = await financeApi.generateDsaInvoices({
        period_id: batch.commission_period_id,
        commission_id: batch.id,
      });
      toast({
        title: "Invoices Generated",
        description: `Generated ${res.data.count} DSA invoice(s).`,
        variant: "success",
      });
      onInvoicesGenerated?.();
    } catch (err: unknown) {
      toast({
        title: "Invoice Generation Failed",
        description: err instanceof Error ? err.message : "Invoice generation failed.",
        variant: "error",
      });
    } finally {
      setGeneratingForId(null);
    }
  };

  const openApproveModal = (batch: FinalizedCommission) => {
    setApproveTarget(batch);
    setInvoiceFile(null);
    setDsaInvoiceNo("");
    setInvoiceDate(new Date().toISOString().slice(0, 10));
    setApproveRemarks("");
  };

  const handleSubmitApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    if (!invoiceFile) {
      toast({
        title: "Invoice File Required",
        description: "Please upload your signed tax invoice (PDF/JPG/PNG) before approving.",
        variant: "error",
      });
      return;
    }

    setSubmittingApprove(true);
    try {
      const fd = new FormData();
      fd.append("invoice_file", invoiceFile);
      if (dsaInvoiceNo.trim()) fd.append("dsa_invoice_no", dsaInvoiceNo.trim());
      if (invoiceDate) fd.append("invoice_date", invoiceDate);
      if (approveRemarks.trim()) fd.append("remarks", approveRemarks.trim());

      const res = await financeApi.dsaApproveCommission(approveTarget.id, fd);
      toast({
        title: "Report Approved & Invoice Submitted",
        description:
          res.message ||
          `Invoice ${res.data.invoice.invoice_no} submitted and case routed to Bank Maker bucket.`,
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

  const hasPositivePayout = (batch: FinalizedCommission) => Number(batch.net_payable_amount ?? 0) > 0;

  const pendingReviewCount = commissions.filter(
    (c) => c.status === "COMPUTED" || c.status === "PENDING_DSA_REVIEW",
  ).length;
  const approvedCount = commissions.filter(
    (c) => c.status === "DSA_APPROVED" || c.status === "DSA_ZERO_PAYOUT_ACCEPTED",
  ).length;
  const queryCount = commissions.filter((c) => c.status === "DSA_QUERY_RAISED").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {isDsaUser ? "Commission Calculation Reports & Review" : "Finalized Commission Batches"}
          </h2>
          <p className="text-sm text-slate-500">
            {isDsaUser
              ? "Review monthly XLSX statements, upload your signed tax invoice to approve, or raise a query for Bank Maker review."
              : "Monthly calculated commission snapshots, DSA review status, and Maker bucket routing."}
          </p>
        </div>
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
              <option value="DSA_ZERO_PAYOUT_ACCEPTED">Zero Payout Accepted</option>
              <option value="DSA_QUERY_RAISED">Query Raised</option>
            </Select>
          </div>
          <div className="flex-1">
            <Label className="text-xs font-semibold text-slate-600 mb-1.5 block">Search (State / Sub-Region / DSA Code)</Label>
            <Input
              placeholder="Search by state, sub-region, or DSA code..."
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
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-700">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">Batch</th>
                  <th className="py-3 px-4 whitespace-nowrap">Period &amp; State</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Disbursed</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Gross Comm.</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">TDS</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">GST</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Net Payable</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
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
                    const uploadedInvoice = c.invoices?.find((inv) => Boolean(inv.invoice_file_path));
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                          <div className="font-mono font-bold text-slate-900">#{c.id}</div>
                          <div className="text-xs font-mono text-slate-400">{c.dsa_code || c.branch_id}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                          <div className="font-medium text-slate-900">{c.period?.period_name || `Period #${c.commission_period_id}`}</div>
                          <div className="text-xs text-slate-500">
                            {c.sub_region_code || "—"} &middot; {c.state || c.branch_id}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums align-middle">
                          {formatInr(c.total_disbursed_amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-emerald-600 whitespace-nowrap tabular-nums align-middle">
                          {formatInr(c.total_commission_amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-rose-600 whitespace-nowrap tabular-nums align-middle">
                          {`-${formatInr(c.total_tds_amount)}`}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums align-middle">
                          <div>{formatInr(c.total_gst_amount ?? 0)}</div>
                          {c.gst_charge_type && c.gst_charge_type !== "NOT_APPLICABLE" && (
                            <div className="text-[10px] text-slate-400">{c.gst_charge_type}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-blue-700 whitespace-nowrap tabular-nums align-middle">
                          {formatInr(c.net_payable_amount)}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap align-middle">
                          <CommissionStatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                            <Button size="sm" variant="ghost" onClick={() => openDetails(c.id)}>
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
                                <Button size="sm" variant="outline" onClick={() => openQueryModal(c)}>
                                  <HelpCircle className="h-3.5 w-3.5" /> Raise Query
                                </Button>
                              </>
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
                            {!isDsaUser && (c.status === "COMPUTED" || c.status === "PENDING_DSA_REVIEW") && (
                              <Button
                                size="sm"
                                disabled={generatingForId === c.id}
                                onClick={() => handleGenerateInvoices(c)}
                              >
                                <Send className="h-3.5 w-3.5" /> Generate Invoices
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

      {/* Batch Details Drawer */}
      <Drawer
        open={Boolean(selectedBatch) || detailLoading}
        onClose={() => setSelectedBatch(null)}
        title={`Commission Batch #${selectedBatch?.id || ""}`}
        description={
          selectedBatch
            ? `${selectedBatch.period?.period_name || ""} • Calculated ${formatDate(selectedBatch.calculated_at)}`
            : "Loading..."
        }
      >
        {selectedBatch && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CommissionStatusBadge status={selectedBatch.status} />
              {selectedBatch.maker_bucket_status && (
                <Badge tone="blue">Maker Bucket: {formatEventStatus(selectedBatch.maker_bucket_status)}</Badge>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">DSA Code</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 font-mono">{selectedBatch.dsa_code || "—"}</div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Sub-Region &amp; State</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {selectedBatch.sub_region_code || "—"} &middot; {selectedBatch.state || selectedBatch.branch_id}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Disbursed Total</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {formatInr(selectedBatch.total_disbursed_amount)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Gross Commission</div>
                  <div className="text-sm font-semibold text-emerald-700 mt-0.5 tabular-nums">
                    {formatInr(selectedBatch.total_commission_amount)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">TDS Deducted</div>
                  <div className="text-sm font-semibold text-rose-600 mt-0.5 tabular-nums">
                    {`-${formatInr(selectedBatch.total_tds_amount)}`}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    GST ({formatGstTag(selectedBatch.gst_charge_type)})
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {formatInr(selectedBatch.total_gst_amount ?? 0)}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Net Payable</span>
                <span className="text-base font-bold text-blue-700 tabular-nums">
                  {formatInr(selectedBatch.net_payable_amount)}
                </span>
              </div>
            </div>

            {selectedBatch.dsa_remarks && (
              <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs">
                <div className="font-semibold text-slate-800 mb-1">
                  DSA {selectedBatch.dsa_action === "QUERY_RAISED" ? "Query Remarks" : "Approval Remarks"}
                </div>
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{selectedBatch.dsa_remarks}</p>
              </div>
            )}

            {selectedBatch.invoices && selectedBatch.invoices.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900">Linked Invoice(s)</h4>
                {selectedBatch.invoices.map((inv) => (
                  <div key={inv.id} className="p-3 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {inv.invoice_no} {inv.dsa_invoice_no ? `(Ref: ${inv.dsa_invoice_no})` : ""}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Date: {formatDate(inv.invoice_date)} &middot; Net: {formatInr(inv.net_payable_amount)} &middot; Status: {inv.status}
                      </div>
                    </div>
                    {inv.invoice_file_path && (
                      <Button size="sm" variant="outline" onClick={() => handleDownloadInvoiceFile(inv)}>
                        <Download className="h-3.5 w-3.5" /> File
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <h4 className="font-semibold text-slate-900">Commission Line Items ({selectedBatch.items?.length || 0})</h4>
              <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-80">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold uppercase text-slate-700 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3 whitespace-nowrap">DSA</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Customer / A/C</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Disbursed</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Commission</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">TDS</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {selectedBatch.items?.map((it) => (
                      <tr key={it.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3 font-mono text-xs whitespace-nowrap align-middle">{it.dsa_code}</td>
                        <td className="py-2.5 px-3 align-middle">
                          <div className="font-medium text-slate-900 whitespace-nowrap">
                            {it.customer_name || it.lead?.CustName || "Customer"}
                          </div>
                          {it.loan_account_no && (
                            <div className="font-mono text-[11px] text-slate-400 whitespace-nowrap">{it.loan_account_no}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-medium whitespace-nowrap tabular-nums align-middle">
                          {formatInr(it.disbursed_amount)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-700 whitespace-nowrap tabular-nums align-middle">
                          {formatInr(it.gross_commission)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-600 whitespace-nowrap tabular-nums align-middle">
                          <div>{`-${formatInr(it.tds_amount)}`}</div>
                          {it.tds_rate !== undefined && (
                            <div className="text-[10px] text-slate-400">{Number(it.tds_rate).toFixed(2)}%</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums align-middle">
                          {formatInr(it.net_commission)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedBatch.workflow_events && selectedBatch.workflow_events.length > 0 && (
              <div className="space-y-2 pt-1">
                <h4 className="font-semibold text-slate-900">Workflow Audit History</h4>
                <div className="space-y-2.5 border-l-2 border-slate-200 pl-3.5">
                  {selectedBatch.workflow_events.map((ev) => (
                    <div key={ev.id} className="text-xs rounded-md bg-slate-50/70 border border-slate-200 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-semibold text-slate-800">{formatEventStatus(ev.action)}</span>
                        <Badge tone="slate">{formatEventStatus(ev.to_status)}</Badge>
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {formatDate(ev.created_at)} {ev.actor?.name ? `by ${ev.actor.name}` : ""}
                      </div>
                      {ev.remarks && <div className="text-slate-700 mt-1">{ev.remarks}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* DSA Approve & Upload Invoice Modal */}
      <Modal
        open={Boolean(approveTarget)}
        onClose={() => !submittingApprove && setApproveTarget(null)}
        title={`Approve & Upload Invoice — Batch #${approveTarget?.id || ""}`}
        description="Confirm the calculated commission amounts, attach your signed tax invoice, and route to the Bank Maker bucket."
      >
        {approveTarget && (
          <form onSubmit={handleSubmitApprove} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500 font-medium">Gross Comm.</div>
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
                <Label className="text-xs">Your Invoice Number (Optional)</Label>
                <Input
                  placeholder="e.g. DSA/2026-27/001"
                  value={dsaInvoiceNo}
                  onChange={(e) => setDsaInvoiceNo(e.target.value)}
                />
              </Field>
              <Field>
                <Label className="text-xs">Invoice Date</Label>
                <Input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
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

      {/* DSA Raise Query Modal */}
      <Modal
        open={Boolean(queryTarget)}
        onClose={() => !submittingQuery && setQueryTarget(null)}
        title={`Raise Query — Batch #${queryTarget?.id || ""}`}
        description="Describe any discrepancy in disbursement, commission rate, TDS, or GST. This case will be placed in the Bank Maker bucket."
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
        description="Net payable commission for this statement is ₹0.00. No invoice upload is required; confirming routes this batch to Bank Maker & Checker for closure comments."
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
