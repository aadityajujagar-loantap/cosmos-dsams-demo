"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import type { DsaInvoice } from "@/types/finance";
import { formatCurrency, formatDate } from "@/lib/utils";

export function InvoiceProfileBankHeader({ invoice }: { invoice: DsaInvoice }) {
  return (
    <div className="p-3 bg-slate-50 rounded border space-y-1.5 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-900">{invoice.dsa_profile?.name || invoice.dsa_code}</span>
        <span
          className={`px-2 py-0.5 rounded text-[11px] font-medium ${
            invoice.is_rcm ? "bg-purple-100 text-purple-800" : "bg-blue-100 text-blue-800"
          }`}
        >
          {invoice.dsa_category || (invoice.is_rcm ? "Non-Company (RCM Basis)" : "Company DSA")}
        </span>
      </div>
      <div className="text-slate-600">
        DSA Code: <span className="font-mono font-medium">{invoice.dsa_code}</span> | Branch: {invoice.branch_code}
      </div>
      {invoice.dsa_profile?.account_number && (
        <div className="text-slate-500 pt-1.5 border-t flex flex-wrap items-center justify-between gap-1">
          <span>
            A/C: {invoice.dsa_profile.account_number} ({invoice.dsa_profile.bank_name || "Cosmos Bank"}) | IFSC:{" "}
            {invoice.dsa_profile.ifsc}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            <ShieldCheck className="h-3 w-3" /> BAV Verified
          </span>
        </div>
      )}
    </div>
  );
}

export function InvoiceTaxSummary({ invoice }: { invoice: DsaInvoice }) {
  const c = invoice.commission;
  const chargeType = c?.gst_charge_type;
  const isRcm = chargeType ? chargeType === "RCM" : Boolean(invoice.is_rcm);
  const isGstNotApplicable = chargeType === "NOT_APPLICABLE" || chargeType === "NOT_CALCULATED";
  const grossAmount = Number(c?.total_commission_amount ?? invoice.gross_amount ?? 0);
  const tdsAmount = Number(c?.total_tds_amount ?? invoice.tds_amount ?? 0);
  const gstAmount = Number(c?.total_gst_amount ?? invoice.gst_amount ?? 0);
  const cgst = Number(c?.cgst_amount ?? invoice.cgst_amount ?? gstAmount / 2);
  const sgst = Number(c?.sgst_amount ?? invoice.sgst_amount ?? gstAmount / 2);
  const igst = Number(c?.igst_amount ?? 0);
  const netPayable = Number(c?.net_payable_amount ?? invoice.net_payable_amount ?? 0);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-900 text-white rounded-lg text-xs">
        <div>
          <span className="text-slate-400">Gross Commission:</span>
          <p className="text-sm font-bold text-emerald-400 mt-0.5 tabular-nums">{formatCurrency(grossAmount)}</p>
        </div>
        <div>
          <span className="text-slate-400">TDS Deducted:</span>
          <p className="text-sm font-bold text-rose-400 mt-0.5 tabular-nums">-{formatCurrency(tdsAmount)}</p>
        </div>
        <div>
          <span className="text-slate-400">
            GST {isGstNotApplicable ? "(N/A)" : isRcm ? "(RCM)" : chargeType ? `(${chargeType})` : "(18%)"}:
          </span>
          <p className="text-sm font-bold text-sky-400 mt-0.5 tabular-nums">
            {isRcm ? "(RCM) " : "+"}
            {formatCurrency(gstAmount)}
          </p>
          {!isGstNotApplicable && (
            <span className="text-[10px] text-slate-400">
              {igst > 0
                ? `IGST: ${formatCurrency(igst)}`
                : `CGST: ${formatCurrency(cgst)} | SGST: ${formatCurrency(sgst)}`}
            </span>
          )}
        </div>
        <div>
          <span className="text-slate-400">Net Payable:</span>
          <p className="text-sm font-bold text-amber-300 mt-0.5 tabular-nums">{formatCurrency(netPayable)}</p>
        </div>
      </div>

      {isRcm && gstAmount > 0 && (
        <div className="p-2.5 bg-purple-50 border border-purple-200 rounded text-[11px] text-purple-900">
          <strong>RCM Basis:</strong> GST is settled directly with Govt by Cosmos Bank under Reverse Charge Mechanism.
        </div>
      )}

      {invoice.payment_reference && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">
          Paid via {invoice.payment_mode || "NEFT"} | UTR Ref: <strong className="font-mono">{invoice.payment_reference}</strong>
        </div>
      )}
    </div>
  );
}

export function InvoiceLoansTable({ invoice }: { invoice: DsaInvoice }) {
  const rows =
    invoice.items && invoice.items.length > 0
      ? invoice.items.map((it) => ({
          id: it.id,
          loanAccountNo: it.loan_account_no,
          customerName: it.lead?.CustName || "Customer",
          disbursedAmount: it.disbursed_amount,
          grossCommission: it.gross_commission,
        }))
      : (invoice.commission?.items || []).map((it) => ({
          id: it.id,
          loanAccountNo: it.loan_account_no,
          customerName: it.customer_name || it.lead?.CustName || "Customer",
          disbursedAmount: it.disbursed_amount,
          grossCommission: it.gross_commission,
        }));

  return (
    <div className="space-y-1">
      <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wide">
        Disbursed Loans ({rows.length})
      </h4>
      <div className="border rounded max-h-40 overflow-y-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-100 uppercase text-slate-600 sticky top-0">
            <tr>
              <th className="p-2">Loan A/C</th>
              <th className="p-2 text-right">Disbursed</th>
              <th className="p-2 text-right">Commission</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="p-3 text-center text-slate-400">
                  No disbursed loan items linked.
                </td>
              </tr>
            ) : (
              rows.map((it) => (
                <tr key={it.id}>
                  <td className="p-2 font-mono">
                    <div>{it.loanAccountNo || "A/C Pending"}</div>
                    <div className="text-slate-500 font-sans">{it.customerName}</div>
                  </td>
                  <td className="p-2 text-right tabular-nums">{formatCurrency(Number(it.disbursedAmount))}</td>
                  <td className="p-2 text-right font-bold text-emerald-700 tabular-nums">
                    {formatCurrency(Number(it.grossCommission))}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InvoiceActivityTimeline({ invoice }: { invoice: DsaInvoice }) {
  return (
    <div className="space-y-1">
      <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wide">Activity Timeline</h4>
      <div className="border rounded p-2 max-h-28 overflow-y-auto space-y-2 text-xs">
        {invoice.events?.length === 0 ? <p className="text-slate-400">No events logged.</p> : null}
        {invoice.events?.map((ev) => (
          <div key={ev.id} className="border-b border-slate-100 pb-1 last:border-none">
            <div className="flex justify-between font-medium text-slate-800">
              <span>{ev.action}</span>
              <span className="text-slate-400">{formatDate(ev.created_at)}</span>
            </div>
            <p className="text-slate-600">{ev.remarks}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
