"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Download, FileUp, RefreshCw, Search, XCircle } from "lucide-react";
import { financeApi } from "@/apis/finance";
import type { DsaDropdownOption, LowerTdsCertificate } from "@/types/finance";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Field,
  Input,
  Label,
  MandatoryAsterisk,
  Modal,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

const STATUS_OPTIONS = [
  { label: "All Statuses", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Verified", value: "VERIFIED" },
  { label: "Rejected", value: "REJECTED" },
];

export function LowerTdsCertificatesView({
  isDsaUser = false,
}: {
  isDsaUser?: boolean;
}) {
  const [certificates, setCertificates] = useState<LowerTdsCertificate[]>([]);
  const [dsaOptions, setDsaOptions] = useState<DsaDropdownOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedDsaCode, setSelectedDsaCode] = useState("");
  const [certificateNo, setCertificateNo] = useState("");
  const [financialYear, setFinancialYear] = useState("2026-27");
  const [tdsRate, setTdsRate] = useState("0.50");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // Verification modal state (Bank only)
  const [verifyTarget, setVerifyTarget] = useState<LowerTdsCertificate | null>(null);
  const [verifyAction, setVerifyAction] = useState<"VERIFIED" | "REJECTED">("VERIFIED");
  const [verifyRemarks, setVerifyRemarks] = useState("");
  const [verifying, setVerifying] = useState(false);

  const loadCertificates = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await financeApi.getLowerTdsCertificates({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        per_page: 50,
      });
      setCertificates(res.data?.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load Lower TDS certificates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, [statusFilter]);

  useEffect(() => {
    if (!isDsaUser) {
      financeApi
        .getDsasDropdown()
        .then((res) => setDsaOptions(res.data || []))
        .catch(() => {});
    }
  }, [isDsaUser]);

  const resetUploadForm = () => {
    setSelectedDsaCode("");
    setCertificateNo("");
    setFinancialYear("2026-27");
    setTdsRate("0.50");
    setValidFrom("");
    setValidTo("");
    setRemarks("");
    setFile(null);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      alert("Please select a certificate file (PDF, JPG, or PNG).");
      return;
    }
    if (!isDsaUser && !selectedDsaCode) {
      alert("Please select a DSA partner.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      if (!isDsaUser && selectedDsaCode) {
        formData.append("dsa_code", selectedDsaCode);
      }
      formData.append("certificate_no", certificateNo.trim());
      formData.append("financial_year", financialYear.trim());
      formData.append("tds_rate", tdsRate);
      formData.append("valid_from", validFrom);
      formData.append("valid_to", validTo);
      if (remarks.trim()) formData.append("remarks", remarks.trim());
      formData.append("file", file);

      await financeApi.uploadLowerTdsCertificate(formData);
      setUploadOpen(false);
      resetUploadForm();
      loadCertificates();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    if (verifyAction === "REJECTED" && !verifyRemarks.trim()) {
      alert("Remarks are required when rejecting a certificate.");
      return;
    }

    setVerifying(true);
    try {
      await financeApi.verifyLowerTdsCertificate(verifyTarget.id, {
        status: verifyAction,
        remarks: verifyRemarks.trim() || undefined,
      });
      setVerifyTarget(null);
      setVerifyRemarks("");
      loadCertificates();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Verification update failed");
    } finally {
      setVerifying(false);
    }
  };

  const handleDownload = async (cert: LowerTdsCertificate) => {
    try {
      const { blob, fileName } = await financeApi.downloadLowerTdsCertificate(cert.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName || cert.file_name || `lower_tds_${cert.certificate_no}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to download certificate");
    }
  };

  const filtered = certificates.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.certificate_no?.toLowerCase().includes(q) ||
      c.dsa_code?.toLowerCase().includes(q) ||
      c.financial_year?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Lower TDS Certificates</h2>
          <p className="text-sm text-slate-500">
            {isDsaUser
              ? "Upload Income Tax Lower TDS Certificates (Sec 197) for Bank verification."
              : "Manage and verify DSA Lower TDS Certificates, applicable rates, and validity periods."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={loadCertificates} variant="outline" size="sm">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button onClick={() => setUploadOpen(true)} size="sm">
            <FileUp className="h-4 w-4" /> Upload Certificate
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by certificate #, DSA code, or FY..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="py-3 px-4 font-medium text-slate-800">
          Certificates ({filtered.length})
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b text-xs font-semibold uppercase text-slate-700">
                <tr>
                  <th className="py-3 px-4">Certificate #</th>
                  <th className="py-3 px-4">DSA Code</th>
                  <th className="py-3 px-4">FY</th>
                  <th className="py-3 px-4 text-right">TDS Rate</th>
                  <th className="py-3 px-4">Validity Period</th>
                  <th className="py-3 px-4">Uploaded By</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No Lower TDS certificates found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((cert) => (
                    <tr key={cert.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {cert.certificate_no}
                        {cert.remarks && (
                          <div className="font-sans text-xs font-normal text-slate-400 truncate max-w-xs">
                            {cert.remarks}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{cert.dsa_code}</td>
                      <td className="py-3 px-4">{cert.financial_year}</td>
                      <td className="py-3 px-4 text-right font-semibold text-blue-700">
                        {Number(cert.tds_rate).toFixed(2)}%
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {formatDate(cert.valid_from)} – {formatDate(cert.valid_to)}
                        {cert.is_expired && (
                          <span className="ml-2">
                            <Badge tone="amber">Expired</Badge>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs uppercase">{cert.uploaded_by_type || "DSA"}</td>
                      <td className="py-3 px-4 text-center">
                        <StatusBadge status={cert.status} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <Button size="sm" variant="ghost" onClick={() => handleDownload(cert)}>
                          <Download className="h-4 w-4" /> Download
                        </Button>
                        {!isDsaUser && cert.status === "PENDING" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setVerifyTarget(cert);
                                setVerifyAction("VERIFIED");
                                setVerifyRemarks("");
                              }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setVerifyTarget(cert);
                                setVerifyAction("REJECTED");
                                setVerifyRemarks("");
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5 text-rose-600" /> Reject
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => {
          setUploadOpen(false);
          resetUploadForm();
        }}
        title="Upload Lower TDS Certificate"
        description="Submit Income Tax Lower TDS Certificate details with supporting document."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          {!isDsaUser && (
            <Field>
              <Label>
                DSA Partner <MandatoryAsterisk />
              </Label>
              <Select
                required
                value={selectedDsaCode}
                onChange={(e) => setSelectedDsaCode(e.target.value)}
              >
                <option value="">Select DSA Partner</option>
                {dsaOptions.map((d) => (
                  <option key={d.id} value={d.dsa_code}>
                    {d.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field>
              <Label>
                Certificate Number <MandatoryAsterisk />
              </Label>
              <Input
                required
                placeholder="e.g. LTDC-2026-001"
                value={certificateNo}
                onChange={(e) => setCertificateNo(e.target.value)}
              />
            </Field>
            <Field>
              <Label>
                Financial Year <MandatoryAsterisk />
              </Label>
              <Input
                required
                placeholder="e.g. 2026-27"
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field>
              <Label>
                Applicable TDS Rate (%) <MandatoryAsterisk />
              </Label>
              <Input
                required
                type="number"
                step="0.01"
                min="0"
                max="20"
                value={tdsRate}
                onChange={(e) => setTdsRate(e.target.value)}
              />
            </Field>
            <Field>
              <Label>
                Valid From <MandatoryAsterisk />
              </Label>
              <Input
                required
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
              />
            </Field>
            <Field>
              <Label>
                Valid To <MandatoryAsterisk />
              </Label>
              <Input
                required
                type="date"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
              />
            </Field>
          </div>

          <Field>
            <Label>
              Certificate File (PDF / JPG / PNG, max 5 MB) <MandatoryAsterisk />
            </Label>
            <Input
              required
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </Field>

          <Field>
            <Label>Remarks</Label>
            <Textarea
              rows={2}
              placeholder="Optional notes"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUploadOpen(false);
                resetUploadForm();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Uploading..." : "Upload Certificate"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Verify / Reject Modal (Bank Staff) */}
      <Modal
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title={
          verifyAction === "VERIFIED"
            ? "Verify Lower TDS Certificate"
            : "Reject Lower TDS Certificate"
        }
        description={
          verifyTarget
            ? `${verifyTarget.certificate_no} (${verifyTarget.dsa_code}) — ${Number(verifyTarget.tds_rate).toFixed(2)}%`
            : ""
        }
      >
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <Field>
            <Label>
              Verification Remarks {verifyAction === "REJECTED" && <MandatoryAsterisk />}
            </Label>
            <Textarea
              required={verifyAction === "REJECTED"}
              rows={3}
              placeholder={
                verifyAction === "REJECTED"
                  ? "Reason for rejection (mandatory)"
                  : "Optional verification notes"
              }
              value={verifyRemarks}
              onChange={(e) => setVerifyRemarks(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setVerifyTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={verifying}>
              {verifying
                ? "Saving..."
                : verifyAction === "VERIFIED"
                  ? "Confirm Verify"
                  : "Confirm Reject"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
