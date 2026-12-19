"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, XCircle, CreditCard, MessageSquare, Send, Download, ExternalLink, ArrowRight } from "lucide-react";
import { financeApi } from "@/apis/finance";
import type { DsaInvoice } from "@/types/finance";
import { Badge, Button, Drawer, StatusBadge } from "@/components/ui/primitives";
import { InvoicePayoutModal, InvoiceNoteModal } from "@/components/finance/InvoiceActionModals";
import {
  InvoiceProfileBankHeader,
  InvoiceTaxSummary,
  InvoiceLoansTable,
  InvoiceActivityTimeline,
} from "@/components/finance/InvoiceDrawerSections";
import { formatDate } from "@/lib/utils";

export function InvoiceDetailDrawer({
  invoice,
  onClose,
  onUpdated,
  isDsaUser = false,
}: {
  invoice: DsaInvoice | null;
  onClose: () => void;
  onUpdated?: () => void;
  isDsaUser?: boolean;
}) {
  const router = useRouter();
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  if (!invoice) return null;

  const hasUploadedFile = Boolean(invoice.has_invoice_file || invoice.invoice_file_path);
  const commissionStatus = invoice.commission?.status ? String(invoice.commission.status) : null;
  const isUnderCommissionReview = Boolean(
    invoice.commission_id &&
      (!commissionStatus ||
        [
          "COMPUTED",
          "PENDING_DSA_REVIEW",
          "DSA_APPROVED",
          "RETURNED_TO_DSA",
          "DSA_ZERO_PAYOUT_ACCEPTED",
          "MAKER_REVIEWED",
          "CHECKER_APPROVED",
          "COMPLETED_ZERO_PAYOUT",
          "FINALIZED",
          "PAID",
          "REJECTED",
          "ON_HOLD",
          "DSA_QUERY_RAISED",
        ].includes(commissionStatus)),
  );

  const handleViewUploadedFile = async () => {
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
      alert(err instanceof Error ? err.message : "Failed to view uploaded invoice.");
    }
  };

  const handleDownloadUploadedFile = async () => {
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
      alert(err instanceof Error ? err.message : "Failed to download uploaded invoice.");
    }
  };

  const handleStatusUpdate = async (
    status: "SUBMITTED" | "RECOMMENDED" | "APPROVED" | "REJECTED" | "PAID",
    extra?: { payment_reference?: string; payment_mode?: string; remarks?: string }
  ) => {
    setActionLoading(true);
    try {
      await financeApi.updateDsaInvoiceStatus(invoice.id, { status, ...extra });
      alert(`Invoice status updated to ${status}!`);
      setPayModalOpen(false);
      onUpdated?.();
      onClose();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddComment = async (comment: string) => {
    setActionLoading(true);
    try {
      await financeApi.addDsaInvoiceEvent(invoice.id, { action: "QUERY_RAISED", remarks: comment });
      setNoteModalOpen(false);
      alert("Note added successfully!");
      onUpdated?.();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to add note");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <>
      <Drawer
        open={Boolean(invoice)}
        onClose={onClose}
        title={`Invoice ${invoice.invoice_no}`}
        description={`Issued on ${formatDate(invoice.invoice_date)}`}
      >
        <div className="space-y-4 text-sm pb-8">
          <div className="flex items-center justify-between border-b pb-3">
            <span className="text-xs uppercase font-bold text-slate-500">Invoice Status</span>
            <StatusBadge
              status={
                invoice.status === "PAID"
                  ? "Active"
                  : invoice.status === "APPROVED"
                  ? "Approved"
                  : invoice.status === "RECOMMENDED"
                  ? "In Review"
                  : invoice.status === "REJECTED"
                  ? "Rejected"
                  : "Draft"
              }
            />
          </div>

          {/* DSA Profile & Bank info with BAV Badge (FSD 4.9) */}
          <InvoiceProfileBankHeader invoice={invoice} />

          {/* Uploaded DSA Invoice Document */}
          {(hasUploadedFile || invoice.dsa_invoice_no || invoice.submitted_at) && (
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <span className="font-semibold text-slate-900">Uploaded Tax Invoice</span>
                {hasUploadedFile && (
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={handleViewUploadedFile}>
                      <ExternalLink className="h-3.5 w-3.5" /> View Invoice
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleDownloadUploadedFile}>
                      <Download className="h-3.5 w-3.5" /> Download
                    </Button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                <div>
                  <span className="text-slate-500 block">DSA Invoice No.</span>
                  <span className="font-semibold text-slate-900">{invoice.dsa_invoice_no || "Missing"}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">DSA Invoice Date</span>
                  <span className="font-medium text-slate-900">
                    {invoice.invoice_date ? formatDate(invoice.invoice_date) : "Missing"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">File Name</span>
                  <span className="font-medium text-slate-800 truncate block">{invoice.invoice_file_name || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Submitted By / At</span>
                  <span className="text-slate-800">
                    {invoice.submitted_by_user?.name || "—"}
                    {invoice.submitted_at ? ` · ${formatDate(invoice.submitted_at)}` : ""}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Commission Review Banner for Maker */}
          {!isDsaUser && isUnderCommissionReview && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-blue-900">Governed by Maker-Checker Commission Review</span>
                {commissionStatus && <Badge tone="blue">{commissionStatus.replace(/_/g, " ")}</Badge>}
              </div>
              <p className="text-blue-800">
                {commissionStatus === "CHECKER_APPROVED"
                  ? "Approved by Bank Checker. Payout execution, BAV, and UTR settlement are handled in the upcoming payout workflow."
                  : commissionStatus === "COMPLETED_ZERO_PAYOUT"
                    ? "Zero commission statement closed by Bank Checker (no payout required)."
                    : "Verification, Return to DSA, and Forwarding to Checker are performed from the Commission Maker/Checker Bucket."}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onClose();
                  router.push("/finance/commissions?tab=maker-bucket");
                }}
              >
                Open in Maker Bucket <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}

          {/* Financial Totals with CGST/SGST & RCM logic (FSD 4.5 & 4.6) */}
          <InvoiceTaxSummary invoice={invoice} />

          {/* Line Items */}
          <InvoiceLoansTable invoice={invoice} />

          {/* Activity Timeline */}
          <InvoiceActivityTimeline invoice={invoice} />

          {/* Action buttons (FSD 4.7/4.8 Maker-Checker) */}
          <div className="pt-3 border-t flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setNoteModalOpen(true)}>
              <MessageSquare className="h-3.5 w-3.5" /> Query / Note
            </Button>
            {isDsaUser && !invoice.commission_id && invoice.status === "DRAFT" && (
              <Button
                size="sm"
                disabled={actionLoading}
                onClick={() => handleStatusUpdate("SUBMITTED", { remarks: "DSA raised and submitted invoice" })}
              >
                <Send className="h-3.5 w-3.5" /> Submit to Bank
              </Button>
            )}
            {!isDsaUser && !isUnderCommissionReview && !invoice.commission_id && invoice.status === "SUBMITTED" && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={actionLoading}
                  onClick={() =>
                    handleStatusUpdate("RECOMMENDED", { remarks: "Payment recommended by Finance Maker" })
                  }
                >
                  <CheckCircle className="h-3.5 w-3.5 text-blue-600" /> Recommend Payment
                </Button>
                <Button
                  size="sm"
                  disabled={actionLoading}
                  onClick={() => handleStatusUpdate("APPROVED", { remarks: "Approved by Finance Checker" })}
                >
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-600" /> Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={actionLoading}
                  onClick={() => handleStatusUpdate("REJECTED", { remarks: "Rejected by Finance" })}
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
              </>
            )}
            {!isDsaUser && !isUnderCommissionReview && !invoice.commission_id && invoice.status === "RECOMMENDED" && (
              <>
                <Button
                  size="sm"
                  disabled={actionLoading}
                  onClick={() => handleStatusUpdate("APPROVED", { remarks: "Approved by Finance Checker" })}
                >
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-600" /> Approve Payment
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={actionLoading}
                  onClick={() => handleStatusUpdate("REJECTED", { remarks: "Rejected by Finance Checker" })}
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
              </>
            )}
            {!isDsaUser && !isUnderCommissionReview && !invoice.commission_id && invoice.status === "APPROVED" && (
              <Button size="sm" onClick={() => setPayModalOpen(true)}>
                <CreditCard className="h-3.5 w-3.5" /> Record Payout (UTR)
              </Button>
            )}
          </div>
        </div>
      </Drawer>

      {!invoice.commission_id && (
        <InvoicePayoutModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          loading={actionLoading}
          onSubmit={({ payment_reference, payment_mode }) =>
            handleStatusUpdate("PAID", {
              payment_reference,
              payment_mode,
              remarks: `Disbursed via ${payment_mode} UTR ${payment_reference}`,
            })
          }
        />
      )}

      <InvoiceNoteModal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        loading={actionLoading}
        onSubmit={handleAddComment}
      />
    </>
  );
}
