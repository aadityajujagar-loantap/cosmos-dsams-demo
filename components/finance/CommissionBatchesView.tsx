"use client";

import React, { useEffect, useState } from "react";
import { Download, Eye, FileText, RefreshCw, Send } from "lucide-react";
import { financeApi } from "@/apis/finance";
import type { DsaInvoice, FinalizedCommission } from "@/types/finance";
import { Badge, Button, Card, CardContent, CardHeader, Drawer, StatusBadge } from "@/components/ui/primitives";
import { formatCurrency, formatDate } from "@/lib/utils";

export function CommissionBatchesView({
  onInvoicesGenerated,
}: {
  onInvoicesGenerated?: () => void;
}) {
  const [commissions, setCommissions] = useState<FinalizedCommission[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState<FinalizedCommission | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [generatingForId, setGeneratingForId] = useState<number | null>(null);

  const loadCommissions = async () => {
    setLoading(true);
    try {
      const res = await financeApi.getCommissionsList({ per_page: 50 });
      setCommissions(res.data.items || []);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommissions();
  }, []);

  const openDetails = async (id: number) => {
    setDetailLoading(true);
    try {
      const res = await financeApi.getCommissionDetails(id);
      setSelectedBatch(res.data);
    } catch (err: unknown) {
      alert("Failed to load batch details");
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
      alert(err instanceof Error ? err.message : "Failed to download XLSX report");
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
      alert(`Success! Generated ${res.data.count} DSA invoice(s).`);
      onInvoicesGenerated?.();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Invoice generation failed");
    } finally {
      setGeneratingForId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Finalized Commission Batches</h2>
          <p className="text-sm text-slate-500">Immutable calculation snapshots ready for DSA invoice generation.</p>
        </div>
        <Button onClick={loadCommissions} variant="outline" size="sm">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <Card>
        <CardHeader className="py-3 px-4 font-medium text-slate-800">Finalized Batches</CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-700">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">Batch ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Branch</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Disbursed Total</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Gross Commission</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">State TDS</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Net Payable</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {commissions.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">No finalized commission batches yet.</td>
                  </tr>
                ) : (
                  commissions.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">#{c.id}</td>
                      <td className="py-3 px-4 font-mono text-xs">{c.branch_id}</td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">{formatCurrency(Number(c.total_disbursed_amount))}</td>
                      <td className="py-3.5 px-4 text-right font-semibold text-emerald-600 whitespace-nowrap tabular-nums">{formatCurrency(Number(c.total_commission_amount))}</td>
                      <td className="py-3.5 px-4 text-right text-rose-600 whitespace-nowrap tabular-nums">{`-${formatCurrency(Number(c.total_tds_amount))}`}</td>
                      <td className="py-3.5 px-4 text-right font-bold text-blue-700 whitespace-nowrap tabular-nums">{formatCurrency(Number(c.net_payable_amount))}</td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {c.status === "COMPUTED" ? (
                          <Badge tone="slate">Computed</Badge>
                        ) : c.status === "PENDING_DSA_REVIEW" ? (
                          <Badge tone="amber">Pending DSA Review</Badge>
                        ) : c.status === "DSA_APPROVED" ? (
                          <Badge tone="green">DSA Approved</Badge>
                        ) : c.status === "RETURNED_TO_DSA" ? (
                          <Badge tone="amber">Returned to DSA</Badge>
                        ) : c.status === "MAKER_REVIEWED" ? (
                          <Badge tone="blue">Maker Reviewed</Badge>
                        ) : c.status === "DSA_ZERO_PAYOUT_ACCEPTED" ? (
                          <Badge tone="blue">Zero Payout Accepted</Badge>
                        ) : c.status === "DSA_QUERY_RAISED" ? (
                          <Badge tone="rose">Query Raised</Badge>
                        ) : c.status === "COMPLETED_ZERO_PAYOUT" ? (
                          <Badge tone="green">Closed (Zero Payout)</Badge>
                        ) : (
                          <StatusBadge status={c.status} />
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => openDetails(c.id)}>
                          <Eye className="h-4 w-4" /> View Details
                        </Button>
                        {c.report_path && (
                          <Button size="sm" variant="outline" onClick={() => handleDownloadReport(c)}>
                            <Download className="h-3.5 w-3.5" /> XLSX
                          </Button>
                        )}
                        {c.invoices?.find((inv) => Boolean(inv.invoice_file_path)) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              const inv = c.invoices?.find((i) => Boolean(i.invoice_file_path)) as DsaInvoice | undefined;
                              if (!inv) return;
                              const { blob, fileName } = await financeApi.downloadDsaInvoiceFile(inv.id);
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = fileName || inv.invoice_file_name || `invoice_${inv.invoice_no}.pdf`;
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                              URL.revokeObjectURL(url);
                            }}
                          >
                            <FileText className="h-3.5 w-3.5" /> Invoice
                          </Button>
                        )}
                        {Number(c.net_payable_amount ?? 0) > 0 &&
                          c.status !== "DSA_ZERO_PAYOUT_ACCEPTED" &&
                          c.status !== "COMPLETED_ZERO_PAYOUT" &&
                          c.status !== "DSA_QUERY_RAISED" &&
                          c.status !== "RETURNED_TO_DSA" &&
                          !(c.status === "PENDING_DSA_REVIEW" && c.maker_bucket_status === "QUERY_REVERTED") && (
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Batch Details Drawer */}
      <Drawer
        open={Boolean(selectedBatch)}
        onClose={() => setSelectedBatch(null)}
        title={`Commission Batch #${selectedBatch?.id || ""}`}
        description={`Calculated on ${selectedBatch ? formatDate(selectedBatch.calculated_at) : ""}`}
      >
        {selectedBatch && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
              <div><span className="text-slate-500">Branch:</span> <strong>{selectedBatch.branch_id}</strong></div>
              <div><span className="text-slate-500">Period ID:</span> <strong>{selectedBatch.commission_period_id}</strong></div>
              <div><span className="text-slate-500">Gross:</span> <strong className="text-emerald-700 tabular-nums">{formatCurrency(Number(selectedBatch.total_commission_amount))}</strong></div>
              <div><span className="text-slate-500">Net Payable:</span> <strong className="text-blue-700 tabular-nums">{formatCurrency(Number(selectedBatch.net_payable_amount))}</strong></div>
            </div>

            <h4 className="font-semibold text-slate-900 pt-2">Commission Line Items ({selectedBatch.items?.length || 0})</h4>
            <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-96">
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
                <tbody className="divide-y divide-slate-100">
                  {selectedBatch.items?.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 px-3 font-mono text-xs whitespace-nowrap">{it.dsa_code}</td>
                      <td className="py-2.5 px-3">
                        <div className="whitespace-nowrap">{it.customer_name || it.lead?.CustName || "Customer"}</div>
                        <div className="font-mono text-slate-400 whitespace-nowrap">{it.loan_account_no}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium whitespace-nowrap tabular-nums">{formatCurrency(Number(it.disbursed_amount))}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-700 whitespace-nowrap tabular-nums">{formatCurrency(Number(it.gross_commission))}</td>
                      <td className="py-2.5 px-3 text-right text-rose-600 whitespace-nowrap tabular-nums">
                        <div>{`-${formatCurrency(Number(it.tds_amount))}`}</div>
                        {it.tds_rate !== undefined && (
                          <div className="text-[10px] text-slate-400">{Number(it.tds_rate).toFixed(2)}%</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">{formatCurrency(Number(it.net_commission))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
