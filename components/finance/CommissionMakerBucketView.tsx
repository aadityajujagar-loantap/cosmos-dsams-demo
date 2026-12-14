"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Eye, FileText, RefreshCw, ShieldCheck } from "lucide-react";
import { financeApi } from "@/apis/finance";
import type { CommissionStatus, DsaInvoice, FinalizedCommission, MakerBucketResponse } from "@/types/finance";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Drawer,
  Input,
  Label,
  Select,
  StatusBadge,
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

function BucketStatusBadge({ status }: { status: CommissionStatus | string }) {
  switch (status) {
    case "DSA_APPROVED":
      return <Badge tone="green">DSA Approved</Badge>;
    case "DSA_ZERO_PAYOUT_ACCEPTED":
      return <Badge tone="blue">Zero Payout Accepted</Badge>;
    case "DSA_QUERY_RAISED":
      return <Badge tone="rose">Query Raised</Badge>;
    default:
      return <StatusBadge status={status} />;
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
  });
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");

  const [selectedBatch, setSelectedBatch] = useState<FinalizedCommission | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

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

  const openDetails = async (id: number) => {
    setDetailLoading(true);
    try {
      const res = await financeApi.getCommissionDetails(id);
      setSelectedBatch(res.data);
    } catch (err: unknown) {
      toast({
        title: "Failed to Load Case Details",
        description: err instanceof Error ? err.message : "Could not load commission case details.",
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Commission Payout Maker Bucket</h2>
          <p className="text-sm text-slate-500">
            Review DSA-approved invoices and DSA-raised queries within your assigned branch/sub-region scope.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="blue">
            <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Maker Review Queue
          </Badge>
          <Button onClick={loadBucket} variant="outline" size="sm" disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Total Pending Review</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{counts.total_pending}</p>
            </div>
            <Badge tone="blue">Maker Bucket</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">DSA Approved (Invoice)</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{counts.dsa_approved_count}</p>
            </div>
            <Badge tone="green">Approved</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Zero Payout Accepted</p>
              <p className="text-2xl font-bold text-blue-700 mt-1">{counts.dsa_zero_payout_accepted_count ?? 0}</p>
            </div>
            <Badge tone="blue">Zero Payout</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">DSA Queries Raised</p>
              <p className="text-2xl font-bold text-rose-700 mt-1">{counts.dsa_query_raised_count}</p>
            </div>
            <Badge tone="rose">Query Raised</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
          <div className="w-full sm:w-64">
            <Label className="text-xs font-semibold text-slate-600 mb-1.5 block">Bucket Case Type</Label>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All Pending Cases</option>
              <option value="DSA_APPROVED">DSA Approved (Invoice Uploaded)</option>
              <option value="DSA_ZERO_PAYOUT_ACCEPTED">Zero Payout Accepted</option>
              <option value="DSA_QUERY_RAISED">DSA Query Raised</option>
            </Select>
          </div>
          <div className="flex-1">
            <Label className="text-xs font-semibold text-slate-600 mb-1.5 block">Search (DSA Code / State / Remarks)</Label>
            <Input
              placeholder="Search by DSA code, state, sub-region, or query remarks..."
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
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-700">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">Batch &amp; Period</th>
                  <th className="py-3 px-4 whitespace-nowrap">DSA Partner</th>
                  <th className="py-3 px-4 whitespace-nowrap">Sub-Region &amp; State</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Net Payable</th>
                  <th className="py-3 px-4 whitespace-nowrap">DSA Submission / Remarks</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No commission cases pending in Maker bucket.
                    </td>
                  </tr>
                ) : (
                  items.map((c) => {
                    const inv = c.invoices?.[0];
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                          <div className="font-mono font-bold text-slate-900">#{c.id}</div>
                          <div className="text-xs text-slate-500">{c.period?.period_name || `Period #${c.commission_period_id}`}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap align-middle">
                          <div className="font-medium text-slate-900">{getDsaDisplayName(c)}</div>
                          <div className="text-xs font-mono text-slate-500">{c.dsa_code || "—"}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap align-middle">
                          <div className="font-medium text-slate-800">{c.sub_region_code || "—"}</div>
                          <div className="text-slate-500">{c.state || c.branch_id}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums align-middle">
                          <div className="font-bold text-blue-700">{formatInr(c.net_payable_amount)}</div>
                          <div className="text-[11px] text-slate-400">
                            Gross {formatInr(c.total_commission_amount)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs text-xs align-middle">
                          {inv && (
                            <div className="font-medium text-slate-800 whitespace-nowrap">
                              Inv: {inv.invoice_no} {inv.dsa_invoice_no ? `(${inv.dsa_invoice_no})` : ""}
                            </div>
                          )}
                          {c.dsa_remarks ? (
                            <div className="text-slate-600 line-clamp-2">{c.dsa_remarks}</div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {c.maker_bucket_entered_at && (
                            <div className="text-[10px] text-slate-400 mt-0.5 whitespace-nowrap">
                              Routed {formatDate(c.maker_bucket_entered_at)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap align-middle">
                          <BucketStatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap align-middle">
                          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                            <Button size="sm" variant="ghost" onClick={() => openDetails(c.id)}>
                              <Eye className="h-3.5 w-3.5" /> Review
                            </Button>
                            {c.report_path && (
                              <Button size="sm" variant="outline" onClick={() => handleDownloadReport(c)}>
                                <Download className="h-3.5 w-3.5" /> XLSX
                              </Button>
                            )}
                            {inv?.invoice_file_path && (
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

      {/* Maker Review Details Drawer */}
      <Drawer
        open={Boolean(selectedBatch) || detailLoading}
        onClose={() => setSelectedBatch(null)}
        title={`Maker Bucket Review — Batch #${selectedBatch?.id || ""}`}
        description={
          selectedBatch
            ? `${selectedBatch.dsa_code || ""} • ${selectedBatch.period?.period_name || ""}`
            : "Loading..."
        }
      >
        {selectedBatch && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <BucketStatusBadge status={selectedBatch.status} />
              <Badge tone="blue">Pending Maker Review</Badge>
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
                <h4 className="font-semibold text-slate-900">Uploaded DSA Invoice</h4>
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
                        <Download className="h-3.5 w-3.5" /> Download Invoice
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <h4 className="font-semibold text-slate-900">Commission Line Items ({selectedBatch.items?.length || 0})</h4>
              <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-72">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-semibold uppercase text-slate-700 sticky top-0">
                    <tr>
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
                        <td className="py-2.5 px-3 align-middle">
                          <div className="font-medium text-slate-900 whitespace-nowrap">
                            {it.customer_name || it.lead?.CustName || "Customer"}
                          </div>
                          {it.loan_account_no && (
                            <div className="font-mono text-[11px] text-slate-400 whitespace-nowrap">{it.loan_account_no}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums align-middle">
                          {formatInr(it.disbursed_amount)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-700 whitespace-nowrap tabular-nums align-middle">
                          {formatInr(it.gross_commission)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-rose-600 whitespace-nowrap tabular-nums align-middle">
                          {`-${formatInr(it.tds_amount)}`}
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
    </div>
  );
}
