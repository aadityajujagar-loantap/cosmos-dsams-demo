"use client";

import React, { useEffect, useState } from "react";
import { Download, FileUp, RefreshCw, Search, Trash2 } from "lucide-react";
import { financeApi } from "@/apis/finance";
import type { DsaDropdownOption, QuarterCode, QuarterlyTdsCertificate } from "@/types/finance";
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
  Textarea,
} from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

const QUARTER_OPTIONS: { label: string; value: QuarterCode }[] = [
  { label: "Q1 (Apr – Jun)", value: "Q1" },
  { label: "Q2 (Jul – Sep)", value: "Q2" },
  { label: "Q3 (Oct – Dec)", value: "Q3" },
  { label: "Q4 (Jan – Mar)", value: "Q4" },
];

const formatBytes = (bytes?: number | null): string => {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export function QuarterlyTdsCertificatesView({
  isDsaUser = false,
}: {
  isDsaUser?: boolean;
}) {
  const [certificates, setCertificates] = useState<QuarterlyTdsCertificate[]>([]);
  const [dsaOptions, setDsaOptions] = useState<DsaDropdownOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [quarterFilter, setQuarterFilter] = useState("");
  const [fyFilter, setFyFilter] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Bank Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedDsaCode, setSelectedDsaCode] = useState("");
  const [financialYear, setFinancialYear] = useState("2026-27");
  const [quarter, setQuarter] = useState<QuarterCode>("Q1");
  const [certificateNo, setCertificateNo] = useState("");
  const [tanNo, setTanNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const loadCertificates = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await financeApi.getQuarterlyTdsCertificates({
        quarter: quarterFilter || undefined,
        financial_year: fyFilter.trim() || undefined,
        search: search.trim() || undefined,
        per_page: 50,
      });
      setCertificates(res.data?.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load Form 16A certificates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, [quarterFilter]);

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
    setFinancialYear("2026-27");
    setQuarter("Q1");
    setCertificateNo("");
    setTanNo("");
    setRemarks("");
    setFile(null);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDsaCode) {
      alert("Please select a DSA partner.");
      return;
    }
    if (!file) {
      alert("Please select a PDF file (max 10 MB).");
      return;
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      alert("Only PDF files are allowed for Form 16A.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert("File size exceeds 10 MB limit.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("dsa_code", selectedDsaCode);
      formData.append("financial_year", financialYear.trim());
      formData.append("quarter", quarter);
      if (certificateNo.trim()) formData.append("certificate_no", certificateNo.trim());
      if (tanNo.trim()) formData.append("tan_no", tanNo.trim());
      if (remarks.trim()) formData.append("remarks", remarks.trim());
      formData.append("file", file);

      await financeApi.uploadQuarterlyTdsCertificate(formData);
      setUploadOpen(false);
      resetUploadForm();
      loadCertificates();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (cert: QuarterlyTdsCertificate) => {
    try {
      const { blob, fileName } = await financeApi.downloadQuarterlyTdsCertificate(cert.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        fileName ||
        cert.file_name ||
        `Form16A_${cert.dsa_code}_${cert.financial_year}_${cert.quarter}_v${cert.version}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to download Form 16A certificate");
    }
  };

  const handleDelete = async (cert: QuarterlyTdsCertificate) => {
    if (!confirm(`Delete Form 16A ${cert.financial_year} ${cert.quarter} (v${cert.version}) for ${cert.dsa_code}?`)) {
      return;
    }
    try {
      await financeApi.deleteQuarterlyTdsCertificate(cert.id);
      loadCertificates();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete certificate");
    }
  };

  const filtered = certificates.filter((c) => {
    if (fyFilter.trim() && !c.financial_year?.toLowerCase().includes(fyFilter.trim().toLowerCase())) {
      return false;
    }
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.dsa_code?.toLowerCase().includes(q) ||
      c.certificate_no?.toLowerCase().includes(q) ||
      c.tan_no?.toLowerCase().includes(q) ||
      c.file_name?.toLowerCase().includes(q) ||
      c.financial_year?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Quarterly TDS Certificates (Form 16A)</h2>
          <p className="text-sm text-slate-500">
            {isDsaUser
              ? "View and download your quarterly Form 16A certificates uploaded by the Bank."
              : "Upload and manage quarterly Form 16A PDF certificates per DSA (multiple versions supported)."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={loadCertificates} variant="outline" size="sm">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          {!isDsaUser && (
            <Button onClick={() => setUploadOpen(true)} size="sm">
              <FileUp className="h-4 w-4" /> Upload Form 16A
            </Button>
          )}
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
            placeholder="Search by DSA code, certificate #, TAN, or file name..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-44">
          <Input
            placeholder="FY (e.g. 2026-27)"
            value={fyFilter}
            onChange={(e) => setFyFilter(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-48">
          <Select value={quarterFilter} onChange={(e) => setQuarterFilter(e.target.value)}>
            <option value="">All Quarters</option>
            {QUARTER_OPTIONS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="py-3 px-4 font-medium text-slate-800">
          Form 16A Certificates ({filtered.length})
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b text-xs font-semibold uppercase text-slate-700">
                <tr>
                  <th className="py-3 px-4">DSA Code</th>
                  <th className="py-3 px-4">Financial Year</th>
                  <th className="py-3 px-4">Quarter</th>
                  <th className="py-3 px-4 text-center">Version</th>
                  <th className="py-3 px-4">Cert # / TAN</th>
                  <th className="py-3 px-4">PDF File</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No Quarterly Form 16A certificates found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((cert) => (
                    <tr key={cert.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                        {cert.dsa_code}
                      </td>
                      <td className="py-3 px-4">{cert.financial_year}</td>
                      <td className="py-3 px-4">{cert.quarter_label || cert.quarter}</td>
                      <td className="py-3 px-4 text-center">
                        <Badge tone="blue">v{cert.version}</Badge>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div>{cert.certificate_no || "—"}</div>
                        {cert.tan_no && <div className="font-mono text-slate-400">TAN: {cert.tan_no}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-800 truncate max-w-xs">{cert.file_name}</div>
                        <div className="text-slate-400">{formatBytes(cert.file_size)}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div>{cert.uploaded_at ? formatDate(cert.uploaded_at) : "—"}</div>
                        {cert.uploader?.name && (
                          <div className="text-slate-400">{cert.uploader.name}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <Button size="sm" variant="ghost" onClick={() => handleDownload(cert)}>
                          <Download className="h-4 w-4" /> Download
                        </Button>
                        {!isDsaUser && (
                          <Button size="sm" variant="ghost" onClick={() => handleDelete(cert)}>
                            <Trash2 className="h-4 w-4 text-rose-600" />
                          </Button>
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

      {/* Bank Upload Modal */}
      {!isDsaUser && (
        <Modal
          open={uploadOpen}
          onClose={() => {
            setUploadOpen(false);
            resetUploadForm();
          }}
          title="Upload Quarterly Form 16A Certificate"
          description="Upload official Form 16A PDF (max 10 MB). Multiple versions per quarter are preserved."
        >
          <form onSubmit={handleUploadSubmit} className="space-y-4">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <Field>
                <Label>
                  Quarter <MandatoryAsterisk />
                </Label>
                <Select
                  required
                  value={quarter}
                  onChange={(e) => setQuarter(e.target.value as QuarterCode)}
                >
                  {QUARTER_OPTIONS.map((q) => (
                    <option key={q.value} value={q.value}>
                      {q.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field>
                <Label>Certificate Number</Label>
                <Input
                  placeholder="Optional Form 16A certificate #"
                  value={certificateNo}
                  onChange={(e) => setCertificateNo(e.target.value)}
                />
              </Field>
              <Field>
                <Label>Bank TAN</Label>
                <Input
                  placeholder="Optional 10-char TAN"
                  maxLength={20}
                  value={tanNo}
                  onChange={(e) => setTanNo(e.target.value.toUpperCase())}
                />
              </Field>
            </div>

            <Field>
              <Label>
                Form 16A PDF File (max 10 MB) <MandatoryAsterisk />
              </Label>
              <Input
                required
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </Field>

            <Field>
              <Label>Remarks</Label>
              <Textarea
                rows={2}
                placeholder="Optional notes (e.g. Original / Revised Form 16A)"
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
                {submitting ? "Uploading..." : "Upload Form 16A"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
