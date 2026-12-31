"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BadgeIndianRupee,
  Check,
  Copy,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  KeyRound,
  LogIn,
  Lock,
  Plus,
  ShieldCheck,
  TrendingUp,
  UploadCloud,
  BarChart3,
  HelpCircle,
  MoreVertical,
  Trash2,
  X,
  Loader2,
  Send,
  Building2,
  ShieldAlert,
  FileCheck2,
  AlertTriangle,
  Undo2,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Award,
  Mail,
  RotateCcw,
  Briefcase,
  CreditCard,
  GraduationCap,
  MapPin,
  Pencil,
  Phone,
  Users,
  UserCheck,
  History,
  Info,
} from "lucide-react";
import React, {
  useEffect,
  useState,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import { adminApi } from "@/apis/admin";
import { TourButton, TourOverlay, TourRole } from "@/components/tour";

import { BarChartCard, KpiCard, TrendCard } from "@/components/charts";
import {
  ActionPair,
  DetailGrid,
  DetailItem,
  PageHeader,
} from "@/components/module";
import { Column, DataTable } from "@/components/ui/data-table";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Field,
  Input,
  Label,
  Modal,
  Select,
  StatusBadge,
  Tabs,
} from "@/components/ui/primitives";
import { FieldConfig, RecordForm } from "@/components/ui/record-form";
import { useToast } from "@/components/ui/toast";
import { generateDsaCredentials } from "@/lib/dsa-credentials";
import {
  dsaDocumentType,
  isMissingDsaDocumentRecord,
  requiredDsaDocuments,
} from "@/lib/dsa-documents";
import { authService } from "@/services/authService";
import { useMockStore } from "@/lib/store";
import { useDsa, normalizeDsaData } from "@/hooks/useDsa";
import { isDsaInBranchScope } from "@/lib/branch-scope";
import {
  resolveCaseAccess,
  describeCaseLock,
  resolveUserLevel,
} from "@/lib/dsa-case-access";
import {
  canReAllocate,
  canShowCallBackAction,
  resolvePreviousActorLevel,
  isCalledBackStep,
  resolveStageBypass as resolveStageBypassShared,
  resolveStageRemarksForDisplay,
} from "@/lib/dsa-workflow-actions";
import type { DsaEligibleUser } from "@/types/dsa";
import { BusinessType, Dsa, DsaStatus, Product, User } from "@/lib/types";
import { DsaBasicDetailsTab, getSubRegionHeadName } from "./dsa-basic-details-tab";
import { DsaCaseActivityTab } from "./dsa-case-activity-tab";
import { DsaKycDataModal, KycDataType } from "./dsa-kyc-data-modal";
import type { BranchOption, DsaWorkBucket } from "@/types/dsa";
import { DSA_WORK_BUCKETS } from "@/types/dsa";
import {
  cn,
  formatCommissionDisplay,
  formatCurrency,
  formatDate,
  formatStatusLabel,
  generateDsaId,
  isCheckerLoggedIn,
  makeId,
  percent,
  getDsaDisplayStatus,
  isEducationCertificateRequiredForDsa,
  getEducationCertificateLabelForDsa,
} from "@/lib/utils";

export { getDsaDisplayStatus };

export function isJsonLike(val: any): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === "object") return true;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        return typeof parsed === "object" && parsed !== null;
      } catch {
        return false;
      }
    }
  }
  return false;
}

export function L7JsonDataViewer({
  data,
  label,
  maxHeight = "max-h-72",
}: {
  data: any;
  label?: string;
  maxHeight?: string;
}) {
  const [copied, setCopied] = useState(false);
  const formatted = useMemo(() => {
    try {
      if (typeof data === "object" && data !== null) {
        return JSON.stringify(data, null, 2);
      }
      if (typeof data === "string") {
        const trimmed = data.trim();
        if (
          (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
          (trimmed.startsWith("[") && trimmed.endsWith("]"))
        ) {
          const parsed = JSON.parse(trimmed);
          return JSON.stringify(parsed, null, 2);
        }
        return data;
      }
      return String(data ?? "");
    } catch {
      return String(data ?? "");
    }
  }, [data]);

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden shadow-xs my-1 w-full text-left">
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-[10px] font-mono text-slate-400">
        <span className="flex items-center gap-1.5 font-semibold text-slate-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {label || "JSON Data"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-800 text-[10px]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-400 font-semibold">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className={cn(
          "p-3 text-[11px] font-mono text-emerald-400 overflow-x-auto leading-relaxed whitespace-pre font-medium selection:bg-slate-800 scrollbar-subtle",
          maxHeight,
        )}
      >
        {formatted}
      </pre>
    </div>
  );
}

const businessTypes: BusinessType[] = [
  "Sole Proprietor",
  "Partnership",
  "LLP",
  "Private Limited",
  "Public Limited",
];

const isProprietorshipDsa = (dsa: any): boolean => {
  if (!dsa) return false;
  const c = String(
    dsa.legal_constitution || dsa.constitution || dsa.business_type || "",
  )
    .toLowerCase()
    .trim();
  return c.includes("proprietor");
};

const queueStatuses: DsaStatus[] = [
  "Submitted",
  "Pending Branch Approval",
  "Pending BRH Approval",
  "Pending Credit Approval",
  "KYC Pending",
  "On Hold",
];

const managementStatuses: DsaStatus[] = [
  "Draft",
  "Submitted",
  "Pending Branch Approval",
  "Pending BRH Approval",
  "Pending Credit Approval",
  "KYC Pending",
  "On Hold",
  "awaiting_agreement_generate",
  "Active",
  "Suspended",
  "Rejected",
  "Blacklisted",
];

type NetworkPersonRow = {
  applications: number;
  approvedOrDisbursed: number;
  conversion: number;
  disbursed: number;
  email: string;
  id: string;
  leads: number;
  name: string;
  region: string;
  status: User["status"];
};

function activeDsaPatch(dsa: Dsa): Partial<Dsa> {
  return {
    approvalRate: 0,
    commissionEarned: 0,
    documents: dsa.documents.map((document) => ({
      ...document,
      status: "Verified" as const,
      remarks: document.remarks || "Verified during DSA approval.",
    })),
    monthlyLeads: 0,
    rejectionReason: undefined,
    status: "awaiting_agreement_generate",
    statusReason: undefined,
    statusReasonAction: undefined,
    statusReasonAt: undefined,
    statusReasonBy: undefined,
    tier: "Bronze",
  };
}

export type ApprovalStepLevelInfo = {
  currentLevel: number;
  levelName: string;
  roleName: string;
  stageTitle?: string;
  authorityTitle?: string;
  actionOptions?: string;
  canUserApprove: boolean;
  actionLabel: string;
  nextLevelName: string;
  isFinalStep: boolean;
  isDeviationStep: boolean;
  isCompleted: boolean;
  isRejected: boolean;
};

function getDocumentUrl(
  doc: any,
  dsaId?: number | string,
  useStorageFallback = false,
): string {
  if (!doc) return "";
  let rawApi = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (
      host &&
      host !== "localhost" &&
      host !== "127.0.0.1" &&
      (rawApi.includes("localhost") || rawApi.includes("127.0.0.1"))
    ) {
      rawApi = `${window.location.protocol}//${host}:8000/api`;
    }
  }
  const apiBase = rawApi.replace(/\/api\/?$/, "");
  const targetDsaId = dsaId || doc.dsa_id;

  // Visit report documents: use streaming endpoint if available, fallback to storage
  if (isVisitReportDocument(doc)) {
    if (!useStorageFallback && targetDsaId) {
      if (doc.id && typeof doc.id === "number" && doc.id < 100000) {
        return `${apiBase}/api/v1/dsa/${targetDsaId}/documents/${doc.id}/file`;
      }
      return `${apiBase}/api/v1/dsa/${targetDsaId}/visit-report/file`;
    }
    if (doc.file_path) {
      return `${apiBase}/storage/${doc.file_path.replace(/^\/+/, "")}`;
    }
    if (doc.file_url || doc.url) {
      return doc.file_url || doc.url;
    }
  }

  // DSA Application Form documents: bust cache with timestamp
  if (isApplicationFormDocument(doc)) {
    const ts = doc._timestamp || Date.now();
    if (
      !useStorageFallback &&
      targetDsaId &&
      doc.id &&
      typeof doc.id === "number" &&
      doc.id < 100000
    ) {
      return `${apiBase}/api/v1/dsa/${targetDsaId}/documents/${doc.id}/file?t=${ts}`;
    }
    if (targetDsaId) {
      return `${apiBase}/api/v1/dsa/${targetDsaId}/documents/APPLICATION_FORM/file?t=${ts}`;
    }
    if (doc.file_path) {
      return `${apiBase}/storage/${doc.file_path.replace(/^\/+/, "")}?t=${ts}`;
    }
    if (doc.file_url || doc.url) {
      const rawUrl = doc.file_url || doc.url;
      try {
        const parsed = new URL(rawUrl);
        const apiOrigin = new URL(apiBase).origin;
        const finalUrl =
          parsed.origin !== apiOrigin
            ? `${apiOrigin}${parsed.pathname}${parsed.search}`
            : rawUrl;
        const sep = finalUrl.includes("?") ? "&" : "?";
        return `${finalUrl}${sep}t=${ts}`;
      } catch {
        const sep = rawUrl.includes("?") ? "&" : "?";
        return `${rawUrl}${sep}t=${ts}`;
      }
    }
  }

  // Due Diligence Review Report documents: bust cache with timestamp
  if (isDdReviewReportDocument(doc)) {
    const ts = doc._timestamp || Date.now();
    if (
      !useStorageFallback &&
      targetDsaId &&
      doc.id &&
      typeof doc.id === "number" &&
      doc.id < 100000
    ) {
      return `${apiBase}/api/v1/dsa/${targetDsaId}/documents/${doc.id}/file?t=${ts}`;
    }
    if (doc.file_path) {
      return `${apiBase}/storage/${doc.file_path.replace(/^\/+/, "")}?t=${ts}`;
    }
    if (doc.file_url || doc.url) {
      const rawUrl = doc.file_url || doc.url;
      try {
        const parsed = new URL(rawUrl);
        const apiOrigin = new URL(apiBase).origin;
        const finalUrl =
          parsed.origin !== apiOrigin
            ? `${apiOrigin}${parsed.pathname}${parsed.search}`
            : rawUrl;
        const sep = finalUrl.includes("?") ? "&" : "?";
        return `${finalUrl}${sep}t=${ts}`;
      } catch {
        const sep = rawUrl.includes("?") ? "&" : "?";
        return `${rawUrl}${sep}t=${ts}`;
      }
    }
    if (targetDsaId) {
      return `${apiBase}/api/v1/dsa/${targetDsaId}/documents/DUE_DILIGENCE_REVIEW_REPORT/file?t=${ts}`;
    }
  }

  // CIBIL Consumer Report documents: use dedicated streaming endpoint
  if (isCibilReportDocument(doc)) {
    const ts = doc._timestamp || Date.now();
    if (!useStorageFallback && targetDsaId) {
      return `${apiBase}/api/v1/dsa/${targetDsaId}/cibil-report/pdf?t=${ts}`;
    }
    if (doc.file_path) {
      return `${apiBase}/storage/${doc.file_path.replace(/^\/+/, "")}?t=${ts}`;
    }
    if (doc.file_url || doc.url) {
      return doc.file_url || doc.url;
    }
    if (targetDsaId) {
      return `${apiBase}/api/v1/dsa/${targetDsaId}/cibil-report/pdf?t=${ts}`;
    }
  }

  // 1. Primary path: Use dedicated API endpoint for authenticated / backend streaming if document ID is a real DB ID (< 100000)
  if (
    !useStorageFallback &&
    targetDsaId &&
    doc.id &&
    typeof doc.id === "number" &&
    doc.id < 100000
  ) {
    return `${apiBase}/api/v1/dsa/${targetDsaId}/documents/${doc.id}/file`;
  }

  // 2. Relative file_path via storage
  if (doc.file_path) {
    return `${apiBase}/storage/${doc.file_path.replace(/^\/+/, "")}`;
  }

  // 3. Absolute file_url or url
  const rawUrl = doc.file_url || doc.url;
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const apiOrigin = new URL(apiBase).origin;
      if (parsed.origin !== apiOrigin) {
        return `${apiOrigin}${parsed.pathname}${parsed.search}`;
      }
      return rawUrl;
    } catch {
      return rawUrl;
    }
  }

  return "";
}

export function isVisitReportDocument(docOrType?: any): boolean {
  if (!docOrType) return false;
  const rawType =
    typeof docOrType === "object"
      ? docOrType.document_type || docOrType.type || ""
      : docOrType;
  const t = String(rawType).toLowerCase().trim();
  return (
    t === "visit_report" ||
    t === "physical_visit_report" ||
    t === "office_visit_report" ||
    t === "visit_report_file" ||
    t.includes("visit_report") ||
    t.includes("physical_visit")
  );
}

export function isApplicationFormDocument(docOrType?: any): boolean {
  if (!docOrType) return false;
  const rawType =
    typeof docOrType === "object"
      ? docOrType.document_type || docOrType.type || ""
      : docOrType;
  const t = String(rawType).toUpperCase().trim();
  return (
    t === "APPLICATION_FORM" ||
    t === "DSA_APPLICATION_FORM" ||
    t.includes("APPLICATION_FORM")
  );
}

export function isDdReviewReportDocument(docOrType?: any): boolean {
  if (!docOrType) return false;
  const rawType =
    typeof docOrType === "object"
      ? docOrType.document_type || docOrType.type || ""
      : docOrType;
  const t = String(rawType).toUpperCase().trim();
  if (t) {
    return (
      t === "DUE_DILIGENCE_REVIEW_REPORT" ||
      t === "DSA_DD_REVIEW_REPORT" ||
      t.includes("DUE_DILIGENCE_REVIEW_REPORT") ||
      t.includes("DD_REVIEW_REPORT") ||
      t.includes("DUE DILIGENCE REVIEW REPORT")
    );
  }
  if (typeof docOrType === "object" && typeof docOrType.file_name === "string") {
    const fn = docOrType.file_name.toUpperCase().trim();
    return fn.includes("DD_REVIEW_REPORT") || fn.includes("DUE_DILIGENCE_REVIEW_REPORT");
  }
  return false;
}

export function isEmpanelmentLetterDocument(docOrType?: any): boolean {
  if (!docOrType) return false;
  const rawType =
    typeof docOrType === "object"
      ? docOrType.document_type || docOrType.type || ""
      : docOrType;
  const t = String(rawType).toUpperCase().trim();
  return (
    t === "EMPANELMENT_LETTER" ||
    t === "DSA_EMPANELMENT_LETTER" ||
    t.includes("EMPANELMENT_LETTER")
  );
}

export function isCibilReportDocument(docOrType?: any): boolean {
  if (!docOrType) return false;
  const rawType =
    typeof docOrType === "object"
      ? docOrType.document_type || docOrType.type || ""
      : docOrType;
  const t = String(rawType).toUpperCase().trim();
  if (t) {
    return (
      t === "CIBIL_REPORT" ||
      t === "CIBIL_CONSUMER_REPORT" ||
      t === "CIBIL_COMMERCIAL_REPORT" ||
      t === "DSA_CIBIL_REPORT" ||
      t.includes("CIBIL_REPORT") ||
      t.includes("CIBIL_CONSUMER") ||
      t.includes("CIBIL_COMMERCIAL")
    );
  }
  if (typeof docOrType === "object" && typeof docOrType.file_name === "string") {
    const fn = docOrType.file_name.toLowerCase().trim();
    return (
      fn.includes("cibil_report") ||
      fn.includes("cibil_consumer") ||
      fn.includes("cibil_commercial")
    );
  }
  return false;
}

export function isPhotographDocument(docOrType?: any): boolean {
  if (!docOrType) return false;
  const rawType =
    typeof docOrType === "object"
      ? docOrType.document_type || docOrType.type || ""
      : docOrType;
  const rawName =
    typeof docOrType === "object"
      ? docOrType.display_name ||
        docOrType.title ||
        docOrType.name ||
        docOrType.label ||
        ""
      : "";
  const t = String(rawType).toLowerCase().trim();
  const n = String(rawName).toLowerCase().trim();
  return (
    t === "recent_photograph" ||
    t === "stakeholder_photograph" ||
    t.includes("photograph") ||
    n.includes("photograph")
  );
}

export function isItrDocument(docOrType?: any): boolean {
  if (!docOrType) return false;
  const rawType =
    typeof docOrType === "object"
      ? docOrType.document_type || docOrType.type || ""
      : docOrType;
  const t = String(rawType).toLowerCase().trim();
  return (
    t === "itr_returns" ||
    t === "itr" ||
    t === "it_returns" ||
    t.startsWith("itr_") ||
    t.includes("itr")
  );
}

function extractOtherDocumentTitle(doc?: any): string | null {
  if (!doc || typeof doc !== "object") return null;

  for (const candidate of [doc.document_title, doc.title]) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }

  if (typeof doc.remarks === "string" && doc.remarks.trim()) {
    const richMatch = doc.remarks.match(
      /document title:\s*(.+?)(?=\s*\|\s*(?:financial year:|uploaded by|re-uploaded by|verified by|bulk verified by|rejected by|checked by|attached during|status|$)|$)/i,
    );
    if (richMatch?.[1]?.trim()) {
      return richMatch[1].trim();
    }
    const simpleMatch = doc.remarks.match(/document title:\s*([^|]+)/i);
    if (simpleMatch?.[1]?.trim()) {
      return simpleMatch[1].trim();
    }
  }

  return null;
}

export function formatDocumentType(type?: string, doc?: any, dsaContext?: any): string {
  if (!type && !doc) return "Document Preview";
  const actualType = type || doc?.document_type || doc?.type || "";
  if (isCibilReportDocument(actualType)) return "CIBIL Report";
  if (isVisitReportDocument(actualType)) return "Physical Visit Report";
  if (isApplicationFormDocument(actualType)) return "Application Form";
  if (isDdReviewReportDocument(actualType))
    return "Due Diligence Review Report";
  if (isEmpanelmentLetterDocument(actualType)) return "Empanelment Letter";

  const actualTypeLower = String(actualType).toLowerCase().trim();
  if (
    actualTypeLower === "other_document" ||
    actualTypeLower === "other_documents" ||
    actualTypeLower === "other_docs" ||
    actualTypeLower === "other"
  ) {
    return extractOtherDocumentTitle(doc) || "Other Document";
  }

  if (
    actualTypeLower === "education_certificate" ||
    actualTypeLower === "educational_qualification" ||
    actualTypeLower === "qualification_certificate" ||
    actualTypeLower === "education" ||
    actualTypeLower === "qualification"
  ) {
    const explicitName =
      typeof doc?.display_name === "string" && doc.display_name.includes("(")
        ? doc.display_name.trim()
        : "";
    if (explicitName) return explicitName;
    if (dsaContext) return getEducationCertificateLabelForDsa(dsaContext);
    return "Educational Qualification Certificate";
  }

  let fy = "";
  if (doc?.financial_year) {
    fy = String(doc.financial_year).trim();
  } else if (doc?.remarks) {
    const m = String(doc.remarks).match(
      /(?:financial year|fy)[:\s]*([0-9]{2,4}[-–\/_][0-9]{2,4})/i,
    );
    if (m?.[1]) fy = m[1].replace("_", "-").trim();
  }

  if (typeof actualType === "string" && actualType.startsWith("itr_year_")) {
    const yr = actualType.replace("itr_year_", "");
    const suffix =
      yr === "1" ? "st" : yr === "2" ? "nd" : yr === "3" ? "rd" : "th";
    return `${yr}${suffix} Year ITR with computation${fy ? ` (${fy})` : ""}`;
  }
  if (
    actualType === "itr_returns" ||
    actualType === "itr" ||
    actualType === "it_returns"
  ) {
    return fy
      ? `IT Returns with Computation (${fy})`
      : "IT Returns with Computation";
  }

  const map: Record<string, string> = {
    aadhaar_card: "Aadhaar Card",
    aadhaar_card_front: "Aadhaar Card (Front)",
    aadhaar_card_back: "Aadhaar Card (Back)",
    stakeholder_aadhaar_card: "Key Person Aadhaar Card",
    stakeholder_aadhaar_card_front: "Key Person Aadhaar Card (Front)",
    stakeholder_aadhaar_card_back: "Key Person Aadhaar Card (Back)",
    pan_card: "PAN Card",
    entity_pan_card: "Business Entity PAN Card",
    stakeholder_pan_card: "Key Person PAN Card",
    recent_photograph: "Recent Photograph",
    stakeholder_photograph: "Key Person Photograph",
    photograph: "Recent Photograph",
    business_license: "Business License (Udyam / Shop Act)",
    business_license_shop_act: "Shop Act License",
    business_license_udyam: "Udyam Registration Certificate",
    education_certificate: "Educational Qualification Certificate",
    dsa_consent_dpdp: "DSA Consent Format (DPDP Act)",
    brief_profile: "Brief Profile of DSA",
    experience_certificate: "Experience / Empanelment Certificate",
    gst_certificate: "GST Certificate",
    msme_certificate: "MSME Certificate",
    cin_llpin: "CIN / LLPIN Certificate",
    bank_statement: "Bank Statement",
    visit_report: "Physical Visit Report",
    cheque_leaf: "Cancelled Cheque Leaf",
    address_proof: "Address Proof",
    board_resolution: "Board Resolution",
    partnership_deed: "Partnership Deed",
    moa_aoa: "MOA / AOA",
    rent_agreement: "Rent Agreement (Residence / office as applicable)",
    rental_agreement: "Rent Agreement (Residence / office as applicable)",
  };
  const key = String(actualType).toLowerCase().trim();
  if (map[key]) return map[key];
  return String(actualType)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface MissingUploadSlot {
  slotKey: string;
  document_type: string;
  display_name: string;
  requirement: string;
  staff_only?: boolean;
  isDeleted?: boolean;
  document_title?: string;
  financial_year?: string;
  file_name?: string;
}

const NON_UPLOADABLE_CHECKLIST_TYPES = new Set([
  "application_form",
  "dsa_application_form",
  "cibil_report",
  "cibil",
  "cibil_consumer",
  "cibil_commercial",
  "due_diligence_review_report",
  "due_diligence_report",
  "due_diligence",
  "empanelment_letter",
  "dsa_empanelment_letter",
  "agreement",
  "signed_agreement",
  "official_agreement",
]);

function isChecklistDocTypeUploaded(
  targetType: string,
  docsToCheck: any[],
): boolean {
  const target = targetType.toLowerCase().trim();
  return docsToCheck.some((d: any) => {
    const dt = String(d?.document_type || d?.type || "").toLowerCase().trim();
    if (!dt) return false;
    if (dt === target) return true;
    if (target.startsWith("itr_year_")) {
      const yr = target.replace("itr_year_", "");
      return (
        dt === `itr_${yr}` ||
        (yr === "1" && (dt === "itr_returns" || dt === "itr" || dt === "it_returns"))
      );
    }
    if (target === "itr_returns") {
      return dt.startsWith("itr");
    }
    if (target === "aadhaar_card") {
      return ["aadhaar_card", "aadhaar_card_front", "aadhaar", "aadhar", "aadhar_card"].includes(dt);
    }
    if (target === "stakeholder_aadhaar_card") {
      return ["stakeholder_aadhaar_card", "stakeholder_aadhaar_card_front"].includes(dt);
    }
    if (target === "business_license") {
      return (
        dt.startsWith("business_license") ||
        ["shop_act", "udyam", "msme_certificate", "cin_llpin", "trade_license"].includes(dt)
      );
    }
    if (target === "recent_photograph") {
      return ["recent_photograph", "photograph", "photo", "applicant_photo", "stakeholder_photograph"].includes(dt);
    }
    if (target === "stakeholder_photograph") {
      return ["stakeholder_photograph", "key_person_photo", "photograph", "photo", "recent_photograph"].includes(dt);
    }
    if (target === "pan_card") {
      return ["pan_card", "pan", "entity_pan_card", "entity_pan"].includes(dt);
    }
    if (target === "entity_pan_card") {
      return ["entity_pan_card", "entity_pan", "pan_card", "pan"].includes(dt);
    }
    if (target === "stakeholder_pan_card") {
      return ["stakeholder_pan_card", "stakeholder_pan", "key_person_pan"].includes(dt);
    }
    if (target === "education_certificate") {
      return ["education_certificate", "education", "qualification", "educational_qualification", "degree"].includes(dt);
    }
    if (target === "experience_certificate") {
      return ["experience_certificate", "experience", "exp_cert"].includes(dt);
    }
    if (target === "gst_certificate") {
      return ["gst_certificate", "gst", "gstin_certificate"].includes(dt);
    }
    if (target === "rent_agreement") {
      return ["rent_agreement", "rental_agreement", "lease_agreement"].includes(dt);
    }
    if (target === "address_proof") {
      return ["address_proof", "office_address_proof", "residence_address_proof", "electricity_bill", "utility_bill"].includes(dt);
    }
    if (target === "dsa_consent_dpdp") {
      return ["dsa_consent_dpdp", "consent", "dpdp", "dpdp_consent", "dsa_consent"].includes(dt);
    }
    if (target === "brief_profile") {
      return ["brief_profile", "profile", "dsa_profile"].includes(dt);
    }
    if (target === "partnership_deed") {
      return ["partnership_deed", "deed", "partnership_agreement"].includes(dt);
    }
    if (target === "board_resolution") {
      return ["board_resolution", "resolution", "board_res"].includes(dt);
    }
    return false;
  });
}

function isMandatoryDocumentForDsa(
  rawType: string,
  dsa: any,
  checklistItem?: any,
): boolean {
  const t = String(rawType || "").toLowerCase().trim();
  if (!t || NON_UPLOADABLE_CHECKLIST_TYPES.has(t)) return false;

  if (
    t === "other_document" ||
    t === "other_documents" ||
    t === "other_docs" ||
    t === "other" ||
    t === "brief_profile" ||
    t === "partnership_deed" ||
    t === "experience_certificate" ||
    t === "aadhaar_card_back" ||
    t === "stakeholder_aadhaar_card_back" ||
    /^itr_year_[2-9]\d*$/.test(t) ||
    /^itr_[2-9]\d*$/.test(t)
  ) {
    return false;
  }

  if (
    t === "recent_photograph" ||
    t === "pan_card" ||
    t === "aadhaar_card" ||
    t === "aadhaar_card_front" ||
    t === "entity_pan_card" ||
    t === "stakeholder_photograph" ||
    t === "stakeholder_pan_card" ||
    t === "stakeholder_aadhaar_card" ||
    t === "stakeholder_aadhaar_card_front" ||
    t === "dsa_consent_dpdp" ||
    t === "itr_year_1" ||
    t === "itr_1" ||
    t === "visit_report"
  ) {
    return true;
  }

  if (t === "education_certificate") {
    return checklistItem
      ? Boolean(checklistItem.is_required)
      : isEducationCertificateRequiredForDsa(dsa);
  }

  const ownership = String(dsa?.business_premises_ownership || "").toLowerCase();
  const constitutionUpper = String(dsa?.constitution || "").toUpperCase().trim();

  if (t === "gst_certificate") {
    return Boolean(checklistItem?.is_required || dsa?.gst_applicable);
  }
  if (t === "rent_agreement") {
    return Boolean(checklistItem?.is_required || ownership.includes("rent"));
  }
  if (t === "address_proof") {
    return Boolean(checklistItem?.is_required || ownership.includes("own"));
  }
  if (t === "board_resolution") {
    return Boolean(
      checklistItem?.is_required ||
        [
          "LLP",
          "PVT LTD",
          "PUBLIC LTD",
          "TRUST",
          "SOCIETY",
          "CO-OP SOCIETY",
          "CO-OPERATIVE SOCIETY",
        ].includes(constitutionUpper),
    );
  }
  if (t.startsWith("business_license")) {
    let hasSelectedLic = false;
    if (Array.isArray(dsa?.selected_licenses)) {
      hasSelectedLic = dsa.selected_licenses.length > 0;
    } else if (typeof dsa?.selected_licenses === "string") {
      hasSelectedLic = dsa.selected_licenses.trim().length > 0;
    }
    return Boolean(
      checklistItem?.is_required ||
        (!dsa?.gst_applicable && (Boolean(dsa?.business_license_no) || hasSelectedLic)),
    );
  }

  return Boolean(checklistItem?.is_required);
}

function buildUploadableMissingDocuments(params: {
  docChecklist: any;
  dsa: any;
  docsToCheck: any[];
  optimisticDeletedDocs: any[];
  canMakerReuploadDocs: boolean;
  canUploadVisitReport: boolean;
  isVisitReportUploaded: boolean;
  availableFinancialYears: string[];
}): MissingUploadSlot[] {
  const {
    docChecklist,
    dsa,
    docsToCheck,
    optimisticDeletedDocs,
    canMakerReuploadDocs,
    canUploadVisitReport,
    isVisitReportUploaded,
    availableFinancialYears,
  } = params;

  const slots: MissingUploadSlot[] = [];
  const coveredTypes = new Set<string>();
  const seenDeletedKeys = new Set<string>();

  const checklistByType = new Map<string, any>();
  for (const item of docChecklist?.checklist || []) {
    const t = String(item?.document_type || "").toLowerCase().trim();
    if (t) checklistByType.set(t, item);
  }

  const combinedDeleted = [
    ...optimisticDeletedDocs,
    ...((docChecklist?.deleted_documents as any[]) || []),
  ];

  // 1. Deleted MANDATORY documents appear in the exact subtab they were deleted from
  for (const del of combinedDeleted) {
    const rawType = String(del?.document_type || "").trim();
    const tLower = rawType.toLowerCase();
    if (!tLower || NON_UPLOADABLE_CHECKLIST_TYPES.has(tLower)) continue;

    const matchedChk =
      checklistByType.get(tLower) ||
      (tLower === "stakeholder_aadhaar_card_front"
        ? checklistByType.get("stakeholder_aadhaar_card")
        : tLower === "aadhaar_card_front"
          ? checklistByType.get("aadhaar_card")
          : tLower.startsWith("business_license")
            ? checklistByType.get("business_license")
            : undefined);

    if (!isMandatoryDocumentForDsa(tLower, dsa, matchedChk)) {
      continue;
    }

    const isVisit = isVisitReportDocument(del);
    if (isVisit && isVisitReportUploaded) continue;
    if (isVisit && !canUploadVisitReport && !canMakerReuploadDocs) continue;
    if (!isVisit && !canMakerReuploadDocs) continue;

    const hasExactActive = docsToCheck.some((d: any) => {
      const dt = String(d?.document_type || d?.type || "").toLowerCase().trim();
      if (dt === tLower) return true;
      if (tLower.startsWith("itr_year_")) {
        return dt === `itr_${tLower.replace("itr_year_", "")}`;
      }
      return false;
    });
    if (hasExactActive) continue;

    if (seenDeletedKeys.has(tLower)) continue;
    seenDeletedKeys.add(tLower);

    coveredTypes.add(tLower);
    if (tLower === "stakeholder_aadhaar_card_front") {
      coveredTypes.add("stakeholder_aadhaar_card");
    } else if (tLower === "aadhaar_card_front") {
      coveredTypes.add("aadhaar_card");
    } else if (tLower.startsWith("business_license")) {
      coveredTypes.add("business_license");
    }

    slots.push({
      slotKey: `del-${del?.id ?? tLower}`,
      document_type: rawType,
      display_name: formatDocumentType(rawType, del, dsa),
      requirement: "Mandatory — Deleted, upload to restore",
      staff_only: isVisit,
      isDeleted: true,
      document_title: del?.document_title || undefined,
      financial_year: del?.financial_year || undefined,
      file_name: del?.file_name || undefined,
    });
  }

  if (!canMakerReuploadDocs && !canUploadVisitReport) {
    return slots;
  }

  // 2. Onboarding-selected mandatory business licenses when not GST-applicable
  if (canMakerReuploadDocs && !dsa?.gst_applicable) {
    let licenses: string[] = [];
    if (Array.isArray(dsa?.selected_licenses)) {
      licenses = dsa.selected_licenses;
    } else if (typeof dsa?.selected_licenses === "string" && dsa.selected_licenses.trim()) {
      licenses = dsa.selected_licenses.split(",").map((s: string) => s.trim()).filter(Boolean);
    }
    for (const licKey of licenses) {
      const normKey = String(licKey).toLowerCase().replace(/[^a-z0-9]+/g, "_");
      if (!normKey) continue;
      const licType = `business_license_${normKey}`;
      coveredTypes.add("business_license");
      if (coveredTypes.has(licType) || isChecklistDocTypeUploaded(licType, docsToCheck)) {
        continue;
      }
      coveredTypes.add(licType);
      slots.push({
        slotKey: licType,
        document_type: licType,
        display_name: formatDocumentType(licType),
        requirement: "Mandatory (Selected License)",
        staff_only: false,
      });
    }
  }

  // 3. Mandatory onboarding & staff checklist documents not yet uploaded
  for (const item of docChecklist?.checklist || []) {
    const rawType = String(item?.document_type || "").trim();
    const targetType = rawType.toLowerCase();
    if (!targetType || !isMandatoryDocumentForDsa(targetType, dsa, item)) {
      continue;
    }

    const isVisit = isVisitReportDocument(item) || Boolean(item?.staff_only);
    if (isVisit) {
      if (isVisitReportUploaded || !canUploadVisitReport || coveredTypes.has("visit_report")) {
        continue;
      }
      coveredTypes.add("visit_report");
      slots.push({
        slotKey: "visit_report",
        document_type: rawType,
        display_name: "Office Visit Report",
        requirement: "Mandatory — Maker or AGM must conduct physical visit and upload report",
        staff_only: true,
      });
      continue;
    }

    if (!canMakerReuploadDocs) continue;
    if (coveredTypes.has(targetType)) continue;
    if (isChecklistDocTypeUploaded(targetType, docsToCheck)) continue;

    coveredTypes.add(targetType);
    const fy = targetType === "itr_year_1" ? availableFinancialYears[0] : undefined;

    slots.push({
      slotKey: targetType,
      document_type: rawType,
      display_name: item?.display_name || formatDocumentType(rawType, undefined, dsa),
      requirement: "Mandatory",
      staff_only: false,
      financial_year: fy,
    });
  }

  // Fallback for visit_report when docChecklist has not loaded yet
  if (!isVisitReportUploaded && canUploadVisitReport && !coveredTypes.has("visit_report")) {
    slots.push({
      slotKey: "visit_report",
      document_type: "visit_report",
      display_name: "Physical Visit Report",
      requirement: "Mandatory — Maker or AGM must conduct physical visit and upload report",
      staff_only: true,
    });
  }

  return slots;
}

export function getEffectiveDsaCode(dsa: any): string {
  if (!dsa) return "";
  const codeVal = dsa.dsa_code ?? dsa.dsaCode;
  if (codeVal) {
    if (typeof codeVal === "object" && codeVal.code) {
      return String(codeVal.code).trim();
    }
    if (typeof codeVal === "string" && codeVal.trim().length > 0) {
      return codeVal.trim();
    }
  }
  return typeof dsa.code === "string"
    ? dsa.code
    : dsa.id
      ? `DSA-${dsa.id}`
      : "";
}

export function getDocDisplayStatus(
  status?: string,
  isChecker?: boolean,
): string {
  if (!status) return "";
  const s = String(status).trim();
  const checker = isChecker !== undefined ? isChecker : isCheckerLoggedIn();
  if (s.toUpperCase() === "VERIFIED" || s.toUpperCase() === "CHECKED") {
    return checker ? "Checked" : "Verified";
  }
  return s;
}

export type DocumentSubTab = "all" | "kyc" | "exp" | "other";

function classifyCategoryString(raw: string): DocumentSubTab | null {
  const s = raw.toLowerCase().replace(/[\s-]+/g, "_");
  if (!s) return null;

  // Explicit Other Documents types take precedence over any keyword ambiguity
  if (
    s === "other_document" ||
    s === "other_documents" ||
    s === "other_docs" ||
    s === "other" ||
    s.includes("consent") ||
    s.includes("dpdp") ||
    s.includes("visit_report") ||
    s.includes("brief_profile") ||
    s.includes("dsa_profile") ||
    s.includes("rent_agreement") ||
    s.includes("rental_agreement") ||
    s.includes("lease_agreement") ||
    s.includes("address_proof") ||
    s.includes("utility_bill") ||
    s.includes("electricity_bill") ||
    s.includes("partnership_deed") ||
    s.includes("board_resolution") ||
    s.includes("application_form") ||
    s.includes("due_diligence") ||
    s.includes("dd_review") ||
    s.includes("empanelment_letter")
  ) {
    return "other";
  }

  // Experience Certificates & Financials: education, GST, experience, ITRs
  if (
    s.includes("education") ||
    s.includes("qualification") ||
    /(^|_)gst(_|$)/.test(s) ||
    s.includes("gstin") ||
    s.includes("experience") ||
    s.includes("exp_cert") ||
    /(^|_)itr(_|$)/.test(s) ||
    s.includes("itr_year") ||
    s.includes("it_return") ||
    s.includes("tax_return") ||
    s.includes("financial_statement")
  ) {
    return "exp";
  }

  // KYC: PAN, Aadhaar, Photograph, Business Licenses (Udyam/Shop Act), CIBIL, Bank proof
  if (
    /(^|_)pan(_|$)/.test(s) ||
    s.includes("pancard") ||
    s.includes("pan_card") ||
    s.includes("aadhaar") ||
    s.includes("aadhar") ||
    s.includes("photo") ||
    s.includes("udyam") ||
    s.includes("shop_act") ||
    s.includes("shopact") ||
    s.includes("business_license") ||
    s.includes("business_licence") ||
    s.includes("trade_license") ||
    s.includes("cibil") ||
    s.includes("msme") ||
    s.includes("cin_llpin") ||
    s.includes("moa_aoa") ||
    /(^|_)bank(_|$)/.test(s) ||
    s.includes("cheque") ||
    s.includes("passbook") ||
    s.includes("bav")
  ) {
    return "kyc";
  }

  return null;
}

export function getDocumentCategory(docOrType?: any): DocumentSubTab {
  if (!docOrType) return "other";

  if (typeof docOrType === "string") {
    return classifyCategoryString(docOrType) ?? "other";
  }

  // Classify strictly by canonical document_type / type first so arbitrary upload file names never hijack subtabs
  const typeText = `${docOrType.document_type || ""} ${docOrType.type || ""}`.trim();
  const byType = classifyCategoryString(typeText);
  if (byType) return byType;

  const displayText = `${docOrType.display_name || ""}`.trim();
  const byDisplay = classifyCategoryString(displayText);
  if (byDisplay) return byDisplay;

  const fileText = `${docOrType.file_name || ""}`.trim();
  return classifyCategoryString(fileText) ?? "other";
}

export function DocumentViewerBody({
  previewDoc,
  dsaId,
  isBankUser,
  effectiveStatus,
  canVerifyDoc = true,
  verificationRoleNote,
  showFooterClose = true,
  showMetaToolbar = true,
  onVerify,
  onReject,
  onClose,
}: {
  previewDoc: any;
  dsaId?: number | string;
  isBankUser: boolean;
  effectiveStatus: string;
  canVerifyDoc?: boolean;
  verificationRoleNote?: string;
  showFooterClose?: boolean;
  showMetaToolbar?: boolean;
  onVerify?: () => Promise<void>;
  onReject?: () => Promise<void>;
  onClose?: () => void;
}) {
  const [useFallback, setUseFallback] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [imgLoading, setImgLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const url = getDocumentUrl(previewDoc, dsaId, useFallback);
  const fileName = (
    previewDoc.file_name ||
    previewDoc.file_path ||
    ""
  ).toLowerCase();
  const isImage =
    fileName.endsWith(".jpg") ||
    fileName.endsWith(".jpeg") ||
    fileName.endsWith(".png") ||
    fileName.endsWith(".webp") ||
    fileName.endsWith(".gif") ||
    fileName.endsWith(".svg");
  const isPdf = fileName.endsWith(".pdf") || (!isImage && url.includes(".pdf"));
  const extMatch = fileName.match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  const fileExt = (
    extMatch ? extMatch[1] : isPdf ? "pdf" : isImage ? "image" : "doc"
  ).toUpperCase();

  const embedUrl = useMemo(() => {
    if (!url) return "";
    if (isPdf) {
      // #toolbar=0 suppresses the top black/gray PDF toolbar (page controls, download, print)
      // #navpanes=0 suppresses the left sidebar thumbnail pages view
      // #pagemode=none prevents opening document pages outline or thumbnail panel
      // #view=FitH fits page horizontally for required standard viewing size
      const [base, hash] = url.split("#");
      const pdfParams =
        "toolbar=0&navpanes=0&scrollbar=1&pagemode=none&view=FitH";
      return hash ? `${base}#${pdfParams}&${hash}` : `${base}#${pdfParams}`;
    }
    return url;
  }, [url, isPdf]);

  const handleAction = async (action: () => Promise<void>) => {
    try {
      setSubmitting(true);
      await action();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 space-y-3">
      {/* Meta Toolbar */}
      {showMetaToolbar && !isDdReviewReportDocument(previewDoc) && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 bg-slate-50/90 rounded-lg border border-slate-200/80 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge status={getDocDisplayStatus(effectiveStatus)} />
            <span className="font-mono font-semibold text-[10px] px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200 shadow-2xs uppercase">
              {fileExt}
            </span>
            {previewDoc.size ? (
              <span className="text-slate-500 text-[11px]">
                {previewDoc.size}
              </span>
            ) : null}
            {previewDoc.owner_name ? (
              <span className="text-slate-600 text-[11px] border-l border-slate-200 pl-2">
                Owner:{" "}
                <span className="font-medium text-slate-800">
                  {previewDoc.owner_name}
                </span>
              </span>
            ) : null}
          </div>
          {url ? (
            <div className="flex items-center gap-2">
              <a
                href={`${url}${url.includes("?") ? "&" : "?"}download=1`}
                download={
                  previewDoc.file_name ||
                  (isApplicationFormDocument(previewDoc)
                    ? `dsa_application_form_${dsaId || previewDoc.dsa_id || "document"}.pdf`
                    : isCibilReportDocument(previewDoc)
                      ? `cibil_consumer_report_${dsaId || previewDoc.dsa_id || "report"}.pdf`
                      : "document.pdf")
                }
                className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-slate-900 font-semibold px-2.5 py-1 rounded-md bg-white border border-slate-200 shadow-2xs hover:bg-slate-50 transition-colors"
              >
                <Download className="h-3.5 w-3.5 text-slate-600" />
                Download
              </a>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-semibold px-2.5 py-1 rounded-md bg-white border border-slate-200 shadow-2xs hover:bg-slate-50 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5 text-blue-600" />
                Open in new tab
              </a>
            </div>
          ) : null}
        </div>
      )}

      {/* Main Preview Box */}
      <div className="flex-1 min-h-0 relative w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs flex items-center justify-center">
        {!url ? (
          <div className="p-8 text-center text-slate-500">
            <FileText className="h-10 w-10 mx-auto mb-2 text-slate-400" />
            <p className="text-xs font-semibold text-slate-700">
              No preview URL available
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              This document cannot be previewed online.
            </p>
          </div>
        ) : isImage ? (
          imgError ? (
            <div className="flex flex-col items-center justify-center p-6 text-center max-w-sm mx-auto">
              <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mb-2.5 text-amber-600 shadow-2xs">
                <FileText className="h-5 w-5" />
              </div>
              <p className="text-xs font-bold text-slate-800">
                Unable to preview document
              </p>
              <p className="text-[11px] text-slate-500 mt-1 mb-3 leading-relaxed">
                The document could not be rendered from the storage server (
                {previewDoc.file_name || previewDoc.file_path || "document"}).
              </p>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => {
                    setImgError(false);
                    setUseFallback((prev) => !prev);
                    setImgLoading(true);
                  }}
                  size="sm"
                  type="button"
                  variant="outline"
                  className="text-xs"
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Retry
                </Button>
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in new tab
                  </a>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="relative flex items-center justify-center w-full h-full min-h-[200px]">
              {imgLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-100/60 backdrop-blur-2xs z-10">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={previewDoc.file_name || "Document preview"}
                onLoad={() => setImgLoading(false)}
                onError={() => {
                  if (
                    !useFallback &&
                    (previewDoc.file_path || previewDoc.file_url)
                  ) {
                    setUseFallback(true);
                    setImgLoading(true);
                  } else {
                    setImgError(true);
                    setImgLoading(false);
                  }
                }}
                className={cn(
                  "max-h-full w-auto max-w-full object-contain rounded-lg shadow-sm border border-slate-200/80 bg-white transition-opacity duration-200",
                  imgLoading ? "opacity-0" : "opacity-100",
                )}
              />
            </div>
          )
        ) : isPdf ? (
          <iframe
            src={embedUrl}
            title={previewDoc.file_name || "PDF Document"}
            className="w-full h-full border-0 bg-white"
          />
        ) : (
          <iframe
            src={embedUrl}
            title={previewDoc.file_name || "Document"}
            className="w-full h-full border-0 bg-white"
          />
        )}
      </div>

      {/* Footer Controls */}
      <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          {previewDoc.uploaded_at ? (
            <>
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>
                Uploaded{" "}
                {new Date(previewDoc.uploaded_at).toLocaleString([], {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-2 flex-wrap">
          {!isApplicationFormDocument(previewDoc) &&
          !isDdReviewReportDocument(previewDoc) &&
          !isCibilReportDocument(previewDoc) &&
          isBankUser &&
          effectiveStatus !== "Verified" &&
          effectiveStatus !== "Failed" ? (
            canVerifyDoc ? (
              <Button
                onClick={() => onVerify && handleAction(onVerify)}
                disabled={submitting}
                size="sm"
                type="button"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-3.5 py-1.5 h-auto rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Verify Document
              </Button>
            ) : verificationRoleNote ? (
              <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                {verificationRoleNote}
              </span>
            ) : null
          ) : null}
          {url ? (
            <a
              href={`${url}${url.includes("?") ? "&" : "?"}download=1`}
              download={
                previewDoc.file_name ||
                (isApplicationFormDocument(previewDoc)
                  ? `dsa_application_form_${dsaId || previewDoc.dsa_id || "document"}.pdf`
                  : isCibilReportDocument(previewDoc)
                    ? `cibil_consumer_report_${dsaId || previewDoc.dsa_id || "report"}.pdf`
                    : "document.pdf")
              }
              className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-slate-900 font-medium px-3.5 py-1.5 h-auto rounded-lg border border-slate-200 bg-white hover:bg-slate-50 shadow-2xs transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-slate-600" />
              Download
            </a>
          ) : null}
          {showFooterClose && onClose ? (
            <Button
              onClick={onClose}
              disabled={submitting}
              type="button"
              variant="secondary"
              size="sm"
              className="text-xs px-3.5 py-1.5 h-auto rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors"
            >
              Close
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function getCleanRemark(str?: any): string {
  if (!str || typeof str !== "string") return "";
  const trimmed = str.trim();
  const legacyFallbacks = [
    "Checker DD observations updated.",
    "No specific remarks recorded by Checker.",
    "No specific observations recorded by Checker.",
    "No observations recorded.",
    "No remarks",
    "Due diligence completed and documents verified.",
    "Due diligence review completed and verified against submitted documents.",
    "Due diligence completed and verified against application documents.",
    "Due diligence completed and verified against entity documents.",
    "Recommended for sanction based on due diligence findings.",
    "Recommended for sanction based on due diligence findings",
    "Recommended.",
    "Appraised and recommended.",
    "Sanctioned and approved.",
    "Satisfactory track record.",
    "Recommended for HO sanction.",
    "Recommended for HO credit sanction.",
    "Case sanctioned by HO Credit Head on full review of due diligence, verification checks, and policy compliance.",
    "Pending recommendation from Sub-Region Head.",
    "Pending review from HO Credit Officer.",
    "Pending final approval decision from HO Credit Head.",
    "Pending recommendation from Region Head.",
  ];
  if (legacyFallbacks.includes(trimmed)) {
    return "";
  }
  return trimmed;
}

export function getDsaWorkflowLevelInfo(
  currentUserRole: string | undefined,
  dsa: any | null,
): ApprovalStepLevelInfo {
  if (!dsa) {
    return {
      currentLevel: 1,
      levelName: "Maker Intake & Verification",
      stageTitle: "Application + Documents + Consent",
      roleName: "Maker (Branch / Sub-Region / DSA)",
      authorityTitle: "Initiator",
      actionOptions: "Create / Edit / Submit",
      canUserApprove: false,
      actionLabel: "Submit to Checker",
      nextLevelName: "Checker Due Diligence",
      isFinalStep: false,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  const onboardingStatus = String(
    dsa.onboarding_status || dsa.status || "",
  ).toUpperCase();
  const agreementStatus = String(dsa.agreement_status || "").toUpperCase();
  const operationalStatus = String(dsa.operational_status || "").toUpperCase();
  const isCompleted =
    onboardingStatus === "APPROVED" ||
    onboardingStatus === "AGREEMENT_PENDING" ||
    onboardingStatus === "AGREEMENT_COMPLETED" ||
    agreementStatus === "SIGNED_VERIFIED" ||
    operationalStatus === "ACTIVE";
  const isRejected = onboardingStatus === "REJECTED";

  if (isCompleted || isRejected) {
    const isChecker =
      (currentUserRole || "").toLowerCase().includes("checker") ||
      isCheckerLoggedIn();
    return {
      currentLevel: dsa.current_approval_level || 7,
      levelName: isCompleted
        ? isChecker
          ? "Approved & Checked"
          : "Approved & Verified"
        : "Rejected",
      stageTitle: isCompleted
        ? isChecker
          ? "Approved & Checked"
          : "Approved & Verified"
        : "Rejected",
      roleName: "N/A",
      authorityTitle: isCompleted ? "Approving Authority" : "N/A",
      actionOptions: "N/A",
      canUserApprove: false,
      actionLabel: isCompleted ? "Approved" : "Rejected",
      nextLevelName: "Completed",
      isFinalStep: true,
      isDeviationStep: false,
      isCompleted,
      isRejected,
    };
  }

  const level = Number(dsa.current_approval_level || 1);
  const normRole = (currentUserRole || "")
    .toUpperCase()
    .replace(/[\s_-]+/g, "");
  const isSuperAdmin =
    normRole === "DSAMANAGER" ||
    normRole === "ADMIN" ||
    normRole === "SUPERADMIN" ||
    currentUserRole === "DSA Manager" ||
    currentUserRole === "Admin";

  if (level === 1) {
    const canApprove =
      isSuperAdmin ||
      normRole === "MAKER" ||
      normRole === "BRANCHUSER" ||
      normRole === "BRANCHMAKER" ||
      normRole === "STAFF" ||
      normRole === "ASSISTANTMANAGER";
    return {
      currentLevel: 1,
      levelName: "Maker Intake & Verification",
      stageTitle: "Application + Documents + Consent",
      roleName: "Maker (Branch / Sub-Region / DSA)",
      authorityTitle: "Initiator",
      actionOptions: "Create / Edit / Submit",
      canUserApprove: canApprove,
      actionLabel: "Approve & Submit to Checker",
      nextLevelName: "Checker Due Diligence",
      isFinalStep: false,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  if (level === 2) {
    const canApprove =
      isSuperAdmin ||
      normRole === "CHECKER" ||
      normRole === "BRANCHCHECKER" ||
      normRole === "MANAGER";
    return {
      currentLevel: 2,
      levelName: "Checker Due Diligence",
      stageTitle: "Due Diligence cum Recommendation Note",
      roleName: "Checker (Sub-Region Staff)",
      authorityTitle: "Checker",
      actionOptions: "Complete DD Note / API checks / Submit",
      canUserApprove: canApprove,
      actionLabel: "Submit to Sub-Region Head",
      nextLevelName: "Sub-Region Head Review",
      isFinalStep: false,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  if (level === 3) {
    const canApprove =
      isSuperAdmin ||
      normRole === "SUBREGIONHEAD" ||
      normRole === "SUBREGIONSTAFF" ||
      normRole === "SUBREGIONCHECKER" ||
      normRole === "AGM" ||
      currentUserRole === "Sub-Region Head";
    return {
      currentLevel: 3,
      levelName: "Sub-Region Head Review",
      stageTitle: "Sub-Region Head Review",
      roleName: "Sub-Region Head (AGM)",
      authorityTitle: "1st Recommending Authority",
      actionOptions: "Recommend / Reject / Revert",
      canUserApprove: canApprove,
      actionLabel: "Recommend to DGM",
      nextLevelName: "DGM Recommendation",
      isFinalStep: false,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  if (level === 4) {
    const canApprove =
      isSuperAdmin ||
      normRole === "DGM" ||
      normRole === "DEPUTYGENERALMANAGER" ||
      currentUserRole === "DGM" ||
      currentUserRole === "Deputy General Manager";
    return {
      currentLevel: 4,
      levelName: "DGM Recommendation",
      stageTitle: "DGM Recommendation",
      roleName: "DGM (where posted)",
      authorityTitle: "2nd Recommending Authority",
      actionOptions: "Recommend / Reject / Revert",
      canUserApprove: canApprove,
      actionLabel: "Recommend to Region Head",
      nextLevelName: "Region Head Review",
      isFinalStep: false,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  if (level === 5) {
    const canApprove =
      isSuperAdmin ||
      normRole === "REGIONHEAD" ||
      normRole === "REGIONALHEAD" ||
      normRole === "BRANCHREGIONALHEAD" ||
      currentUserRole === "Region Head" ||
      currentUserRole === "Branch Regional Head";
    return {
      currentLevel: 5,
      levelName: "Region Head Review",
      stageTitle: "Region Head Review",
      roleName: "Region Head",
      authorityTitle: "3rd Recommending Authority",
      actionOptions: "Recommend / Reject / Revert",
      canUserApprove: canApprove,
      actionLabel: "Recommend to HO Credit Officer",
      nextLevelName: "HO Credit Officer Review",
      isFinalStep: false,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  if (level === 6) {
    const canApprove =
      isSuperAdmin ||
      normRole === "HOCREDITOFFICER" ||
      normRole === "CREDITOFFICER" ||
      normRole === "HOCREDIT" ||
      normRole === "DSACREDIT" ||
      currentUserRole === "HO Credit Officer" ||
      currentUserRole === "DSA Credit";
    return {
      currentLevel: 6,
      levelName: "HO Credit Appraisal",
      stageTitle: "HO Credit Appraisal",
      roleName: "HO Credit Officer (AGM)",
      authorityTitle: "Credit AGM",
      actionOptions: "Recommend / Reject",
      canUserApprove: canApprove,
      actionLabel: "Recommend to HO Credit Head",
      nextLevelName: "HO Credit Head Final Approval",
      isFinalStep: false,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  if (level === 7) {
    const canApprove =
      isSuperAdmin ||
      normRole === "HOCREDITHEAD" ||
      normRole === "CREDITHEAD" ||
      normRole === "HEADOFFICECREDITHEAD" ||
      currentUserRole === "HO Credit Head";
    return {
      currentLevel: 7,
      levelName: "HO Credit Head Final Approval",
      stageTitle: "Final Approval & Sanction",
      roleName: "HO Credit Head",
      authorityTitle: "Approving Authority",
      actionOptions: "Approve / Reject / Revert",
      canUserApprove: canApprove,
      actionLabel: "Final Approval",
      nextLevelName: "Approved & Active",
      isFinalStep: true,
      isDeviationStep: false,
      isCompleted: false,
      isRejected: false,
    };
  }

  return {
    currentLevel: level,
    levelName: "Reviewer Approval",
    stageTitle: "Reviewer Approval",
    roleName: "Reviewer",
    authorityTitle: "Recommending Authority",
    actionOptions: "Recommend / Reject / Revert",
    canUserApprove: isSuperAdmin,
    actionLabel: "Approve",
    nextLevelName: "Next Step",
    isFinalStep: false,
    isDeviationStep: false,
    isCompleted: false,
    isRejected: false,
  };
}

export function DsaWorkflowChevronBar({
  dsa,
  workflowLevelInfo,
  onSelectStage,
}: {
  dsa: any;
  workflowLevelInfo?: any;
  onSelectStage?: (stageLevel: number) => void;
}) {
  if (!dsa) return null;

  const currentLevel = Number(dsa.current_approval_level || 1);
  const onboardingStatus = String(
    dsa.onboarding_status || dsa.status || "",
  ).toUpperCase();
  const agreementStatus = String(dsa.agreement_status || "").toUpperCase();
  const operationalStatus = String(dsa.operational_status || "").toUpperCase();

  const isApproved =
    onboardingStatus === "APPROVED" ||
    onboardingStatus === "AGREEMENT_PENDING" ||
    onboardingStatus === "AGREEMENT_COMPLETED" ||
    agreementStatus === "SIGNED_VERIFIED" ||
    operationalStatus === "ACTIVE" ||
    Boolean(workflowLevelInfo?.isCompleted);

  const isRejected =
    onboardingStatus === "REJECTED" || Boolean(workflowLevelInfo?.isRejected);

  const approvals: any[] = Array.isArray(dsa.approvals) ? dsa.approvals : [];

  const stages = [
    {
      level: 1,
      roleName: "Maker",
      fullName: "L1: Maker Intake & Verification",
      stageCode: "LEVEL_1_MAKER",
    },
    {
      level: 2,
      roleName: "Checker",
      fullName: "L2: Checker Due Diligence",
      stageCode: "LEVEL_2_CHECKER",
    },
    {
      level: 3,
      roleName: "Sub-Region Head",
      fullName: "L3: Sub-Region Head Review (AGM)",
      stageCode: "LEVEL_3_SUB_REGION",
      altStageCode: "LEVEL_3_SUB_REGION_HEAD",
    },
    {
      level: 4,
      roleName: "DGM",
      fullName: "L4: DGM Recommendation",
      stageCode: "LEVEL_4_DGM",
      isConditional: true,
    },
    {
      level: 5,
      roleName: "Region Head",
      fullName: "L5: Region Head Review",
      stageCode: "LEVEL_5_REGION_HEAD",
    },
    {
      level: 6,
      roleName: "HO Credit Officer",
      fullName: "L6: HO Credit Appraisal (AGM)",
      stageCode: "LEVEL_6_HO_CREDIT_OFFICER",
    },
    {
      level: 7,
      roleName: "HO Credit Head",
      fullName: "L7: HO Credit Head Final Approval",
      stageCode: "LEVEL_7_HO_CREDIT_HEAD",
    },
  ];

  // A stage can hold several rows over time (e.g. an actioned QUERY row plus a
  // re-armed PENDING placeholder after the Maker resolves the query). Pick the
  // latest ACTIONED row (fallback: newest row) so resolved queries stop
  // rendering orange on stages that already actioned.
  const pickStageRecord = (stage: (typeof stages)[number]) => {
    const rows = approvals
      .filter(
        (a: any) =>
          Number(a.approval_level) === stage.level ||
          a.stage_code === stage.stageCode ||
          (stage.altStageCode && a.stage_code === stage.altStageCode),
      )
      .sort((a: any, b: any) => {
        const aT = a.actioned_at ? new Date(a.actioned_at).getTime() : 0;
        const bT = b.actioned_at ? new Date(b.actioned_at).getTime() : 0;
        if (aT !== bT) return bT - aT;
        return Number(b.id ?? 0) - Number(a.id ?? 0);
      });
    return rows[0];
  };

  // Query is "open" only while the Maker (L1) still has to resolve it.
  const queryOpen =
    onboardingStatus === "DOCUMENT_PENDING" ||
    onboardingStatus === "QUERY" ||
    onboardingStatus === "CALLBACK";

  const stageStates = stages.map((stage) => {
    const record = pickStageRecord(stage);

    const recordStatus = String(
      record?.status || record?.action || "",
    ).toUpperCase();

    // RE_ALLOCATE / FORWARD hand the case to a named authority. Checked FIRST so
    // a genuinely actioned stage can never be mislabelled "DGM (Skipped)" by
    // the branch below — that is what made a level-jumping re-allocation read
    // as a bypassed stage. If the case is still sitting at this same level
    // (e.g. L3 -> L3 hand-off), it stays ACTIVE, just re-assigned.
    if (recordStatus === "REALLOCATED" || recordStatus === "FORWARDED") {
      const stillActiveHere = currentLevel === stage.level && !isRejected;
      return {
        ...stage,
        state: stillActiveHere ? ("ACTIVE" as const) : ("COMPLETED" as const),
        displayLabel: stage.roleName,
        details:
          record?.remarks ||
          (recordStatus === "REALLOCATED"
            ? `Re-allocated from ${stage.roleName} to another authority`
            : `Forwarded from ${stage.roleName} to another authority`),
        approver: record?.user_name || null,
        timestamp: record?.created_at || null,
      };
    }

    // Generalised bypass detection (any role / any conditional step).
    //
    // `dsa.branch_dgm_posted` / `dgm_skipped` flags are still honoured for L4
    // because they are authoritative for the DGM_POSTING condition, but a stage
    // that the case simply routed past is now detected for EVERY level from the
    // approval rows: no actioned row of its own + the case is already beyond it.
    const bypassedWording = resolveStageBypassShared({
      approvals: dsa?.approvals,
      level: stage.level,
      stageCode: stage.stageCode,
      currentLevel,
    });

    const dgmFlagSaysSkipped =
      stage.level === 4 &&
      (dsa.branch_dgm_posted === false ||
        (dsa as any)?.dgm_skipped === true ||
        recordStatus === "SKIPPED" ||
        recordStatus === "SKIP");

    const isStageSkipped = Boolean(bypassedWording) || dgmFlagSaysSkipped;

    if (isStageSkipped) {
      return {
        ...stage,
        state: "SKIPPED" as const,
        displayLabel:
          stage.level === 4 ? "DGM (Skipped)" : `${stage.roleName} (Skipped)`,
        details: bypassedWording ?? "Bypassed (No DGM posted for branch)",
        approver: record?.user_name || null,
        timestamp: record?.created_at || null,
      };
    }

    if (
      recordStatus === "REJECTED" ||
      recordStatus === "REJECT" ||
      (isRejected && currentLevel === stage.level)
    ) {
      return {
        ...stage,
        state: "REJECTED" as const,
        displayLabel: stage.roleName,
        details:
          record?.remarks ||
          dsa.rejection_reason ||
          dsa.status_reason ||
          "Application Rejected",
        approver: record?.user_name || null,
        timestamp: record?.created_at || null,
      };
    }

    if (
      recordStatus === "REVERTED" ||
      recordStatus === "REVERT" ||
      (currentLevel === stage.level && onboardingStatus === "REVERTED")
    ) {
      return {
        ...stage,
        state: "REVERTED" as const,
        displayLabel: stage.roleName,
        details: record?.remarks || "Reverted back for corrections",
        approver: record?.user_name || null,
        timestamp: record?.created_at || null,
      };
    }

    // Orange (query/callback) only while the query is genuinely open:
    //  - the stage itself last actioned QUERY/CALLED_BACK and the case is still
    //    awaiting Maker resolution, or
    //  - the open query target (L1 Maker) is the active stage.
    // Once the Maker re-submits, DOCUMENT_PENDING is cleared and the stage
    // renders COMPLETED (green) / ACTIVE (blue) like a normal flow.
    if (
      recordStatus === "CALLBACK" ||
      recordStatus === "CALLED_BACK" ||
      ((recordStatus === "QUERY" || recordStatus === "QUERY_RAISED") &&
        queryOpen) ||
      (queryOpen && currentLevel === stage.level && stage.level === 1)
    ) {
      return {
        ...stage,
        state: "CALLBACK" as const,
        displayLabel: stage.roleName,
        details:
          record?.remarks ||
          // CALL_BACK rows store remarks = null by design (the caller's message
          // belongs to the audit trail), so fall back to the DSA status_reason
          // when it describes this exact action.
          (String(dsa?.status_reason_action ?? "").toUpperCase() ===
          "CALLED_BACK"
            ? dsa.status_reason
            : null) ||
          (onboardingStatus === "DOCUMENT_PENDING"
            ? "Pending document resolution"
            : "Query / Callback raised"),
        approver: record?.user_name || null,
        timestamp: record?.created_at || null,
      };
    }

    const isRecordApproved =
      recordStatus === "APPROVED" ||
      recordStatus === "RECOMMENDED" ||
      recordStatus === "SUBMITTED" ||
      recordStatus === "APPROVE" ||
      recordStatus === "RECOMMEND" ||
      recordStatus === "SUBMIT";

    if (isApproved || isRecordApproved || currentLevel > stage.level) {
      return {
        ...stage,
        state: "COMPLETED" as const,
        displayLabel: stage.roleName,
        details:
          record?.remarks || `Completed & forwarded by ${stage.roleName}`,
        approver: record?.user_name || null,
        timestamp: record?.created_at || null,
      };
    }

    if (currentLevel === stage.level && !isRejected) {
      return {
        ...stage,
        state: "ACTIVE" as const,
        displayLabel: stage.roleName,
        details: `Currently in review at ${stage.fullName}`,
        approver: null,
        timestamp: null,
      };
    }

    return {
      ...stage,
      state: "PENDING" as const,
      displayLabel: stage.roleName,
      details: `Upcoming step: ${stage.fullName}`,
      approver: null,
      timestamp: null,
    };
  });

  const STAGE_THEMES: Record<
    string,
    {
      bg: string;
      hoverBg: string;
      fill: string;
      hoverFill: string;
      text: string;
    }
  > = {
    COMPLETED: {
      bg: "bg-emerald-600",
      hoverBg: "bg-emerald-700",
      fill: "#059669",
      hoverFill: "#047857",
      text: "text-white font-semibold",
    },
    ACTIVE: {
      bg: "bg-blue-600",
      hoverBg: "bg-blue-700",
      fill: "#2563eb",
      hoverFill: "#1d4ed8",
      text: "text-white font-semibold",
    },
    REVERTED: {
      bg: "bg-amber-500",
      hoverBg: "bg-amber-600",
      fill: "#f59e0b",
      hoverFill: "#d97706",
      text: "text-white font-semibold",
    },
    CALLBACK: {
      bg: "bg-orange-500",
      hoverBg: "bg-orange-600",
      fill: "#f97316",
      hoverFill: "#ea580c",
      text: "text-white font-semibold",
    },
    REJECTED: {
      bg: "bg-rose-600",
      hoverBg: "bg-rose-700",
      fill: "#e11d48",
      hoverFill: "#be123c",
      text: "text-white font-semibold",
    },
    SKIPPED: {
      bg: "bg-slate-200",
      hoverBg: "bg-slate-200",
      fill: "#e2e8f0",
      hoverFill: "#e2e8f0",
      text: "text-slate-400 line-through",
    },
    PENDING: {
      bg: "bg-slate-100",
      hoverBg: "bg-slate-200",
      fill: "#f1f5f9",
      hoverFill: "#e2e8f0",
      text: "text-slate-700",
    },
  };

  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);

  const barContent = (
    <div className="w-full h-full flex items-center py-2">
      <div className="w-full overflow-x-auto no-scrollbar py-0.5">
        <div
          className="flex items-stretch w-full min-w-[760px] h-9 rounded-lg border border-slate-200/90 bg-white shadow-2xs overflow-hidden"
          style={{ isolation: "isolate" }}
        >
          {stageStates.map((stage, index) => {
            const isFirst = index === 0;
            const isLast = index === stageStates.length - 1;
            const isHovered = hoveredLevel === stage.level;
            const theme = STAGE_THEMES[stage.state] || STAGE_THEMES.PENDING;
            const currentBg = isHovered ? theme.hoverBg : theme.bg;
            const currentFill = isHovered ? theme.hoverFill : theme.fill;

            const tooltipText = `${stage.fullName}\nStatus: ${stage.state}${
              stage.approver ? `\nActioned by: ${stage.approver}` : ""
            }${stage.timestamp ? `\nDate: ${formatDate(stage.timestamp)}` : ""}${
              stage.details ? `\nRemarks: ${stage.details}` : ""
            }`;

            return (
              <div
                key={stage.level}
                onClick={() => onSelectStage?.(stage.level)}
                onMouseEnter={() => setHoveredLevel(stage.level)}
                onMouseLeave={() => setHoveredLevel(null)}
                role="button"
                tabIndex={0}
                className={cn(
                  "relative flex-1 min-w-0 flex items-center justify-center text-xs select-none transition-colors duration-150 h-full cursor-pointer",
                  isFirst
                    ? "pl-3.5 pr-5"
                    : isLast
                      ? "pl-6 pr-3.5"
                      : "pl-6 pr-5",
                  currentBg,
                  theme.text,
                )}
                style={{
                  zIndex: stageStates.length - index,
                }}
                title={tooltipText}
              >
                <div className="flex items-center justify-center gap-1.5 truncate px-1">
                  {stage.state === "COMPLETED" && (
                    <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                  )}
                  {stage.state === "ACTIVE" && (
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                    </span>
                  )}
                  {stage.state === "REVERTED" && (
                    <RotateCcw className="w-3.5 h-3.5 shrink-0 stroke-[2]" />
                  )}
                  {stage.state === "CALLBACK" && (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 stroke-[2]" />
                  )}
                  {stage.state === "REJECTED" && (
                    <X className="w-3.5 h-3.5 shrink-0 stroke-[2]" />
                  )}
                  <span
                    className={cn(
                      "truncate font-medium",
                      stage.state === "SKIPPED" &&
                        "text-slate-400 line-through",
                    )}
                  >
                    {stage.displayLabel}
                  </span>
                </div>

                {!isLast && (
                  <svg
                    className="absolute inset-y-0 -right-[18px] w-[18px] pointer-events-none z-20 overflow-visible"
                    viewBox="0 0 18 34"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M -1,-2 L 4.25,-2 A 20 20 0 0 1 4.25,36 L -1,36 Z"
                      fill={currentFill}
                      className="transition-colors duration-150"
                    />
                    <path
                      d="M 4.25,-2 A 20 20 0 0 1 4.25,36"
                      stroke="#ffffff"
                      strokeWidth="3.5"
                      fill="none"
                    />
                  </svg>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return <div className="mb-4 w-full flex justify-center">{barContent}</div>;
}

export function DsaApprovalStepper({ dsa }: { dsa: any }) {
  if (!dsa) return null;
  const currentLevel = Number(dsa.current_approval_level || 1);
  const onboardingStatus = String(
    dsa.onboarding_status || dsa.status || "",
  ).toUpperCase();
  const agreementStatus = String(dsa.agreement_status || "").toUpperCase();
  const operationalStatus = String(dsa.operational_status || "").toUpperCase();
  const isApproved =
    onboardingStatus === "APPROVED" ||
    onboardingStatus === "AGREEMENT_PENDING" ||
    onboardingStatus === "AGREEMENT_COMPLETED" ||
    agreementStatus === "SIGNED_VERIFIED" ||
    operationalStatus === "ACTIVE";
  const isRejected = onboardingStatus === "REJECTED";

  // Query state is only "open" while the Maker (L1) still has to resolve it.
  const queryOpen =
    onboardingStatus === "DOCUMENT_PENDING" ||
    onboardingStatus === "QUERY" ||
    onboardingStatus === "CALLBACK";

  const steps = [
    {
      level: 1,
      stageNumber: "Stage 1",
      name: "Application + Documents + Consent",
      role: "Maker (Branch / Sub-Region / DSA)",
      authority: "Initiator",
      actionOptions: "Create / Edit / Submit",
    },
    {
      level: 2,
      stageNumber: "Stage 2",
      name: "Due Diligence cum Recommendation Note",
      role: "Checker (Sub-Region Staff)",
      authority: "Checker",
      actionOptions: "Complete DD Note / API checks / Submit",
    },
    {
      level: 3,
      stageNumber: "Stage 3",
      name: "Recommendation — Stage 1",
      role: "Sub-Region Head (AGM)",
      authority: "1st Recommending Authority",
      actionOptions: "Recommend / Reject / Revert",
    },
    {
      level: 4,
      stageNumber: "Stage 4",
      name: "Recommendation — Stage 2",
      role: "DGM (where posted)",
      authority: "2nd Recommending Authority",
      actionOptions: "Recommend / Reject / Revert",
    },
    {
      level: 5,
      stageNumber: "Stage 5",
      name: "Recommendation — Stage 3",
      role: "Region Head",
      authority: "3rd Recommending Authority",
      actionOptions: "Recommend / Reject / Revert",
    },
    {
      level: 6,
      stageNumber: "Stage 6",
      name: "Recommendation — Stage 4",
      role: "HO Credit Officer (AGM)",
      authority: "Credit AGM",
      actionOptions: "Recommend / Reject / Revert",
    },
    {
      level: 7,
      stageNumber: "Stage 7",
      name: "Final Approval",
      role: "HO Credit Head",
      authority: "Approving Authority",
      actionOptions: "Approve / Reject",
    },
  ];

  const getStepRecord = (stepLevel: number) => {
    if (Array.isArray(dsa.approvals) && dsa.approvals.length > 0) {
      // Prefer the latest ACTIONED row so a resolved QUERY row is not treated
      // as the stage's current status (stale amber "Query" cards).
      const match = dsa.approvals
        .filter((a: any) => Number(a.approval_level) === stepLevel)
        .sort((a: any, b: any) => {
          const aT = a.actioned_at ? new Date(a.actioned_at).getTime() : 0;
          const bT = b.actioned_at ? new Date(b.actioned_at).getTime() : 0;
          if (aT !== bT) return bT - aT;
          return Number(b.id ?? 0) - Number(a.id ?? 0);
        })[0];
      if (match) return match;
    }
    if (isApproved) return { status: "APPROVED", remarks: "Approved" };
    if (isRejected && currentLevel === stepLevel)
      return {
        status: "REJECTED",
        remarks: dsa.rejection_reason || dsa.rejectionReason || "Rejected",
      };
    if (currentLevel > stepLevel)
      return { status: "APPROVED", remarks: "Completed" };
    if (currentLevel === stepLevel)
      return {
        status:
          onboardingStatus === "DOCUMENT_PENDING" && stepLevel === 1
            ? "QUERY"
            : "PENDING",
        remarks: "Pending Review",
      };
    return { status: "PENDING", remarks: "Upcoming" };
  };

  return (
    <Card className="p-4 bg-slate-50/80 border-slate-200 shadow-sm mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-blue-600" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            2.8 Approval Workflow (7-Stage Hierarchy)
          </h4>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {isApproved
            ? "Status: Fully Approved & Active"
            : isRejected
              ? "Status: Rejected"
              : `Active Queue: Stage ${currentLevel} (${steps[currentLevel - 1]?.name || "Review"})`}
        </span>
      </div>

      {/* Section 2.8 Deviation on mail notice */}
      <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 mb-3 text-xs text-blue-950 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2">
          <Mail className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            <strong>Deviation on mail:</strong> When the Checker sends for
            recommendation via email, the Due Diligence Checklist,
            Recommendation, and Approval Authority details are attached
            automatically.
          </p>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold shrink-0">
          Auto-Attached
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7">
        {steps.map((step) => {
          const rec = getStepRecord(step.level);
          const statusStr = String(rec.status || "PENDING").toUpperCase();
          const isPassed =
            statusStr === "APPROVED" || statusStr === "RECOMMENDED";
          const isSkipped = statusStr === "SKIPPED";
          const isCurrent =
            currentLevel === step.level && !isApproved && !isRejected;
          const isFailed = statusStr === "REJECTED";
          const isQuery =
            (statusStr === "QUERY" || statusStr === "QUERY_RAISED") &&
            queryOpen;

          return (
            <div
              key={step.level}
              className={`relative flex flex-col justify-between rounded-lg border p-2.5 text-xs transition-all ${
                isPassed
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                  : isSkipped
                    ? "border-slate-200 bg-slate-100/70 text-slate-400 opacity-60"
                    : isQuery
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : isCurrent
                        ? "border-blue-400 bg-blue-50 ring-2 ring-blue-400/20 text-blue-900 font-medium shadow-sm"
                        : isFailed
                          ? "border-rose-300 bg-rose-50 text-rose-900"
                          : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-bold text-[9px] uppercase tracking-wide opacity-75">
                    {step.stageNumber}
                  </span>
                  {isPassed && (
                    <span className="inline-flex items-center rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                      <Check className="mr-0.5 h-2.5 w-2.5" /> Done
                    </span>
                  )}
                  {isSkipped && (
                    <span
                      className="inline-flex items-center rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-medium text-slate-600"
                      title={
                        step.level === 4
                          ? "Bypassed: No DGM authority posted to this branch"
                          : "Step skipped"
                      }
                    >
                      Skipped
                    </span>
                  )}
                  {isCurrent && !isQuery && (
                    <span className="inline-flex items-center rounded-full bg-blue-100 px-1.5 py-0.5 text-[9px] font-bold text-blue-800 animate-pulse">
                      Active
                    </span>
                  )}
                  {isQuery && (
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                      Query
                    </span>
                  )}
                  {isFailed && (
                    <span className="inline-flex items-center rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-800">
                      Rejected
                    </span>
                  )}
                  {!isPassed &&
                    !isSkipped &&
                    !isCurrent &&
                    !isQuery &&
                    !isFailed && (
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500">
                        Pending
                      </span>
                    )}
                </div>

                <p
                  className="font-bold text-slate-900 text-[11px] leading-snug line-clamp-2"
                  title={step.name}
                >
                  {step.name}
                </p>
                <p
                  className="text-[10px] text-slate-600 font-medium truncate mt-0.5"
                  title={step.role}
                >
                  {step.role}
                </p>
                <div className="mt-1 flex flex-col gap-0.5 text-[9px] text-slate-500">
                  <span
                    className="truncate"
                    title={`Authority: ${step.authority}`}
                  >
                    <strong className="text-slate-700">Auth:</strong>{" "}
                    {step.authority}
                  </span>
                  <span
                    className="truncate"
                    title={`Actions: ${step.actionOptions}`}
                  >
                    <strong className="text-slate-700">Actions:</strong>{" "}
                    {step.actionOptions}
                  </span>
                </div>
              </div>

              {rec.remarks && (
                <p
                  className="mt-2 text-[9px] text-slate-600 bg-white/80 p-1 rounded border border-slate-200/60 truncate"
                  title={rec.remarks}
                >
                  {rec.remarks}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const dsaFields: FieldConfig<Dsa>[] = [
  { label: "DSA name", name: "name", required: true },
  {
    label: "Business type",
    name: "businessType",
    options: businessTypes,
    required: true,
    type: "select",
  },
  { label: "PAN", name: "pan", required: true },
  { label: "GST", name: "gst", required: true },
  { label: "Contact person", name: "contactPerson", required: true },
  { label: "Mobile", name: "mobile", required: true },
  { label: "Email", name: "email", required: true, type: "email" },
  { label: "City", name: "city", required: true },
  { label: "State", name: "state", required: true },
  { label: "Pincode", name: "pincode", required: true },
  { label: "Manager", name: "manager", required: true },
];

const agentFields: FieldConfig<User>[] = [
  { label: "Name", name: "name", required: true },
  { label: "Email", name: "email", required: true, type: "email" },
  { label: "Region", name: "region", required: true },
  {
    label: "Status",
    name: "status",
    options: ["Active", "Invited", "Disabled"],
    required: true,
    type: "select",
  },
];

// ------------------------------------------------------------------------------
// DSA RECOVERY REPORTS sub-component (used in the Reports tab)
// ------------------------------------------------------------------------------
function DsaRecoveryReports({ dsaId }: { dsaId: string }) {
  const { store } = useMockStore();
  const recoveryRows = store.dsaRecovery
    .filter((r) => r.dsaId === dsaId)
    .sort((a, b) => {
      const order = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const [aM, aY] = a.month.split(" ");
      const [bM, bY] = b.month.split(" ");
      return Number(aY) - Number(bY) || order.indexOf(aM) - order.indexOf(bM);
    });

  if (recoveryRows.length === 0) {
    return (
      <div className="py-10 text-center text-slate-500 text-sm">
        <BarChart3 className="mx-auto h-10 w-10 text-slate-300 mb-3" />
        <p className="font-semibold text-slate-700">
          No recovery data available for this DSA.
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Recovery analytics data is available for active DSAs only.
        </p>
      </div>
    );
  }

  const totalRecovered = recoveryRows.reduce(
    (s, r) => s + r.recoveredAmount,
    0,
  );
  const totalInvoice = recoveryRows.reduce((s, r) => s + r.invoiceAmount, 0);
  const totalNpa = recoveryRows.reduce((s, r) => s + r.npaCases, 0);
  const totalPending = recoveryRows.reduce((s, r) => s + r.pendingAmount, 0);

  return (
    <div className="space-y-6">
      {/* Carry-forward info banner */}
      <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
        <TrendingUp className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong>Carry-Forward Logic:</strong> If recovery falls short of
          target in a month, the shortfall reduces next month&apos;s invoice.
          E.g. target Rs. 10,000, recovered Rs. 8,000 -&gt; shortfall Rs. 2,000
          deducted from next month -&gt; if next month recovery is Rs. 20,000,
          invoice = Rs. 18,000.
        </span>
      </div>

      {/* KPI summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          {
            label: "Total Recovered",
            value: formatCurrency(totalRecovered),
            color: "text-emerald-700",
          },
          {
            label: "Total Invoice Generated",
            value: formatCurrency(totalInvoice),
            color: "text-blue-700",
          },
          {
            label: "Total Pending",
            value: formatCurrency(totalPending),
            color: "text-rose-600",
          },
          {
            label: "Total NPA Cases",
            value: String(totalNpa),
            color: totalNpa > 0 ? "text-rose-600" : "text-slate-600",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-lg border border-slate-100 bg-slate-50 p-4"
          >
            <p className="text-xs text-slate-500">{kpi.label}</p>
            <p className={`mt-1 text-lg font-bold ${kpi.color}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Recovery vs Target trend chart */}
      <TrendCard
        data={recoveryRows.map((r) => ({
          name: r.month.split(" ")[0],
          value: Math.round(r.recoveredAmount / 1000),
        }))}
        dataKey="value"
        subtitle="Monthly recovery amount (Rs. K) vs target - shortfalls trigger carry-forward into next invoice"
        title="Recovery vs Target Trend (Rs. K)"
        type="area"
      />

      {/* Invoice generated vs carry-forward chart */}
      <BarChartCard
        data={recoveryRows.map((r) => ({
          name: r.month.split(" ")[0],
          value: Math.round(r.invoiceAmount / 1000),
        }))}
        dataKey="value"
        subtitle="Net invoice amount (Rs. K) raised after deducting carry-forward shortfall"
        title="Invoice Generated After Carry-Forward (Rs. K)"
      />

      {/* Month-wise detailed table */}
      <div>
        <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-blue-600" />
          Month-wise Recovery Report
        </h3>
        <div className="overflow-x-auto rounded-lg border border-slate-100">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="p-3 pl-4">Month</th>
                <th className="p-3 text-right">Target</th>
                <th className="p-3 text-right">Recovered</th>
                <th className="p-3 text-right">Carry-In</th>
                <th className="p-3 text-right">Carry-Out</th>
                <th className="p-3 text-right">Invoice</th>
                <th className="p-3 text-right">Cases</th>
                <th className="p-3 text-right">Billing</th>
                <th className="p-3 text-right">Pending</th>
                <th className="p-3 pr-4 text-right">NPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recoveryRows.map((row) => {
                const achievedPct =
                  row.targetAmount > 0
                    ? Math.round((row.recoveredAmount / row.targetAmount) * 100)
                    : 0;
                const isUnder = row.recoveredAmount < row.targetAmount;
                return (
                  <tr key={row.id} className="hover:bg-slate-50/50 transition">
                    <td className="p-3 pl-4 font-semibold text-slate-800">
                      {row.month}
                    </td>
                    <td className="p-3 text-right text-slate-600 text-xs">
                      {formatCurrency(row.targetAmount)}
                    </td>
                    <td className="p-3 text-right text-xs">
                      <span
                        className={`font-bold ${isUnder ? "text-rose-600" : "text-emerald-700"}`}
                      >
                        {formatCurrency(row.recoveredAmount)}
                      </span>
                      <span
                        className={`ml-1.5 text-[10px] font-bold px-1 py-0.5 rounded-full ${isUnder ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700"}`}
                      >
                        {achievedPct}%
                      </span>
                    </td>
                    <td className="p-3 text-right text-amber-600 text-xs">
                      {row.carryForwardIn > 0
                        ? formatCurrency(row.carryForwardIn)
                        : "—"}
                    </td>
                    <td className="p-3 text-right text-orange-600 text-xs font-medium">
                      {row.carryForwardOut > 0
                        ? formatCurrency(row.carryForwardOut)
                        : "—"}
                    </td>
                    <td className="p-3 text-right font-bold text-blue-700 text-xs">
                      {formatCurrency(row.invoiceAmount)}
                    </td>
                    <td className="p-3 text-right text-slate-600 text-xs">
                      {row.totalCases}
                    </td>
                    <td className="p-3 text-right text-slate-600 text-xs">
                      {formatCurrency(row.totalBilling)}
                    </td>
                    <td className="p-3 text-right text-rose-500 text-xs">
                      {formatCurrency(row.pendingAmount)}
                    </td>
                    <td className="p-3 pr-4 text-right text-xs">
                      <span
                        className={`font-bold ${row.npaCases > 0 ? "text-rose-600" : "text-slate-400"}`}
                      >
                        {row.npaCases}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 text-xs font-bold text-slate-700">
                <td className="p-3 pl-4">TOTAL</td>
                <td className="p-3 text-right">
                  {formatCurrency(
                    recoveryRows.reduce((s, r) => s + r.targetAmount, 0),
                  )}
                </td>
                <td className="p-3 text-right text-emerald-700">
                  {formatCurrency(totalRecovered)}
                </td>
                <td className="p-3 text-right text-amber-600">
                  {formatCurrency(
                    recoveryRows.reduce((s, r) => s + r.carryForwardIn, 0),
                  )}
                </td>
                <td className="p-3 text-right text-orange-600">
                  {formatCurrency(
                    recoveryRows.reduce((s, r) => s + r.carryForwardOut, 0),
                  )}
                </td>
                <td className="p-3 text-right text-blue-700">
                  {formatCurrency(totalInvoice)}
                </td>
                <td className="p-3 text-right">
                  {recoveryRows.reduce((s, r) => s + r.totalCases, 0)}
                </td>
                <td className="p-3 text-right">
                  {formatCurrency(
                    recoveryRows.reduce((s, r) => s + r.totalBilling, 0),
                  )}
                </td>
                <td className="p-3 text-right text-rose-500">
                  {formatCurrency(totalPending)}
                </td>
                <td className="p-3 pr-4 text-right text-rose-600">
                  {totalNpa}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

export function DsaManagementPage() {
  const {
    createItem,
    deleteItem,
    store,
    updateItem,
    currentUser,
    setCurrentUser,
  } = useMockStore();
  const {
    dsas,
    listLoading,
    pagination,
    dsaListError,
    fetchDsas,
    updateDsaProfile,
    actionLoading,
    userBranchScope,
  } = useDsa();

  const { toast } = useToast();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [editingAgent, setEditingAgent] = useState<User | null>(null);
  const [credentialDsa, setCredentialDsa] = useState<any | null>(null);
  const [credentialUsername, setCredentialUsername] = useState("");
  const [credentialPassword, setCredentialPassword] = useState("");
  const [credentialError, setCredentialError] = useState("");
  const [managementTab, setManagementTab] = useState<DsaWorkBucket>("all");

  // -- Task 20C: CALL_BACK from the management list -------------------------
  // A previous authority can pull a case back from the list even though the
  // row is view-only for them. Once called back the case returns to their own
  // stage (assigned + locked) and the row becomes actionable again.
  const [callBackTarget, setCallBackTarget] = useState<any | null>(null);
  const [callBackReason, setCallBackReason] = useState("");
  const [callBackError, setCallBackError] = useState("");
  const [callBackBusy, setCallBackBusy] = useState(false);
  const router = useRouter();
  const isNetworkPage = currentUser?.role === "DSA Partner";
  const canManageDsaCredentials = currentUser?.role === "DSA Manager";
  const ownerDsaId = currentUser?.id ?? "";
  const agentOwnerDsa = isNetworkPage
    ? (store.dsas.find((item) => item.id === ownerDsaId) ?? null)
    : null;
  const agentOwnerDsaId = agentOwnerDsa?.id ?? "";

  // Task 22 — role drives both bucket scoping and per-row access on this
  // page, so fall back to the persisted auth session exactly like
  // DsaProfilePage does. A blank role must never be treated as "no
  // restriction" downstream.
  const roleStr = String(
    currentUser?.role ||
      (typeof window !== "undefined"
        ? (authService.getUser() as { role?: string } | null)?.role
        : "") ||
      "",
  );

  const getBackendStatusParams = (statusVal: string) => {
    if (!statusVal) return {};
    const normalized = statusVal.toLowerCase();
    if (["active", "suspended", "blacklisted"].includes(normalized)) {
      return { operational_status: statusVal.toUpperCase() };
    }
    if (normalized === "draft") return { onboarding_status: "DRAFT" };
    if (normalized === "submitted") return { onboarding_status: "SUBMITTED" };
    if (normalized.includes("branch"))
      return { onboarding_status: "DOCUMENT_VERIFICATION" };
    if (normalized.includes("brh"))
      return { onboarding_status: "COMPLIANCE_CHECK" };
    if (normalized.includes("credit"))
      return { onboarding_status: "PENDING_APPROVAL" };
    if (normalized.includes("kyc"))
      return { onboarding_status: "COMPLIANCE_CHECK" };
    if (
      normalized.includes("awaiting_agreement") ||
      normalized.includes("awaiting agreement")
    )
      return { onboarding_status: "APPROVED" };
    return { onboarding_status: statusVal.toUpperCase() };
  };

  const fetchParams = useMemo(() => {
    const statusParams = getBackendStatusParams(status);
    if (managementTab === "active") {
      return {
        search: search.trim() || undefined,
        operational_status: "ACTIVE",
        bucket: "active" as DsaWorkBucket,
        page,
        per_page: 10,
      };
    }
    return {
      search: search.trim() || undefined,
      ...statusParams,
      // Task 22: the backend scopes each bucket to the viewer's workflow level.
      bucket: managementTab,
      page,
      per_page: 10,
    };
  }, [search, status, managementTab, page]);

  useEffect(() => {
    if (isNetworkPage) return;
    fetchDsas(fetchParams);
  }, [fetchDsas, fetchParams, isNetworkPage]);

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleStatusChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setStatus(event.target.value);
    setPage(1);
  };

  function openCredentialModal(dsa: any) {
    setCredentialDsa(dsa);
    setCredentialUsername(dsa.login_username || "");
    setCredentialPassword("");
    setCredentialError("");
  }

  /**
   * Task 20C — CALL_BACK issued from a view-only row.
   *
   * Only the exact authority who actioned the previous stage may pull the case
   * back, and only while it sits at L4/L5/L6. Those two rules depend on
   * dynamic step resolution (L4 is skipped when no DGM is posted), so the
   * backend is the authority: we surface its exact rejection inline instead of
   * re-implementing the resolver and guessing.
   */
  async function submitCallBackFromList() {
    if (!callBackTarget) return;
    if (!callBackReason.trim()) {
      setCallBackError("A reason is mandatory to call the case back.");
      return;
    }
    setCallBackBusy(true);
    setCallBackError("");
    try {
      const res = await adminApi.updateWorkflowAction(callBackTarget.id, {
        action: "CALL_BACK",
        remarks: callBackReason.trim(),
      });
      toast({
        title: "Case Called Back",
        description:
          res?.message ||
          "The case has been returned to you and locked. It is now actionable on your desk.",
        variant: "success",
      });
      setCallBackTarget(null);
      setCallBackReason("");
      await fetchDsas(fetchParams);
    } catch (err: unknown) {
      setCallBackError(
        err instanceof Error
          ? err.message
          : "Only the previous authority who actioned this case can call it back.",
      );
    } finally {
      setCallBackBusy(false);
    }
  }

  function closeCredentialModal() {
    setCredentialDsa(null);
    setCredentialUsername("");
    setCredentialPassword("");
    setCredentialError("");
  }

  async function saveDsaCredentials() {
    if (!credentialDsa) return;

    const nextUsername = credentialUsername.trim().toLowerCase();
    const nextPassword = credentialPassword.trim();
    if (!/^\S+@\S+\.\S+$/.test(nextUsername)) {
      setCredentialError("Enter a valid login email.");
      return;
    }
    if (nextPassword.length < 8) {
      setCredentialError("Password must be at least 8 characters.");
      return;
    }

    const updated = await updateDsaProfile(credentialDsa.id, {
      login_username: nextUsername,
      login_password: nextPassword,
    } as any);

    if (updated) {
      fetchDsas(fetchParams);
      closeCredentialModal();
    }
  }

  function saveNewAgent(value: Partial<User>) {
    if (!agentOwnerDsaId) {
      toast({
        description: "Select a DSA before creating an agent.",
        title: "Agent not created",
        variant: "warning",
      });
      return;
    }

    const email = String(value.email ?? "")
      .trim()
      .toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      toast({
        description: "Enter a valid agent email address.",
        title: "Invalid email",
        variant: "warning",
      });
      return;
    }

    const duplicateUser = store.users.find(
      (user) => user.email.trim().toLowerCase() === email,
    );
    if (duplicateUser) {
      toast({
        description: `User is already registered: ${duplicateUser.name} (${duplicateUser.role}).`,
        title: "Conflict detected",
        variant: "warning",
      });
      return;
    }

    createItem("users", {
      ...value,
      dsaId: agentOwnerDsaId,
      email,
      id: makeId("user"),
      name: String(value.name ?? "").trim(),
      role: "DSA Agent",
      region:
        String(value.region ?? agentOwnerDsa?.name ?? "DSA").trim() || "DSA",
      status: (value.status as User["status"]) || "Active",
    } as any);
    setCreatingAgent(false);
  }

  function saveAgentEdit(value: Partial<User>) {
    if (!editingAgent) return;

    const email = String(value.email ?? editingAgent.email)
      .trim()
      .toLowerCase();
    const dsaId = editingAgent.dsaId ?? agentOwnerDsaId;
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      toast({
        description: "Enter a valid agent email address.",
        title: "Invalid email",
        variant: "warning",
      });
      return;
    }

    const duplicateUser = store.users.find(
      (user) =>
        user.id !== editingAgent.id &&
        user.email.trim().toLowerCase() === email,
    );
    if (duplicateUser) {
      toast({
        description: `Email is already assigned to ${duplicateUser.name} (${duplicateUser.role}).`,
        title: "Conflict detected",
        variant: "warning",
      });
      return;
    }

    updateItem("users", editingAgent.id, {
      ...value,
      dsaId,
      email,
      name: String(value.name ?? editingAgent.name).trim() || editingAgent.name,
      role: "DSA Agent",
    });
    setEditingAgent(null);
  }

  let scopedRows = store.dsas.filter((item) =>
    managementStatuses.includes(item.status),
  );
  if (currentUser?.role === "DSA Partner") {
    scopedRows = scopedRows.filter((item) => item.id === currentUser.id);
  } else if (currentUser?.role === "Branch User") {
    scopedRows = scopedRows.filter((item) => item.manager === currentUser.name);
  }
  const onHoldRows = scopedRows
    .filter((item) => item.status === "On Hold")
    .sort((left, right) =>
      right.onboardingDate.localeCompare(left.onboardingDate),
    );

  const networkDsaIds = new Set(
    isNetworkPage ? [ownerDsaId] : scopedRows.map((item) => item.id),
  );
  const networkRows: NetworkPersonRow[] = store.users
    .filter(
      (user) =>
        user.role === "DSA Agent" &&
        user.dsaId &&
        networkDsaIds.has(user.dsaId),
    )
    .map((user) => ({
      email: user.email,
      id: user.id,
      name: user.name,
      region: user.region,
      sourceDsaId: user.dsaId ?? "",
      status: user.status,
    }))
    .map((item) => {
      const leads = store.leads.filter(
        (lead) => lead.dsaId === item.sourceDsaId && lead.owner === item.name,
      );
      const applications = store.applications.filter(
        (application) =>
          application.dsaId === item.sourceDsaId &&
          leads.some((lead) => lead.customer === application.customer),
      );
      const approvedOrDisbursed = applications.filter(
        (application) =>
          application.status === "Approved" ||
          application.status === "Disbursed",
      ).length;
      const disbursed = applications.filter(
        (application) => application.status === "Disbursed",
      ).length;

      return {
        applications: applications.length,
        approvedOrDisbursed,
        conversion: applications.length
          ? (approvedOrDisbursed / applications.length) * 100
          : 0,
        disbursed,
        email: item.email,
        id: item.id,
        leads: leads.length,
        name: item.name,
        region: item.region,
        status: item.status,
      };
    })
    .sort(
      (left, right) =>
        right.applications - left.applications ||
        right.leads - left.leads ||
        left.name.localeCompare(right.name),
    );

  const networkColumns: Column<NetworkPersonRow>[] = [
    {
      cell: (item) => (
        <span className="font-semibold text-slate-950">{item.name}</span>
      ),
      header: "Agent",
      key: "name",
      sortable: true,
      sortValue: (item) => item.name,
    },
    {
      cell: (item) => item.email,
      header: "Email",
      key: "email",
      sortable: true,
      sortValue: (item) => item.email,
    },
    {
      cell: (item) => item.region,
      header: "Region",
      key: "region",
      sortable: true,
      sortValue: (item) => item.region,
    },
    {
      cell: (item) => <StatusBadge status={item.status} />,
      header: "Status",
      key: "status",
      sortable: true,
      sortValue: (item) => item.status,
    },
    {
      cell: (item) => item.leads,
      header: "Leads collected",
      key: "leads",
      sortable: true,
      sortValue: (item) => item.leads,
    },
    {
      cell: (item) => item.applications,
      header: "Applications collected",
      key: "applications",
      sortable: true,
      sortValue: (item) => item.applications,
    },
    {
      cell: (item) => item.approvedOrDisbursed,
      header: "Approved / disbursed",
      key: "approvedOrDisbursed",
      sortable: true,
      sortValue: (item) => item.approvedOrDisbursed,
    },
    {
      cell: (item) => percent(item.conversion),
      header: "Conversion",
      key: "conversion",
      sortable: true,
      sortValue: (item) => item.conversion,
    },
  ];

  const callBackModal = (
    <Modal
      description={callBackTarget ? `` : ""}
      onClose={() => {
        setCallBackTarget(null);
        setCallBackReason("");
        setCallBackError("");
      }}
      open={Boolean(callBackTarget)}
      title="Call Back to Your Desk"
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="listCallBackReason">Reason for Call Back *</Label>
          <textarea
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            id="listCallBackReason"
            maxLength={2000}
            onChange={(e) => setCallBackReason(e.target.value)}
            placeholder="e.g. Calling back to re-evaluate branch documentation."
            rows={4}
            value={callBackReason}
          />
          <p className="text-[11px] text-slate-500">Maximum 2000 characters.</p>
        </div>
        {callBackError ? (
          <p className="flex items-start gap-1.5 text-xs font-medium text-rose-600">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {callBackError}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-1">
          <Button
            onClick={() => {
              setCallBackTarget(null);
              setCallBackReason("");
              setCallBackError("");
            }}
            size="sm"
            type="button"
            variant="secondary"
          >
            Cancel
          </Button>
          <Button
            className="bg-sky-600 hover:bg-sky-700 text-white font-bold"
            disabled={callBackBusy}
            onClick={submitCallBackFromList}
            size="sm"
            type="button"
          >
            {callBackBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
            Confirm Call Back
          </Button>
        </div>
      </div>
    </Modal>
  );

  const agentModals = (
    <>
      <Modal
        onClose={() => setCreatingAgent(false)}
        open={creatingAgent}
        title={`Create DSA agent${agentOwnerDsa ? ` - ${agentOwnerDsa.name}` : ""}`}
      >
        <RecordForm<User>
          fields={agentFields}
          initialValue={{
            region: agentOwnerDsa?.name ?? currentUser?.name ?? "DSA",
            status: "Active",
          }}
          onCancel={() => setCreatingAgent(false)}
          onSubmit={saveNewAgent}
          submitLabel="Create agent"
        />
      </Modal>
      <Modal
        onClose={() => setEditingAgent(null)}
        open={Boolean(editingAgent)}
        title="Edit DSA agent"
      >
        {editingAgent ? (
          <RecordForm<User>
            fields={agentFields}
            initialValue={editingAgent}
            onCancel={() => setEditingAgent(null)}
            onSubmit={saveAgentEdit}
            submitLabel="Save agent"
          />
        ) : null}
      </Modal>
    </>
  );

  if (isNetworkPage) {
    return (
      <div className="space-y-6">
        <PageHeader
          action={
            <Button onClick={() => setCreatingAgent(true)} type="button">
              <Plus className="h-4 w-4" />
              New Agent
            </Button>
          }
          description="Create DSA Agent users and track lead collection, application sourcing, and conversion across your network."
          eyebrow="Network"
          title="Manage My Network"
        />
        <DataTable
          actions={(item) => {
            const agent = store.users.find(
              (user) =>
                user.id === item.id &&
                user.role === "DSA Agent" &&
                user.dsaId === ownerDsaId,
            );
            return (
              <ActionPair
                onDelete={
                  agent ? () => deleteItem("users", agent.id) : undefined
                }
                onEdit={agent ? () => setEditingAgent(agent) : undefined}
              />
            );
          }}
          columns={networkColumns}
          emptyDescription="Create your first DSA Agent from this DSA Management page."
          emptyTitle="No DSA agents found"
          items={networkRows}
          searchKeys={["name", "email", "region", "status"]}
        />
        {agentModals}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        description={
          userBranchScope?.isBranchRestricted
            ? userBranchScope.selectedBranchCode && userBranchScope.selectedBranchCode !== "ALL"
              ? `Displaying partner applications assigned strictly to branch ${userBranchScope.assignedBranches?.find((b) => b.branch_code === userBranchScope.selectedBranchCode)?.branch_name || userBranchScope.selectedBranchCode}.`
              : `Displaying partner applications across all assigned branches (${userBranchScope.branchCodes.join(", ")}).`
            : "Manage registered partner entities, verify bank details, and execute agreement signing workflows."
        }
        eyebrow="Administration"
        title="DSA Management"
      />

      <div>
        <Tabs
          onChange={(tab) => {
            setManagementTab(tab as DsaWorkBucket);
            setPage(1);
          }}
          tabs={DSA_WORK_BUCKETS.map((bucket) => ({
            label: bucket.label,
            value: bucket.value,
          }))}
          value={managementTab}
        />
      </div>

      <Card className="min-h-[500px]">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Input
              aria-label="Search partners"
              onChange={handleSearchChange}
              placeholder="Search by name, code, pan, city..."
              value={search}
              className="w-full sm:w-[300px]"
            />
            <Select
              aria-label="Filter by status"
              onChange={handleStatusChange}
              value={status}
              className="w-full sm:w-[180px]"
            >
              <option value="">All statuses</option>
              {managementStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {listLoading
              ? "Loading partners..."
              : `Found ${pagination.total} partners`}
          </span>
        </div>
        <CardContent className="p-0">
          {listLoading ? (
            <div className="flex items-center justify-center py-20">
              <span className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
            </div>
          ) : dsaListError ? (
            <div className="px-6 py-12">
              <EmptyState
                action={
                  <Button
                    onClick={() => fetchDsas(fetchParams)}
                    type="button"
                    variant="outline"
                  >
                    Retry DSA API
                  </Button>
                }
                description={dsaListError}
                title="DSA API unavailable"
              />
            </div>
          ) : dsas.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-bold text-slate-800">
                {userBranchScope?.isBranchRestricted
                  ? `No partner DSAs assigned to ${userBranchScope.primaryBranchName || userBranchScope.primaryBranchCode || "your branch"}`
                  : "No partner DSAs found"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {userBranchScope?.isBranchRestricted
                  ? "Only applications assigned to your branch are visible to your account."
                  : "Try changing your search keywords or filters."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm table-fixed">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <th className="w-20 px-3 py-4 text-center whitespace-nowrap">
                      Sr No.
                    </th>
                    <th className="p-4 text-center">DSA Name</th>
                    <th className="p-4 text-center">DSA Type</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-center whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dsas.map((item, index) => {
                    // Task 22 — a row is only actionable when the case is at
                    // this role's stage. Rows that are not are still listed
                    // (you can see it exists) but cannot be opened, edited or
                    // auto-acquired, so a stray click can never claim a case
                    // that has moved on.
                    const access = resolveCaseAccess(item, roleStr);
                    const locked = !access.allowed;
                    const lockNote = describeCaseLock(
                      access.reason,
                      item.current_approval_level,
                    );
                    // Task 20C — N -> N-1 rule. Only the authority at the
                    // level BELOW where the case now sits may call it back:
                    // if L3 approved to L4, only L3 can; if L4 approved to
                    // L5, only L4 can (never L5). previousActorLevel comes
                    // from the step history so a skipped DGM (L3 -> L5) is
                    // still attributed to L3.
                    const viewerLevel = resolveUserLevel(roleStr);
                    const previousActorLevel = resolvePreviousActorLevel(
                      item.approvals,
                      item.current_approval_level,
                    );
                    const currentCaseLevel = Number(
                      item.current_approval_level,
                    );
                    const vLvl = Number(viewerLevel);

                    const wasActionedByMe = Boolean(
                      currentUser?.id &&
                      vLvl &&
                      ((vLvl === 3 && currentCaseLevel === 4) ||
                        (vLvl === 4 && currentCaseLevel === 5)) &&
                      Number(item.assigned_user_id) !==
                        Number(currentUser.id) &&
                      ((Array.isArray(item.approvals) &&
                        item.approvals.some(
                          (a: any) =>
                            Number(a?.approval_level ?? a?.level) === vLvl &&
                            [
                              "RECOMMENDED",
                              "FORWARDED",
                              "REALLOCATED",
                              "CALLED_BACK",
                            ].includes(
                              String(
                                a?.status || a?.action || "",
                              ).toUpperCase(),
                            ) &&
                            (Number(a?.actioned_by) ===
                              Number(currentUser.id) ||
                              Number(a?.assigned_user_id) ===
                                Number(currentUser.id)),
                        )) ||
                        Number(item.status_reason_by) ===
                          Number(currentUser.id) ||
                        !Array.isArray(item.approvals) ||
                        item.approvals.length === 0),
                    );
                    const showCallBackAction = canShowCallBackAction({
                      rowLocked: locked,
                      assignedUserId: item.assigned_user_id,
                      accessReason: access.reason,
                      level: item.current_approval_level,
                      viewerLevel,
                      previousActorLevel,
                      wasActionedByMe,
                    });

                    const isIndividual =
                      String(
                        item.dsa_type ||
                          item.business_type ||
                          (item as any).businessType ||
                          "",
                      ).toUpperCase() === "INDIVIDUAL";
                    const displayName = isIndividual
                      ? item.name || item.contact_person || item.code
                      : (item as any).entity_name ||
                        (item as any).company_name ||
                        item.name ||
                        item.contact_person ||
                        item.code;

                    return (
                      <tr
                        className={cn(
                          "transition",
                          locked
                            ? "cursor-not-allowed bg-slate-50/60 opacity-70"
                            : "cursor-pointer hover:bg-slate-50/50",
                        )}
                        key={item.id}
                        onClick={() => {
                          if (locked) {
                            toast({
                              title: "Case not assigned to you",
                              description: lockNote,
                              variant: "warning",
                            });
                            return;
                          }
                          router.push(`/dsa/${item.id}`);
                        }}
                        title={locked ? lockNote : undefined}
                      >
                        <td className="w-20 px-3 py-4 text-center whitespace-nowrap">
                          <span className="font-medium text-slate-700">
                            {((pagination.currentPage || page || 1) - 1) *
                              (pagination.perPage || 10) +
                              index +
                              1}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <p
                            className={cn(
                              "font-semibold",
                              locked
                                ? "text-slate-500"
                                : "text-blue-700 hover:underline",
                            )}
                          >
                            {displayName}
                          </p>
                        </td>
                        <td className="p-4 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700 capitalize">
                            {isIndividual ? "Individual" : "Entity"}
                          </span>
                        </td>
                        <td className="p-4 text-center whitespace-nowrap">
                          <StatusBadge status={getDsaDisplayStatus(item)} />
                        </td>
                        <td
                          className="p-4 text-center whitespace-nowrap"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="flex items-center justify-center gap-2 shrink-0 whitespace-nowrap">
                            {showCallBackAction ? (
                              <Button
                                onClick={() => {
                                  setCallBackTarget(item);
                                  setCallBackReason("");
                                  setCallBackError("");
                                }}
                                size="sm"
                                title="Pull this case back to your stage for re-evaluation"
                                type="button"
                                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-sky-50 text-sky-800 hover:bg-sky-100 border border-sky-300 font-semibold text-xs h-7 px-2.5 shadow-2xs"
                              >
                                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                                <span>Call Back</span>
                              </Button>
                            ) : null}
                            {canManageDsaCredentials ? (
                              <Button
                                aria-label={`Manage credentials for ${item.name}`}
                                onClick={() => openCredentialModal(item as any)}
                                size="sm"
                                type="button"
                                variant="outline"
                              >
                                <KeyRound className="h-4 w-4 mr-1.5" />
                                Credentials
                              </Button>
                            ) : null}
                            {locked ? (
                              !showCallBackAction && (
                                <span className="text-slate-300">—</span>
                              )
                            ) : (
                              <Button
                                onClick={() => {
                                  router.push(`/dsa/${item.id}`);
                                }}
                                size="sm"
                                type="button"
                                variant="primary"
                              >
                                Open
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>
            Page {pagination.currentPage} of {pagination.totalPages} ·{" "}
            {pagination.total} total
          </span>
          <div className="flex gap-2">
            <Button
              disabled={listLoading || page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              size="sm"
              type="button"
              variant="outline"
            >
              Previous
            </Button>
            <Button
              disabled={listLoading || page >= pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
              size="sm"
              type="button"
              variant="outline"
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        onClose={() => setEditing(null)}
        open={Boolean(editing)}
        title="Edit DSA"
      >
        {editing ? (
          <RecordForm<Dsa>
            fields={dsaFields}
            initialValue={editing}
            onCancel={() => setEditing(null)}
            onSubmit={async (value) => {
              const updated = await updateDsaProfile(editing.id, value as any);
              if (updated) {
                fetchDsas(fetchParams);
                setEditing(null);
              }
            }}
            submitLabel="Save DSA"
          />
        ) : null}
      </Modal>
      {callBackModal}
      {agentModals}
      <Modal
        onClose={closeCredentialModal}
        open={Boolean(credentialDsa)}
        title="Manage DSA credentials"
      >
        {credentialDsa ? (
          <div className="space-y-4">
            <div className="rounded-md border border-slate-100 bg-slate-50 p-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-950">
                    {credentialDsa.name}
                  </p>
                  <p className="text-xs text-slate-500 font-mono">
                    {credentialDsa.dsa_code
                      ? `Partner Code: ${typeof credentialDsa.dsa_code === "object" ? credentialDsa.dsa_code?.code : credentialDsa.dsa_code}`
                      : credentialDsa.code || `DSA-${credentialDsa.id}`}
                  </p>
                </div>
                <StatusBadge status={getDsaDisplayStatus(credentialDsa)} />
              </div>
            </div>
            {credentialError ? (
              <p className="text-xs font-semibold text-rose-600">
                {credentialError}
              </p>
            ) : null}
            <div className="space-y-3">
              <Field>
                <Label htmlFor="credUser">Login email</Label>
                <Input
                  id="credUser"
                  onChange={(event) =>
                    setCredentialUsername(event.target.value)
                  }
                  type="text"
                  value={credentialUsername}
                />
              </Field>
              <Field>
                <Label htmlFor="credPass">New password</Label>
                <Input
                  id="credPass"
                  onChange={(event) =>
                    setCredentialPassword(event.target.value)
                  }
                  placeholder="Minimum 8 characters"
                  type="text"
                  value={credentialPassword}
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                onClick={closeCredentialModal}
                type="button"
                variant="secondary"
              >
                Cancel
              </Button>
              <Button
                disabled={actionLoading}
                onClick={saveDsaCredentials}
                type="button"
              >
                {actionLoading ? "Saving..." : "Save Credentials"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export function mapBackendStatusToFrontend(
  onboarding?: string,
  operational?: string,
  agreement?: string,
): DsaStatus {
  if (operational === "ACTIVE" && agreement === "SIGNED_VERIFIED")
    return "Active";
  if (operational === "SUSPENDED") return "Suspended";
  if (operational === "TERMINATED") return "Blacklisted";

  const norm = (onboarding || "").toUpperCase();
  if (norm === "DRAFT") return "Draft";
  if (norm === "SUBMITTED") return "Submitted";
  if (norm === "DOCUMENT_VERIFICATION") return "Pending Branch Approval";
  if (norm === "COMPLIANCE_CHECK") return "KYC Pending";
  if (norm === "PENDING_APPROVAL") return "Pending Credit Approval";
  if (norm === "APPROVED") {
    if (operational === "ACTIVE" && agreement === "SIGNED_VERIFIED")
      return "Active";
    return "awaiting_agreement_generate";
  }
  if (norm === "AWAITING_AGREEMENT_GENERATE")
    return "awaiting_agreement_generate";
  if (norm === "REJECTED") return "Rejected";
  return "Draft";
}

export function DsaProfilePage({ id }: { id: string }) {
  const {
    createItem,
    deleteDsaCascade,
    deleteItem,
    store,
    updateItem,
    currentUser,
    setCurrentUser,
  } = useMockStore();
  const { toast } = useToast();
  const router = useRouter();
  const [tab, setTab] = useState("actions");
  const [docSubTab, setDocSubTab] = useState<DocumentSubTab>("all");
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [tourRole, setTourRole] = useState<TourRole>("maker");
  const [appFormSubTab, setAppFormSubTab] = useState<
    "applicant" | "kyc" | "ddl"
  >("applicant");
  const availableFinancialYears = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const lastCompletedStart =
      currentMonth < 4 ? currentYear - 2 : currentYear - 1;
    const years: string[] = [];
    for (
      let start = lastCompletedStart;
      start >= lastCompletedStart - 5;
      start--
    ) {
      const endYearShort = String((start + 1) % 100).padStart(2, "0");
      years.push(`${start}-${endYearShort}`);
    }
    return years;
  }, []);
  const authUser = typeof window !== "undefined" ? authService.getUser() : null;
  const rawAuthRoles =
    typeof window !== "undefined" ? authService.getRoles() : [];
  const rawAuthRolesNorm = useMemo(
    () =>
      rawAuthRoles.map((r) =>
        String(r)
          .toUpperCase()
          .replace(/[\s_-]+/g, ""),
      ),
    [rawAuthRoles],
  );
  const effectiveTicket = String(
    (currentUser as any)?.ticket_no ||
      (currentUser as any)?.ticketNo ||
      authUser?.ticket_no ||
      "",
  ).toLowerCase();
  const effectiveEmail = String(
    currentUser?.email || authUser?.email || "",
  ).toLowerCase();
  const roleStr = String(
    currentUser?.role || (authUser as any)?.role || rawAuthRoles[0] || "",
  );
  const normUserRole = roleStr.toUpperCase().replace(/[\s_-]+/g, "");
  const userTicket = effectiveTicket;
  const isL7Role =
    roleStr === "HO Credit Head" ||
    roleStr === "Credit Head" ||
    roleStr === "Head Office Credit Head" ||
    normUserRole === "HOCREDITHEAD" ||
    normUserRole === "CREDITHEAD" ||
    normUserRole === "HEADOFFICECREDITHEAD" ||
    normUserRole === "LEVEL7HOCREDITHEAD" ||
    userTicket.startsWith("ho_head");
  const isL7User =
    isL7Role ||
    roleStr === "DSA Manager" ||
    normUserRole === "DSAMANAGER" ||
    normUserRole === "SUPERADMIN" ||
    normUserRole === "ADMIN";
  const [applicationProductFilter, setApplicationProductFilter] = useState("");
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [editingAgent, setEditingAgent] = useState<User | null>(null);
  const [branchesList, setBranchesList] = useState<BranchOption[]>([]);
  const [approvingDsa, setApprovingDsa] = useState<any | null>(null);
  const [approvalRemarks, setApprovalRemarks] = useState("");
  const [approvalRemarksError, setApprovalRemarksError] = useState("");
  useEffect(() => {
    if (tab === "overview" && branchesList.length === 0) {
      adminApi
        .getBranchesDropdown()
        .then((res) => {
          if (res && res.data && Array.isArray(res.data)) {
            setBranchesList(res.data);
          }
        })
        .catch(() => {});
    }
  }, [tab, branchesList.length]);

  const [rejectingDsa, setRejectingDsa] = useState<any | null>(null);
  const [rejectionError, setRejectionError] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionStep, setRejectionStep] = useState<"input" | "confirm">(
    "input",
  );
  const [rejectionConfirmationData, setRejectionConfirmationData] = useState<
    any | null
  >(null);
  const [queryingDsa, setQueryingDsa] = useState<any | null>(null);
  const [queryReason, setQueryReason] = useState("");
  const [queryError, setQueryError] = useState("");
  const [deactivatingDsa, setDeactivatingDsa] = useState<any | null>(null);
  const [blacklistingDsa, setBlacklistingDsa] = useState<any | null>(null);
  const [activatingDsa, setActivatingDsa] = useState<any | null>(null);
  const [unblacklistingDsa, setUnblacklistingDsa] = useState<any | null>(null);
  const [deletingDsa, setDeletingDsa] = useState<any | null>(null);
  const [viewingLifecycleReason, setViewingLifecycleReason] = useState<
    any | null
  >(null);
  const [lifecycleReason, setLifecycleReason] = useState("");
  const [lifecycleReasonError, setLifecycleReasonError] = useState("");

  // KYC verification states (synced with backend KycVerification and dsa.verifications)
  const [verifyingKyc, setVerifyingKyc] = useState<{ [key: string]: boolean }>(
    {},
  );
  const [verifiedKyc, setVerifiedKyc] = useState<{ [key: string]: boolean }>({
    pan: false,
    gst: false,
    bank: false,
    udyam: false,
    cibil: false,
    aml: false,
  });
  const [kycVerificationsList, setKycVerificationsList] = useState<any[]>([]);
  const [failedKyc, setFailedKyc] = useState<{ [key: string]: boolean }>({});
  const [loadingKycHistory, setLoadingKycHistory] = useState(false);
  const [discoveredGstins, setDiscoveredGstins] = useState<string[]>([]);
  const [selectedGstin, setSelectedGstin] = useState<string>("");
  const [fetchedGstins, setFetchedGstins] = useState<string[]>([]);
  const [fetchingGstDetails, setFetchingGstDetails] = useState<boolean>(false);
  const [viewKycDataModalType, setViewKycDataModalType] =
    useState<KycDataType | null>(null);
  const [viewKycDataCachedVerif, setViewKycDataCachedVerif] =
    useState<any>(null);

  // Checker-only CIBIL/AML attempted flags — persisted to localStorage per DSA ID
  // so Re-Check survives page reloads.
  const checkerKycStorageKey = `checker_kyc_attempted_${id}`;
  const getCheckerKycAttempted = (): { cibil: boolean; aml: boolean } => {
    try {
      const raw = localStorage.getItem(checkerKycStorageKey);
      return raw ? JSON.parse(raw) : { cibil: false, aml: false };
    } catch {
      return { cibil: false, aml: false };
    }
  };
  const setCheckerKycAttempted = (key: "cibil" | "aml", value: boolean) => {
    try {
      const prev = getCheckerKycAttempted();
      localStorage.setItem(
        checkerKycStorageKey,
        JSON.stringify({ ...prev, [key]: value }),
      );
    } catch {
      // ignore storage errors
    }
  };
  const [checkerKycAttempted, setCheckerKycAttemptedState] = useState<{
    cibil: boolean;
    aml: boolean;
  }>(getCheckerKycAttempted);

  const loadKycHistory = useCallback(async (dsaId: number | string) => {
    setLoadingKycHistory(true);
    try {
      const res = await adminApi.getKycVerifications(dsaId);
      if (res && res.success && Array.isArray(res.data)) {
        setKycVerificationsList(res.data);
      }
    } catch {
      // Non-critical catch
    } finally {
      setLoadingKycHistory(false);
    }
  }, []);

  // Deviation Report state & handlers (shown for Level 2 through Level 7)
  const [deviationReportData, setDeviationReportData] = useState<any | null>(
    null,
  );
  const [loadingDeviationReport, setLoadingDeviationReport] = useState(false);
  const [submittingCheckerReport, setSubmittingCheckerReport] = useState(false);

  // Due Diligence Note modal state (shown for Level 2 through Level 7)
  const [viewingDdNoteModal, setViewingDdNoteModal] = useState(false);

  // CIBIL Consumer Report (L2 to L7 View & Download)
  const [cibilReportMeta, setCibilReportMeta] = useState<any>(null);
  const [loadingCibilReport, setLoadingCibilReport] = useState<boolean>(false);

  // Revert Modal state (for Level 3+ to revert back to Checker)
  const [revertingDsa, setRevertingDsa] = useState<any | null>(null);
  const [revertReason, setRevertReason] = useState("");
  const [revertError, setRevertError] = useState("");

  // -- Task 20C: RE-allocate ------------------------------------------------
  const [reAllocatingDsa, setReAllocatingDsa] = useState<any | null>(null);
  const [reAllocateTargetId, setReAllocateTargetId] = useState<number | null>(
    null,
  );
  const [reAllocateReason, setReAllocateReason] = useState("");
  const [reAllocateError, setReAllocateError] = useState("");
  const [eligibleUsers, setEligibleUsers] = useState<DsaEligibleUser[]>([]);
  const [eligibleLoading, setEligibleLoading] = useState(false);
  // NOTE: this must stay ABOVE the `if (loading || !dsa)` early return, or the
  // hook order changes between the loading render and the loaded render and
  // React throws "Rendered more hooks than during the previous render".
  const [action20CBusy, setAction20CBusy] = useState(false);

  const [viewingInvoice, setViewingInvoice] = useState<any>(null);
  const [counterInvoice, setCounterInvoice] = useState<any>(null);
  const [counterAmount, setCounterAmount] = useState("");
  const [counterNote, setCounterNote] = useState("");

  const {
    currentDsa: rawDsa,
    loading,
    actionLoading,
    fetchDsaDetail,
    updateDsaProfile,
    updateDsaEntityDetails,
    submitMakerApplication,
    submitCheckerApplication,
    updateWorkflowAction,
    raiseDsaQuery,
    fetchDeviationReport,
    generateCheckerDdReviewReport,
    triggerCheckerVerification,
    saveCheckerDdNote,
    fetchCheckerDdNote,
    userBranchScope,
    updateDsaStatus,
    uploadDsaDocument,
    updateDsaDocumentStatus,
    deleteDsaDocument,
    generateAgreement,
    downloadAgreement,
    uploadSignedAgreement,
    fetchDsaAgreement,
    fetchSignedAgreementReview,
    approveSignedAgreement,
    fetchEligibleUsers,
  } = useDsa();

  const dsa = useMemo(() => normalizeDsaData(rawDsa), [rawDsa]);

  const [viewingDeviationsModal, setViewingDeviationsModal] = useState(false);
  const [viewingDdReportModal, setViewingDdReportModal] = useState(false);
  const [deviationRemarksState, setDeviationRemarksState] = useState<
    Record<string | number, string>
  >({});
  const [savingDeviationId, setSavingDeviationId] = useState<
    string | number | null
  >(null);
  const [deviationRemarkStatus, setDeviationRemarkStatus] = useState<
    Record<string | number, { success?: boolean; error?: string }>
  >({});

  const policyEvalData = useMemo(() => {
    const rep = deviationReportData;
    return (
      rep?.policy_evaluation ||
      rep?.bre_evaluation ||
      (rep as any)?.policyEvaluation ||
      (rep as any)?.breEvaluation ||
      {}
    );
  }, [deviationReportData]);

  const allDeviationRules = useMemo(() => {
    const rep = deviationReportData;
    return policyEvalData?.rules?.length
      ? policyEvalData.rules
      : rep?.deviation_details?.length
        ? rep.deviation_details
        : rep?.bre_evaluation?.rules || [];
  }, [policyEvalData, deviationReportData]);

  const deviationRules = useMemo(() => {
    return allDeviationRules.filter((r: any) => {
      const dec = String(r.decision || r.status || "").toUpperCase();
      return dec === "DEVIATION" || Boolean(r.is_deviation);
    });
  }, [allDeviationRules]);

  const nonDeviationRules = useMemo(() => {
    return allDeviationRules.filter((r: any) => {
      const dec = String(r.decision || r.status || "").toUpperCase();
      return dec !== "DEVIATION" && !r.is_deviation;
    });
  }, [allDeviationRules]);

  // `includeKycTable` must be false for PAN: the applicant's onboarding PAN row in
  // kyc_verifications must never count as approval. PAN is approved only when the
  // Maker runs it from the button, which writes a dsa_verifications row.
  const isKycTypeVerified = useCallback(
    (
      key: string,
      codePatterns: string[],
      includeKycTable = false,
      exactTypes?: string[],
    ) => {
      // 1. In-session explicit failure takes absolute precedence
      if (failedKyc[key]) return false;

      // 2. In-session explicit success takes precedence
      if (verifiedKyc[key]) return true;

      // 3. Check authoritative database records (dsa.verifications)
      const vers: any[] = ((dsa as any)?.verifications || []).filter(
        (v: any) => {
          if (dsa?.created_at && v.created_at) {
            return new Date(v.created_at) >= new Date(dsa.created_at);
          }
          return true;
        },
      );

      const matching = vers.filter((v: any) => {
        const c = String(v.verification_code || v.type || "").toUpperCase();
        return exactTypes
          ? exactTypes.some((x) => c === x.toUpperCase())
          : codePatterns.some((p) => c.includes(p.toUpperCase()));
      });

      if (matching.length > 0) {
        const latest = [...matching].sort((a, b) => {
          const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
          return timeB - timeA;
        })[0];

        const st = String(
          latest.execution_status || latest.status || "",
        ).toUpperCase();
        const isSuccess =
          Boolean(latest.is_success) ||
          st === "SUCCESS" ||
          st === "COMPLETED" ||
          st === "PASSED" ||
          st === "VERIFIED";
        const isFailed =
          latest.is_success === false ||
          st === "FAILED" ||
          st === "ERROR" ||
          st === "REJECTED";
        if (isSuccess && !isFailed) return true;
        if (isFailed) return false;
      }

      // 4. Also check KycVerification records for this specific DSA (PAN only)
      if (!includeKycTable) return false;

      const inDbList = kycVerificationsList.some((v: any) => {
        const t = String(v.type || v.verification_type || "").toUpperCase();
        const st = String(v.status || v.execution_status || "").toUpperCase();
        const isSuccess =
          Boolean(v.is_success) ||
          st === "SUCCESS" ||
          st === "COMPLETED" ||
          st === "PASSED" ||
          st === "VERIFIED";
        const isFailed = st === "FAILED" || st === "ERROR" || st === "REJECTED";
        const isAfterCreation =
          !dsa?.created_at ||
          !v.created_at ||
          new Date(v.created_at) >= new Date(dsa.created_at);
        return (
          codePatterns.some((p) => t.includes(p.toUpperCase())) &&
          isSuccess &&
          !isFailed &&
          isAfterCreation &&
          (!exactTypes || exactTypes.some((x) => t === x.toUpperCase()))
        );
      });
      if (inDbList) return true;

      return false;
    },
    [verifiedKyc, failedKyc, dsa, kycVerificationsList],
  );

  const isKycTypeFailed = useCallback(
    (key: string, codePatterns: string[], exactTypes?: string[]) => {
      // 1. In-session explicit failure takes absolute precedence
      if (failedKyc[key]) return true;
      if (verifiedKyc[key]) return false;

      // 2. Check authoritative database records (dsa.verifications)
      const vers: any[] = ((dsa as any)?.verifications || []).filter(
        (v: any) => {
          if (dsa?.created_at && v.created_at) {
            return new Date(v.created_at) >= new Date(dsa.created_at);
          }
          return true;
        },
      );

      const matching = vers.filter((v: any) => {
        const c = String(v.verification_code || v.type || "").toUpperCase();
        return exactTypes
          ? exactTypes.some((x) => c === x.toUpperCase())
          : codePatterns.some((p) => c.includes(p.toUpperCase()));
      });

      if (matching.length > 0) {
        const latest = [...matching].sort((a, b) => {
          const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
          return timeB - timeA;
        })[0];

        const st = String(
          latest.execution_status || latest.status || "",
        ).toUpperCase();
        const isFailed =
          latest.is_success === false ||
          st === "FAILED" ||
          st === "ERROR" ||
          st === "REJECTED";
        const isSuccess =
          Boolean(latest.is_success) ||
          st === "SUCCESS" ||
          st === "COMPLETED" ||
          st === "PASSED" ||
          st === "VERIFIED";

        if (isFailed) return true;
        if (isSuccess) return false;
      }

      return false;
    },
    [failedKyc, verifiedKyc, dsa],
  );

  const workflowLevelInfo = getDsaWorkflowLevelInfo(
    currentUser?.role || (authUser as any)?.role || rawAuthRoles[0],
    dsa,
  );
  const isMakerLevel =
    workflowLevelInfo.currentLevel === 1 ||
    Number(dsa?.current_approval_level) === 1;
  const isCheckerLevel =
    workflowLevelInfo.currentLevel === 2 ||
    Number(dsa?.current_approval_level) === 2;
  const isCheckerRole = Boolean(
    roleStr === "Checker" ||
    roleStr === "Branch Checker" ||
    roleStr === "Sub-Region Staff" ||
    roleStr === "Sub Region Staff" ||
    roleStr === "Sub-Region Checker" ||
    roleStr === "DSA Checker" ||
    roleStr === "Admin" ||
    roleStr === "Super Admin" ||
    normUserRole === "CHECKER" ||
    normUserRole === "BRANCHCHECKER" ||
    normUserRole === "SUBREGIONSTAFF" ||
    normUserRole === "SUBREGIONCHECKER" ||
    normUserRole === "DSACHECKER" ||
    normUserRole === "LEVEL2CHECKER" ||
    normUserRole === "ADMIN" ||
    normUserRole === "SUPERADMIN" ||
    rawAuthRolesNorm.includes("CHECKER") ||
    rawAuthRolesNorm.includes("BRANCHCHECKER") ||
    rawAuthRolesNorm.includes("SUBREGIONSTAFF") ||
    rawAuthRolesNorm.includes("SUB_REGION_STAFF") ||
    rawAuthRolesNorm.includes("ADMIN") ||
    rawAuthRolesNorm.includes("SUPERADMIN") ||
    effectiveTicket.startsWith("chk") ||
    effectiveEmail.includes("checker"),
  );
  const isMakerUser = Boolean(
    !isCheckerRole &&
    (roleStr === "Branch User" ||
      roleStr === "Maker" ||
      roleStr === "Branch Maker" ||
      roleStr === "Staff" ||
      roleStr === "Assistant Manager" ||
      normUserRole === "BRANCHUSER" ||
      normUserRole === "MAKER" ||
      normUserRole === "BRANCHMAKER" ||
      normUserRole === "DSAMAKER" ||
      normUserRole === "SUBREGIONMAKER" ||
      normUserRole === "LEVEL1MAKER" ||
      normUserRole === "STAFF" ||
      normUserRole === "ASSISTANTMANAGER" ||
      rawAuthRolesNorm.includes("MAKER") ||
      rawAuthRolesNorm.includes("BRANCHMAKER") ||
      rawAuthRolesNorm.includes("BRANCHUSER") ||
      rawAuthRolesNorm.includes("DSAMAKER") ||
      rawAuthRolesNorm.includes("SUBREGIONMAKER") ||
      rawAuthRolesNorm.includes("LEVEL1MAKER") ||
      effectiveTicket.startsWith("mkr") ||
      effectiveEmail.includes("maker")),
  );

  // Sync tour role with current user authority and listen for custom start event
  useEffect(() => {
    const defaultRole: TourRole = isMakerUser ? "maker" : isCheckerRole ? "checker" : "approver";
    setTourRole(defaultRole);

    const handleStartTour = () => {
      setTourRole(defaultRole);
      setIsTourOpen(true);
    };

    window.addEventListener("cos-start-tour", handleStartTour);

    if (typeof window !== "undefined" && sessionStorage.getItem("cos_tour_pending_start") === "true") {
      sessionStorage.removeItem("cos_tour_pending_start");
      const t = setTimeout(() => {
        setIsTourOpen(true);
      }, 500);
      return () => {
        clearTimeout(t);
        window.removeEventListener("cos-start-tour", handleStartTour);
      };
    }

    return () => window.removeEventListener("cos-start-tour", handleStartTour);
  }, [isMakerUser, isCheckerRole]);
  const isSubRegionRole =
    roleStr === "Sub-Region Head" ||
    roleStr === "Sub Region Head" ||
    roleStr === "Sub-Region Checker" ||
    roleStr === "AGM" ||
    normUserRole === "SUBREGIONHEAD" ||
    rawAuthRolesNorm.includes("SUBREGIONHEAD") ||
    effectiveTicket.startsWith("srh");
  const isAgmUser = Boolean(
    isSubRegionRole ||
    normUserRole === "AGM" ||
    normUserRole === "DSACREDIT" ||
    roleStr === "DSA Credit" ||
    rawAuthRolesNorm.includes("AGM"),
  );
  const isDgmRole =
    roleStr === "DGM" ||
    roleStr === "Deputy General Manager" ||
    normUserRole === "DGM" ||
    rawAuthRolesNorm.includes("DGM") ||
    effectiveTicket.startsWith("dgm");
  const isRegionHeadRole =
    roleStr === "Region Head" ||
    roleStr === "Regional Head" ||
    roleStr === "Branch Regional Head" ||
    normUserRole === "REGIONHEAD" ||
    rawAuthRolesNorm.includes("REGIONHEAD") ||
    effectiveTicket.startsWith("rh");
  const isHoOfficerRole =
    roleStr === "HO Credit Officer" ||
    roleStr === "HO Credit" ||
    roleStr === "DSA Credit" ||
    normUserRole === "HOCREDITOFFICER" ||
    rawAuthRolesNorm.includes("HOCREDITOFFICER") ||
    effectiveTicket.startsWith("ho_officer");
  const isHoHeadRole =
    roleStr === "HO Credit Head" ||
    roleStr === "Credit Head" ||
    isL7Role ||
    normUserRole === "HOCREDITHEAD" ||
    rawAuthRolesNorm.includes("HOCREDITHEAD") ||
    effectiveTicket.startsWith("ho_head");

  const isAdminOrSuperAdmin = Boolean(
    roleStr === "Admin" ||
    roleStr === "Super Admin" ||
    normUserRole === "ADMIN" ||
    normUserRole === "SUPERADMIN" ||
    rawAuthRolesNorm.includes("ADMIN") ||
    rawAuthRolesNorm.includes("SUPERADMIN"),
  );

  const canViewCibilReport = Boolean(
    currentUser?.role !== "DSA Partner" &&
    currentUser?.role !== "Customer" &&
    !isMakerUser &&
    !isMakerLevel &&
    (isCheckerRole ||
      isCheckerLevel ||
      isSubRegionRole ||
      isDgmRole ||
      isRegionHeadRole ||
      isHoOfficerRole ||
      isHoHeadRole ||
      isL7User ||
      isAdminOrSuperAdmin ||
      (workflowLevelInfo && workflowLevelInfo.currentLevel >= 2)),
  );

  const DEVIATION_AUTHORITY_ROLES = [
    {
      level: 2,
      role_name: "Checker",
      authority_title: "Verification & Due Diligence Authority",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
  ] as const;

  const canUserEditLevelRemark = (lvl: number): boolean => {
    if (isAdminOrSuperAdmin) return true;
    if (lvl === 2 && (isCheckerRole || isCheckerLevel || isCheckerUserOrLevel))
      return true;
    return false;
  };

  const getDeviationKey = (dev: any, fallbackIdx?: number): string | number => {
    return (
      dev?.id ??
      dev?.deviation_id ??
      dev?.deviationId ??
      dev?.dsa_bre_result_id ??
      dev?.rule_code ??
      dev?.ruleCode ??
      dev?.code ??
      dev?.rule ??
      dev?.rule_name ??
      dev?.parameter ??
      (fallbackIdx !== undefined ? fallbackIdx : "")
    );
  };

  const getRemarkStateKey = (
    dev: any,
    lvl: number,
    fallbackIdx?: number,
  ): string => {
    const baseKey = getDeviationKey(dev, fallbackIdx);
    return `${baseKey}_L${lvl}`;
  };

  const hasCheckerRemarkForDeviation = useCallback((dev: any): boolean => {
    if (!dev) return false;
    if (Array.isArray(dev.remarks_by_level)) {
      const rec = dev.remarks_by_level.find(
        (r: any) =>
          Number(r.level) === 2 &&
          typeof r.remark === "string" &&
          r.remark.trim().length > 0,
      );
      if (rec) return true;
    }
    if (typeof dev.remark === "string" && dev.remark.trim().length > 0) {
      return true;
    }
    if (
      typeof dev.checker_remark === "string" &&
      dev.checker_remark.trim().length > 0
    ) {
      return true;
    }
    if (
      typeof dev.checkerRemark === "string" &&
      dev.checkerRemark.trim().length > 0
    ) {
      return true;
    }
    return false;
  }, []);

  const unremarkedDeviations = useMemo(() => {
    if (!deviationRules || deviationRules.length === 0) return [];
    return deviationRules.filter(
      (dev: any) => !hasCheckerRemarkForDeviation(dev),
    );
  }, [deviationRules, hasCheckerRemarkForDeviation]);

  const hasUnremarkedDeviations = Boolean(
    isCheckerLevel && unremarkedDeviations.length > 0,
  );

  useEffect(() => {
    if (deviationRules?.length) {
      setDeviationRemarksState((prev) => {
        const next = { ...prev };
        deviationRules.forEach((dev: any, idx: number) => {
          DEVIATION_AUTHORITY_ROLES.forEach(({ level: lvl }) => {
            const stateKey = getRemarkStateKey(dev, lvl, idx);
            if (next[stateKey] === undefined) {
              const saved = Array.isArray(dev.remarks_by_level)
                ? dev.remarks_by_level.find((r: any) => Number(r.level) === lvl)
                : null;
              if (saved?.remark !== undefined && saved?.remark !== null) {
                next[stateKey] = saved.remark || "";
              } else if (
                lvl === 2 &&
                dev.remark &&
                !Array.isArray(dev.remarks_by_level)
              ) {
                next[stateKey] = dev.remark || "";
              } else {
                next[stateKey] = "";
              }
            }
          });
        });
        return next;
      });
    }
  }, [deviationRules]);

  const handleSaveDeviationRemark = async (
    dev: any,
    lvl: number,
    fallbackIdx?: number,
  ) => {
    const dsaId =
      dsa?.id ??
      (dsa as any)?.dsa_id ??
      deviationReportData?.dsa_id ??
      (deviationReportData as any)?.dsaId ??
      dev?.dsa_id ??
      id;

    const devId =
      dev?.id ??
      dev?.deviation_id ??
      dev?.deviationId ??
      dev?.dsa_bre_result_id ??
      dev?.rule_code ??
      dev?.ruleCode ??
      dev?.code ??
      dev?.rule ??
      dev?.rule_name ??
      dev?.parameter;

    const stateKey = getRemarkStateKey(dev, lvl, fallbackIdx);

    if (!devId || !dsaId) {
      console.warn(
        "Cannot save deviation remark: missing deviation ID or DSA ID",
        { dev, dsa, dsaId, devId },
      );
      setDeviationRemarkStatus((prev) => ({
        ...prev,
        [stateKey]: {
          error: "Unable to identify deviation record. Please refresh report.",
        },
      }));
      return;
    }

    if (hasUnverifiedDdlReport) {
      setDeviationRemarkStatus((prev) => ({
        ...prev,
        [stateKey]: {
          error:
            "Please verify the updated Due Diligence Report in the Documents tab before saving deviation remarks.",
        },
      }));
      return;
    }

    const currentRemark = deviationRemarksState[stateKey] ?? "";

    if (currentRemark.length > 2000) {
      setDeviationRemarkStatus((prev) => ({
        ...prev,
        [stateKey]: { error: "Remark cannot exceed 2000 characters." },
      }));
      return;
    }

    setSavingDeviationId(stateKey);
    setDeviationRemarkStatus((prev) => ({
      ...prev,
      [stateKey]: { success: false, error: undefined },
    }));

    try {
      const res = await adminApi.saveDeviationRemark(dsaId, devId, {
        remark: currentRemark,
        level: lvl,
      });

      if (
        res &&
        (res.status === "success" ||
          res.status_code === 200 ||
          (res as any).status === true)
      ) {
        if (!Array.isArray(dev.remarks_by_level)) {
          dev.remarks_by_level = [];
        }
        const existingIdx = dev.remarks_by_level.findIndex(
          (r: any) => Number(r.level) === lvl,
        );
        const savedData = res.data ?? {};
        const updatedItem = {
          level: lvl,
          role_name:
            savedData.role_name ??
            DEVIATION_AUTHORITY_ROLES.find((r) => r.level === lvl)?.role_name,
          authority_title:
            savedData.authority_title ??
            DEVIATION_AUTHORITY_ROLES.find((r) => r.level === lvl)
              ?.authority_title,
          remark: currentRemark,
          user_name:
            savedData.user_name ?? (authUser as any)?.name ?? "Authority",
          date: new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
        };
        if (existingIdx >= 0) {
          dev.remarks_by_level[existingIdx] = {
            ...dev.remarks_by_level[existingIdx],
            ...updatedItem,
          };
        } else {
          dev.remarks_by_level.push(updatedItem);
        }
        dev.remark = currentRemark;

        setDeviationRemarkStatus((prev) => ({
          ...prev,
          [stateKey]: { success: true },
        }));
        setTimeout(() => {
          setDeviationRemarkStatus((prev) => ({
            ...prev,
            [stateKey]: { success: false },
          }));
        }, 3000);
      } else {
        setDeviationRemarkStatus((prev) => ({
          ...prev,
          [stateKey]: { error: res?.message || "Failed to save remark." },
        }));
      }
    } catch (err: any) {
      setDeviationRemarkStatus((prev) => ({
        ...prev,
        [stateKey]: { error: err?.message || "An unexpected error occurred." },
      }));
    } finally {
      setSavingDeviationId(null);
    }
  };

  const isOtherNonCheckerRole =
    isMakerUser ||
    isSubRegionRole ||
    isDgmRole ||
    isRegionHeadRole ||
    isHoOfficerRole ||
    isHoHeadRole;

  // ONLY Checker can perform or re-check KYC verifications.
  // Maker and the other 5 workflow roles can ONLY view verification statuses.
  const canCheckerVerifyKyc = Boolean(
    !isMakerUser &&
    isCheckerRole &&
    dsa?.operational_status !== "ACTIVE" &&
    dsa?.onboarding_status !== "REJECTED",
  );

  // PAN is verified during DSA self-onboarding journey; Maker only views verified status.
  // Only Checker authority can run Re-Check PAN verification.
  const canVerifyPanKyc = Boolean(
    !isMakerUser &&
    isCheckerRole &&
    dsa?.operational_status !== "ACTIVE" &&
    dsa?.onboarding_status !== "REJECTED",
  );

  const handleVerifyKyc = async (
    type: string,
    label: string,
    variant?: "pennydrop" | "pennyless" | "pan_to_gstin",
  ) => {
    if (!dsa) return;
    if (!canCheckerVerifyKyc && !(type === "pan" && canVerifyPanKyc)) {
      toast({
        title: "Access Restricted",
        description:
          "Only Checker authority can perform or re-check KYC verifications.",
        variant: "warning",
      });
      return;
    }
    setVerifyingKyc((prev) => ({ ...prev, [type]: true }));
    const dsaIdNum = Number(dsa.id);

    try {
      if (type === "pan") {
        if (!dsa.pan) {
          toast({
            title: "PAN Missing",
            description:
              "No PAN number available on the DSA profile to verify.",
            variant: "warning",
          });
          return;
        }
        const isEntity =
          dsa.dsa_type === "ENTITY" ||
          dsa.dsa_type === "Entity" ||
          dsa.entity_type === "ENTITY";

        const panCode = isEntity ? "PAN_ENTITY" : "PAN_ADVANCED_INDIVIDUAL";
        const res = await triggerCheckerVerification(dsa.id, panCode, {
          pan: dsa.pan,
        });
        await loadKycHistory(dsa.id);
        await fetchDsaDetail(dsa.id);
        const isSuccess =
          res &&
          res.is_success !== false &&
          (res.status === undefined ||
            res.status === "success" ||
            res.status === true);
        if (isSuccess) {
          setVerifiedKyc((prev) => ({ ...prev, pan: true }));
          setFailedKyc((prev) => ({ ...prev, pan: false }));
        } else {
          setVerifiedKyc((prev) => ({ ...prev, pan: false }));
          setFailedKyc((prev) => ({ ...prev, pan: true }));
        }
      } else if (type === "gst") {
        const gstVal =
          (dsa.gst
            ? String(dsa.gst)
                .split(/[,;\s]+/)[0]
                .trim()
            : "") ||
          dsa.gstin ||
          dsa.gst;
        const res = await triggerCheckerVerification(
          dsa.id,
          "GST_BASIC_DETAILS",
          {
            gstin: gstVal || undefined,
            pan: dsa.pan,
          },
        );
        await loadKycHistory(dsa.id);
        await fetchDsaDetail(dsa.id);
        const isSuccess =
          res &&
          res.is_success !== false &&
          (res.status === undefined ||
            res.status === "success" ||
            res.status === true);
        if (isSuccess) {
          setVerifiedKyc((prev) => ({ ...prev, gst: true }));
          setFailedKyc((prev) => ({ ...prev, gst: false }));
        } else {
          setVerifiedKyc((prev) => ({ ...prev, gst: false }));
          setFailedKyc((prev) => ({ ...prev, gst: true }));
        }
      } else if (type === "bank") {
        if (!dsa.account_number || !dsa.ifsc) {
          toast({
            title: "Bank Details Missing",
            description:
              "Account number and IFSC are required for verification.",
            variant: "warning",
          });
          return;
        }

        let res: any;
        try {
          res = await triggerCheckerVerification(dsa.id, "BANK", {
            account_number: dsa.account_number,
            ifsc: dsa.ifsc,
          });
        } catch {
          const isPennyless = variant === "pennyless";
          res = isPennyless
            ? await adminApi.verifyBankAccountPennyless({
                account_number: dsa.account_number,
                ifsc: dsa.ifsc,
                dsa_id: dsaIdNum,
              })
            : await adminApi.verifyBankAccount({
                account_number: dsa.account_number,
                ifsc: dsa.ifsc,
                dsa_id: dsaIdNum,
              });
        }
        await loadKycHistory(dsa.id);
        await fetchDsaDetail(dsa.id);
        const isSuccess =
          res &&
          res.is_success !== false &&
          (res.status === undefined ||
            res.status === "success" ||
            res.status === true);
        if (isSuccess) {
          setVerifiedKyc((prev) => ({ ...prev, bank: true }));
          setFailedKyc((prev) => ({ ...prev, bank: false }));
        } else {
          setVerifiedKyc((prev) => ({ ...prev, bank: false }));
          setFailedKyc((prev) => ({ ...prev, bank: true }));
        }
      } else if (type === "udyam") {
        const regNo =
          (dsa as any)?.udyam_no ||
          (dsa as any)?.udyam_registration_no ||
          (dsa as any)?.udyam_number ||
          (dsa.business_license_no &&
          /UDYAM-[A-Z]{2}-\d{2}-\d{7}/i.test(dsa.business_license_no)
            ? dsa.business_license_no
            : "");
        if (!regNo) {
          toast({
            title: "Udyam Missing",
            description:
              "No Udyam registration number available on profile to verify.",
            variant: "warning",
          });
          setVerifyingKyc((prev) => ({ ...prev, udyam: false }));
          return;
        }
        const res = await triggerCheckerVerification(dsa.id, "UDYAM", {
          registration_number: regNo,
        });
        await loadKycHistory(dsa.id);
        await fetchDsaDetail(dsa.id);
        const isSuccess =
          res &&
          res.is_success !== false &&
          (res.status === undefined ||
            res.status === "success" ||
            res.status === true);
        if (isSuccess) {
          setVerifiedKyc((prev) => ({ ...prev, udyam: true }));
          setFailedKyc((prev) => ({ ...prev, udyam: false }));
        } else {
          setVerifiedKyc((prev) => ({ ...prev, udyam: false }));
          setFailedKyc((prev) => ({ ...prev, udyam: true }));
        }
      } else if (type === "cibil") {
        if (isMakerUser) return;
        const isEntity =
          (dsa.dsa_type || "").toUpperCase() === "ENTITY" ||
          (dsa.entity_type || "").toUpperCase() === "ENTITY" ||
          ((dsa.business_type || "").toUpperCase() !== "INDIVIDUAL" &&
            (dsa.business_type || "").trim() !== "");
        const isProprietorship = isProprietorshipDsa(dsa);
        const cibilCode =
          isEntity && !isProprietorship ? "CIBIL_COMMERCIAL" : "CIBIL_CONSUMER";
        const res = await triggerCheckerVerification(dsa.id, cibilCode, {
          pan: dsa.pan,
          entity_name: dsa.entity_name || dsa.name,
        });
        // Mark attempted regardless of success/failure (only throws are excluded)
        setCheckerKycAttempted("cibil", true);
        setCheckerKycAttemptedState((prev) => ({ ...prev, cibil: true }));
        await loadKycHistory(dsa.id);
        await fetchDsaDetail(dsa.id);
        if (
          res &&
          res.is_success !== false &&
          (res.status === undefined ||
            res.status === "success" ||
            res.status === true)
        ) {
          setVerifiedKyc((prev) => ({ ...prev, cibil: true }));
          setFailedKyc((prev) => ({ ...prev, cibil: false }));
          await fetchBackendDocuments(true);
          try {
            const reportRes: any = await adminApi.getCibilReport(dsa.id);
            const reportData = reportRes?.data ?? reportRes;
            if (
              reportData &&
              (reportData.success ||
                reportData.generated ||
                reportData.document ||
                reportData.score)
            ) {
              setCibilReportMeta(reportData);
            }
          } catch {
            // non-critical
          }
        } else {
          setVerifiedKyc((prev) => ({ ...prev, cibil: false }));
          setFailedKyc((prev) => ({ ...prev, cibil: true }));
        }
      } else if (type === "aml") {
        if (isMakerUser) return;
        const res = await triggerCheckerVerification(dsa.id, "AML_COMPASS", {
          name: dsa.name,
          pan: dsa.pan,
        });
        // Mark attempted regardless of success/failure (only throws are excluded)
        setCheckerKycAttempted("aml", true);
        setCheckerKycAttemptedState((prev) => ({ ...prev, aml: true }));
        await loadKycHistory(dsa.id);
        await fetchDsaDetail(dsa.id);
        if (
          res &&
          res.is_success !== false &&
          (res.status === undefined ||
            res.status === "success" ||
            res.status === true)
        ) {
          setVerifiedKyc((prev) => ({ ...prev, aml: true }));
          setFailedKyc((prev) => ({ ...prev, aml: false }));
        } else {
          setVerifiedKyc((prev) => ({ ...prev, aml: false }));
          setFailedKyc((prev) => ({ ...prev, aml: true }));
        }
      }
    } catch (err: any) {
      setVerifiedKyc((prev) => ({ ...prev, [type]: false }));
      setFailedKyc((prev) => ({ ...prev, [type]: true }));
      const errMsg =
        err?.response?.data?.message ||
        err?.data?.message ||
        (Array.isArray(err?.response?.data?.error)
          ? err.response.data.error.join(", ")
          : err?.response?.data?.error) ||
        err?.message ||
        `Failed to process ${label}.`;
      toast({
        title: `${label} Error`,
        description: errMsg,
        variant: "destructive",
      });
    } finally {
      setVerifyingKyc((prev) => ({ ...prev, [type]: false }));
    }
  };

  const handleFetchGstDetails = async (gstinToFetch: string) => {
    if (!dsa || !gstinToFetch) return;
    if (!canCheckerVerifyKyc) {
      toast({
        title: "Access Restricted",
        description: "Only Checker authority can perform KYC verifications.",
        variant: "warning",
      });
      return;
    }
    setFetchingGstDetails(true);
    try {
      await triggerCheckerVerification(dsa.id, "GST_BASIC_DETAILS", {
        gstin: gstinToFetch.trim().toUpperCase(),
      });
      setFetchedGstins((prev) =>
        Array.from(new Set([...prev, gstinToFetch.trim().toUpperCase()])),
      );
      await loadKycHistory(dsa.id);
      await fetchDsaDetail(dsa.id);
      toast({
        title: "GST Details Fetched",
        description: `Basic GST details for ${gstinToFetch} fetched successfully.`,
        variant: "success",
      });
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message ||
        err?.data?.message ||
        (Array.isArray(err?.response?.data?.error)
          ? err.response.data.error.join(", ")
          : err?.response?.data?.error) ||
        err?.message ||
        `Failed to fetch GST details for ${gstinToFetch}.`;
      toast({
        title: "Fetch Failed",
        description: errMsg,
        variant: "destructive",
      });
    } finally {
      setFetchingGstDetails(false);
    }
  };

  // Task 12 & 13 Agreement & HO Credit Head Review State
  const [agreementReviewData, setAgreementReviewData] = useState<any | null>(
    null,
  );
  const [agreementReviewLoading, setAgreementReviewLoading] = useState(false);
  const [officialAgreement, setOfficialAgreement] = useState<any | null>(null);
  const [officialAgreementLoading, setOfficialAgreementLoading] =
    useState(false);
  const [verifyingAgreementAction, setVerifyingAgreementAction] = useState<
    "APPROVE" | "REJECT" | null
  >(null);
  const [agreementDecisionRemarks, setAgreementDecisionRemarks] = useState("");
  const [agreementDecisionError, setAgreementDecisionError] = useState("");
  const [agreementSubmitting, setAgreementSubmitting] = useState(false);
  const [resendActivationSuccess, setResendActivationSuccess] = useState<
    string | null
  >(null);
  const [downloadingAgreement, setDownloadingAgreement] = useState(false);
  const [resendingConsent, setResendingConsent] = useState(false);

  const handleResendConsentEmail = async () => {
    if (!dsa?.id || resendingConsent) return;
    setResendingConsent(true);
    try {
      const res = (await adminApi.resendDsaVerificationEmail(dsa.id)) as {
        message?: string;
      };
      toast({
        title: "Consent Email Sent",
        description:
          res?.message ||
          `Consent & email verification link sent to ${dsa.email || "applicant"}.`,
        variant: "success",
      });
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string }; message?: string };
      toast({
        title: "Failed to Resend Email",
        description:
          apiErr?.data?.message ||
          apiErr?.message ||
          "Could not resend consent verification email.",
        variant: "destructive",
      });
    } finally {
      setResendingConsent(false);
    }
  };

  const handleResendActivationEmail = () => {
    // Activation credentials are dispatched by the backend automatically
    // when the Branch Checker approves the signed agreement
    // (agreement/approve endpoint).
    // There is no separate resend endpoint — surfacing an info note is correct.
    setResendActivationSuccess(
      `Activation credentials were dispatched to ${dsa?.email ?? "the registered DSA email"} when the agreement was approved. To re-send, contact the backend admin or re-verify the agreement.`,
    );
  };

  const loadAgreementData = useCallback(async (dsaId: number | string) => {
    setAgreementReviewLoading(true);
    setOfficialAgreementLoading(true);
    try {
      const [revRes, agmRes] = await Promise.allSettled([
        adminApi.getSignedAgreementReview(dsaId),
        adminApi.getDsaAgreement(dsaId),
      ]);
      if (
        revRes.status === "fulfilled" &&
        ((revRes.value as any).status === "success" ||
          (revRes.value as any).status === true)
      ) {
        setAgreementReviewData(revRes.value.data);
      }
      if (
        agmRes.status === "fulfilled" &&
        ((agmRes.value as any).status === "success" ||
          (agmRes.value as any).status === true)
      ) {
        setOfficialAgreement(agmRes.value.data);
      }
    } catch {
      // Non-critical fetch catch
    } finally {
      setAgreementReviewLoading(false);
      setOfficialAgreementLoading(false);
    }
  }, []);

  const handleSubmitAgreementDecision = async () => {
    // Only the Branch Checker can approve or reject the signed agreement.
    const canAct = isCheckerUserOrLevel;
    if (!canAct || !verifyingAgreementAction || !dsa) return;

    if (
      verifyingAgreementAction === "APPROVE" &&
      String(dsa?.digital_acceptance_status || "").toUpperCase() !== "ACCEPTED"
    ) {
      setAgreementDecisionError(
        "Cannot approve: DSA applicant has not completed digital acceptance of empanelment terms yet.",
      );
      return;
    }

    if (
      verifyingAgreementAction === "REJECT" &&
      !agreementDecisionRemarks.trim()
    ) {
      setAgreementDecisionError(
        "Rejection remarks are mandatory to explain why the signed agreement is rejected.",
      );
      return;
    }
    setAgreementSubmitting(true);
    setAgreementDecisionError("");
    try {
      let res;
      if (verifyingAgreementAction === "REJECT") {
        const signedDoc = (dsa?.documents || []).find((doc: any) => {
          const t = String(doc.document_type || doc.type || "").toUpperCase();
          return t === "SIGNED_AGREEMENT" || t === "SIGNED AGREEMENT";
        });
        if (!signedDoc?.id) {
          setAgreementDecisionError(
            "No uploaded scanned copy found to reject. Refresh the case and try again.",
          );
          return;
        }
        res = await adminApi.updateDsaDocumentStatus(dsa.id, {
          document_id: signedDoc.id,
          status: "Failed",
          remarks: agreementDecisionRemarks.trim(),
        });
        toast({
          title: "Agreement Rejected",
          description:
            "The scanned copy was rejected. Branch Maker or Branch Checker must upload a corrected copy.",
          variant: "warning",
        });
      } else {
        res = await approveSignedAgreement(
          dsa.id,
          agreementDecisionRemarks.trim() || undefined,
        );
        if (res) {
          setResendActivationSuccess(
            `Agreement approved. Activation credentials dispatched to ${dsa.email ?? "the registered DSA email"} by the system.`,
          );
        }
      }
      if (res) {
        setVerifyingAgreementAction(null);
        setAgreementDecisionRemarks("");
        await fetchDsaDetail(dsa.id);
        await loadAgreementData(dsa.id);
      }
    } catch (err: any) {
      setAgreementDecisionError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to submit agreement decision.",
      );
    } finally {
      setAgreementSubmitting(false);
    }
  };

  const [checkerDdNote, setCheckerDdNote] = useState("");
  const [isEditingDdNote, setIsEditingDdNote] = useState(false);
  const [isDdNoteModalOpen, setIsDdNoteModalOpen] = useState(false);
  const [checkerSavingNote, setCheckerSavingNote] = useState(false);
  const [savedCheckerDdNote, setSavedCheckerDdNote] = useState<any>(null);

  useEffect(() => {
    fetchDsaDetail(id);
  }, [id, fetchDsaDetail]);

  // Task 22 — case access control. A role may only open a case that is
  // currently at its own stage. Mirrors
  // DsaCaseAssignmentService::validateUserEligibilityForDsa() so the detail
  // UI is withheld entirely instead of letting a user claim (auto-acquire) a
  // case that has moved past them.
  const caseAccess = useMemo(
    () => resolveCaseAccess(dsa, currentUser?.role),
    [dsa, currentUser?.role],
  );

  // Task 22 — auto-acquire on open.
  // Opening a case claims the user-level lock so concurrent users cannot work
  // the same application. Fire-and-forget: a rejected acquire (locked by
  // someone else, or not this user's stage) must never block the read view,
  // so the detail is rendered regardless and the Audit Trails tab surfaces
  // the lock state. Guarded per DSA id to avoid duplicate claims on re-render.
  const autoAcquireRef = useRef<string | null>(null);
  useEffect(() => {
    if (!id || autoAcquireRef.current === String(id)) return;
    // Never claim a case that is not at this user's stage — that is the
    // loophole where a stray click would auto-acquire someone else's case.
    if (!dsa || !caseAccess.allowed) return;
    if (String(dsa.onboarding_status || "").toUpperCase() === "REJECTED") return;
    autoAcquireRef.current = String(id);
    void adminApi
      .acquireCase(id)
      .then((res) => {
        const data = res?.data as
          | { lock_status?: string; message?: string }
          | undefined;
        if (typeof window !== "undefined") {
          localStorage.setItem("active_locked_dsa_case_id", String(id));
        }
        const alreadyMine = data?.lock_status === "LOCKED";
        toast({
          title: alreadyMine
            ? "Case is now acquired by you"
            : "Case auto-acquired",
          description:
            data?.message ||
            "You now hold an exclusive lock on this case. Other users cannot process it until you release it or act on it.",
          variant: "success",
        });
        return fetchDsaDetail(id);
      })
      .catch((err: unknown) => {
        // 423 => someone else holds the lock. Surface it rather than silently
        // swallowing, so the user knows why they cannot act on this case.
        const status = (err as { status?: number })?.status;
        if (status === 423) {
          toast({
            title: "Case locked by another user",
            description:
              err instanceof Error
                ? err.message
                : "This case is already being processed by another user.",
            variant: "warning",
          });
        }
      });
  }, [id, dsa, caseAccess.allowed, fetchDsaDetail, toast]);

  /**
   * Task 22 — no client-side release is required after a workflow action.
   * DsaApprovalEngine already clears the lock atomically for every forward,
   * reject and revert transition (assigned_user_id = null, lock_status =
   * UNLOCKED), so the acting user is un-acquired server-side. Calling
   * releaseCase() here would only add a failure mode and a spurious
   * CASE_RELEASED audit row.
   */

  useEffect(() => {
    if (!dsa?.id || isMakerUser || !isCheckerRole) {
      setCheckerDdNote("");
      setSavedCheckerDdNote(null);
      return;
    }

    const noteFromDsa =
      dsa?.latest_due_diligence_note ||
      (dsa as any)?.latestDueDiligenceNote ||
      dsa?.due_diligence_notes?.[0] ||
      (dsa as any)?.dueDiligenceNotes?.[0];

    if (noteFromDsa) {
      setSavedCheckerDdNote(noteFromDsa);
    }

    const isSubmitted = Boolean(
      noteFromDsa?.submitted_at ||
      dsa?.documents?.some(
        (d: any) =>
          String(d.document_type || d.type || "").toUpperCase() ===
          "DUE_DILIGENCE_REVIEW_REPORT",
      ),
    );

    if (isSubmitted) {
      setCheckerDdNote("");
    } else {
      const rawObs = noteFromDsa?.observations;
      const existingNote = getCleanRemark(rawObs);
      if (existingNote) {
        setCheckerDdNote(existingNote);
      }
    }

    fetchCheckerDdNote(dsa.id)
      .then((noteData) => {
        if (noteData) {
          setSavedCheckerDdNote(noteData);
          if (!noteData.submitted_at && !isSubmitted) {
            const obs = getCleanRemark(noteData.observations);
            if (obs) {
              setCheckerDdNote(obs);
            }
          }
        }
      })
      .catch(() => {});
  }, [dsa?.id, isMakerUser, isCheckerRole, fetchCheckerDdNote]);

  useEffect(() => {
    if (!dsa) return;
    const isApproved =
      dsa.onboarding_status === "APPROVED" ||
      dsa.onboarding_status === "AGREEMENT_COMPLETED" ||
      dsa.agreement_status === "SIGNED_VERIFIED" ||
      dsa.operational_status === "ACTIVE";
    if (!isApproved && tab === "performance") {
      setTab("actions");
    }
  }, [dsa]);

  // Synchronize KYC verification states on mount / DSA change.
  // Always fetch kyc_verifications (both tables) so statuses persist after reload.
  useEffect(() => {
    if (!dsa?.id) return;

    // Always load KYC history so verifiedKyc can be seeded from kyc_verifications
    loadKycHistory(dsa.id).then((/* void */) => {
      // After history is loaded, seed verifiedKyc from kycVerificationsList.
      // This is handled reactively in the kycVerificationsList effect below.
    });

    // Pre-populate from dsa_verifications for already-approved DSAs
    const isAlreadyApproved =
      dsa.onboarding_status === "APPROVED" ||
      dsa.onboarding_status === "AGREEMENT_COMPLETED" ||
      dsa.agreement_status === "SIGNED_VERIFIED" ||
      dsa.operational_status === "ACTIVE";

    if (isAlreadyApproved) {
      const vers: any[] = ((dsa as any)?.verifications || []).filter(
        (v: any) => {
          if (dsa?.created_at && v.created_at) {
            return new Date(v.created_at) >= new Date(dsa.created_at);
          }
          return true;
        },
      );
      const isDoneInDsa = (pat: string) =>
        vers.some((v: any) => {
          const c = String(v.verification_code || "").toUpperCase();
          const st = String(v.execution_status || "").toUpperCase();
          return (
            c.includes(pat.toUpperCase()) &&
            (Boolean(v.is_success) || st === "SUCCESS" || st === "COMPLETED")
          );
        });

      setVerifiedKyc((prev) => ({
        ...prev,
        pan: prev.pan || isDoneInDsa("PAN"),
        gst: prev.gst || isDoneInDsa("GST"),
        bank: prev.bank || isDoneInDsa("BANK") || isDoneInDsa("BAV"),
        udyam: prev.udyam || isDoneInDsa("UDYAM"),
        cibil: prev.cibil || isDoneInDsa("CIBIL"),
        aml: prev.aml || isDoneInDsa("AML"),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dsa?.id,
    dsa?.onboarding_status,
    dsa?.agreement_status,
    dsa?.operational_status,
  ]);

  // KYC statuses for GST, Bank BAV, Udyam, CIBIL, and AML in Checker review are strictly
  // derived from Checker execution in dsa_verifications (dsa.verifications) and session state,
  // not pre-populated from onboarding/applicant kyc_verifications.

  const openDdNoteModal = () => {
    if (isMakerUser && !hasCheckerGeneratedReport) {
      toast({
        title: "Access Restricted",
        description:
          "Due Diligence Note is accessible only from Checker stage onwards.",
        variant: "warning",
      });
      return;
    }
    setViewingDdNoteModal(true);
  };

  const handleDownloadDeviationReport = async () => {
    if (!dsa) return;
    if (isMakerUser && !hasCheckerGeneratedReport) {
      toast({
        title: "Report Not Available Yet",
        description:
          "Due Diligence Review Report is available for download once Checker generates and submits it.",
        variant: "warning",
      });
      return;
    }

    try {
      const { blob, fileName: serverFileName } =
        await adminApi.downloadDdReviewReportPdfBlob(dsa.id);
      fetchDeviationReport(dsa.id)
        .then((fresh) => {
          if (fresh) setDeviationReportData(fresh);
        })
        .catch(() => {});
      fetchBackendDocuments(true).catch(() => {});

      const fileName =
        serverFileName ||
        `DSA-${getEffectiveDsaCode(dsa)}-DD-Review-Report.pdf`;
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);

      toast({
        title: "Report Downloaded",
        description: "Fresh Due Diligence Review Report PDF downloaded.",
        variant: "success",
      });
      return;
    } catch (err: any) {
      console.warn(
        "PDF blob download failed, falling back to text report:",
        err,
      );
      // Fallback to text report generation if PDF generation is not available
    }

    let rep = deviationReportData;
    if (!rep) {
      try {
        rep = await fetchDeviationReport(dsa.id);
        if (rep) setDeviationReportData(rep);
      } catch {}
    }
    const bre = rep?.bre_evaluation || rep;
    const rules: any[] = bre?.rules || [];
    const deviations: any[] = rep?.deviations || bre?.deviations || [];
    const rejections: any[] = rep?.rejections || bre?.rejections || [];
    const overallDecision = String(
      bre?.overall_decision || (deviations.length > 0 ? "DEVIATION" : "PASS"),
    ).toUpperCase();
    const evalId = bre?.evaluation_id || rep?.evaluation_id || "BRE-AUTO-EVAL";
    const makerVerif = rep?.maker_verification;
    const checkerVerifs: Record<string, any> = rep?.checker_verifications || {};
    const ddNote =
      rep?.dd_note ||
      dsa?.latest_due_diligence_note ||
      dsa?.due_diligence_notes?.[0];

    const lines = [
      "================================================================================",
      "COSMOS CO-OPERATIVE BANK LIMITED - DUE DILIGENCE & BRE DEVIATION ASSESSMENT REPORT",
      "================================================================================",
      `Generated At:        ${new Date().toLocaleString()}`,
      `DSA Code:            ${getEffectiveDsaCode(dsa)}`,
      `Partner Name:        ${dsa.name}`,
      `DSA Type:            ${dsa.dsa_type || ""}`,
      `Branch:              ${dsa.branch?.branch_name || dsa.branch_name || "—"}`,
      `Evaluation Ref:      ${evalId}`,
      `Evaluated Timestamp: ${bre?.evaluated_at || "N/A"}`,
      `Overall Decision:    ${overallDecision}`,
      "--------------------------------------------------------------------------------",
      "EVALUATION SUMMARY:",
      `Total Rules:         ${rules.length}`,
      `Passed Rules:        ${rules.filter((r: any) => String(r.status).toUpperCase() === "PASS").length}`,
      `Deviations:          ${deviations.length}`,
      `Rejections:          ${rejections.length}`,
      "--------------------------------------------------------------------------------",
      "TRIGGERED DEVIATIONS REQUIRING HIGHER-LEVEL DISCRETIONARY APPROVAL:",
      deviations.length > 0
        ? deviations
            .map(
              (d: any, i: number) =>
                `  ${i + 1}. ${typeof d === "string" ? d : d.remarks || d.rule_name}`,
            )
            .join("\n")
        : "  None — All eligible rules passed standards.",
      "--------------------------------------------------------------------------------",
      "FLAGGED POLICY DEVIATIONS:",
      ...(rules.filter((r: any) => {
        const dec = String(r.decision || r.status || "").toUpperCase();
        return dec === "DEVIATION" || Boolean(r.is_deviation);
      }).length > 0
        ? rules
            .filter((r: any) => {
              const dec = String(r.decision || r.status || "").toUpperCase();
              return dec === "DEVIATION" || Boolean(r.is_deviation);
            })
            .map((r: any, idx: number) =>
              [
                `[Deviation ${idx + 1}] ${r.rule_name || r.rule_code} (${r.rule_code})`,
                `  Status:         ${r.status || r.decision || "DEVIATION"}`,
                `  Expected:       ${r.expected_value || r.policy || "Per Bank Policy Standards"}`,
                `  Applicant Data: ${r.actual_value || "N/A"}`,
                `  Trigger/Remarks:${r.deviation_trigger || r.remarks || "Deviation Flagged"}`,
                "",
              ].join("\n"),
            )
        : [
            "  No policy deviations recorded. All parameters meet standard criteria.",
            "",
          ]),
      "--------------------------------------------------------------------------------",
      "STATUTORY DUE DILIGENCE (DDL) VERIFICATIONS:",
      makerVerif
        ? `[Maker Check] ${makerVerif.verification_code}: ${makerVerif.execution_status} (Attempt ${makerVerif.attempt_number || 1}) - Ref: ${makerVerif.request_reference || "N/A"}`
        : "",
      ...Object.entries(checkerVerifs).map(
        ([code, ver]: [string, any]) =>
          `[Checker Check] ${code}: ${ver.execution_status || "NOT_TRIGGERED"}${ver.is_success ? " (PASSED)" : ""} (Attempt ${ver.attempt_number || 0}) - Ref: ${ver.request_reference || "N/A"}`,
      ),
      "--------------------------------------------------------------------------------",
      "CHECKER DUE DILIGENCE (DD) REVIEW NOTE & OBSERVATIONS:",
      `Submitted:           ${ddNote?.submitted_at ? formatDate(ddNote.submitted_at) : "Draft / In Progress"}`,
      `Submitted By:        Checker ID: ${ddNote?.checker_user_id || "Branch Checker"}`,
      `Recommendation:      ${ddNote?.recommendation || "RECOMMEND"}`,
      `Field Observations:  ${getCleanRemark(ddNote?.observations || checkerDdNote)}`,
      `Reviewer Remarks:    ${getCleanRemark(ddNote?.remarks || checkerRemarks)}`,
      ddNote?.exception_remarks
        ? `Exceptions:          ${getCleanRemark(ddNote.exception_remarks)}`
        : "",

      "================================================================================",
    ].filter(Boolean);

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `DSA-${getEffectiveDsaCode(dsa)}-deviation-report.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadDdNote = () => {
    if (!dsa) return;
    if (isMakerUser) {
      toast({
        title: "Access Restricted",
        description: "Due Diligence Note is not accessible to Maker.",
        variant: "warning",
      });
      return;
    }
    const note =
      savedCheckerDdNote ||
      dsa?.latest_due_diligence_note ||
      dsa?.due_diligence_notes?.[0] ||
      (dsa as any)?.dueDiligenceNotes?.[0] ||
      deviationReportData?.dd_note;

    const lines = [
      "================================================================================",
      "COSMOS CO-OPERATIVE BANK LIMITED - CHECKER DUE DILIGENCE (DD) REVIEW NOTE",
      "================================================================================",
      `Generated At:            ${new Date().toLocaleString()}`,
      `DSA Code:                ${getEffectiveDsaCode(dsa)}`,
      `Partner Name:            ${dsa.name}`,
      `Branch:                  ${dsa.branch?.branch_name || dsa.branch_name || "—"}`,
      `Submitted By:            Checker (User ID: ${note?.checker_user_id || "Checker Authority"})`,
      `Submitted At:            ${note?.submitted_at || "N/A"}`,
      `Checker Recommendation:  ${note?.recommendation || "RECOMMEND"}`,
      "--------------------------------------------------------------------------------",
      "FIELD & PREMISE INVESTIGATION OBSERVATIONS:",
      getCleanRemark(note?.observations || checkerDdNote),
      ...(getCleanRemark(note?.exception_remarks)
        ? [
            "--------------------------------------------------------------------------------",
            "EXCEPTION REMARKS:",
            getCleanRemark(note?.exception_remarks),
          ]
        : []),
      "================================================================================",
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `DSA-${getEffectiveDsaCode(dsa)}-due-diligence-note.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const [dsaAudit, setDsaAudit] = useState<any[]>([]);
  const [docChecklist, setDocChecklist] = useState<any>(null);
  const [optimisticDeletedDocs, setOptimisticDeletedDocs] = useState<any[]>([]);
  const [openDocActionMenuKey, setOpenDocActionMenuKey] = useState<string | null>(
    null,
  );
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [viewedDocIds, setViewedDocIds] = useState<Set<number | string>>(
    new Set(),
  );
  const [manuallyVerifiedDocIds, setManuallyVerifiedDocIds] = useState<
    Set<number | string>
  >(new Set());
  const [manuallyFailedDocIds, setManuallyFailedDocIds] = useState<
    Set<number | string>
  >(new Set());
  const [checkerVerifiedDocIds, setCheckerVerifiedDocIds] = useState<
    Set<number | string>
  >(new Set());
  const [reuploadingDocType, setReuploadingDocType] = useState<string | null>(
    null,
  );
  const [verifyingDocKey, setVerifyingDocKey] = useState<string | null>(null);
  const [showAddItrSlot, setShowAddItrSlot] = useState<boolean>(false);
  const [extraItrYearNum, setExtraItrYearNum] = useState<number>(2);
  const [extraItrFy, setExtraItrFy] = useState<string>("2023-24");
  const [isUploadingExtraItr, setIsUploadingExtraItr] =
    useState<boolean>(false);
  const [otherDocTitle, setOtherDocTitle] = useState<string>("");
  const [isUploadingOtherDocs, setIsUploadingOtherDocs] =
    useState<boolean>(false);
  const [otherDocsUploadProgress, setOtherDocsUploadProgress] =
    useState<string>("");
  const [loadingPreviewDocId, setLoadingPreviewDocId] = useState<any>(null);
  const [loadingDdReportModal, setLoadingDdReportModal] =
    useState<boolean>(false);

  // Real DSA Portal Users mapped via GET /api/v1/dsa/{id}/users (Phase 2)
  const [dsaPortalUsers, setDsaPortalUsers] = useState<any[]>([]);
  const [dsaPortalUsersLoading, setDsaPortalUsersLoading] =
    useState<boolean>(false);

  const fetchDsaPortalUsers = useCallback(async () => {
    if (!dsa?.id) return;
    setDsaPortalUsersLoading(true);
    try {
      const res: any = await adminApi.getDsaUsers(dsa.id);
      const list =
        res?.data?.users ||
        res?.users ||
        (Array.isArray(res?.data) ? res.data : []);
      setDsaPortalUsers(list);
    } catch {
      setDsaPortalUsers([]);
    } finally {
      setDsaPortalUsersLoading(false);
    }
  }, [dsa?.id]);

  const [backendDocs, setBackendDocs] = useState<any[]>([]);
  const [backendDocsLoading, setBackendDocsLoading] = useState<boolean>(false);
  const docsFetchedForDsaRef = useRef<number | string | null>(null);

  const fetchBackendDocuments = useCallback(
    async (force = false) => {
      if (!dsa?.id) return;
      if (!force && docsFetchedForDsaRef.current === dsa.id) {
        return;
      }
      docsFetchedForDsaRef.current = dsa.id;
      setBackendDocsLoading(true);
      try {
        const res: any = await adminApi.getDsaDocuments(dsa.id);
        const items =
          res?.data?.items ||
          res?.data ||
          (Array.isArray(res?.items) ? res.items : []);
        if (Array.isArray(items)) {
          setBackendDocs(items);
        }
      } catch {
        // fallback to dsa.documents
      } finally {
        setBackendDocsLoading(false);
      }
    },
    [dsa?.id],
  );

  useEffect(() => {
    if (tab === "agents" && dsa?.id) {
      fetchDsaPortalUsers();
    }
  }, [tab, dsa?.id, fetchDsaPortalUsers]);

  useEffect(() => {
    setPreviewDoc(null);
    setViewedDocIds(new Set());
    setManuallyVerifiedDocIds(new Set());
    setManuallyFailedDocIds(new Set());
    setCheckerVerifiedDocIds(new Set());
    setBackendDocs([]);
    setOptimisticDeletedDocs([]);
    setOpenDocActionMenuKey(null);
    setOtherDocTitle("");
    setCibilReportMeta(null);
    docsFetchedForDsaRef.current = null;
  }, [dsa?.id]);

  useEffect(() => {
    setOpenDocActionMenuKey(null);
  }, [tab, docSubTab]);

  useEffect(() => {
    if (!openDocActionMenuKey) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-doc-action-menu]")
      ) {
        setOpenDocActionMenuKey(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenDocActionMenuKey(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openDocActionMenuKey]);

  useEffect(() => {
    if (dsa?.id) {
      fetchBackendDocuments();
    }
  }, [dsa?.id, fetchBackendDocuments]);
  useEffect(() => {
    if (!dsa?.id || !canViewCibilReport) return;
    const hasCibilDoc =
      backendDocs.some((d: any) => isCibilReportDocument(d)) ||
      (dsa?.documents || []).some((d: any) => isCibilReportDocument(d));
    const hasCibilVerified =
      Boolean(verifiedKyc.cibil) ||
      isKycTypeVerified("cibil", ["CIBIL", "BUREAU", "TRANSUNION"], false) ||
      (dsa?.cibil_status &&
        String(dsa.cibil_status).toUpperCase() === "SUCCESS");
    if (!hasCibilDoc && !hasCibilVerified) return;
    let active = true;
    setLoadingCibilReport(true);
    adminApi
      .getCibilReport(dsa.id)
      .then((res: any) => {
        if (!active) return;
        const data = res?.data ?? res;
        if (
          data &&
          (data.success || data.generated || data.document || data.score)
        ) {
          setCibilReportMeta(data);
        }
      })
      .catch(() => {
        // CIBIL report not yet generated
      })
      .finally(() => {
        if (active) setLoadingCibilReport(false);
      });
    return () => {
      active = false;
    };
  }, [
    dsa?.id,
    dsa?.documents,
    dsa?.verifications,
    dsa?.cibil_status,
    canViewCibilReport,
    backendDocs,
    verifiedKyc.cibil,
    isKycTypeVerified,
  ]);

  const openDocPreview = async (doc: any) => {
    if (isDdReviewReportDocument(doc) && dsa?.id) {
      try {
        setLoadingPreviewDocId(doc?.id || "dd_report");
        const res = await adminApi.getDdReviewReportPdf(dsa.id);
        const data = res?.data;
        if (data) {
          const freshDoc = {
            ...doc,
            id: data.document_id || doc.id,
            document_type: "DUE_DILIGENCE_REVIEW_REPORT",
            file_name: data.file_name || doc.file_name,
            file_path: data.file_path || doc.file_path,
            file_url: data.file_url
              ? `${data.file_url}?t=${Date.now()}`
              : doc.file_url,
            url: data.file_url ? `${data.file_url}?t=${Date.now()}` : doc.url,
            size: data.size || doc.size,
            status: doc.status || (data as any)?.status || "Uploaded",
            _timestamp: Date.now(),
          };
          setPreviewDoc(freshDoc);
          if (freshDoc.id) {
            setViewedDocIds((prev) => new Set([...prev, freshDoc.id]));
          }
          fetchBackendDocuments(true).catch(() => {});
          return;
        }
      } catch (err) {
        console.error("Failed to fetch fresh DD review report PDF", err);
      } finally {
        setLoadingPreviewDocId(null);
      }
    }

    if (isCibilReportDocument(doc) && dsa?.id) {
      const freshDoc = {
        ...doc,
        document_type: "CIBIL_REPORT",
        file_name: doc.file_name || `cibil_report_${dsa.id}.pdf`,
        _timestamp: Date.now(),
      };
      setPreviewDoc(freshDoc);
      if (freshDoc.id) {
        setViewedDocIds((prev) => new Set([...prev, freshDoc.id]));
      }
      return;
    }

    if (isApplicationFormDocument(doc) && dsa?.id) {
      const freshDoc = {
        ...doc,
        document_type: "APPLICATION_FORM",
        _timestamp: Date.now(),
      };
      setPreviewDoc(freshDoc);
      if (freshDoc.id) {
        setViewedDocIds((prev) => new Set([...prev, freshDoc.id]));
      }
      return;
    }
    setPreviewDoc(doc);
    if (doc?.id) {
      setViewedDocIds((prev) => {
        const next = new Set(prev);
        next.add(doc.id);
        return next;
      });
    }
  };

  useEffect(() => {
    if (!dsa || currentUser?.role !== "DSA Manager") return;
    async function loadDsaAudit() {
      try {
        const response = await adminApi.getActivityLogs({
          group: "dsa",
          page: 1,
          per_page: 8,
        });
        setDsaAudit(response.data);
      } catch (err) {
        // Activity log API access is restricted to Super Admin (DSA Manager)
      }
    }
    loadDsaAudit();
  }, [dsa, currentUser?.role]);

  useEffect(() => {
    if (!dsa) return;
    adminApi
      .getDsaDocumentChecklist(dsa.id)
      .then((res: any) => setDocChecklist(res?.data ?? res))
      .catch(() => {
        /* non-fatal — checklist stays null */
      });
  }, [dsa]);

  const isRefreshingDdReportRef = useRef(false);
  const lastFetchedDdlKeyRef = useRef<string | null>(null);

  const refreshDdReviewReport = useCallback(
    async (showLoading: boolean = true) => {
      if (!dsa?.id || isRefreshingDdReportRef.current) return;
      isRefreshingDdReportRef.current = true;
      if (showLoading) setLoadingDeviationReport(true);
      try {
        try {
          await adminApi.getDdReviewReportPdf(dsa.id);
        } catch (pdfErr) {
          console.warn(
            "getDdReviewReportPdf error on DD report refresh:",
            pdfErr,
          );
        }
        const data = await fetchDeviationReport(dsa.id);
        if (data) {
          setDeviationReportData(data);
          if (data.dd_note) {
            setSavedCheckerDdNote(data.dd_note);
          }
        }
        fetchBackendDocuments(true).catch(() => {});
      } catch (err) {
        console.error("Failed to refresh due diligence report:", err);
      } finally {
        if (showLoading) setLoadingDeviationReport(false);
        isRefreshingDdReportRef.current = false;
      }
    },
    [dsa?.id, isMakerUser, fetchDeviationReport, fetchBackendDocuments],
  );

  useEffect(() => {
    if (tab === "overview" && appFormSubTab === "ddl" && dsa?.id) {
      const key = `${dsa.id}_${tab}_${appFormSubTab}`;
      if (lastFetchedDdlKeyRef.current !== key) {
        lastFetchedDdlKeyRef.current = key;
        refreshDdReviewReport();
      }
    } else if (tab !== "overview" || appFormSubTab !== "ddl") {
      lastFetchedDdlKeyRef.current = null;
    }
  }, [tab, appFormSubTab, dsa?.id, refreshDdReviewReport]);

  useEffect(() => {
    if (
      (tab === "reports" ||
        (tab === "overview" && appFormSubTab !== "ddl") ||
        tab === "actions") &&
      dsa?.id
    ) {
      setLoadingDeviationReport(true);
      fetchDeviationReport(dsa.id)
        .then((data) => {
          if (data) {
            setDeviationReportData(data);
          }
        })
        .catch((err) => {
          console.error("Failed to fetch deviation report", err);
        })
        .finally(() => {
          setLoadingDeviationReport(false);
        });
    }
  }, [tab, appFormSubTab, dsa?.id, fetchDeviationReport]);

  const isPanFailed = isKycTypeFailed("pan", ["PAN"]);
  const isGstFailed = isKycTypeFailed("gst", [
    "GST_BASIC",
    "GST_BASIC_DETAILS",
    "GST",
  ]);
  const isBankFailed = isKycTypeFailed("bank", ["BANK", "BAV"]);
  const isUdyamFailed = isKycTypeFailed("udyam", ["UDYAM", "MSME"]);
  const isCibilFailed = isKycTypeFailed("cibil", [
    "CIBIL",
    "BUREAU",
    "TRANSUNION",
  ]);
  const isAmlFailed = isKycTypeFailed("aml", ["AML", "SANCTION", "COMPASS"]);

  const isPanChecked =
    !isPanFailed &&
    (Boolean(verifiedKyc.pan) ||
      isKycTypeVerified(
        "pan",
        ["PAN", "PAN_ENTITY", "PAN_ADVANCED_INDIVIDUAL"],
        true,
      ) ||
      Boolean(dsa?.pan));
  const isGstChecked =
    !isGstFailed &&
    (Boolean(verifiedKyc.gst) ||
      isKycTypeVerified(
        "gst",
        ["GST_BASIC", "GST_BASIC_DETAILS", "GST"],
        false,
      ));
  const isBankChecked =
    !isBankFailed &&
    (Boolean(verifiedKyc.bank) ||
      isKycTypeVerified("bank", ["BANK", "BAV"], false));
  const isUdyamChecked =
    !isUdyamFailed &&
    (Boolean(verifiedKyc.udyam) ||
      isKycTypeVerified("udyam", ["UDYAM", "MSME"], false));
  const isCibilChecked =
    !isCibilFailed &&
    (Boolean(verifiedKyc.cibil) ||
      isKycTypeVerified("cibil", ["CIBIL", "BUREAU", "TRANSUNION"], false));
  const isAmlChecked =
    !isAmlFailed &&
    (Boolean(verifiedKyc.aml) ||
      isKycTypeVerified("aml", ["AML", "SANCTION", "COMPASS"], false));

  // View Data button access. Two independent gates, BOTH required:
  //  1. Role: PAN -> Maker + Checker only; all others -> Checker only.
  //  2. Status: that specific verification must already have run and succeeded.
  // The role gate alone was not enough: a Checker saw "View Data" on KYC rows that
  // had never been checked, and opening the modal fired a live gateway call.
  const canViewPanKycData = (isMakerUser || isCheckerRole) && isPanChecked;
  const canViewGstKycData = isCheckerRole && isGstChecked;
  const canViewBankKycData = isCheckerRole && isBankChecked;
  const canViewUdyamKycData = isCheckerRole && isUdyamChecked;
  const canViewCibilKycData = isCheckerRole && isCibilChecked;
  const canViewAmlKycData = isCheckerRole && isAmlChecked;

  const isGstRequired = Boolean(dsa?.gst_applicable);
  const isUdyamRequired = Boolean(
    (dsa as any)?.udyam_no ||
    (dsa as any)?.udyam_registration_no ||
    (dsa?.business_license_no &&
      /UDYAM-[A-Z]{2}-\d{2}-\d{7}/i.test(dsa.business_license_no)),
  );

  const isAllKycVerified = Boolean(
    isPanChecked &&
    (!isGstRequired || isGstChecked) &&
    isBankChecked &&
    (!isUdyamRequired || isUdyamChecked) &&
    isCibilChecked &&
    isAmlChecked,
  );
  const totalRequiredKycCount =
    4 + (isGstRequired ? 1 : 0) + (isUdyamRequired ? 1 : 0);

  if (loading || !dsa) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  // Branch Access Gate: Check if user is restricted to a branch other than this DSA's assigned branch
  if (
    userBranchScope?.isBranchRestricted &&
    !isDsaInBranchScope(dsa, userBranchScope, true)
  ) {
    return (
      <div className="mx-auto max-w-2xl py-12 px-4">
        <Card className="border-rose-200 bg-white shadow-sm">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-900">
                Branch Access Restricted
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                DSA{" "}
                <strong>
                  #{getEffectiveDsaCode(dsa)} ({dsa.name})
                </strong>{" "}
                is assigned to{" "}
                <span className="font-semibold text-slate-800">
                  {dsa.branch?.branch_name ||
                    dsa.branch_name ||
                    (dsa.branch_id
                      ? `Branch #${dsa.branch_id}`
                      : "another branch")}
                </span>
                .
              </p>
              <p className="text-xs text-slate-500">
                Your account is scoped to{" "}
                <span className="font-semibold text-blue-700">
                  {userBranchScope.primaryBranchName ||
                    userBranchScope.primaryBranchCode ||
                    userBranchScope.branchNames.join(", ") ||
                    userBranchScope.branchCodes.join(", ") ||
                    "your assigned scope"}
                </span>
                . Branch staff may only view and process DSAs assigned to their
                branch.
              </p>
            </div>
            <div className="pt-2 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => router.push("/dashboard")}
                className="gap-2 font-semibold"
              >
                <ArrowLeft className="h-4 w-4" />
                Return to Dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isBankUser =
    currentUser?.role !== "DSA Partner" && currentUser?.role !== "Customer";

  const canDecideDsa = workflowLevelInfo.canUserApprove;
  const canApproveDsa =
    canDecideDsa && (docChecklist ? docChecklist.is_complete : true);

  // Newest-wins rule shared by the DSA Actions tab, the L7 review modal and the
  // DD Review Report: prefer actioned rows, then the latest actioned_at, then the
  // highest row id (same-second actions).
  const isLaterApprovalRow = (a: any, b: any): boolean => {
    const aActioned =
      Boolean(a?.actioned_at) || (a?.status && a.status !== "PENDING");
    const bActioned =
      Boolean(b?.actioned_at) || (b?.status && b.status !== "PENDING");
    if (aActioned !== bActioned) return aActioned;
    const aT = a?.actioned_at ? new Date(a.actioned_at).getTime() : 0;
    const bT = b?.actioned_at ? new Date(b.actioned_at).getTime() : 0;
    if (aT !== bT) return aT > bT;
    return Number(a?.id ?? 0) > Number(b?.id ?? 0);
  };

  // Approvals are append-only: a stage accumulates rows over time
  // (RECOMMEND â†’ REVERT/QUERY â†’ RECOMMEND again). Always surface the NEWEST
  // actioned row per stage so re-approved remarks replace the stale ones.
  const pickLatestApproval = (matches: (a: any) => boolean): any => {
    if (!Array.isArray(dsa?.approvals)) return null;
    return dsa.approvals
      .filter(matches)
      .reduce(
        (latest: any, row: any) =>
          !latest || isLaterApprovalRow(row, latest) ? row : latest,
        null,
      );
  };

  /**
   * Resolve a stage's displayed remarks, honouring BYPASS first.
   *
   * 1. Bypassed stage (routed around)  -> the bypass wording.
   * 2. Otherwise the real recorded message.
   * 3. The generic default ONLY when this stage genuinely acted but recorded no
   *    remarks of its own.
   *
   * A level the case has NOT reached yet (or is currently sitting at) has no
   * actioned row, so it yields "" — never a fabricated "Recommended by <role>".
   * Previously the default was applied unconditionally, which made upcoming
   * stages claim they had reviewed the case.
   */
  const resolveStageRemarksOrBypass = (
    level: number,
    stageCode: string,
    fallback: string,
  ): string =>
    resolveStageRemarksForDisplay({
      approvals: dsa?.approvals,
      level,
      stageCode,
      currentLevel: workflowLevelInfo?.currentLevel ?? null,
      statusReason: dsa?.status_reason,
      statusReasonAction: dsa?.status_reason_action,
      defaultText: fallback,
    });

  /**
   * Status for one stage in the Decisions panel, honouring bypass so a stage the
   * case routed past reads SKIPPED instead of a fabricated RECOMMENDED.
   */
  const resolveStageStatus = (
    level: number,
    stageCode: string,
    approvalStatus: string | null | undefined,
    reachedText: string,
  ): string => {
    if (
      resolveStageBypassShared({
        approvals: dsa?.approvals,
        level,
        stageCode,
        currentLevel: workflowLevelInfo?.currentLevel ?? null,
      })
    ) {
      return "SKIPPED";
    }

    if (approvalStatus) return String(approvalStatus).toUpperCase();

    const cur = workflowLevelInfo?.currentLevel ?? 1;
    if (cur > level) return reachedText;
    if (cur === level) return "ACTIVE";
    return "PENDING";
  };

  const l1Approval: any = pickLatestApproval(
    (a: any) =>
      Number(a.approval_level) === 1 || a.stage_code === "LEVEL_1_MAKER",
  );

  const l2Approval: any = pickLatestApproval(
    (a: any) =>
      Number(a.approval_level) === 2 || a.stage_code === "LEVEL_2_CHECKER",
  );

  const isMakerUserOrLevel =
    isMakerUser ||
    isMakerLevel ||
    (!isCheckerRole && isBankUser && workflowLevelInfo.currentLevel <= 1);
  const isCheckerUserOrLevel =
    isCheckerRole ||
    (!isMakerUser && (isCheckerLevel || workflowLevelInfo.currentLevel === 2));

  // Task: L7 (HO Credit Head / DSA Manager / Admin) must NOT see the Agreements
  // tab. `isCheckerRole` and `isL7User` both match Admin/Super Admin, so the
  // exclusion has to be explicit rather than relying on the OR below.
  const canViewAgreementsTab = Boolean(
    !isL7User &&
    (isMakerUserOrLevel ||
      isCheckerUserOrLevel ||
      isMakerLevel ||
      isCheckerLevel),
  );

  const canEditBasicDetails = Boolean(
    isMakerUser &&
    (isMakerLevel || (dsa as any)?.current_stage_info?.is_maker_actionable) &&
    !["APPROVED", "REJECTED"].includes(dsa?.onboarding_status),
  );

  // Associate Concerns, Establishment Year & Key Person Details remain editable across Maker and all higher review levels
  const canEditEntityExtras = Boolean(
    isBankUser && dsa?.onboarding_status !== "REJECTED",
  );

  // Document Operations RBAC:
  // ONLY Maker can re-upload or upload general missing documents; Maker and AGM can upload/replace visit_report.
  // All internal workflow roles L1 (Maker) through L7 (HO Credit Head) can upload Other Documents.
  const canMakerReuploadDocs = Boolean(
    isMakerUser &&
    dsa?.operational_status !== "ACTIVE" &&
    dsa?.onboarding_status !== "REJECTED",
  );
  const canUploadVisitReport = Boolean(
    (isMakerUser || isAgmUser) &&
    dsa?.operational_status !== "ACTIVE" &&
    dsa?.onboarding_status !== "REJECTED",
  );
  const isL2ToL7User = Boolean(
    !isMakerUser &&
    isBankUser &&
    (isCheckerRole ||
      isSubRegionRole ||
      isAgmUser ||
      isDgmRole ||
      isRegionHeadRole ||
      isHoOfficerRole ||
      isHoHeadRole ||
      isL7User ||
      isCheckerLevel ||
      isAdminOrSuperAdmin ||
      workflowLevelInfo.currentLevel >= 2),
  );
  const canUploadOtherDocs = Boolean(
    (isMakerUser || isL2ToL7User) &&
    dsa?.operational_status !== "ACTIVE" &&
    dsa?.onboarding_status !== "REJECTED",
  );

  const isL2ToL7UploadedOtherDoc = (doc: any): boolean => {
    if (!doc) return false;
    const dt = String(doc.document_type || doc.type || "")
      .toLowerCase()
      .trim();
    if (dt !== "other_document" && dt !== "other_documents") return false;
    const rem = String(doc.remarks || "");
    return /\b(?:re-)?uploaded by\s+(?:checker|branch checker|sub-region staff|sub-region checker|sub-region head|agm|dgm|deputy general manager|region head|regional head|branch regional head|ho credit officer|credit officer|head office credit officer|ho credit head|credit head|head office credit head|approving authority|national approver|dsa manager|dsa credit|admin|super admin|level\s*[2-7]|l[2-7])\b/i.test(
      rem,
    );
  };

  const getOtherDocsUploaderRoleLabel = (): string => {
    if (isMakerUser) return "Maker";
    if (isHoHeadRole || isL7Role) return "HO Credit Head";
    if (isHoOfficerRole) return "HO Credit Officer";
    if (isRegionHeadRole) return "Region Head";
    if (isDgmRole) return "DGM";
    if (isSubRegionRole || isAgmUser) return "Sub-Region Head";
    if (isAdminOrSuperAdmin || isL7User) return "Admin";
    if (isCheckerRole) return "Checker";
    return currentUser?.role || "Reviewer";
  };

  // Maker AND Checker can verify documents (Task 24).
  const canApproveDocs = Boolean(
    (isMakerUser || isCheckerRole || (isCheckerLevel && !isMakerUser)) &&
    dsa?.operational_status !== "ACTIVE" &&
    dsa?.onboarding_status !== "REJECTED",
  );

  // DD Review Report verification stays Checker-only; system-generated & L2-L7 uploaded docs cannot be manually verified.
  const canApproveDoc = (doc: any): boolean =>
    canApproveDocs &&
    !isApplicationFormDocument(doc) &&
    !isCibilReportDocument(doc) &&
    !isEmpanelmentLetterDocument(doc) &&
    !isL2ToL7UploadedOtherDoc(doc) &&
    (!isDdReviewReportDocument(doc) ||
      isCheckerRole ||
      (isCheckerLevel && !isMakerUser));

  // Document status resolution across all 7 roles:
  // - Returns "Verified" (badge displays "Checked") if verified in backend or during session by Checker
  // - Returns "Failed" if failed in backend or during session by Checker
  // - Returns "Pending" if newly uploaded, re-uploaded by Maker, or awaiting Checker verification
  const getEffectiveDocStatus = (doc: any): string => {
    if (!doc) return "Pending";
    if (
      isApplicationFormDocument(doc) ||
      isCibilReportDocument(doc) ||
      isEmpanelmentLetterDocument(doc)
    )
      return "Verified";
    if (manuallyFailedDocIds.has(doc.id)) return "Failed";
    if (manuallyVerifiedDocIds.has(doc.id) || checkerVerifiedDocIds.has(doc.id))
      return "Verified";

    const backendStatus = String(doc.status || "").trim();
    if (backendStatus.toLowerCase() === "verified") return "Verified";
    if (
      backendStatus.toLowerCase() === "failed" ||
      backendStatus.toLowerCase() === "rejected"
    )
      return "Failed";

    if (isVisitReportDocument(doc)) {
      if ((workflowLevelInfo?.currentLevel ?? 1) > 2) return "Verified";
      return "Pending";
    }

    return doc.status || "Pending";
  };

  const handleVerifyDocument = async (doc: any) => {
    if (!dsa?.id) return;
    const docDisplayTitle = formatDocumentType(doc.document_type, doc);
    const docKey = String(doc.id ?? doc.document_type ?? doc.type ?? "");
    setVerifyingDocKey(docKey);
    try {
      if (typeof doc.id === "number") {
        const res = await updateDsaDocumentStatus(dsa.id, {
          document_id: doc.id,
          status: "Verified",
          remarks: `Verified by ${currentUser?.name || "Reviewer"}`,
        });
        await fetchDsaDetail(dsa.id);
        await fetchBackendDocuments(true);
        if (!res) return;
      }
      setManuallyVerifiedDocIds((prev) => new Set([...prev, doc.id]));
      setCheckerVerifiedDocIds((prev) => new Set([...prev, doc.id]));
      setManuallyFailedDocIds((prev) => {
        const next = new Set(prev);
        next.delete(doc.id);
        return next;
      });
      toast({
        title: "Document Verified",
        description: `${docDisplayTitle} has been verified successfully.`,
        variant: "success",
      });
    } finally {
      setVerifyingDocKey(null);
    }
  };

  // Maker-only document re-upload handler:
  // Replaces the document in storage and backend DB, resets status to 'Pending' for Checker review
  const handleMakerReupload = async (doc: any, file: File) => {
    if (!dsa?.id) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum allowed file size is 10MB.",
        variant: "warning",
      });
      return;
    }
    if (isPhotographDocument(doc)) {
      const isAllowed = /\.(png|jpe?g)$/i.test(file.name);
      if (!isAllowed) {
        toast({
          title: "Invalid file format",
          description:
            "Photographs can only be uploaded in .png, .jpeg, or .jpg format.",
          variant: "warning",
        });
        return;
      }
    }
    const docType = doc.document_type || doc.type;
    const reuploadKey = String(doc.id ?? docType);
    setReuploadingDocType(reuploadKey);
    try {
      if (isVisitReportDocument(doc)) {
        const actorRole = isMakerUser ? "Maker" : "AGM";
        await adminApi.uploadDsaVisitReport(
          dsa.id,
          file,
          `Re-uploaded by ${actorRole} (${currentUser?.name || actorRole})`,
        );
      } else {
        const isItr = isItrDocument(doc);
        let fy =
          doc.financial_year ||
          (doc.remarks &&
            /financial year:\s*([^|]+)/i.exec(doc.remarks)?.[1]?.trim());
        if (!fy && isItr) {
          fy =
            docType === "itr_year_1"
              ? availableFinancialYears[0]
              : docType === "itr_year_2"
                ? availableFinancialYears[1]
                : availableFinancialYears[0];
        }
        const preservedTitle = extractOtherDocumentTitle(doc) || undefined;
        const uploaderLabel = getOtherDocsUploaderRoleLabel();
        const actorName = currentUser?.name || uploaderLabel;
        const remarkParts = [
          preservedTitle ? `Document Title: ${preservedTitle}` : null,
          fy ? `Financial Year: ${fy}` : null,
          `Re-uploaded by ${uploaderLabel} (${actorName})`,
        ].filter(Boolean);
        await uploadDsaDocument(dsa.id, {
          file,
          document_type: docType,
          document_title: preservedTitle,
          owner_name: dsa.name,
          financial_year: fy,
          replace_document_id:
            typeof doc.id === "number" && doc.id < 100000 ? doc.id : undefined,
          remarks: remarkParts.join(" | "),
        });
      }

      // Reset local manual verification / fail states for this document
      if (doc.id) {
        setManuallyVerifiedDocIds((prev) => {
          const next = new Set(prev);
          next.delete(doc.id);
          return next;
        });
        setManuallyFailedDocIds((prev) => {
          const next = new Set(prev);
          next.delete(doc.id);
          return next;
        });
        setCheckerVerifiedDocIds((prev) => {
          const next = new Set(prev);
          next.delete(doc.id);
          return next;
        });
        setViewedDocIds((prev) => {
          const next = new Set(prev);
          next.delete(doc.id);
          return next;
        });
      }

      await fetchBackendDocuments(true);
      await fetchDsaDetail(dsa.id);
      adminApi
        .getDsaDocumentChecklist(dsa.id)
        .then((res: any) => setDocChecklist(res?.data ?? res))
        .catch(() => {});

      toast({
        title: "Document Re-uploaded",
        description:
          !isMakerUser && docType === "other_document"
            ? `${formatDocumentType(docType, doc)} replaced successfully and marked as Verified.`
            : `${formatDocumentType(docType, doc)} replaced successfully. Status is reset to Pending for Checker review.`,
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "Re-upload Failed",
        description: err?.message || "Failed to re-upload document.",
        variant: "warning",
      });
    } finally {
      setReuploadingDocType(null);
    }
  };

  const handleMakerUploadOtherDocs = async (files: File[]) => {
    if (!dsa?.id || files.length === 0) return;
    const validFiles: File[] = [];
    const skippedReasons: string[] = [];

    for (const file of files) {
      if (file.size > 10 * 1024 * 1024) {
        skippedReasons.push(`${file.name} (exceeds 10MB)`);
        continue;
      }
      if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) {
        skippedReasons.push(`${file.name} (unsupported format)`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) {
      toast({
        title: "No Valid Files Selected",
        description:
          skippedReasons.length > 0
            ? `Skipped: ${skippedReasons.join(", ")}. Allowed: .pdf, .jpg, .jpeg, .png (Max 10MB).`
            : "Please select valid PDF or image files (Max 10MB).",
        variant: "warning",
      });
      return;
    }

    setIsUploadingOtherDocs(true);
    const trimmedTitle = otherDocTitle.trim();
    const uploaderRoleLabel = getOtherDocsUploaderRoleLabel();
    const actorName = currentUser?.name || uploaderRoleLabel;
    const uploadAttribution = `Uploaded by ${uploaderRoleLabel} (${actorName})`;
    const remarks = trimmedTitle
      ? `Document Title: ${trimmedTitle} | ${uploadAttribution}`
      : uploadAttribution;

    let uploadedCount = 0;
    const failedFiles: string[] = [];

    try {
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        setOtherDocsUploadProgress(
          validFiles.length > 1
            ? `Uploading ${i + 1} of ${validFiles.length}...`
            : "Uploading...",
        );
        try {
          await adminApi.uploadDsaDocument(dsa.id, {
            file,
            document_type: "other_document",
            document_title: trimmedTitle || undefined,
            owner_name: dsa.name,
            remarks,
          });
          uploadedCount++;
        } catch (err: any) {
          failedFiles.push(`${file.name}: ${err?.message || "Upload failed"}`);
        }
      }

      if (uploadedCount > 0) {
        setOtherDocTitle("");
        await fetchDsaDetail(dsa.id);
        await fetchBackendDocuments(true);
        adminApi
          .getDsaDocumentChecklist(dsa.id)
          .then((res: any) => setDocChecklist(res?.data ?? res))
          .catch(() => {});
      }

      if (uploadedCount > 0 && failedFiles.length === 0 && skippedReasons.length === 0) {
        toast({
          title:
            uploadedCount === 1
              ? "Other Document Uploaded"
              : `${uploadedCount} Other Documents Uploaded`,
          description: isL2ToL7User
            ? `${uploadedCount} supporting document${uploadedCount === 1 ? "" : "s"} uploaded and marked as Verified.`
            : `${uploadedCount} supporting document${uploadedCount === 1 ? "" : "s"} uploaded and visible across all approval levels.`,
          variant: "success",
        });
      } else if (uploadedCount > 0) {
        toast({
          title: "Partial Upload Complete",
          description: `${uploadedCount} uploaded.${skippedReasons.length ? ` Skipped: ${skippedReasons.join(", ")}.` : ""}${failedFiles.length ? ` Failed: ${failedFiles.join("; ")}` : ""}`,
          variant: "warning",
        });
      } else {
        toast({
          title: "Upload Failed",
          description: failedFiles.join("; ") || "Failed to upload documents.",
          variant: "warning",
        });
      }
    } finally {
      setIsUploadingOtherDocs(false);
      setOtherDocsUploadProgress("");
    }
  };

  // Use backend checklist missing items; filter staff_only documents:
  // - Non-bank users (e.g. self onboarding applicant or DSA partner) do not see staff_only docs
  // - Only Maker/L1 can upload visit_report/staff_only docs
  // - Checker/L2 verifies visit_report, not uploads it
  const missingProfileDocuments: Array<{
    document_type: string;
    display_name: string;
    requirement: string;
    staff_only?: boolean;
  }> = [
    ...(docChecklist?.checklist?.filter((item: any) => {
      // Rely solely on the checklist API's is_uploaded flag (authoritative)
      if (item.is_uploaded) return false;
      if (isCibilReportDocument(item)) return false;

      // Exclude documents already uploaded in backendDocs or dsa.documents
      const targetType = String(item.document_type || "").toLowerCase();
      const docsToCheck =
        backendDocs.length > 0 ? backendDocs : dsa?.documents || [];
      const alreadyUploaded = docsToCheck.some((d: any) => {
        const dt = String(d.document_type || d.type || "").toLowerCase();
        if (dt === targetType) return true;
        if (
          targetType.startsWith("itr_year_") &&
          (dt === targetType || dt === "itr_returns" || dt === "itr")
        )
          return true;
        if (
          targetType === "business_license" &&
          (dt.startsWith("business_license") ||
            dt.includes("shop_act") ||
            dt.includes("udyam"))
        )
          return true;
        if (
          targetType === "recent_photograph" &&
          (dt.includes("photo") || dt.includes("photograph"))
        )
          return true;
        if (
          targetType === "stakeholder_photograph" &&
          (dt.includes("photo") || dt.includes("photograph"))
        )
          return true;
        if (
          targetType === "pan_card" &&
          (dt === "pan" || dt === "pan_card" || dt === "entity_pan_card")
        )
          return true;
        if (targetType === "aadhaar_card" && dt.includes("aadhaar"))
          return true;
        return false;
      });
      if (alreadyUploaded) return false;

      if (item.document_type === "gst_certificate" && !dsa?.gst_applicable)
        return false;
      const hasExp = Boolean(
        (dsa?.experience_years && String(dsa.experience_years) !== "0") ||
        (dsa?.applicant_prior_experience &&
          !/fresher|no prior/i.test(String(dsa.applicant_prior_experience))) ||
        dsa?.bank_or_institution_name,
      );
      if (item.document_type === "experience_certificate" && !hasExp)
        return false;
      const isVisitReport = isVisitReportDocument(item) || item.staff_only;
      if (isVisitReport && Boolean((dsa as any)?.visit_report_file))
        return false;
      if (isVisitReport && !isBankUser) return false;
      const canUploadStaffDoc = canUploadVisitReport;
      if (isVisitReport && !canUploadStaffDoc) return false;
      return item.is_required || (item.staff_only && canUploadStaffDoc);
    }) ?? []),
  ];

  const l3Approval: any = pickLatestApproval(
    (a: any) =>
      Number(a.approval_level) === 3 ||
      a.stage_code === "LEVEL_3_SUB_REGION" ||
      a.stage_code === "LEVEL_3_SUB_REGION_HEAD",
  );

  const l4Approval: any = pickLatestApproval(
    (a: any) =>
      Number(a.approval_level) === 4 || a.stage_code === "LEVEL_4_DGM",
  );

  const l5Approval: any = pickLatestApproval(
    (a: any) =>
      Number(a.approval_level) === 5 || a.stage_code === "LEVEL_5_REGION_HEAD",
  );

  const l6Approval: any = pickLatestApproval(
    (a: any) =>
      Number(a.approval_level) === 6 ||
      a.stage_code === "LEVEL_6_HO_CREDIT_OFFICER",
  );

  const l7Approval: any = pickLatestApproval(
    (a: any) =>
      Number(a.approval_level) === 7 ||
      a.stage_code === "LEVEL_7_HO_CREDIT_HEAD",
  );

  const makerRemarks = resolveStageRemarksOrBypass(
    1,
    "LEVEL_1_MAKER",
    "Maker verification completed and forwarded to Checker",
  );

  const isL2Actioned = Boolean(
    l2Approval?.status === "RECOMMENDED" ||
    l2Approval?.status === "SUBMITTED" ||
    l2Approval?.status === "APPROVED" ||
    l2Approval?.status === "REJECTED" ||
    l2Approval?.status === "REVERTED" ||
    (workflowLevelInfo?.currentLevel ?? 1) > 2,
  );

  const checkerRemarks = resolveStageRemarksOrBypass(
    2,
    "LEVEL_2_CHECKER",
    "Due Diligence completed and forwarded by Checker",
  );

  const l3Remarks = resolveStageRemarksOrBypass(
    3,
    "LEVEL_3_SUB_REGION_HEAD",
    "Recommended by Sub-Region Head",
  );

  const l4Remarks = resolveStageRemarksOrBypass(
    4,
    "LEVEL_4_DGM",
    "Recommended by DGM",
  );

  const l5Remarks = resolveStageRemarksOrBypass(
    5,
    "LEVEL_5_REGION_HEAD",
    "Recommended by Region Head",
  );

  const l6Remarks = resolveStageRemarksOrBypass(
    6,
    "LEVEL_6_HO_CREDIT_OFFICER",
    "Credit appraisal recommended for sanction",
  );

  const l7Remarks = resolveStageRemarksOrBypass(
    7,
    "LEVEL_7_HO_CREDIT_HEAD",
    "Final Sanction & Approval granted by HO Credit Head",
  );

  const isL7AlreadyApproved = Boolean(
    dsa?.onboarding_status === "APPROVED" ||
    dsa?.onboarding_status === "AGREEMENT_PENDING" ||
    dsa?.onboarding_status === "AGREEMENT_COMPLETED" ||
    dsa?.agreement_status === "SIGNED_UPLOADED" ||
    dsa?.agreement_status === "SIGNED_VERIFIED" ||
    dsa?.operational_status === "ACTIVE" ||
    workflowLevelInfo?.isCompleted ||
    (workflowLevelInfo?.currentLevel ?? 1) > 7,
  );

  const isL7AlreadyRejected = Boolean(
    dsa?.onboarding_status === "REJECTED" ||
    (dsa as any)?.status === "REJECTED",
  );

  const isIndividualDsa =
    (dsa.dsa_type || "").toUpperCase() === "INDIVIDUAL" ||
    (!dsa.dsa_type &&
      ((dsa.business_type || "").toUpperCase() === "INDIVIDUAL" ||
        (dsa.entity_type || "").toUpperCase() === "INDIVIDUAL" ||
        !dsa.entity_type));

  // 2.6 API Checks — Due Diligence Stage Specifications
  // Note: DSA Consent must be captured before triggering any API — as per DPDP Act. API charges borne by Cosmos Bank.
  const makerPanCheck = isIndividualDsa
    ? {
        code: "PAN_ADVANCED_INDIVIDUAL",
        label: "Advanced PAN Verification",
        dsaType: "Individual",
        triggeredBy: "Maker",
        ifFail: "Continue; remark in DD note",
        ifAdverse: "Deviation generated",
        desc: "Validates PAN authenticity, name match, and status via NSDL / Income Tax Dept",
      }
    : {
        code: "PAN_ENTITY",
        label: "PAN Verification",
        dsaType: "Entity",
        triggeredBy: "Maker",
        ifFail: "Continue; remark in DD note",
        ifAdverse: "Deviation generated",
        desc: "Validates corporate / entity PAN authenticity and legal name match",
      };

  const gstCheckerVerif = Boolean(dsa?.gst_applicable)
    ? [
        {
          code: "GST",
          label: "PAN to GST / GST Verification",
          dsaType: "Both",
          triggeredBy: "Checker",
          ifFail: "Continue; remark in DD note",
          ifAdverse: "Deviation generated",
          desc: "Validates active GST status and regular return filing history from GSTN",
        },
      ]
    : [];

  const hasUdyam = Boolean(
    (dsa as any)?.udyam_no ||
    (dsa as any)?.udyam_registration_no ||
    (dsa?.business_license_no &&
      /UDYAM-[A-Z]{2}-\d{2}-\d{7}/i.test(dsa.business_license_no)),
  );

  const udyamCheckerVerif = hasUdyam
    ? [
        {
          code: "UDYAM",
          label: "Udyam Verification",
          dsaType: "Both",
          triggeredBy: "Checker",
          ifFail: "Continue; remark in DD note",
          ifAdverse: "Deviation generated",
          desc: "Validates enterprise MSME registration and classification",
        },
      ]
    : [];

  const isProprietorship = isProprietorshipDsa(dsa);

  const requiredCheckerVerifications =
    isIndividualDsa || isProprietorship
      ? [
          ...gstCheckerVerif,
          ...udyamCheckerVerif,
          {
            code: "CIBIL_CONSUMER",
            label: "Transunion CIBIL Consumer Hard Pull",
            dsaType: isProprietorship ? "Proprietorship" : "Individual",
            triggeredBy: "Checker",
            ifFail: "Continue; remark in DD note",
            ifAdverse: "Deviation if < 700; reject if < 550",
            desc: isProprietorship
              ? "Bureau hard credit pull for proprietor credit history and score"
              : "Bureau hard credit pull for individual credit history and score",
          },
          {
            code: "AML_COMPASS",
            label: "AML & KYC — Compass API",
            dsaType: "Both",
            triggeredBy: "Checker",
            ifFail: "Manual verify; remark in DD note",
            ifAdverse: "Deviation if match â‰¥ 95%",
            desc: "Screening against PEP, sanctions, and Cosmos Bank internal negative list",
          },
        ]
      : [
          ...gstCheckerVerif,
          ...udyamCheckerVerif,
          {
            code: "CIBIL_COMMERCIAL",
            label: "Transunion CIBIL Commercial (CMR Rank)",
            dsaType: "Entity",
            triggeredBy: "Checker",
            ifFail: "Continue; remark in DD note",
            ifAdverse: "Deviation if CMR > 5",
            desc: "Commercial bureau track record assessing entity CMR rating (CMR 1–10)",
          },
          {
            code: "AML_COMPASS",
            label: "AML & KYC — Compass API",
            dsaType: "Both",
            triggeredBy: "Checker",
            ifFail: "Manual verify; remark in DD note",
            ifAdverse: "Deviation if match â‰¥ 95%",
            desc: "Screens entity and promoters against negative databases and watchlists",
          },
        ];

  const existingVerifications = (dsa.verifications || []) as any[];

  const isVerificationAttempted = (code: string) => {
    const codeUpper = (code || "").toUpperCase();

    // 1. In existingVerifications (from dsa.verifications)
    const inExisting = existingVerifications.some((v) => {
      const vCode = (v.verification_code || v.type || "").toUpperCase();
      const st = (v.execution_status || v.status || "").toUpperCase();
      const matchesCode =
        vCode === codeUpper ||
        (codeUpper === "GST" &&
          (vCode === "GST_BASIC_DETAILS" ||
            vCode === "GST_BASIC" ||
            vCode.includes("GST"))) ||
        (codeUpper === "UDYAM" &&
          (vCode.includes("UDYAM") || vCode.includes("MSME")));
      return (
        matchesCode &&
        (v.is_success !== undefined ||
          st === "COMPLETED" ||
          st === "FAILED" ||
          st === "TIMEOUT" ||
          st === "SUCCESS" ||
          st === "PASSED" ||
          st === "VERIFIED" ||
          (v.attempt_number && v.attempt_number > 0))
      );
    });
    if (inExisting) return true;

    // 2. In session / local state fallback
    if (codeUpper.includes("PAN")) {
      if (failedKyc.pan) return false;
      if (verifiedKyc.pan || isPanChecked) return true;
    }
    if (codeUpper === "CIBIL_CONSUMER" || codeUpper === "CIBIL_COMMERCIAL") {
      if (
        checkerKycAttempted.cibil ||
        verifiedKyc.cibil ||
        failedKyc.cibil ||
        isCibilChecked
      )
        return true;
    }
    if (codeUpper === "AML_COMPASS") {
      if (
        checkerKycAttempted.aml ||
        verifiedKyc.aml ||
        failedKyc.aml ||
        isAmlChecked
      )
        return true;
    }
    if (codeUpper === "GST") {
      if (!dsa?.gst_applicable) return true;
      if (verifiedKyc.gst || failedKyc.gst || isGstChecked) return true;
    }
    if (codeUpper === "UDYAM") {
      if (!hasUdyam) return true;
      if (verifiedKyc.udyam || failedKyc.udyam || isUdyamChecked) return true;
    }

    return false;
  };

  const isVerificationDone = isVerificationAttempted;

  const pendingCheckerVerifications = requiredCheckerVerifications.filter(
    (v) => !isVerificationDone(v.code),
  );
  const areAllCheckerVerificationsDone =
    pendingCheckerVerifications.length === 0;

  const handleSaveCheckerDdNote = async () => {
    if (!checkerDdNote.trim()) {
      toast({
        title: "Observations Required",
        description:
          "Please enter observations or due diligence findings before saving.",
        variant: "warning",
      });
      return;
    }
    setCheckerSavingNote(true);
    try {
      const res = await saveCheckerDdNote(dsa.id, {
        observations: checkerDdNote.trim(),
        remarks: checkerRemarks.trim() || approvalRemarks.trim() || "",
      });
      const saved = res || {
        observations: checkerDdNote.trim(),
        remarks: checkerRemarks.trim() || approvalRemarks.trim() || "",
      };
      setSavedCheckerDdNote(saved);
      setCheckerDdNote("");
      toast({
        title: "Due Diligence Note Saved",
        description: "Draft due diligence observations saved successfully.",
        variant: "success",
      });
      await fetchDsaDetail(id);
    } catch (err: any) {
      toast({
        title: "Failed to Save DD Note",
        description: err?.message || "Could not save due diligence note.",
        variant: "warning",
      });
    } finally {
      setCheckerSavingNote(false);
    }
  };

  const handleSubmitCheckerDdReport = async () => {
    if (!dsa) return;

    if (hasUnremarkedDeviations) {
      toast({
        title: "Deviation Remarks Required",
        description: `Please record and save remarks on all flagged deviations (${unremarkedDeviations.length} pending) in the Deviations modal before submitting the Due Diligence Report.`,
        variant: "warning",
      });
      setViewingDeviationsModal(true);
      return;
    }

    const effectiveObs =
      checkerDdNote.trim() ||
      savedCheckerDdNote?.observations ||
      dsa?.latest_due_diligence_note?.observations ||
      dsa?.due_diligence_notes?.[0]?.observations ||
      (dsa as any)?.dueDiligenceNotes?.[0]?.observations ||
      (dsa as any)?.latestDueDiligenceNote?.observations ||
      deviationReportData?.dd_note?.observations ||
      "";

    const effectiveRemarks =
      checkerRemarks.trim() ||
      approvalRemarks.trim() ||
      savedCheckerDdNote?.remarks ||
      dsa?.latest_due_diligence_note?.remarks ||
      dsa?.due_diligence_notes?.[0]?.remarks ||
      (dsa as any)?.dueDiligenceNotes?.[0]?.remarks ||
      (dsa as any)?.latestDueDiligenceNote?.remarks ||
      deviationReportData?.dd_note?.remarks ||
      "";

    if (!effectiveObs && !hasCheckerDdNote) {
      toast({
        title: "Due Diligence Note Required",
        description:
          "Please enter your due diligence observations before submitting the report.",
        variant: "warning",
      });
      return;
    }

    setSubmittingCheckerReport(true);
    try {
      const res = await generateCheckerDdReviewReport(dsa.id, {
        observations: effectiveObs || undefined,
        remarks: effectiveRemarks || undefined,
      });
      if (res) {
        setDeviationReportData(res);
        setSavedCheckerDdNote(
          res?.dd_note || {
            observations: effectiveObs,
            remarks: effectiveRemarks,
            submitted_at: new Date().toISOString(),
          },
        );
        setCheckerDdNote("");
        setIsEditingDdNote(false);
        const ddlDocId = res?.pdf?.document_id;
        if (ddlDocId) {
          setCheckerVerifiedDocIds((prev) => {
            const next = new Set(prev);
            next.delete(ddlDocId);
            return next;
          });
          setManuallyVerifiedDocIds((prev) => {
            const next = new Set(prev);
            next.delete(ddlDocId);
            return next;
          });
          setViewedDocIds((prev) => {
            const next = new Set(prev);
            next.delete(ddlDocId);
            return next;
          });
        }
        await Promise.all([
          fetchBackendDocuments(true).catch(() => {}),
          fetchDsaDetail(dsa.id).catch(() => {}),
          fetchDeviationReport(dsa.id)
            .then((freshRep) => {
              if (freshRep) setDeviationReportData(freshRep);
            })
            .catch(() => {}),
        ]);
        toast({
          title: "Due Diligence Report Submitted",
          description:
            "Due Diligence Review Report generated. Please view and verify the updated report in the Documents tab before submitting recommendation.",
          variant: "success",
        });
      }
    } catch (err: any) {
      toast({
        title: "Report Submission Failed",
        description: err?.message || "Failed to submit Due Diligence Report.",
        variant: "destructive",
      });
    } finally {
      setSubmittingCheckerReport(false);
    }
  };

  const kycVerifiedCount = [
    isPanChecked,
    isGstRequired ? isGstChecked : true,
    isBankChecked,
    isUdyamRequired ? isUdyamChecked : true,
    isCibilChecked,
    isAmlChecked,
  ].filter(Boolean).length;
  const dsaAny = dsa as any;
  const rawDocList: any[] =
    backendDocs.length > 0 ? [...backendDocs] : [...(dsa?.documents || [])];

  const hasValidVisitReportFile =
    Boolean(dsaAny?.visit_report_file) &&
    (!dsa?.created_at ||
      !dsaAny?.visit_conducted_at ||
      new Date(dsaAny.visit_conducted_at) >= new Date(dsa.created_at));

  if (
    hasValidVisitReportFile &&
    !rawDocList.some((d: any) => isVisitReportDocument(d))
  ) {
    const apiBase = (
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"
    ).replace(/\/api\/?$/, "");
    rawDocList.unshift({
      id: typeof dsa?.id === "number" ? dsa.id * 100000 + 999 : 999999,
      document_type: "visit_report",
      file_name:
        dsaAny.visit_report_file.split("/").pop() || "visit_report.pdf",
      file_path: dsaAny.visit_report_file,
      file_url: `${apiBase}/storage/${dsaAny.visit_report_file.replace(/^\/+/, "")}`,
      status: "Pending",
      uploaded_at: dsaAny.visit_conducted_at || dsaAny.updated_at,
      remarks: dsaAny.visit_report_remarks || "Uploaded by Bank Staff",
    });
  }

  if (
    canViewCibilReport &&
    (cibilReportMeta?.document ||
      cibilReportMeta?.generated ||
      (dsa?.cibil_score &&
        String(dsa?.cibil_score).trim() !== "" &&
        String(dsa?.cibil_score) !== "0") ||
      (dsa?.cibil_status &&
        String(dsa?.cibil_status).toUpperCase() === "SUCCESS") ||
      isCibilChecked ||
      verifiedKyc.cibil) &&
    !rawDocList.some((d: any) => isCibilReportDocument(d))
  ) {
    const apiBase = (
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"
    ).replace(/\/api\/?$/, "");
    const docMeta = cibilReportMeta?.document;
    rawDocList.push({
      id:
        docMeta?.id ||
        (typeof dsa?.id === "number" ? dsa.id * 100000 + 888 : 888888),
      document_type: "cibil_report",
      file_name: docMeta?.file_name || `cibil_report_${dsa?.id || ""}.pdf`,
      file_path:
        docMeta?.file_path ||
        `dsa_cibil_reports/${dsa?.id}/cibil_report_${dsa?.id}.pdf`,
      file_url:
        docMeta?.file_url ||
        `${apiBase}/api/v1/dsa/${dsa?.id}/cibil-report/pdf`,
      size: docMeta?.size || "PDF",
      status: "Verified",
      uploaded_at:
        docMeta?.uploaded_at ||
        (dsa as any)?.cibil_fetched_at ||
        new Date().toISOString(),
      remarks: "Bureau CIR Report Generated via TransUnion CIBIL Gateway",
    });
  }

  if (
    dsa?.id &&
    !rawDocList.some((d: any) => isApplicationFormDocument(d))
  ) {
    const apiBase = (
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"
    ).replace(/\/api\/?$/, "");
    rawDocList.push({
      id: typeof dsa?.id === "number" ? dsa.id * 100000 + 777 : 777777,
      document_type: "APPLICATION_FORM",
      file_name: `dsa_application_form_${dsa.id}.pdf`,
      file_path: `dsa_application_forms/${dsa.id}/application_form.pdf`,
      file_url: `${apiBase}/api/v1/dsa/${dsa.id}/documents/APPLICATION_FORM/file`,
      status: "Verified",
      uploaded_at: dsa.created_at || new Date().toISOString(),
      remarks: "System Generated DSA Application Form",
    });
  }

  const hasCheckerGeneratedReport = Boolean(
    rawDocList.some(
      (d: any) =>
        String(d.document_type || d.type || "").toUpperCase() ===
        "DUE_DILIGENCE_REVIEW_REPORT",
    ) ||
    dsa?.documents?.some(
      (d: any) =>
        String(d.document_type || d.type || "").toUpperCase() ===
        "DUE_DILIGENCE_REVIEW_REPORT",
    ) ||
    dsa?.latest_due_diligence_note?.submitted_at ||
    Boolean(deviationReportData?.pdf?.document_id) ||
    Boolean(deviationReportData?.metadata?.pdf_generated),
  );

  if (
    hasCheckerGeneratedReport &&
    dsa?.id &&
    !rawDocList.some((d: any) => isDdReviewReportDocument(d))
  ) {
    const apiBase = (
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"
    ).replace(/\/api\/?$/, "");
    rawDocList.push({
      id: typeof dsa?.id === "number" ? dsa.id * 100000 + 666 : 666666,
      document_type: "DUE_DILIGENCE_REVIEW_REPORT",
      file_name: `dsa_dd_review_report_${dsa.id}.pdf`,
      file_path: `dsa_dd_review_reports/${dsa.id}/dd_review_report_${dsa.id}.pdf`,
      file_url: `${apiBase}/api/v1/dsa/${dsa.id}/dd-review-report/pdf`,
      status: "Checked",
      uploaded_at:
        dsa?.latest_due_diligence_note?.submitted_at || new Date().toISOString(),
      remarks: "Checker Due Diligence Review Report",
    });
  }

  const allDisplayDocs: any[] = rawDocList
    .filter((doc) => {
      const dt = String(doc.document_type || "").toUpperCase();
      if (isVisitReportDocument(doc) && !isBankUser) return false;
      return dt !== "AGREEMENT" && dt !== "SIGNED_AGREEMENT";
    })
    .reduce((acc: any[], doc: any) => {
      const isVisit = isVisitReportDocument(doc);
      const isAppForm = isApplicationFormDocument(doc);
      const isDd = isDdReviewReportDocument(doc);
      const isCibil = isCibilReportDocument(doc);
      const isEmpanelment = isEmpanelmentLetterDocument(doc);
      const isSingleSlot =
        isVisit || isAppForm || isDd || isCibil || isEmpanelment;
      const isItr = String(doc.document_type || "")
        .toLowerCase()
        .startsWith("itr");
      const isOther =
        String(doc.document_type || "").toLowerCase() === "other_document";
      const isMulti = isItr || isOther;

      const existingIndex = acc.findIndex((d) => {
        if (
          typeof d.id === "number" &&
          typeof doc.id === "number" &&
          d.id === doc.id
        ) {
          return true;
        }
        if (isSingleSlot) {
          if (isVisit) return isVisitReportDocument(d);
          if (isAppForm) return isApplicationFormDocument(d);
          if (isDd) return isDdReviewReportDocument(d);
          if (isCibil) return isCibilReportDocument(d);
          if (isEmpanelment) return isEmpanelmentLetterDocument(d);
        }
        if (isOther) {
          if (typeof d.id === "number" && typeof doc.id === "number") {
            return d.id === doc.id;
          }
          return (
            d.document_type === doc.document_type &&
            d.file_name === doc.file_name
          );
        }
        if (isMulti) {
          return (
            d.document_type === doc.document_type &&
            d.file_name === doc.file_name &&
            d.financial_year === doc.financial_year
          );
        }
        if (d.document_type === doc.document_type) {
          if (typeof d.id === "number" && typeof doc.id === "number" && d.id !== doc.id) {
            return false;
          }
          if (doc.owner_name && d.owner_name && doc.owner_name !== d.owner_name) {
            return false;
          }
          return true;
        }
        return false;
      });
      if (existingIndex >= 0) {
        acc[existingIndex] = doc;
      } else {
        acc.push(doc);
      }
      return acc;
    }, []);

  const hasDpdpConsent =
    allDisplayDocs.some((d: any) => {
      const dt = String(d.document_type || "").toLowerCase();
      return dt.includes("consent") || dt.includes("dpdp");
    }) ||
    Boolean(
      (dsa as any)?.dpdp_consent_at ||
      (dsa as any)?.consent_declaration ||
      (dsa as any)?.dpdp_consent_declaration,
    );

  const applicantReviewDocs = allDisplayDocs.filter((d: any) => {
    const dt = String(d.document_type || d.type || "").toUpperCase();
    return (
      dt !== "APPLICATION_FORM" &&
      dt !== "DUE_DILIGENCE_REVIEW_REPORT" &&
      dt !== "EMPANELMENT_LETTER" &&
      dt !== "AGREEMENT" &&
      dt !== "SIGNED_AGREEMENT" &&
      !isCibilReportDocument(d)
    );
  });
  const applicantVerifiedDocsCount = applicantReviewDocs.filter(
    (d: any) => getEffectiveDocStatus(d) === "Verified",
  ).length;
  const isAllApplicantDocsVerified =
    applicantReviewDocs.length > 0 &&
    applicantVerifiedDocsCount === applicantReviewDocs.length;

  const visitReportDoc = allDisplayDocs.find((d: any) =>
    isVisitReportDocument(d),
  );
  const isVisitReportUploaded =
    hasValidVisitReportFile || Boolean(visitReportDoc);
  const isVisitReportVerified = visitReportDoc
    ? getEffectiveDocStatus(visitReportDoc) === "Verified"
    : false;

  if (
    !isVisitReportUploaded &&
    canUploadVisitReport &&
    !missingProfileDocuments.some((item) => isVisitReportDocument(item))
  ) {
    missingProfileDocuments.push({
      document_type: "visit_report",
      display_name: "Physical Visit Report",
      requirement:
        "Mandatory — Maker or AGM must conduct physical visit and upload report",
      staff_only: true,
    });
  } else if (isVisitReportUploaded) {
    const vIdx = missingProfileDocuments.findIndex((item) =>
      isVisitReportDocument(item),
    );
    if (vIdx >= 0) {
      missingProfileDocuments.splice(vIdx, 1);
    }
  }

  const allUploadableMissingDocs = buildUploadableMissingDocuments({
    docChecklist,
    dsa,
    docsToCheck: backendDocs.length > 0 ? backendDocs : dsa?.documents || [],
    optimisticDeletedDocs,
    canMakerReuploadDocs,
    canUploadVisitReport,
    isVisitReportUploaded,
    availableFinancialYears,
  });

  const totalDocsCount = allDisplayDocs.length;
  const verifiedDocsCount = allDisplayDocs.filter(
    (d: any) => getEffectiveDocStatus(d) === "Verified",
  ).length;

  const isAllDocsVerified = isMakerLevel
    ? isVisitReportUploaded
    : totalDocsCount > 0 &&
      verifiedDocsCount === totalDocsCount &&
      missingProfileDocuments.length === 0;

  const hasUnverifiedApplicantDocs =
    applicantReviewDocs.length > 0 &&
    applicantReviewDocs.some(
      (d: any) => getEffectiveDocStatus(d) !== "Verified",
    );

  const hasCheckerDdNote = Boolean(
    checkerDdNote.trim() ||
    savedCheckerDdNote?.observations ||
    savedCheckerDdNote?.remarks ||
    dsa?.latest_due_diligence_note?.observations ||
    dsa?.due_diligence_notes?.[0]?.observations ||
    (dsa as any)?.dueDiligenceNotes?.[0]?.observations ||
    (dsa as any)?.latestDueDiligenceNote?.observations ||
    dsa?.latest_due_diligence_note?.remarks ||
    dsa?.due_diligence_notes?.[0]?.remarks ||
    (dsa as any)?.dueDiligenceNotes?.[0]?.remarks ||
    (dsa as any)?.latestDueDiligenceNote?.remarks ||
    deviationReportData?.dd_note?.observations ||
    deviationReportData?.dd_note?.remarks,
  );

  const canCheckerSubmitReport = Boolean(
    !isMakerUser &&
    isCheckerRole &&
    (isCheckerLevel ||
      workflowLevelInfo.currentLevel === 2 ||
      Number(dsa?.current_approval_level) === 2 ||
      normUserRole === "ADMIN" ||
      normUserRole === "SUPERADMIN"),
  );

  const ddlReportDoc = allDisplayDocs.find((d: any) =>
    isDdReviewReportDocument(d),
  );
  const isDdlReportVerified = ddlReportDoc
    ? getEffectiveDocStatus(ddlReportDoc) === "Verified"
    : false;
  const hasUnverifiedDdlReport =
    hasCheckerGeneratedReport && Boolean(ddlReportDoc) && !isDdlReportVerified;

  const getWorkflowBlockReason = (): string | null => {
    if (
      !dsa?.email_verified_at &&
      dsa?.onboarding_status !== "REJECTED" &&
      dsa?.onboarding_status !== "APPROVED"
    ) {
      return "Applicant Email Consent Pending: The DSA application cannot be submitted until the applicant gives consent and verifies their email address.";
    }
    if (isMakerLevel) {
      if (!isVisitReportUploaded) {
        return "Physical Visit Report is required. Please upload the Physical Visit Report in the Documents tab before submitting to Checker.";
      }
      if (hasUnverifiedApplicantDocs) {
        return `Partner Documents Incomplete: ${applicantReviewDocs.length - applicantVerifiedDocsCount} document(s) still require verification in Documents tab before submitting to Checker.`;
      }
    }
    if (isCheckerLevel) {
      if (hasUnverifiedApplicantDocs) {
        return `Partner Documents Incomplete: ${applicantReviewDocs.length - applicantVerifiedDocsCount} document(s) still require verification by Checker in Documents tab before proceeding.`;
      }
      if (!areAllCheckerVerificationsDone) {
        return "Statutory Checks Incomplete: Please trigger and complete all statutory checks before recommending to Sub-Region Head.";
      }
      if (!isVisitReportUploaded) {
        return "Physical Visit Report Required: Please ensure the Physical Visit Report is uploaded and verified.";
      }
      if (hasUnverifiedDdlReport) {
        return "Due Diligence Report Verification Required: Please view and verify the updated Due Diligence Review Report in the Documents tab before proceeding.";
      }
      if (hasUnremarkedDeviations) {
        return `Deviation Remarks Required: Please submit remarks on all flagged deviations (${unremarkedDeviations.length} pending) in the Deviations modal before proceeding.`;
      }
      if (!hasCheckerDdNote) {
        return "Due Diligence Notes Required: Please record due diligence observations in Reports tab before submitting recommendation.";
      }
      if (!hasCheckerGeneratedReport) {
        return "Due Diligence Report Required: Please generate and submit the Due Diligence & Deviations Report in the Reports tab.";
      }
    }
    if (
      workflowLevelInfo.currentLevel >= 3 &&
      workflowLevelInfo.currentLevel <= 7
    ) {
      if (hasUnverifiedApplicantDocs) {
        return `Partner Documents Incomplete: ${applicantReviewDocs.length - applicantVerifiedDocsCount} document(s) still require verification before proceeding.`;
      }
      if (!isVisitReportUploaded) {
        return "Physical Visit Report Required: Please ensure the Physical Visit Report is uploaded and verified.";
      }
      if (!hasCheckerDdNote) {
        return "Due Diligence Notes Required: Checker due diligence observations are missing.";
      }
      if (!hasCheckerGeneratedReport) {
        return "Due Diligence Report Required: Checker Due Diligence & Deviations Report is missing.";
      }
    }
    return null;
  };

  const isSubmitDisabled = Boolean(getWorkflowBlockReason());
  const allProductConfigs = store.dsaProductConfigs.filter(
    (config) => config.dsaId === String(dsa.id),
  );
  const productConfigs = allProductConfigs
    .filter(
      (config) =>
        (dsa.onboarding_status === "APPROVED" ||
          dsa.onboarding_status === "AGREEMENT_COMPLETED" ||
          dsa.agreement_status === "SIGNED_VERIFIED" ||
          dsa.operational_status === "ACTIVE") &&
        config.status === "Active",
    )
    .sort((left, right) => left.product.localeCompare(right.product));
  const configuredProducts = productConfigs.map((config) => config.product);

  const closeDecisionModals = () => {
    setApprovingDsa(null);
    setRejectingDsa(null);
    setQueryingDsa(null);
    setRevertingDsa(null);
    setRevertReason("");
    setRevertError("");
    setReAllocatingDsa(null);
    setReAllocateTargetId(null);
    setReAllocateReason("");
    setReAllocateError("");
    setEligibleUsers([]);
    setApprovalRemarks("");
    setApprovalRemarksError("");
    setRejectionError("");
    setRejectionReason("");
    setRejectionStep("input");
    setRejectionConfirmationData(null);
    setQueryError("");
  };

  // Dynamic Revert Target Calculation (Levels 3 to 7; L1 Maker and L2 Checker prohibited)
  const isDgmPostedForBranch = Boolean(
    dsa?.branch_dgm_posted === true ||
    (dsa?.branch_dgm_posted !== false &&
      l4Approval &&
      l4Approval.status !== "SKIPPED" &&
      !(dsa as any)?.dgm_skipped),
  );

  const getRevertTargetInfo = (level: number) => {
    switch (level) {
      case 3:
      case 4:
      case 5:
      case 6:
      case 7:
        return {
          targetLevel: 1,
          targetRole: "Maker",
          label: "Revert to Maker",
          isDynamic: false,
        };
      default:
        return null;
    }
  };

  const currentRevertTarget = getRevertTargetInfo(
    workflowLevelInfo.currentLevel,
  );

  // Revert is permitted for the reviewer whose role maps to the
  // CURRENTLY PENDING step (L3 Sub-Region Head, L4 DGM, L5 Region Head, L6 HO Credit Officer, L7 HO Credit Head).
  // L1 Maker and L2 Checker are prohibited.
  // We use the user's own role flags, not the DSA's current level, so a
  // Checker viewing an L3 case never sees the button.
  const canRevert = Boolean(
    currentRevertTarget &&
    workflowLevelInfo.currentLevel >= 3 &&
    workflowLevelInfo.currentLevel <= 7 &&
    !isMakerUser &&
    ((!isCheckerRole &&
      (isSubRegionRole ||
        isDgmRole ||
        isRegionHeadRole ||
        isHoOfficerRole ||
        isHoHeadRole ||
        isL7User)) ||
      isAdminOrSuperAdmin),
  );

  // -- Task 20C: RE-allocate ------------------------------------------------
  // Gated on the CURRENTLY PENDING level, exactly as the backend matrix does.
  const currentStepLevel =
    Number(dsa?.current_approval_level) || workflowLevelInfo.currentLevel;
  const showReAllocate = canReAllocate(currentStepLevel);

  // NOTE: this calls adminApi directly rather than the useDsa wrapper. The
  // wrapper swallows errors into a generic toast, but 20C validation is
  // deliberately strict (e.g. "Target user [X] does not have an eligible role
  // for Level 3, 4, or 5."), and the user needs that exact reason inline in
  // the modal rather than after it closes.
  const openReAllocate = async () => {
    setReAllocatingDsa(dsa);
    setReAllocateTargetId(null);
    setReAllocateReason("");
    setReAllocateError("");
    setEligibleLoading(true);
    const data = await fetchEligibleUsers(dsa.id, "RE_ALLOCATE");
    setEligibleUsers(data?.eligible_users ?? []);
    setEligibleLoading(false);
  };

  const submitReAllocate = async () => {
    if (!reAllocateTargetId) {
      setReAllocateError("Select the authority to re-allocate this case to.");
      return;
    }
    if (!reAllocateReason.trim()) {
      setReAllocateError("A reason is mandatory for re-allocation.");
      return;
    }
    setAction20CBusy(true);
    setReAllocateError("");
    try {
      const target = eligibleUsers.find((u) => u.id === reAllocateTargetId);
      const res = await adminApi.updateWorkflowAction(dsa.id, {
        action: "RE_ALLOCATE",
        target_user_id: reAllocateTargetId,
        remarks: reAllocateReason.trim(),
      });
      toast({
        title: "Case Re-allocated",
        description:
          res?.message ||
          `Handed to ${target?.name ?? "the selected authority"} and locked for their review.`,
        variant: "success",
      });
      closeDecisionModals();
      router.push("/dashboard");
    } catch (err: unknown) {
      setReAllocateError(
        err instanceof Error ? err.message : "Failed to re-allocate this case.",
      );
    } finally {
      setAction20CBusy(false);
    }
  };

  const applications = store.applications
    .filter((item) => item.dsaId === String(dsa.id))
    .sort(
      (left, right) =>
        left.product.localeCompare(right.product) ||
        left.applicationId.localeCompare(right.applicationId),
    );
  const effectiveApplicationProductFilter = configuredProducts.includes(
    applicationProductFilter as Product,
  )
    ? applicationProductFilter
    : "";
  const visibleApplications = effectiveApplicationProductFilter
    ? applications.filter(
        (application) =>
          application.product === effectiveApplicationProductFilter,
      )
    : applications;
  const commissions = store.commissions.filter(
    (item) => item.dsaId === String(dsa.id),
  );
  const leads = store.leads.filter((item) => item.dsaId === String(dsa.id));
  const audit = dsaAudit;
  const applicationIds = new Set(
    applications.map((application) => application.id),
  );
  const applicationCodes = new Set(
    applications.map((application) => application.applicationId),
  );
  const linkedDocumentCount = store.documents.filter(
    (document) =>
      document.dsaId === String(dsa.id) ||
      applicationIds.has(document.applicationId ?? ""),
  ).length;
  const linkedVerificationCount = store.verificationChecks.filter((check) =>
    applicationCodes.has(check.applicationId),
  ).length;
  const linkedApprovalCount = store.approvals.filter((approval) =>
    applicationCodes.has(approval.applicationId),
  ).length;
  const linkedUserCount = store.users.filter(
    (user) =>
      user.id === String(dsa.id) ||
      user.dsaId === String(dsa.id) ||
      user.email === dsa.email ||
      user.name === dsa.name,
  ).length;
  const canManageAgents =
    currentUser?.role === "DSA Manager" || currentUser?.role === "DSA Credit";
  const dsaAgents = store.users
    .filter(
      (user) => user.role === "DSA Agent" && user.dsaId === String(dsa.id),
    )
    .sort((left, right) => left.name.localeCompare(right.name));

  const commissionTotal = commissions.reduce(
    (sum, item) => sum + item.payout,
    0,
  );
  const approvedApplications = applications.filter(
    (item) => item.status === "Approved" || item.status === "Disbursed",
  ).length;
  const disbursedApplications = applications.filter(
    (item) => item.status === "Disbursed",
  ).length;
  const sourcedLoanValue = applications.reduce(
    (sum, item) => sum + item.loanAmount,
    0,
  );
  const agentAnalysis = Array.from(
    leads.reduce((analysis, lead) => {
      const current = analysis.get(lead.owner) ?? {
        applications: 0,
        approvedOrDisbursed: 0,
        leads: 0,
        loanValue: 0,
        name: lead.owner,
      };
      current.leads += 1;
      current.loanValue += lead.amount;
      const leadApplications = applications.filter(
        (application) =>
          application.customer === lead.customer &&
          application.dsaId === lead.dsaId,
      );
      current.applications += leadApplications.length;
      current.approvedOrDisbursed += leadApplications.filter(
        (application) =>
          application.status === "Approved" ||
          application.status === "Disbursed",
      ).length;
      analysis.set(lead.owner, current);
      return analysis;
    }, new Map<string, { name: string; leads: number; applications: number; approvedOrDisbursed: number; loanValue: number }>()),
  )
    .map(([, value]) => value)
    .sort(
      (left, right) =>
        right.applications - left.applications || right.leads - left.leads,
    );
  const canLifecycleRoleManageDsa =
    currentUser?.role === "DSA Manager" ||
    currentUser?.role === "DSA Credit" ||
    currentUser?.role === "Branch Regional Head" ||
    (currentUser?.role === "Branch User" && dsa.manager === currentUser.name);
  const canManageDsaLifecycle =
    canLifecycleRoleManageDsa &&
    ["ACTIVE", "SUSPENDED", "TERMINATED"].includes(
      dsa.operational_status || "",
    );
  const canViewDsaLifecycleReason = canLifecycleRoleManageDsa;
  const canDeleteDsa = currentUser?.role === "DSA Manager";

  function closeLifecycleModals() {
    setDeactivatingDsa(null);
    setBlacklistingDsa(null);
    setLifecycleReason("");
    setLifecycleReasonError("");
  }

  function makeInvoiceEvent(
    action: any,
    actor: string,
    party: any,
    amount: number,
    note: string,
  ): any {
    return {
      action,
      actor,
      amount,
      at: new Date().toISOString(),
      id: makeId("inv-event"),
      note,
      party,
    };
  }

  function openCounter(invoice: any) {
    setCounterInvoice(invoice);
    setCounterAmount(String(invoice.requestedAmount));
    setCounterNote("");
  }

  function submitCounter() {
    if (!counterInvoice) return;
    const amount = Number(counterAmount);
    if (isNaN(amount) || amount <= 0) return;

    const isBank =
      currentUser?.role !== "DSA Partner" && currentUser?.role !== "Customer";
    const actor = currentUser?.name ?? dsa?.name ?? "Partner";
    const party = isBank ? ("Bank" as const) : ("DSA" as const);
    const note = counterNote.trim() || `${party} countered the invoice amount.`;
    const event = makeInvoiceEvent("Countered", actor, party, amount, note);

    updateItem("dsaInvoices", counterInvoice.id, {
      history: [event, ...counterInvoice.history],
      requestedAmount: amount,
      remarks: note,
      status: isBank ? "Countered by Bank" : "Countered by DSA",
      updatedAt: event.at,
    });
    setCounterInvoice(null);
  }

  function closeInvoice(status: "Approved" | "Rejected", invoice: any) {
    const actor = currentUser?.name ?? "Credit";
    const amount = invoice.requestedAmount;
    const event = makeInvoiceEvent(
      status,
      actor,
      currentUser?.role === "DSA Credit" ? "DSA Credit" : "Super Admin",
      amount,
      `${status} at ${formatCurrency(amount)}.`,
    );
    updateItem("dsaInvoices", invoice.id, {
      approvedAmount: status === "Approved" ? amount : invoice.approvedAmount,
      history: [event, ...invoice.history],
      status,
      updatedAt: event.at,
    });
  }

  function renderInvoiceTracker(status: any) {
    const steps = ["Raised", "Review", "Counter", "Final"] as const;
    const activeIndex =
      status === "Raised by DSA"
        ? 0
        : status === "Pending Approval"
          ? 1
          : status === "Countered by Bank" || status === "Countered by DSA"
            ? 2
            : 3;

    return (
      <div className="flex items-center gap-1.5 text-[11px] font-bold">
        {steps.map((step, idx) => {
          const isPast = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          return (
            <span
              className={`rounded-full px-2 py-0.5 ${
                isPast
                  ? "bg-blue-100 text-blue-700"
                  : isCurrent
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-400"
              }`}
              key={step}
            >
              {idx + 1} {step}
            </span>
          );
        })}
      </div>
    );
  }

  function openDeactivationModal(nextDsa: any) {
    setLifecycleReason("");
    setLifecycleReasonError("");
    setDeactivatingDsa(nextDsa);
  }

  function openBlacklistModal(nextDsa: any) {
    setLifecycleReason("");
    setLifecycleReasonError("");
    setBlacklistingDsa(nextDsa);
  }

  async function saveProfileAgent(value: Partial<User>) {
    const email = String(value.email ?? "")
      .trim()
      .toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      toast({
        description: "Enter a valid agent email.",
        title: "Agent not created",
        variant: "warning",
      });
      return;
    }

    if (dsa?.id) {
      try {
        await adminApi.createDsaUser(dsa.id, {
          name: String(value.name ?? "DSA Agent").trim() || "DSA Agent",
          email,
          phone: (value as any).mobile || (value as any).phone || "",
          role_in_dsa: "AGENT",
        });
        toast({
          title: "Agent Mapped to DSA",
          description: `Authorized user ${value.name || email} mapped to DSA successfully.`,
          variant: "success",
        });
        fetchDsaPortalUsers();
      } catch (err: any) {
        toast({
          title: "Notice",
          description:
            err?.data?.message || err?.message || "Agent saved locally.",
          variant: "info",
        });
      }
    }

    createItem("users", {
      dsaId: String(dsa?.id || ""),
      email,
      id: makeId("usr-agent"),
      lastLogin: new Date().toISOString(),
      name: String(value.name ?? "DSA Agent").trim() || "DSA Agent",
      region:
        String(value.region ?? dsa?.name ?? "DSA").trim() ||
        (dsa?.name ?? "DSA"),
      role: "DSA Agent",
      status: (value.status as User["status"]) || "Active",
    });
    setCreatingAgent(false);
  }

  function saveProfileAgentEdit(value: Partial<User>) {
    if (!editingAgent) return;
    const email = String(value.email ?? editingAgent.email)
      .trim()
      .toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      toast({
        description: "Enter a valid agent email.",
        title: "Agent not updated",
        variant: "warning",
      });
      return;
    }

    const duplicate = store.users.find(
      (user) =>
        user.id !== editingAgent.id &&
        user.email.trim().toLowerCase() === email,
    );
    if (duplicate) {
      toast({
        description: `${email} is already assigned to ${duplicate.name}.`,
        title: "Duplicate agent email",
        variant: "warning",
      });
      return;
    }

    updateItem("users", editingAgent.id, {
      ...value,
      dsaId: String(dsa?.id || ""),
      email,
      name: String(value.name ?? editingAgent.name).trim() || editingAgent.name,
      role: "DSA Agent",
    });
    setEditingAgent(null);
  }

  const dsaAgentColumns: Column<User>[] = [
    {
      cell: (item) => (
        <div>
          <p className="font-semibold text-slate-950">{item.name}</p>
          <p className="text-xs text-slate-500">{item.id}</p>
        </div>
      ),
      header: "Agent",
      key: "name",
      sortable: true,
      sortValue: (item) => item.name,
    },
    {
      cell: (item) => item.email,
      header: "Email",
      key: "email",
      sortable: true,
      sortValue: (item) => item.email,
    },
    {
      cell: (item) => item.region,
      header: "Region",
      key: "region",
      sortable: true,
      sortValue: (item) => item.region,
    },
    {
      cell: (item) => <StatusBadge status={item.status} />,
      header: "Status",
      key: "status",
      sortable: true,
      sortValue: (item) => item.status,
    },
    {
      cell: (item) => formatDate(item.lastLogin),
      header: "Last login",
      key: "lastLogin",
      sortable: true,
      sortValue: (item) => item.lastLogin,
    },
  ];

  if (currentUser?.role === "DSA Partner") {
    const networkPartnerName = dsa.name;
    const networkPartnerEmail = dsa.email;
    const conversion = applications.length
      ? (approvedApplications / applications.length) * 100
      : 0;

    return (
      <div>
        <Link
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700"
          href="/dashboard"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <PageHeader
          description="Lead collection, application sourcing, and payout activity for this network partner."
          eyebrow="Network partner"
          title={networkPartnerName}
        />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Leads collected", value: String(leads.length) },
            {
              label: "Applications collected",
              value: String(applications.length),
            },
            {
              label: "Approved / disbursed",
              value: String(approvedApplications),
            },
            { label: "Loan value", value: formatCurrency(sourcedLoanValue) },
          ].map((metric) => (
            <Card key={metric.label}>
              <CardContent className="p-4">
                <p className="text-sm text-slate-500">{metric.label}</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
                  {metric.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-4">
          <CardContent>
            <DetailGrid>
              <DetailItem label="Partner" value={networkPartnerName} />
              <DetailItem label="Email" value={networkPartnerEmail} />
              <DetailItem label="Conversion" value={percent(conversion)} />
              <DetailItem
                label="Disbursed applications"
                value={disbursedApplications}
              />
              <DetailItem
                label="Commission earned"
                value={formatCurrency(commissionTotal || dsa.commission_earned)}
              />
              <DetailItem
                label="Active products"
                value={productConfigs.length || "None"}
              />
            </DetailGrid>
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardContent>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Collected Applications
                </h3>
                <p className="text-xs text-slate-500">
                  Applications sourced by this network partner.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {applications.length} total
              </span>
            </div>
            {applications.length ? (
              <div className="mt-3 overflow-x-auto rounded-md border border-slate-200">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="p-3">Application</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Product</th>
                      <th className="p-3 text-right">Amount</th>
                      <th className="p-3">Stage</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.map((application) => (
                      <tr key={application.id}>
                        <td className="p-3 font-mono text-xs text-slate-600">
                          {application.applicationId}
                        </td>
                        <td className="p-3 font-semibold text-slate-900">
                          {application.customer}
                        </td>
                        <td className="p-3 text-slate-700">
                          {application.product}
                        </td>
                        <td className="p-3 text-right font-medium text-slate-900">
                          {formatCurrency(application.loanAmount)}
                        </td>
                        <td className="p-3 text-slate-700">
                          {application.stage}
                        </td>
                        <td className="p-3">
                          <StatusBadge status={application.status} />
                        </td>
                        <td className="p-3 text-right text-slate-600">
                          {formatDate(application.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                No applications have been collected yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardContent>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Lead Pipeline
                </h3>
                <p className="text-xs text-slate-500">
                  Leads collected before application submission.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {leads.length} total
              </span>
            </div>
            {leads.length ? (
              <div className="mt-3 overflow-x-auto rounded-md border border-slate-200">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="p-3">Lead</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Product</th>
                      <th className="p-3 text-right">Amount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Next action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leads.map((lead) => (
                      <tr key={lead.id}>
                        <td className="p-3 font-mono text-xs text-slate-600">
                          {lead.leadId}
                        </td>
                        <td className="p-3 font-semibold text-slate-900">
                          {lead.customer}
                        </td>
                        <td className="p-3 text-slate-700">{lead.product}</td>
                        <td className="p-3 text-right font-medium text-slate-900">
                          {formatCurrency(lead.amount)}
                        </td>
                        <td className="p-3">
                          <StatusBadge status={lead.status} />
                        </td>
                        <td className="p-3 text-slate-700">
                          {lead.nextAction}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                No leads have been collected yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const renderDueDiligenceReportContent = ({
    showSanctionActions = false,
  }: {
    showSanctionActions?: boolean;
  } = {}) => {
    const rep = deviationReportData;
    const isEntity =
      dsa?.dsa_type === "ENTITY" ||
      rep?.metadata?.is_entity ||
      rep?.dsa_type === "ENTITY" ||
      Boolean(dsa?.entity_name);

    const basicInfo =
      rep?.basic_information || (rep as any)?.basicInformation || {};
    const finDd =
      rep?.financial_due_diligence || (rep as any)?.financialDueDiligence || {};
    const bgRep =
      rep?.background_reputational_verification ||
      (rep as any)?.backgroundReputationalVerification ||
      {};

    const note =
      rep?.dd_note ||
      savedCheckerDdNote ||
      dsa?.latest_due_diligence_note ||
      dsa?.due_diligence_notes?.[0] ||
      (dsa as any)?.dueDiligenceNotes?.[0];

    const makerHist =
      rep?.recommendation_approval_history?.maker ||
      (rep as any)?.recommendationApprovalHistory?.maker;

    const checkerRemarks =
      rep?.checker_remarks || (rep as any)?.checkerRemarks || {};

    const l3Hist =
      rep?.recommendation_approval_history?.first_recommending_authority ||
      (rep as any)?.recommendationApprovalHistory?.first_recommending_authority;

    const l4Hist =
      rep?.recommendation_approval_history?.second_recommending_authority ||
      (rep as any)?.recommendationApprovalHistory
        ?.second_recommending_authority;

    const l5Hist =
      rep?.recommendation_approval_history?.third_recommending_authority ||
      (rep as any)?.recommendationApprovalHistory?.third_recommending_authority;

    const l6Hist =
      rep?.recommendation_approval_history?.fourth_recommending_authority ||
      (rep as any)?.recommendationApprovalHistory
        ?.fourth_recommending_authority;

    const l7Hist =
      rep?.recommendation_approval_history?.approving_authority ||
      (rep as any)?.recommendationApprovalHistory?.approving_authority;

    const postL7Hist =
      rep?.recommendation_approval_history?.post_l7_checker_approval ||
      (rep as any)?.recommendationApprovalHistory?.post_l7_checker_approval;

    const dsaBranchName =
      basicInfo.regions_to_assign ||
      basicInfo.branches_to_assign ||
      rep?.branch_name ||
      dsa?.branch?.branch_name ||
      dsa?.branch_name ||
      "";

    const dsaAppCode =
      (typeof rep?.dsa_code === "object"
        ? rep?.dsa_code?.code
        : rep?.dsa_code) ||
      (typeof (rep as any)?.dsaCode === "object"
        ? (rep as any)?.dsaCode?.code
        : (rep as any)?.dsaCode) ||
      (typeof dsa?.dsa_code === "object"
        ? dsa?.dsa_code?.code
        : dsa?.dsa_code) ||
      dsa?.code ||
      `DSA-${dsa?.id || "N/A"}`;

    const reportDate = rep?.generated_at
      ? formatDate(rep.generated_at)
      : formatDate(new Date().toISOString());

    const isAlreadyApproved = Boolean(
      dsa?.onboarding_status === "APPROVED" ||
      dsa?.onboarding_status === "AGREEMENT_PENDING" ||
      dsa?.onboarding_status === "AGREEMENT_COMPLETED" ||
      dsa?.agreement_status === "SIGNED_UPLOADED" ||
      dsa?.agreement_status === "SIGNED_VERIFIED" ||
      dsa?.operational_status === "ACTIVE" ||
      workflowLevelInfo.isCompleted ||
      (Number(dsa?.current_approval_level) >= 7 &&
        ((dsa as any)?.status === "APPROVED" ||
          (dsa as any)?.action === "APPROVE")),
    );

    const formatDt = (val?: string | null) => {
      if (!val) return "";
      try {
        return formatDate(val);
      } catch {
        return String(val);
      }
    };

    const isL2Actioned = Boolean(
      (dsa as any)?.status === "RECOMMENDED" ||
      dsa?.onboarding_status === "RECOMMENDED" ||
      Number(dsa?.current_approval_level) > 2 ||
      (dsa as any)?.is_l2_actioned,
    );

    const l1Approval = dsa?.approvals?.find(
      (a: any) =>
        Number(a.approval_level) === 1 || a.stage_code === "LEVEL_1_MAKER",
    );
    const makerName =
      makerHist?.name ||
      l1Approval?.actioned_by?.name ||
      (dsa?.created_by_user as any)?.name ||
      (dsa?.createdByUser as any)?.name ||
      "Branch Maker";
    const makerDesignation =
      makerHist?.designation ||
      (l1Approval?.actioned_by as any)?.role ||
      "Maker / Branch Staff";
    const makerDate = formatDt(
      makerHist?.date || l1Approval?.actioned_at || dsa?.created_at,
    );
    const makerRemarksText =
      getCleanRemark(makerHist?.remarks) ||
      (l1Approval?.remarks ? getCleanRemark(l1Approval.remarks) : "") ||
      "Application submitted and forwarded to Checker for Due Diligence Review.";

    const hasVal = (val: any) =>
      val !== undefined &&
      val !== null &&
      String(val).trim() !== "" &&
      String(val).trim() !== "—" &&
      String(val).trim() !== "-" &&
      String(val).trim().toUpperCase() !== "N/A" &&
      String(val).trim().toUpperCase() !== "NULL";

    const hasGst = Boolean(
      (dsa as any)?.gst_applicable &&
      ((dsa as any)?.gst ||
        basicInfo?.gst ||
        rep?.api_checks?.find((c: any) => c.verification_code === "GSTIN")
          ?.is_success),
    );
    const hasUdyam = Boolean(
      (dsa as any)?.udyam_no ||
      basicInfo?.udyam ||
      (basicInfo?.business_license_type &&
        /udyam/i.test(basicInfo.business_license_type)),
    );
    const hasShopAct = Boolean(
      (dsa as any)?.shop_act_no ||
      (basicInfo?.business_license_type &&
        /shop/i.test(basicInfo.business_license_type)),
    );
    const hasAadhaar = Boolean(
      basicInfo.aadhaar || dsa?.aadhaar_no || dsa?.aadhaar,
    );

    const opCap =
      rep?.operational_capability || (rep as any)?.operationalCapability || {};
    const staffStrength =
      opCap.staff_strength || (dsa as any)?.staff_strength || "";
    const infraAdequacy =
      opCap.infrastructure_adequacy ||
      (dsa as any)?.infrastructure_adequacy ||
      "";
    const hasOpCap = hasVal(staffStrength) || hasVal(infraAdequacy);

    const compDoc =
      rep?.compliance_documentation ||
      (rep as any)?.complianceDocumentation ||
      {};

    const ovRep =
      rep?.office_visit_report || (rep as any)?.officeVisitReport || {};
    const visitDate = ovRep.date_of_visit || "";
    const visitedBy =
      ovRep.visited_by && isNaN(Number(ovRep.visited_by))
        ? ovRep.visited_by
        : getSubRegionHeadName(dsa);
    const obsInfra = ovRep.observation_infrastructure || "";
    const empInteract = ovRep.employee_interaction || "";
    const origVerif = ovRep.original_verified || "";
    const hasOfficeVisit =
      hasVal(visitDate) ||
      hasVal(visitedBy) ||
      hasVal(obsInfra) ||
      hasVal(empInteract) ||
      hasVal(origVerif);

    const checkerName =
      checkerRemarks?.name ||
      note?.submitted_by?.name ||
      (note as any)?.officer_name ||
      "";
    const checkerDesignation =
      checkerRemarks?.designation ||
      note?.submitted_by?.role ||
      (note as any)?.officer_designation ||
      "Sub-Region Staff";
    const checkerDate = formatDt(checkerRemarks?.date || note?.submitted_at);
    const checkerObs =
      note?.observations ||
      savedCheckerDdNote?.observations ||
      checkerRemarks?.observations ||
      "";
    const checkerRem =
      getCleanRemark(checkerRemarks?.remarks) ||
      getCleanRemark(note?.remarks) ||
      (isL2Actioned ? "Due Diligence completed and forwarded by Checker." : "");
    const checkerExRem =
      getCleanRemark(checkerRemarks?.exception_remarks) ||
      getCleanRemark(note?.exception_remarks) ||
      "";

    const l3Approval = dsa?.approvals?.find(
      (a: any) =>
        Number(a.approval_level) === 3 ||
        a.stage_code === "LEVEL_3_SUB_REGION_HEAD",
    );
    const l3Name = l3Hist?.name || l3Approval?.actioned_by?.name || "";
    const l3Designation = l3Hist?.designation || "Sub-Region Head";
    const l3Date = formatDt(l3Hist?.date || l3Approval?.actioned_at);
    const l3Remarks =
      getCleanRemark(l3Hist?.remarks) ||
      (l3Approval?.remarks ? getCleanRemark(l3Approval.remarks) : "");

    const l4Approval = dsa?.approvals?.find(
      (a: any) =>
        Number(a.approval_level) === 4 || a.stage_code === "LEVEL_4_DGM",
    );
    const l4IsSkipped = l4Approval?.status === "SKIPPED";
    const l4Name = l4IsSkipped
      ? ""
      : l4Hist?.name || l4Approval?.actioned_by?.name || "";
    const l4Designation = l4Hist?.designation || "DGM";
    const l4Date = l4IsSkipped
      ? ""
      : formatDt(l4Hist?.date || l4Approval?.actioned_at);
    const l4Remarks = l4IsSkipped
      ? "Not Applicable / DGM not posted for mapped branch (Step Skipped)."
      : getCleanRemark(l4Hist?.remarks) ||
        (l4Approval?.remarks ? getCleanRemark(l4Approval.remarks) : "");

    const l5Approval = dsa?.approvals?.find(
      (a: any) =>
        Number(a.approval_level) === 5 ||
        a.stage_code === "LEVEL_5_REGION_HEAD",
    );
    const l5Name = l5Hist?.name || l5Approval?.actioned_by?.name || "";
    const l5Designation = l5Hist?.designation || "Region Head";
    const l5Date = formatDt(l5Hist?.date || l5Approval?.actioned_at);
    const l5Remarks =
      getCleanRemark(l5Hist?.remarks) ||
      (l5Approval?.remarks ? getCleanRemark(l5Approval.remarks) : "");

    const l6Approval = dsa?.approvals?.find(
      (a: any) =>
        Number(a.approval_level) === 6 ||
        a.stage_code === "LEVEL_6_HO_CREDIT_OFFICER",
    );
    const l6Name = l6Hist?.name || l6Approval?.actioned_by?.name || "";
    const l6Designation = l6Hist?.designation || "HO Credit Officer";
    const l6Date = formatDt(l6Hist?.date || l6Approval?.actioned_at);
    const l6Remarks =
      getCleanRemark(l6Hist?.remarks) ||
      (l6Approval?.remarks ? getCleanRemark(l6Approval.remarks) : "");

    const l7Approval = dsa?.approvals?.find(
      (a: any) =>
        Number(a.approval_level) === 7 ||
        a.stage_code === "LEVEL_7_HO_CREDIT_HEAD",
    );
    const l7Name = l7Hist?.name || l7Approval?.actioned_by?.name || "";
    const l7Designation = l7Hist?.designation || "HO Credit Head";
    const l7Date = formatDt(l7Hist?.date || l7Approval?.actioned_at);
    const l7Remarks =
      getCleanRemark(l7Hist?.remarks) ||
      (l7Approval?.remarks ? getCleanRemark(l7Approval.remarks) : "");

    const rawOfficialCode =
      dsa?.dsa_code && typeof dsa.dsa_code === "object"
        ? dsa.dsa_code.code
        : dsa?.dsa_code;
    const isTemp =
      !rawOfficialCode ||
      rawOfficialCode === dsa?.code ||
      /^DSA[_-]/i.test(String(rawOfficialCode));
    const canShowOfficialCode =
      !isTemp && (isAlreadyApproved || dsa?.operational_status === "ACTIVE");

    const bre = rep?.bre_evaluation || rep?.policy_evaluation || rep;
    const deviationRules: any[] = [];
    const sourceRules: any[] = rep?.deviation_details || bre?.rules || [];
    for (const r of sourceRules) {
      const dec = String(r.decision || "").toUpperCase();
      if (dec === "DEVIATION" || r.is_deviation) {
        deviationRules.push(r);
      }
    }

    return (
      <div className="space-y-6">
        <div className="border border-slate-900 bg-white p-5 sm:p-7 shadow-xs space-y-4 text-slate-900 font-sans">
          {/* Report Header Title */}
          <div className="text-center pb-2">
            <h2 className="text-base sm:text-lg font-bold uppercase tracking-wider text-slate-900">
              Due Diligence Report For DSA Onboarding
            </h2>
            <p className="text-sm font-bold text-slate-700 uppercase tracking-widest mt-0.5">
              ({isEntity ? "Entity" : "Individual"})
            </p>
          </div>

          <table className="w-full border-collapse border border-slate-900 text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="w-1/2 border border-slate-900 px-3 py-2 text-left font-bold text-slate-900">
                  Particulars
                </th>
                <th className="w-1/2 border border-slate-900 px-3 py-2 text-left font-bold text-slate-900">
                  Information
                </th>
              </tr>
            </thead>
            <tbody>
              {/* Basic Information */}
              <tr className="bg-slate-100 font-bold">
                <td
                  colSpan={2}
                  className="border border-slate-900 px-3 py-2 text-slate-900"
                >
                  Basic Information
                </td>
              </tr>
              {isEntity ? (
                <>
                  <tr>
                    <td className="w-1/2 border border-slate-900 px-3 py-1.5 text-slate-800">
                      Applicant Name
                    </td>
                    <td className="w-1/2 border border-slate-900 px-3 py-1.5 font-medium text-slate-900">
                      {basicInfo.applicant_name ||
                        dsa?.entity_name ||
                        dsa?.name ||
                        "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Constitution
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.constitution || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Registered Office Full Address
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.registered_office_address ||
                        dsa?.address ||
                        "—"}
                    </td>
                  </tr>
                  {hasVal(basicInfo.ownership) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Ownership
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.ownership}
                      </td>
                    </tr>
                  )}
                  {hasVal(
                    basicInfo.branch_office_address ||
                      basicInfo.registered_office_address ||
                      dsa?.address,
                  ) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Branch Office Address (if any)
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.branch_office_address &&
                        basicInfo.branch_office_address !==
                          "Same as Registered Office Address"
                          ? basicInfo.branch_office_address
                          : basicInfo.registered_office_address || dsa?.address}
                      </td>
                    </tr>
                  )}
                  {hasVal(
                    basicInfo.promoter_key_person || dsa?.contact_person,
                  ) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Name of the promotor / Key Person (Proprietor/ Partner/
                        Directors)
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.promoter_key_person || dsa?.contact_person}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Office Contact Number
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.office_contact_number || dsa?.mobile || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Office Mail ID
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.office_email || dsa?.email || "—"}
                    </td>
                  </tr>
                  {hasVal(basicInfo.date_of_establishment || dsa?.dob) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Date of Establishment
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.date_of_establishment || dsa?.dob}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      PAN No.
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 font-mono text-slate-900">
                      {basicInfo.pan || dsa?.pan || "—"}
                    </td>
                  </tr>
                  {hasVal(basicInfo.business_license_type) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Business License Type
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.business_license_type}
                      </td>
                    </tr>
                  )}
                  {hasVal(basicInfo.business_license_number) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Business License No.
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 font-mono text-slate-900">
                        {basicInfo.business_license_number}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Branches to Assign
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.branches_to_assign || dsaBranchName}
                    </td>
                  </tr>
                  {hasVal(basicInfo.expected_monthly_business_commitment) &&
                    String(
                      basicInfo.expected_monthly_business_commitment,
                    ).trim() !== "0" && (
                      <tr>
                        <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                          Expected Monthly Business Commitment
                        </td>
                        <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                          {basicInfo.expected_monthly_business_commitment}
                        </td>
                      </tr>
                    )}
                </>
              ) : (
                <>
                  <tr>
                    <td className="w-1/2 border border-slate-900 px-3 py-1.5 text-slate-800">
                      Name of DSA
                    </td>
                    <td className="w-1/2 border border-slate-900 px-3 py-1.5 font-medium text-slate-900">
                      {basicInfo.applicant_name ||
                        basicInfo.name_of_dsa ||
                        dsa?.name ||
                        "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Constitution
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.constitution || "—"}
                    </td>
                  </tr>
                  {hasVal(basicInfo.date_of_birth || dsa?.dob) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Date of Birth
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.date_of_birth || dsa?.dob}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Residence Address
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.residence_address || dsa?.address || "—"}
                    </td>
                  </tr>
                  {hasVal(
                    basicInfo.business_office_address ||
                      basicInfo.residence_address ||
                      dsa?.address,
                  ) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Business / Office Address (if any)
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.business_office_address ||
                          basicInfo.residence_address ||
                          dsa?.address}
                      </td>
                    </tr>
                  )}
                  {hasVal(basicInfo.ownership) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Ownership
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.ownership}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Contact Number
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.contact_number || dsa?.mobile || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Mail ID
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.email || dsa?.email || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      PAN No.
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 font-mono text-slate-900">
                      {basicInfo.pan || dsa?.pan || "—"}
                    </td>
                  </tr>
                  {hasVal(
                    basicInfo.aadhaar || dsa?.aadhaar_no || dsa?.aadhaar,
                  ) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Aadhar No.
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 font-mono text-slate-900">
                        {basicInfo.aadhaar || dsa?.aadhaar_no || dsa?.aadhaar}
                      </td>
                    </tr>
                  )}
                  {hasVal(basicInfo.business_license_type) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Business License Type
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {basicInfo.business_license_type}
                      </td>
                    </tr>
                  )}
                  {hasVal(basicInfo.business_license_number) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Business License No.
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 font-mono text-slate-900">
                        {basicInfo.business_license_number}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                      Regions to Assign
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      {basicInfo.regions_to_assign ||
                        basicInfo.branches_to_assign ||
                        dsaBranchName}
                    </td>
                  </tr>
                  {hasVal(basicInfo.expected_monthly_business_commitment) &&
                    String(
                      basicInfo.expected_monthly_business_commitment,
                    ).trim() !== "0" && (
                      <tr>
                        <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                          Expected Monthly Business Commitment (INR)
                        </td>
                        <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                          {basicInfo.expected_monthly_business_commitment}
                        </td>
                      </tr>
                    )}
                </>
              )}

              {/* Financial Due Diligence */}
              <tr className="bg-slate-100 font-bold">
                <td
                  colSpan={2}
                  className="border border-slate-900 px-3 py-2 text-slate-900"
                >
                  Financial Due Diligence
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  Income Tax Returns Submitted
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {finDd.itr_submitted ||
                    finDd.income_tax_returns_submitted ||
                    "No"}
                </td>
              </tr>
              {hasVal(
                finDd.income_details_fy ||
                  finDd.last_financial_year ||
                  dsa?.last_financial_year,
              ) && (
                <tr>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                    Income Details for F.Y.
                  </td>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-900">{`F. Y. ${finDd.income_details_fy || finDd.last_financial_year || dsa?.last_financial_year}`}</td>
                </tr>
              )}
              {hasVal(finDd.net_sales_revenue || dsa?.last_fy_net_sales) && (
                <tr>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                    Net Sales / Revenue as per latest F.Y.
                  </td>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                    {(() => {
                      const raw =
                        finDd.net_sales_revenue || dsa?.last_fy_net_sales || "";
                      const clean = String(raw)
                        .replace(/[₹â‚¹]/g, "")
                        .replace(/^Rs\.?\s*/i, "")
                        .trim();
                      const num = Number(clean.replace(/,/g, ""));
                      return !isNaN(num) && clean !== ""
                        ? `Rs. ${num.toLocaleString("en-IN")}`
                        : `Rs. ${clean}`;
                    })()}
                  </td>
                </tr>
              )}
              {hasVal(
                finDd.net_profit_after_tax || dsa?.last_fy_net_profit_after_tax,
              ) && (
                <tr>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                    Net profit after Tax as per latest F.Y.
                  </td>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                    {(() => {
                      const raw =
                        finDd.net_profit_after_tax ||
                        dsa?.last_fy_net_profit_after_tax ||
                        "";
                      const clean = String(raw)
                        .replace(/[₹â‚¹]/g, "")
                        .replace(/^Rs\.?\s*/i, "")
                        .trim();
                      const num = Number(clean.replace(/,/g, ""));
                      return !isNaN(num) && clean !== ""
                        ? `Rs. ${num.toLocaleString("en-IN")}`
                        : `Rs. ${clean}`;
                    })()}
                  </td>
                </tr>
              )}
              {hasVal(finDd.net_worth || (dsa as any)?.net_worth) && (
                <tr>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                    Net Worth (as per financials)
                  </td>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                    {(() => {
                      const raw =
                        finDd.net_worth || (dsa as any)?.net_worth || "";
                      const clean = String(raw)
                        .replace(/[₹â‚¹]/g, "")
                        .replace(/^Rs\.?\s*/i, "")
                        .trim();
                      const num = Number(clean.replace(/,/g, ""));
                      return !isNaN(num) && clean !== ""
                        ? `Rs. ${num.toLocaleString("en-IN")}`
                        : `Rs. ${clean}`;
                    })()}
                  </td>
                </tr>
              )}
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  CIBIL Score (CV Score)
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {isEntity
                    ? finDd.cibil_cmr && finDd.cibil_cmr !== "N/A"
                      ? finDd.cibil_cmr
                      : "<Attached Cibil Report at the end of this form.>"
                    : finDd.cibil_score && finDd.cibil_score !== "N/A"
                      ? finDd.cibil_score
                      : "—"}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  Existing Banking relationship with our Bank
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {(() => {
                    const bankName = String(dsa?.bank_name || "");
                    const ifsc = String(dsa?.ifsc || "");
                    const rawRel = String(
                      finDd.existing_banking_relationship || "",
                    ).trim();
                    const isCosmos =
                      /cosmos/i.test(bankName) ||
                      /^cosb/i.test(ifsc) ||
                      /cosmos/i.test(rawRel) ||
                      (/^yes$/i.test(rawRel) &&
                        (!bankName || /cosmos/i.test(bankName)));
                    const accNum =
                      dsa?.account_number || finDd?.account_number || "";
                    if (!isCosmos) return "No";
                    return accNum ? `Yes (A/C No: ${accNum})` : "Yes";
                  })()}
                </td>
              </tr>

              {/* Details of DSA Experience with other Banks / Institutions (Entity) */}
              {isEntity &&
                (() => {
                  const banksList: any[] =
                    Array.isArray(finDd.other_banks_experience) &&
                    finDd.other_banks_experience.length > 0
                      ? finDd.other_banks_experience
                      : Array.isArray(dsa?.other_banks_experience) &&
                          dsa.other_banks_experience.length > 0
                        ? dsa.other_banks_experience
                        : finDd.bank_or_institution_name ||
                            dsa?.bank_or_institution_name
                          ? [
                              {
                                bank_or_institution_name:
                                  finDd.bank_or_institution_name ||
                                  dsa?.bank_or_institution_name,
                                empanelment_since_year:
                                  finDd.empanelment_since_year ||
                                  dsa?.empanelment_since_year,
                                empanelled_loan_products:
                                  finDd.empanelled_loan_products ||
                                  dsa?.empanelled_loan_products,
                                products_mobilized_last_3_years:
                                  finDd.products_mobilized_last_3_years ||
                                  dsa?.products_mobilized_last_3_years,
                                avg_ticket_size_lakhs:
                                  finDd.avg_ticket_size_lakhs ||
                                  dsa?.avg_ticket_size_lakhs,
                                commission_rate_percent:
                                  finDd.commission_rate_percent ||
                                  dsa?.commission_rate_percent,
                                avg_disbursed_proposals_per_month:
                                  finDd.avg_disbursed_proposals_per_month ||
                                  dsa?.avg_disbursed_proposals_per_month,
                              },
                            ]
                          : [];

                  if (banksList.length === 0) return null;

                  return (
                    <>
                      <tr className="bg-slate-100 font-bold">
                        <td
                          colSpan={2}
                          className="border border-slate-900 px-3 py-2 text-slate-900"
                        >
                          Details of DSA Experience with other Banks /
                          Institutions
                        </td>
                      </tr>
                      {banksList.map((bExp, bIdx) => (
                        <React.Fragment key={bIdx}>
                          {banksList.length > 1 && (
                            <tr className="bg-slate-50 font-semibold">
                              <td
                                colSpan={2}
                                className="border border-slate-900 px-3 py-1.5 text-xs text-blue-900"
                              >
                                Bank / Institution {bIdx + 1}:{" "}
                                {bExp.bank_or_institution_name || "—"}
                              </td>
                            </tr>
                          )}
                          <tr>
                            <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                              Name of the Bank / Financial Institution / Others
                            </td>
                            <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                              {bExp.bank_or_institution_name || "—"}
                            </td>
                          </tr>
                          {hasVal(bExp.empanelment_since_year) && (
                            <tr>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                                Empanelment since (Year)
                              </td>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                                {bExp.empanelment_since_year}
                              </td>
                            </tr>
                          )}
                          {hasVal(bExp.empanelled_loan_products) && (
                            <tr>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                                Empanelment for which Loan Products
                              </td>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                                {bExp.empanelled_loan_products}
                              </td>
                            </tr>
                          )}
                          {hasVal(bExp.products_mobilized_last_3_years) && (
                            <tr>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                                Type of Products mobilized during last 3 years
                              </td>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                                {bExp.products_mobilized_last_3_years}
                              </td>
                            </tr>
                          )}
                          {hasVal(bExp.avg_ticket_size_lakhs) && (
                            <tr>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                                Average ticket size (Rs.)
                              </td>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                                {(() => {
                                  const clean = String(
                                    bExp.avg_ticket_size_lakhs,
                                  )
                                    .replace(/[₹â‚¹]/g, "")
                                    .replace(/^Rs\.?\s*/i, "")
                                    .replace(/lakh/i, "")
                                    .trim();
                                  const num = Number(clean.replace(/,/g, ""));
                                  return !isNaN(num) && clean !== ""
                                    ? `Rs. ${num.toLocaleString("en-IN")}`
                                    : `Rs. ${clean}`;
                                })()}
                              </td>
                            </tr>
                          )}
                          {hasVal(bExp.commission_rate_percent) && (
                            <tr>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                                Commission rate (%)
                              </td>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-900">{`${bExp.commission_rate_percent}%`}</td>
                            </tr>
                          )}
                          {hasVal(bExp.avg_disbursed_proposals_per_month) && (
                            <tr>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                                Average No. of proposals disbursed per month
                                (Nos.)
                              </td>
                              <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                                {bExp.avg_disbursed_proposals_per_month}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </>
                  );
                })()}

              {/* Background and Reputational Verification */}
              <tr className="bg-slate-100 font-bold">
                <td
                  colSpan={2}
                  className="border border-slate-900 px-3 py-2 text-slate-900"
                >
                  Background and Reputational Verification
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  KYC Documents verified
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900 leading-relaxed">
                  PAN
                  <br />
                  {hasGst && (
                    <>
                      GST
                      <br />
                    </>
                  )}
                  {hasUdyam && (
                    <>
                      Udyam
                      <br />
                    </>
                  )}
                  {hasShopAct && (
                    <>
                      Shop Act
                      <br />
                    </>
                  )}
                  {!isEntity && hasAadhaar && (
                    <>
                      Aadhaar
                      <br />
                    </>
                  )}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  Business premises verification
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {bgRep.business_premises_verification || "Yes"}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  {isEntity
                    ? "IBA Caution List / Negative List Checked (Through Compass Site)"
                    : "IBA Caution List / Negative List Checked (Through Compass Site) and Matching %"}
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {bgRep.iba_caution_negative_list &&
                  String(bgRep.iba_caution_negative_list)
                    .toUpperCase()
                    .includes("CLEAR")
                    ? isEntity
                      ? "No"
                      : "No (0% Matching)"
                    : bgRep.compass_matching_percentage || "No"}
                </td>
              </tr>

              {/* Operational Capability Assessment */}
              {hasOpCap && (
                <>
                  <tr className="bg-slate-100 font-bold">
                    <td
                      colSpan={2}
                      className="border border-slate-900 px-3 py-2 text-slate-900"
                    >
                      Operational Capability Assessment
                    </td>
                  </tr>
                  {hasVal(staffStrength) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Staff Strength
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {staffStrength}
                      </td>
                    </tr>
                  )}
                  {hasVal(infraAdequacy) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Infrastructure adequacy
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {infraAdequacy}
                      </td>
                    </tr>
                  )}
                </>
              )}

              {/* Compliance and Documentation */}
              <tr className="bg-slate-100 font-bold">
                <td
                  colSpan={2}
                  className="border border-slate-900 px-3 py-2 text-slate-900"
                >
                  Compliance and Documentation
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  Application form submitted
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {compDoc.application_form_submitted || "Yes"}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  All KYC documents submitted
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {compDoc.all_kyc_documents_submitted || "Yes"}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                  PAN / GST / Registration certificates verified
                </td>
                <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                  {compDoc.statutory_certificates_verified ||
                    (hasGst ? "Yes" : "Yes (PAN, Udyam / Shop Act verified)")}
                </td>
              </tr>

              {/* Office Visit Report */}
              {hasOfficeVisit && (
                <>
                  <tr className="bg-slate-100 font-bold">
                    <td
                      colSpan={2}
                      className="border border-slate-900 px-3 py-2 text-slate-900"
                    >
                      Office Visit Report
                    </td>
                  </tr>
                  {hasVal(visitDate) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Date of Visit
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {visitDate}
                      </td>
                    </tr>
                  )}
                  {hasVal(visitedBy) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Visited by AGM / Subregion Head
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {visitedBy}
                      </td>
                    </tr>
                  )}
                  {hasVal(obsInfra) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Observation on infrastructure
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {obsInfra}
                      </td>
                    </tr>
                  )}
                  {hasVal(empInteract) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Employee interaction
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {empInteract}
                      </td>
                    </tr>
                  )}
                  {hasVal(origVerif) && (
                    <tr>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-800">
                        Photo copies of documents are verified from original
                      </td>
                      <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                        {origVerif}
                      </td>
                    </tr>
                  )}
                </>
              )}

              {/* Deviation Details */}
              <tr className="bg-slate-100 font-bold">
                <td
                  colSpan={2}
                  className="border border-slate-900 px-3 py-2 text-slate-900"
                >
                  Deviation Details
                </td>
              </tr>
              {deviationRules.length > 0 ? (
                deviationRules.map((dev: any, idx: number) => (
                  <tr key={idx}>
                    <td className="border border-slate-900 px-3 py-1.5 font-medium text-slate-900">
                      {dev.parameter || dev.rule_name || "Deviation"}
                    </td>
                    <td className="border border-slate-900 px-3 py-1.5 text-slate-900">
                      <div>
                        {dev.deviation_trigger ||
                          dev.remarks ||
                          "Deviation Flagged"}{" "}
                        (
                        <span className="font-bold text-amber-700">
                          {dev.decision || "DEVIATION"}
                        </span>
                        )
                      </div>
                      <div className="mt-2 pt-1.5 space-y-1 text-xs">
                        {DEVIATION_AUTHORITY_ROLES.map(
                          ({ level: lvl, role_name }) => {
                            const remMatch = Array.isArray(dev.remarks_by_level)
                              ? dev.remarks_by_level.find(
                                  (r: any) => Number(r.level) === lvl,
                                )
                              : lvl === 2 && dev.remark
                                ? {
                                    remark: dev.remark,
                                    user_name:
                                      "Checker / Verification Authority",
                                    date: "",
                                  }
                                : null;

                            return (
                              <div key={lvl} className="leading-relaxed">
                                <strong>
                                  L{lvl} ({role_name}) Remark:
                                </strong>{" "}
                                {remMatch?.remark ? (
                                  <span>
                                    {remMatch.remark}
                                    {(remMatch.user_name || remMatch.date) && (
                                      <span className="text-slate-500 text-[11px] ml-1.5">
                                        ({remMatch.user_name || "Authority"}
                                        {remMatch.date
                                          ? ` · ${remMatch.date}`
                                          : ""}
                                        )
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 italic text-[11px]">
                                    Pending submission
                                  </span>
                                )}
                              </div>
                            );
                          },
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-600">
                    Status
                  </td>
                  <td className="border border-slate-900 px-3 py-1.5 text-slate-600">
                    Nil (No policy deviations recorded)
                  </td>
                </tr>
              )}

              {/* Authority Remarks */}
              <tr>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top">
                  <div className="font-bold">Maker Remarks</div>
                  <div className="text-xs text-slate-700 mt-1">
                    <strong>Name:</strong> {makerName}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Designation:</strong> {makerDesignation}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Date:</strong> {makerDate}
                  </div>
                </td>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-all">
                  {makerRemarksText}
                </td>
              </tr>

              <tr>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top">
                  <div className="font-bold">Checker Remarks</div>
                  <div className="text-xs text-slate-700 mt-1">
                    <strong>Name:</strong> {checkerName}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Designation:</strong> {checkerDesignation}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Date:</strong> {checkerDate}
                  </div>
                </td>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-all">
                  {checkerObs && <div>{checkerObs}</div>}
                  {checkerRem && (
                    <div className={checkerObs ? "mt-1" : ""}>{checkerRem}</div>
                  )}
                  {checkerExRem && (
                    <div className="mt-1 text-xs text-amber-800">
                      <strong>Exception:</strong> {checkerExRem}
                    </div>
                  )}
                </td>
              </tr>

              <tr>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top">
                  <div className="font-bold">
                    1st Recommending Authority Remarks
                  </div>
                  <div className="text-xs text-slate-700 mt-1">
                    <strong>Name:</strong> {l3Name}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Designation:</strong> {l3Designation}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Date:</strong> {l3Date}
                  </div>
                </td>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-all">
                  {l3Remarks}
                </td>
              </tr>

              <tr>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top">
                  <div className="font-bold">
                    2nd Recommending Authority Remarks
                  </div>
                  <div className="text-xs text-slate-700 mt-1">
                    <strong>Name:</strong> {l4Name}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Designation:</strong> {l4Designation}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Date:</strong> {l4Date}
                  </div>
                </td>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-all">
                  {l4Remarks}
                </td>
              </tr>

              <tr>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top">
                  <div className="font-bold">
                    3rd Recommending Authority Remarks
                  </div>
                  <div className="text-xs text-slate-700 mt-1">
                    <strong>Name:</strong> {l5Name}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Designation:</strong> {l5Designation}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Date:</strong> {l5Date}
                  </div>
                </td>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-all">
                  {l5Remarks}
                </td>
              </tr>

              <tr>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top">
                  <div className="font-bold">
                    4th Recommending Authority Remarks
                  </div>
                  <div className="text-xs text-slate-700 mt-1">
                    <strong>Name:</strong> {l6Name}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Designation:</strong> {l6Designation}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Date:</strong> {l6Date}
                  </div>
                </td>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-all">
                  {l6Remarks}
                </td>
              </tr>

              <tr>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top">
                  <div className="font-bold">Approving Authority Remarks</div>
                  <div className="text-xs text-slate-700 mt-1">
                    <strong>Name:</strong> {l7Name}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Designation:</strong> {l7Designation}
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Date:</strong> {l7Date}
                  </div>
                  <div className="mt-3 font-bold text-slate-900">
                    DSA Code Allotted:
                  </div>
                </td>
                <td className="border border-slate-900 px-3 py-2 text-slate-900 align-top whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-all">
                  <div>{l7Remarks}</div>
                  <div className="mt-3">
                    {canShowOfficialCode ? (
                      <span className="font-bold text-emerald-800 text-sm font-mono">
                        {String(rawOfficialCode)}
                      </span>
                    ) : (
                      <span className="italic text-slate-500 text-xs">
                        Pending Final Approval (Level 7) &amp; Active Onboarding
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Bottom Sanction Console */}
        {showSanctionActions && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-4 space-y-3 pt-4 border-t-2">
            {isAlreadyApproved ? (
              <div className="p-3 rounded-lg bg-emerald-100/80 border border-emerald-300 text-emerald-950 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>
                  Application has received final institutional sanction and is
                  fully approved.
                </span>
              </div>
            ) : null}

            <Field>
              <Label
                htmlFor="approvalRemarks"
                className="text-xs font-bold text-emerald-950 flex items-center justify-between"
              >
                <span>
                  HO Credit Head Sanction Remarks{" "}
                  <span className="text-rose-500">*</span>
                </span>
                <span className="text-[10px] text-slate-500 font-normal">
                  Recorded permanently in audit trail
                </span>
              </Label>
              <textarea
                id="approvalRemarks"
                rows={3}
                disabled={isAlreadyApproved}
                className="w-full rounded-lg border border-emerald-300 bg-white p-2.5 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                value={approvalRemarks}
                onChange={(e) => {
                  setApprovalRemarks(e.target.value);
                  setApprovalRemarksError("");
                }}
                placeholder="Enter sanction remarks..."
              />
              {approvalRemarksError && (
                <p className="text-xs font-medium text-rose-600 mt-1">
                  {approvalRemarksError}
                </p>
              )}
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-emerald-200/80">
              <div>
                {!isAlreadyApproved && (
                  <Button
                    variant="secondary"
                    type="button"
                    disabled={actionLoading || isAlreadyApproved}
                    onClick={() => {
                      setRejectingDsa(dsa);
                      setRejectionReason(approvalRemarks.trim());
                      setRejectionStep("input");
                      setRejectionError("");
                    }}
                    className="font-bold text-xs border bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-300 flex items-center gap-1.5"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject Application
                  </Button>
                )}
              </div>
              <Button
                className={cn(
                  "font-bold text-xs px-5 py-2.5 shadow-md flex items-center gap-2 transition-all",
                  isAlreadyApproved
                    ? "bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300 opacity-60 shadow-none hover:bg-slate-200"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-950/20",
                )}
                type="button"
                disabled={actionLoading || isAlreadyApproved}
                onClick={async () => {
                  if (!approvalRemarks.trim()) {
                    setApprovalRemarksError("Please provide sanction remarks.");
                    return;
                  }
                  try {
                    const updated = await updateWorkflowAction(dsa.id, {
                      action: "APPROVE",
                      remarks: approvalRemarks.trim(),
                    });
                    if (updated) {
                      // The engine already un-acquires the case on sanction.
                      toast({
                        title: "Institutional Sanction Granted (Approved)",
                        description: `Application #${dsa.dsa_code || dsa.code || dsa.id} sanctioned. DSA Code allotted and Empanelment Letter generated.`,
                        variant: "success",
                      });
                      router.push("/dashboard");
                    }
                  } catch (err: any) {
                    setApprovalRemarksError(
                      err?.message || "Failed to grant final sanction.",
                    );
                  }
                }}
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sanctioning Application...
                  </>
                ) : isAlreadyApproved ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-slate-400" />
                    Final Approval Already Granted
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Final Approval
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (dsa && !caseAccess.allowed) {
    const copy =
      caseAccess.reason === "rejected"
        ? `Application #${dsa.dsa_code || dsa.code || dsa.id} has been rejected. A rejected application is closed to every role and cannot be opened, regardless of who holds the lock. It remains visible in the All and Rejected lists for your records.`
        : caseAccess.reason === "closed"
          ? `Application #${dsa.dsa_code || dsa.code || dsa.id} has completed sanction. Post-sanction agreement work is handled by the Branch Maker and Branch Checker.`
          : `Application #${dsa.dsa_code || dsa.code || dsa.id} is currently at Level ${
              dsa.current_approval_level
            }. It is not assigned to your stage, so the full case view is unavailable. It will open automatically once it is reverted or reassigned back to you.`;

    return (
      <div className="space-y-4">
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700"
          href="/dashboard"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <EmptyState
          title={
            caseAccess.reason === "rejected"
              ? "This application has been rejected"
              : caseAccess.reason === "closed"
                ? "This application has been approved"
                : "This application is not at your stage"
          }
          description={copy}
        />
      </div>
    );
  }

  return (
    <div>
      <div data-tour="workflow-chevron-bar">
        <DsaWorkflowChevronBar
        dsa={dsa}
        workflowLevelInfo={workflowLevelInfo}
        onSelectStage={(_lvl) => {
          setTab("actions");
        }}
      />
      </div>

      <Link
        className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-700"
        href="/dashboard"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>
      <PageHeader
        action={
          <div className="flex items-center gap-2">
            {/* <TourButton
              defaultRole={isMakerUser ? "maker" : isCheckerRole ? "checker" : "approver"}
              onStartTour={(role) => {
                setTourRole(role);
                setIsTourOpen(true);
              }}
            /> */}
            {(!isMakerUser || isL2Actioned || isTourOpen) && (
              <Button
                data-tour="btn-view-deviations"
                size="sm"
                type="button"
                variant="outline"
                onClick={() => setViewingDeviationsModal(true)}
                className="h-8 text-xs font-semibold px-3 flex items-center gap-1.5 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 shadow-2xs cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                View Deviations{" "}
                {deviationRules.length > 0 ? `(${deviationRules.length})` : ""}
              </Button>
            )}
            {((!isMakerUser || hasCheckerGeneratedReport) || isTourOpen) && (
              <>
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  disabled={
                    loadingDdReportModal ||
                    loadingPreviewDocId === "dd_report" ||
                    Boolean(
                      loadingPreviewDocId &&
                      loadingPreviewDocId ===
                        (backendDocs.find(isDdReviewReportDocument) as any)?.id,
                    )
                  }
                  onClick={async () => {
                    try {
                      setLoadingDdReportModal(true);
                      const ddDoc = backendDocs.find(
                        isDdReviewReportDocument,
                      ) || {
                        document_type: "DUE_DILIGENCE_REVIEW_REPORT",
                        file_name: `dsa_dd_review_report_${dsa?.id || ""}.pdf`,
                        owner_name: dsa?.name,
                        status: "Checked",
                      };
                      await openDocPreview(ddDoc);
                    } finally {
                      setLoadingDdReportModal(false);
                    }
                  }}
                  data-tour="btn-dd-report"
                  className="h-8 text-xs font-semibold px-3 flex items-center gap-1.5 border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100 shadow-2xs"
                >
                  {loadingDdReportModal ||
                  loadingPreviewDocId === "dd_report" ||
                  Boolean(
                    loadingPreviewDocId &&
                    loadingPreviewDocId ===
                      (backendDocs.find(isDdReviewReportDocument) as any)?.id,
                  ) ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <FileCheck2 className="h-3.5 w-3.5 text-blue-600" />
                  )}
                  Due Diligence Report
                </Button>
                {/* <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={handleDownloadDeviationReport}
                  title="Download Due Diligence Report"
                  className="h-8 text-xs font-semibold px-2.5 flex items-center gap-1.5 border-slate-300 bg-white text-slate-700 hover:bg-slate-50 shadow-2xs"
                >
                  <Download className="h-3.5 w-3.5 text-blue-600" />
                  Download DD Report
                </Button> */}
              </>
            )}
            {canManageDsaLifecycle && (
              <div className="flex gap-2">
                {dsa.operational_status === "ACTIVE" && (
                  <>
                    <Button
                      onClick={() => openDeactivationModal(dsa)}
                      size="sm"
                      variant="outline"
                      className="text-amber-600 hover:text-amber-700 hover:bg-amber-50 font-bold text-xs py-1.5 px-3 h-auto"
                    >
                      Deactivate
                    </Button>
                    <Button
                      onClick={() => openBlacklistModal(dsa)}
                      size="sm"
                      variant="outline"
                      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold text-xs py-1.5 px-3 h-auto"
                    >
                      Blacklist
                    </Button>
                  </>
                )}
                {dsa.operational_status === "SUSPENDED" && (
                  <>
                    <Button
                      onClick={() => setActivatingDsa(dsa)}
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-1.5 px-3 h-auto border-none"
                    >
                      Activate
                    </Button>
                    <Button
                      onClick={() => openBlacklistModal(dsa)}
                      size="sm"
                      variant="outline"
                      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold text-xs py-1.5 px-3 h-auto"
                    >
                      Blacklist
                    </Button>
                  </>
                )}
                {dsa.operational_status === "TERMINATED" && (
                  <>
                    <Button
                      onClick={() => setUnblacklistingDsa(dsa)}
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-1.5 px-3 h-auto border-none"
                    >
                      Remove from Blacklist
                    </Button>
                    <Button
                      onClick={() => openDeactivationModal(dsa)}
                      size="sm"
                      variant="outline"
                      className="text-amber-600 hover:text-amber-700 hover:bg-amber-50 font-bold text-xs py-1.5 px-3 h-auto"
                    >
                      Deactivate
                    </Button>
                  </>
                )}
              </div>
            )}
            {canDeleteDsa ? (
              <Button
                onClick={() => setDeletingDsa(dsa)}
                size="sm"
                type="button"
                variant="danger"
                className="font-bold text-xs py-1.5 px-3 h-auto"
              >
                Delete Permanently
              </Button>
            ) : null}
          </div>
        }
        title={
          String(
            dsa.dsa_type ||
              (dsa as any).entity_type ||
              (dsa as any).business_type ||
              "",
          ).toUpperCase() === "ENTITY"
            ? (dsa as any).entity_name ||
              (dsa as any).company_name ||
              (dsa.name !== dsa.applicant_title ? dsa.name : "") ||
              dsa.contact_person ||
              dsa.code ||
              "DSA Partner"
            : dsa.name || dsa.contact_person || dsa.code || "DSA Partner"
        }
      />

      {canViewDsaLifecycleReason && dsa.status_reason ? (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">
                {dsa.status_reason_action ?? dsa.onboarding_status} reason
                recorded
              </p>
              <p className="mt-1 text-xs text-amber-800">
                {dsa.status_reason_by
                  ? `By ${dsa.status_reason_by}`
                  : "Recorded by internal user"}
                {dsa.status_reason_at
                  ? ` - ${formatDate(dsa.status_reason_at)}`
                  : ""}
              </p>
            </div>
            <StatusBadge status={getDsaDisplayStatus(dsa)} />
          </div>
          <Button
            className="mt-3 border-amber-200 bg-white text-amber-900 hover:bg-amber-100"
            onClick={() => setViewingLifecycleReason(dsa)}
            size="sm"
            type="button"
            variant="outline"
          >
            View reason
          </Button>
        </div>
      ) : null}

      <div className="mt-6">
        <Tabs
          onChange={setTab}
          tabs={[
            {
              label: "DSA Approval",
              value: "actions",
              dot: Boolean(getWorkflowBlockReason()),
            },
            {
              label: "DSA Application Form",
              value: "overview",
              dot:
                !isMakerUser &&
                (pendingCheckerVerifications.length > 0 ||
                  !hasCheckerDdNote ||
                  !hasCheckerGeneratedReport),
            },
            {
              label: "Documents Checklist",
              value: "documents",
              dot:
                hasUnverifiedApplicantDocs ||
                missingProfileDocuments.length > 0,
            },
            ...(canViewAgreementsTab
              ? [
                  {
                    label: "Agreements",
                    value: "agreements",
                    dot: (() => {
                      const status = String(
                        dsa?.agreement_status || "",
                      ).toUpperCase();
                      const isPendingMakerCheckerAction =
                        status === "GENERATED" ||
                        status === "SIGNED_UPLOAD_PENDING";
                      return isPendingMakerCheckerAction;
                    })(),
                  },
                ]
              : []),
            { label: "Audit Trails", value: "case-activity" },
          ]}
          value={tab}
        />
      </div>

      <Card className="mt-4">
        <CardContent>
          {tab === "overview" ? (
            <div className="space-y-6">
              {/* Sub-Category Toggle Navigation for DSA Application Form */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  data-tour="checker-applicant-subtab"
                  type="button"
                  onClick={() => setAppFormSubTab("applicant")}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all",
                    appFormSubTab === "applicant"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/80",
                  )}
                >
                  <UserCheck
                    className={cn(
                      "h-3.5 w-3.5",
                      appFormSubTab === "applicant"
                        ? "text-white"
                        : "text-slate-400",
                    )}
                  />
                  <span>Applicant Details</span>
                </button>

                <button
                  data-tour="checker-kyc-subtab"
                  type="button"
                  onClick={() => setAppFormSubTab("kyc")}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all",
                    appFormSubTab === "kyc"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/80",
                  )}
                >
                  <ShieldCheck
                    className={cn(
                      "h-3.5 w-3.5",
                      appFormSubTab === "kyc" ? "text-white" : "text-slate-400",
                    )}
                  />
                  <span>KYC</span>
                  {!isMakerUser && pendingCheckerVerifications.length > 0 ? (
                    <span
                      className="relative flex h-1.5 w-1.5 shrink-0"
                      title="Pending statutory verifications"
                    >
                      <span
                        className={cn(
                          "animate-ping absolute inline-flex h-full w-full rounded-full opacity-60",
                          appFormSubTab === "kyc" ? "bg-white" : "bg-sky-400",
                        )}
                      />
                      <span
                        className={cn(
                          "relative inline-flex rounded-full h-1.5 w-1.5",
                          appFormSubTab === "kyc" ? "bg-white" : "bg-[#0095da]",
                        )}
                      />
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "inline-flex items-center justify-center px-1.5 py-0.2 rounded-full text-[10px] font-bold min-w-4 text-center",
                      appFormSubTab === "kyc"
                        ? "bg-white/25 text-white"
                        : "bg-slate-200/80 text-slate-600",
                    )}
                  >
                    {totalRequiredKycCount}
                  </span>
                </button>

                {(!isMakerUser || hasCheckerGeneratedReport) && (
                  <button
                    data-tour="checker-ddl-subtab"
                    type="button"
                    onClick={() => {
                      setAppFormSubTab("ddl");
                      refreshDdReviewReport();
                    }}
                    className={cn(
                      "flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all",
                      appFormSubTab === "ddl"
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900 hover:bg-white/80",
                    )}
                  >
                    <ClipboardList
                      className={cn(
                        "h-3.5 w-3.5",
                        appFormSubTab === "ddl"
                          ? "text-white"
                          : "text-slate-400",
                      )}
                    />
                    <span>Due Diligence Report</span>
                    {!isMakerUser &&
                    (!hasCheckerDdNote || !hasCheckerGeneratedReport) ? (
                      <span
                        className="relative flex h-1.5 w-1.5 shrink-0"
                        title="Due diligence note or report pending"
                      >
                        <span
                          className={cn(
                            "animate-ping absolute inline-flex h-full w-full rounded-full opacity-60",
                            appFormSubTab === "ddl" ? "bg-white" : "bg-sky-400",
                          )}
                        />
                        <span
                          className={cn(
                            "relative inline-flex rounded-full h-1.5 w-1.5",
                            appFormSubTab === "ddl"
                              ? "bg-white"
                              : "bg-[#0095da]",
                          )}
                        />
                      </span>
                    ) : null}
                  </button>
                )}
              </div>

              {/* Sub-Tab 1: DSA Application Details */}
              {appFormSubTab === "applicant" && (
                <DsaBasicDetailsTab
                  dsa={dsa}
                  canEdit={canEditBasicDetails}
                  canEditEntityExtras={canEditEntityExtras}
                  branches={branchesList}
                  isVisitReportUploaded={isVisitReportUploaded}
                  onSaveBlock={async (blockKey, payload, supportingFiles) => {
                    const updated =
                      blockKey === "associate_concerns" || blockKey === "entity_extra_details"
                        ? await updateDsaEntityDetails(dsa.id, payload)
                        : await updateDsaProfile(dsa.id, payload);
                    if (updated) {
                      if (supportingFiles && supportingFiles.length > 0) {
                        for (const sf of supportingFiles) {
                          try {
                            await uploadDsaDocument(dsa.id, {
                              file: sf.file,
                              document_type: sf.document_type,
                              remarks: `${sf.label} updated by Maker during detail edit`,
                            });
                          } catch (err) {
                            toast({
                              title: "Document Upload Failed",
                              description: `Profile saved, but ${sf.label} upload failed. Please upload it from the Documents tab.`,
                              variant: "warning",
                            });
                          }
                        }
                      }
                      if (fetchDsaDetail) {
                        await fetchDsaDetail(dsa.id);
                      }
                      if (fetchBackendDocuments) {
                        await fetchBackendDocuments(true);
                      }
                      adminApi
                        .getDsaDocumentChecklist(dsa.id)
                        .then((res: any) => setDocChecklist(res?.data ?? res))
                        .catch(() => {});
                      return true;
                    }
                    return false;
                  }}
                  loading={actionLoading}
                />
              )}

              {/* Sub-Tab 2: Regulatory & Statutory KYC Verification */}
              {appFormSubTab === "kyc" && (
                <div data-tour="checker-kyc-6-blocks" className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-5 sm:p-6 space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                      KYC Verification
                    </h3>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={getDsaDisplayStatus(dsa)} />
                    </div>
                  </div>

                  {(() => {
                    const allVerifs: any[] = (
                      (dsa as any)?.verifications || []
                    ).filter((v: any) => {
                      if (dsa?.created_at && v.created_at) {
                        return (
                          new Date(v.created_at) >= new Date(dsa.created_at)
                        );
                      }
                      return true;
                    });
                    // allowedTypes narrows the kyc_verifications.type match to an exact set,
                    // so a substring in another type (e.g. PAN_TO_GSTIN contains "GST")
                    // cannot satisfy the requested slot.
                    const getVerif = (
                      code: string,
                      includeKycTable = false,
                      allowedTypes?: string[],
                    ) => {
                      const matchesType = (t: string) => {
                        const upper = t.toUpperCase();
                        if (!allowedTypes)
                          return upper.includes(code.toUpperCase());
                        return allowedTypes.some(
                          (a) => upper === a.toUpperCase(),
                        );
                      };
                      const fromDsa = ((dsa as any)?.verifications || []).find(
                        (v: any) => {
                          const vc = String(
                            v.verification_code || "",
                          ).toUpperCase();
                          // dsa_verifications codes are exact registry codes (GST, UDYAM,
                          // PAN_ADVANCED_INDIVIDUAL, ...); match whole tokens only.
                          return allowedTypes
                            ? allowedTypes.some(
                                (a) =>
                                  vc === a.toUpperCase() ||
                                  vc.includes(a.toUpperCase()),
                              )
                            : vc.includes(code.toUpperCase());
                        },
                      );
                      if (fromDsa) return fromDsa;
                      if (!includeKycTable) return undefined;

                      const fromDb = kycVerificationsList.find((v: any) => {
                        const t = String(v.type || "").toUpperCase();
                        return matchesType(t);
                      });
                      if (fromDb) {
                        return {
                          executed_at: fromDb.created_at,
                          execution_status: fromDb.status,
                          provider: fromDb.provider,
                          details: fromDb.response_json,
                        };
                      }
                      return undefined;
                    };

                    // PAN reads dsa_verifications and onboarding KYC rows (differentiated for Entity vs Individual)
                    const isEntityDsa =
                      (dsa.dsa_type || "").toUpperCase() === "ENTITY" ||
                      (dsa.entity_type || "").toUpperCase() === "ENTITY" ||
                      ((dsa.business_type || "").toUpperCase() !==
                        "INDIVIDUAL" &&
                        (dsa.business_type || "").trim() !== "");
                    const panVerif = isEntityDsa
                      ? (getVerif("PAN_ENTITY", true, [
                          "PAN_ENTITY",
                          "pan-entity",
                        ]) ?? getVerif("PAN", true))
                      : (getVerif("PAN_ADVANCED_INDIVIDUAL", true, [
                          "PAN_ADVANCED_INDIVIDUAL",
                          "PAN_ADVANCE",
                          "pan-advance",
                        ]) ?? getVerif("PAN", true));
                    // Checker GST verification is strictly from dsa_verifications
                    const panToGstVerif =
                      getVerif("PAN_TO_GSTIN", false) ||
                      getVerif("pan_to_gstin", false);
                    const gstBasicVerif =
                      getVerif("GST_BASIC_DETAILS", false) ||
                      getVerif("GST_BASIC", false);
                    const gstVerif =
                      gstBasicVerif ??
                      getVerif("GST", false, ["GST_BASIC"]) ??
                      getVerif("GSTIN", false, ["GST_BASIC"]);
                    const bankVerif =
                      getVerif("BANK", false) || getVerif("BAV", false);
                    const udyamVerif = getVerif("UDYAM", false);
                    const cibilVerif = getVerif("CIBIL", false);
                    const amlVerif = getVerif("AML", false);

                    const GSTIN_REGEX =
                      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Zz][0-9A-Z]{1}$/;
                    const extractAllGstins = (obj: any): string[] => {
                      const gsts = new Set<string>();
                      if (!obj) return [];
                      const traverse = (item: any) => {
                        if (!item) return;
                        if (typeof item === "string") {
                          const trimmed = item.trim().toUpperCase();
                          if (GSTIN_REGEX.test(trimmed)) {
                            gsts.add(trimmed);
                          } else {
                            const matches = trimmed.match(
                              /\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Zz][0-9A-Z]{1}\b/g,
                            );
                            if (matches) {
                              matches.forEach((m) => gsts.add(m.toUpperCase()));
                            }
                          }
                          return;
                        }
                        if (Array.isArray(item)) {
                          item.forEach(traverse);
                          return;
                        }
                        if (typeof item === "object") {
                          for (const [k, v] of Object.entries(item)) {
                            const kLower = k.toLowerCase();
                            if (
                              kLower.includes("gstin") ||
                              kLower === "gst" ||
                              kLower === "gst_number" ||
                              kLower === "gstins" ||
                              kLower === "records" ||
                              kLower === "data" ||
                              kLower === "normalized_data" ||
                              kLower === "response_payload" ||
                              kLower === "raw_response"
                            ) {
                              traverse(v);
                            }
                          }
                        }
                      };
                      traverse(obj);
                      return Array.from(gsts);
                    };

                    const parseExplicitGst = (val: any): string[] => {
                      if (!val) return [];
                      return String(val)
                        .split(/[,;\s]+/)
                        .map((s) => s.trim().toUpperCase())
                        .filter((s) => GSTIN_REGEX.test(s));
                    };

                    const allDiscoveredGsts: string[] = Array.from(
                      new Set([
                        ...parseExplicitGst(dsa.gst),
                        ...parseExplicitGst(dsa.gstin),
                        ...parseExplicitGst(dsa.gst_number),
                        ...extractAllGstins(gstVerif),
                        ...extractAllGstins(panToGstVerif),
                        ...extractAllGstins(gstBasicVerif),
                        ...extractAllGstins(discoveredGstins),
                      ]),
                    ).filter(Boolean);

                    const fetchedGstinSet = new Set<string>(
                      fetchedGstins.map((g) => g.trim().toUpperCase()),
                    );
                    const allVers = (dsa as any)?.verifications || [];
                    allVers.forEach((v: any) => {
                      const code = String(
                        v.verification_code || "",
                      ).toUpperCase();
                      if (
                        code === "GST_BASIC_DETAILS" ||
                        code === "GST_BASIC"
                      ) {
                        const g =
                          v.normalized_data?.gstin ||
                          v.response_payload?.data?.gstinDetailedInformartion
                            ?.gstin ||
                          v.response_payload?.data?.gstin ||
                          v.request_payload?.gstin;
                        if (
                          g &&
                          GSTIN_REGEX.test(String(g).trim().toUpperCase())
                        ) {
                          fetchedGstinSet.add(String(g).trim().toUpperCase());
                        }
                      }
                    });

                    const resolvedGstNumber: string | null =
                      allDiscoveredGsts.length > 0
                        ? allDiscoveredGsts[0]
                        : null;

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* PAN Card Verification */}
                        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              PAN Verification
                            </span>
                            <StatusBadge
                              status={
                                isPanFailed
                                  ? "Failed"
                                  : isPanChecked
                                    ? "Verified"
                                    : "Pending"
                              }
                            />
                          </div>
                          <div>
                            <p className="text-lg font-mono font-bold text-slate-900">
                              {dsa.pan || "N/A"}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Holder: {dsa.contact_person || dsa.name}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                            <span className="text-[11px] text-slate-500">
                              {panVerif?.executed_at
                                ? `${isPanFailed ? "Failed" : "Checked"} on ${formatDate(panVerif.executed_at)} via ${panVerif.provider === "scoreme" ? "ScoreMe" : "NSDL"}`
                                : isPanFailed
                                  ? "Verification Failed · Please Retry"
                                  : isPanChecked
                                    ? isCheckerRole
                                      ? "Checked via NSDL / Income Tax Dept"
                                      : "Verified via NSDL / Income Tax Dept"
                                    : "NSDL / Income Tax Dept"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {canViewPanKycData &&
                                Boolean(dsa.pan || isPanChecked) &&
                                !isPanFailed && (
                                  <Button
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                      setViewKycDataCachedVerif(panVerif);
                                      setViewKycDataModalType("pan");
                                    }}
                                    className="text-xs px-2.5 py-1 h-auto font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50 border-slate-300 flex items-center gap-1 shadow-2xs"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    View Data
                                  </Button>
                                )}
                              {canVerifyPanKyc && !isPanChecked && (
                                <Button
                                  size="sm"
                                  type="button"
                                  disabled={verifyingKyc.pan}
                                  onClick={() => handleVerifyKyc("pan", "PAN")}
                                  className="text-xs px-3 py-1 h-auto font-semibold flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                  {verifyingKyc.pan ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                      Checking...
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="h-3 w-3" />
                                      Check PAN
                                    </>
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* GSTIN Verification */}
                        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              GSTIN Verification
                            </span>
                            <StatusBadge
                              status={
                                !resolvedGstNumber
                                  ? "Not Applicable"
                                  : isGstFailed
                                    ? "Failed"
                                    : isGstChecked
                                      ? "Verified"
                                      : dsa?.gst_applicable
                                        ? "Pending"
                                        : "Not Applicable"
                              }
                            />
                          </div>
                          <div>
                            {resolvedGstNumber ? (
                              <div>
                                <p className="text-lg font-mono font-bold text-slate-900">
                                  {resolvedGstNumber}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {isGstFailed
                                    ? "Verification Failed · Please Retry"
                                    : isGstChecked
                                      ? "Taxpayer Status: Regular · Active"
                                      : dsa.gst_applicable
                                        ? "GST Applicable (Certificate on File)"
                                        : "Taxpayer Status: Pending Verification"}
                                </p>
                              </div>
                            ) : (
                              <div>
                                <p className="text-base font-semibold text-slate-800">
                                  No GST available for this applicant
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {dsa.gst_applicable
                                    ? "No GSTIN found linked to this PAN on GSTN"
                                    : "Not registered for GST · Exempt turnover"}
                                </p>
                              </div>
                            )}
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500">
                              {resolvedGstNumber
                                ? gstVerif?.executed_at
                                  ? `${isGstFailed ? "Failed" : "Checked"} on ${formatDate(gstVerif.executed_at)} via GSTN`
                                  : isGstFailed
                                    ? "Verification Failed · Please Retry"
                                    : isGstChecked
                                      ? "GSTN Master Database"
                                      : dsa.gst
                                        ? "GSTN Master Database"
                                        : isMakerUser
                                          ? "Pending Checker Verification"
                                          : "ScoreMe GST Basic Details"
                                : "GSTN Master Database · No Record Found"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {canViewGstKycData &&
                                Boolean(resolvedGstNumber) &&
                                !isGstFailed && (
                                  <Button
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                      const activeGstVerif =
                                        gstBasicVerif ??
                                        gstVerif ??
                                        panToGstVerif;
                                      setViewKycDataCachedVerif(activeGstVerif);
                                      setViewKycDataModalType("gst");
                                    }}
                                    className="text-xs px-2.5 py-1 h-auto font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50 border-slate-300 flex items-center gap-1 shadow-2xs"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    View Data
                                  </Button>
                                )}
                              {canCheckerVerifyKyc &&
                                !isGstChecked &&
                                Boolean(
                                  resolvedGstNumber || dsa.gst_applicable,
                                ) && (
                                  <Button
                                    size="sm"
                                    type="button"
                                    disabled={verifyingKyc.gst}
                                    onClick={() =>
                                      handleVerifyKyc("gst", "GSTIN")
                                    }
                                    className="text-xs px-3 py-1 h-auto font-semibold flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                                  >
                                    {verifyingKyc.gst ? (
                                      <>
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                        Checking...
                                      </>
                                    ) : (
                                      <>
                                        <ShieldCheck className="h-3 w-3" />
                                        Check GSTIN
                                      </>
                                    )}
                                  </Button>
                                )}
                            </div>
                          </div>
                        </div>

                        {/* Bank Account Verification (BAV) */}
                        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              Bank Account (BAV)
                            </span>
                            <StatusBadge
                              status={
                                isBankFailed
                                  ? "Failed"
                                  : isBankChecked
                                    ? "Verified"
                                    : "Pending"
                              }
                            />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {dsa.bank_name || ""}
                            </p>
                            <p className="text-xs font-mono text-slate-600 mt-0.5">
                              {dsa.account_number
                                ? `A/C: ${dsa.account_number}`
                                : ""}
                              {dsa.account_number && dsa.ifsc ? " · " : ""}
                              {dsa.ifsc ? `IFSC: ${dsa.ifsc}` : ""}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500">
                              {bankVerif?.executed_at
                                ? `${isBankFailed ? "Failed" : "Checked"} on ${formatDate(bankVerif.executed_at)} via BAV`
                                : isBankFailed
                                  ? "Verification Failed · Please Retry"
                                  : isBankChecked
                                    ? isCheckerRole
                                      ? "Bank Account Checked (BAV)"
                                      : "Bank Account Verification (BAV)"
                                    : isMakerUser
                                      ? "Pending Checker Verification"
                                      : "Bank Account Verification (BAV)"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {canViewBankKycData && !isBankFailed && (
                                <Button
                                  size="sm"
                                  type="button"
                                  variant="outline"
                                  onClick={() => {
                                    setViewKycDataCachedVerif(bankVerif);
                                    setViewKycDataModalType("bank");
                                  }}
                                  className="text-xs px-2.5 py-1 h-auto font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50 border-slate-300 flex items-center gap-1 shadow-2xs"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View Data
                                </Button>
                              )}
                              {canCheckerVerifyKyc && !isBankChecked && (
                                <Button
                                  size="sm"
                                  type="button"
                                  disabled={verifyingKyc.bank}
                                  onClick={() =>
                                    handleVerifyKyc(
                                      "bank",
                                      "Bank Account (BAV)",
                                      "pennydrop",
                                    )
                                  }
                                  className="text-xs px-3 py-1 h-auto font-semibold flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                  {verifyingKyc.bank ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                      Checking...
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="h-3 w-3" />
                                      Check Bank
                                    </>
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Udyam / Shop Act Registration */}
                        {(() => {
                          const resolvedUdyamNo =
                            (dsa as any)?.udyam_no ||
                            (dsa as any)?.udyam_registration_no ||
                            (dsa.business_license_no &&
                            /UDYAM-[A-Z]{2}-\d{2}-\d{7}/i.test(
                              dsa.business_license_no,
                            )
                              ? dsa.business_license_no
                              : null);
                          const hasUdyam = Boolean(resolvedUdyamNo);

                          const resolvedShopActNo =
                            (dsa as any)?.shop_act_no ||
                            (!hasUdyam &&
                            dsa.business_license_no &&
                            !/UDYAM-[A-Z]{2}-\d{2}-\d{7}/i.test(
                              dsa.business_license_no,
                            )
                              ? dsa.business_license_no
                              : null);
                          const hasShopAct = Boolean(resolvedShopActNo);

                          if (hasUdyam) {
                            return (
                              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Udyam Registration
                                  </span>
                                  <StatusBadge
                                    status={
                                      isUdyamFailed
                                        ? "Failed"
                                        : isUdyamChecked
                                          ? "Verified"
                                          : "Pending"
                                    }
                                  />
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-slate-900 font-mono">
                                    {resolvedUdyamNo}
                                  </p>
                                  {(dsa.constitution || dsa.business_type) && (
                                    <p className="text-xs text-slate-600 mt-0.5">
                                      Category:{" "}
                                      {dsa.constitution || dsa.business_type}
                                    </p>
                                  )}
                                </div>
                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                  <span className="text-[11px] text-slate-500">
                                    {udyamVerif?.executed_at
                                      ? `${isUdyamFailed ? "Failed" : "Checked"} on ${formatDate(udyamVerif.executed_at)} via MSME Portal`
                                      : isUdyamFailed
                                        ? "Verification Failed · Please Retry"
                                        : isUdyamChecked
                                          ? "Ministry of MSME Portal"
                                          : isMakerUser
                                            ? "Pending Checker Verification"
                                            : "Ministry of MSME Portal"}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {canViewUdyamKycData && !isUdyamFailed && (
                                      <Button
                                        size="sm"
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                          setViewKycDataCachedVerif(udyamVerif);
                                          setViewKycDataModalType("udyam");
                                        }}
                                        className="text-xs px-2.5 py-1 h-auto font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50 border-slate-300 flex items-center gap-1 shadow-2xs"
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                        View Data
                                      </Button>
                                    )}
                                    {canCheckerVerifyKyc && !isUdyamChecked && (
                                      <Button
                                        size="sm"
                                        type="button"
                                        disabled={verifyingKyc.udyam}
                                        onClick={() =>
                                          handleVerifyKyc(
                                            "udyam",
                                            "Udyam Registration",
                                          )
                                        }
                                        className="text-xs px-3 py-1 h-auto font-semibold flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                                      >
                                        {verifyingKyc.udyam ? (
                                          <>
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                            Checking...
                                          </>
                                        ) : (
                                          <>
                                            <ShieldCheck className="h-3 w-3" />
                                            Check Udyam
                                          </>
                                        )}
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          if (hasShopAct) {
                            return (
                              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Shop Act License
                                  </span>
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                    Manual Verification
                                  </span>
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-slate-900 font-mono">
                                    {resolvedShopActNo}
                                  </p>
                                  <p className="text-xs text-slate-500 mt-1">
                                    No shop act verification available online
                                  </p>
                                </div>
                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                  <span className="text-[11px] text-slate-500">
                                    Document proof verified manually
                                  </span>
                                  <span className="text-[11px] font-medium text-slate-400 italic">
                                    No API verification
                                  </span>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                  Registered Business Proof
                                </span>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                                  Not Applicable
                                </span>
                              </div>
                              <div>
                                <p className="text-sm text-slate-400 italic">
                                  No shop act available
                                </p>
                              </div>
                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-[11px] text-slate-400">
                                  No business proof on file
                                </span>
                              </div>
                            </div>
                          );
                        })()}

                        {/* CIBIL Bureau Assessment */}
                        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              CIBIL Bureau Assessment
                            </span>
                            <StatusBadge
                              status={
                                isCibilFailed
                                  ? "Failed"
                                  : isCibilChecked
                                    ? "Verified"
                                    : "Pending"
                              }
                            />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {isCibilFailed
                                ? "Bureau Assessment Failed"
                                : isCibilChecked
                                  ? "Bureau Score Evaluated · Active"
                                  : "Pending Bureau Assessment"}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {isCibilFailed
                                ? "Applicant Credit Bureau check failed · Please retry"
                                : "Applicant Credit Bureau & Track Record"}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                            <span className="text-[11px] text-slate-500">
                              {cibilVerif?.executed_at
                                ? `${isCibilFailed ? "Failed" : "Checked"} on ${formatDate(cibilVerif.executed_at)} via TransUnion`
                                : isCibilFailed
                                  ? "Verification Failed · Please Retry"
                                  : isCibilChecked
                                    ? "TransUnion CIBIL Gateway"
                                    : isMakerUser
                                      ? "Pending Checker Verification"
                                      : "TransUnion CIBIL Gateway"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {canViewCibilKycData && !isCibilFailed && (
                                <Button
                                  size="sm"
                                  type="button"
                                  variant="outline"
                                  onClick={() => {
                                    setViewKycDataCachedVerif(cibilVerif);
                                    setViewKycDataModalType("cibil");
                                  }}
                                  className="text-xs px-2.5 py-1 h-auto font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50 border-slate-300 flex items-center gap-1 shadow-2xs"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View Data
                                </Button>
                              )}
                              {canCheckerVerifyKyc && !isCibilChecked && (
                                <Button
                                  size="sm"
                                  type="button"
                                  disabled={verifyingKyc.cibil}
                                  onClick={() =>
                                    handleVerifyKyc("cibil", "CIBIL Bureau")
                                  }
                                  className="text-xs px-3 py-1 h-auto font-semibold flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                  {verifyingKyc.cibil ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                      Checking...
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="h-3 w-3" />
                                      Check CIBIL
                                    </>
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* AML Compass Screening */}
                        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              AML / Sanctions Screening
                            </span>
                            <StatusBadge
                              status={
                                isAmlFailed
                                  ? "Failed"
                                  : isAmlChecked
                                    ? "Verified"
                                    : "Pending"
                              }
                            />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {isAmlFailed
                                ? "AML Screening Failed · Match / Error"
                                : isAmlChecked
                                  ? "Negative Database Clean · Passed"
                                  : "Pending AML Screening"}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {isAmlFailed
                                ? "Screening returned error · Please check again"
                                : "PEP, Sanctions & Negative List Screening"}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                            <span className="text-[11px] text-slate-500">
                              {amlVerif?.executed_at
                                ? `${isAmlFailed ? "Failed" : "Screened"} on ${formatDate(amlVerif.executed_at)} via Compass`
                                : isAmlFailed
                                  ? "Screening Failed · Please Retry"
                                  : isAmlChecked
                                    ? "Compass AML Gateway"
                                    : isMakerUser
                                      ? "Pending Checker Verification"
                                      : "Compass AML Gateway"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {canViewAmlKycData && !isAmlFailed && (
                                <Button
                                  size="sm"
                                  type="button"
                                  variant="outline"
                                  onClick={() => {
                                    setViewKycDataCachedVerif(amlVerif);
                                    setViewKycDataModalType("aml");
                                  }}
                                  className="text-xs px-2.5 py-1 h-auto font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50 border-slate-300 flex items-center gap-1 shadow-2xs"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View Data
                                </Button>
                              )}
                              {canCheckerVerifyKyc && !isAmlChecked && (
                                <Button
                                  size="sm"
                                  type="button"
                                  disabled={verifyingKyc.aml}
                                  onClick={() =>
                                    handleVerifyKyc("aml", "AML Screening")
                                  }
                                  className="text-xs px-3 py-1 h-auto font-semibold flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                  {verifyingKyc.aml ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                      Screening...
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="h-3 w-3" />
                                      Check AML
                                    </>
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <DsaKycDataModal
                    open={Boolean(viewKycDataModalType)}
                    onClose={() => {
                      setViewKycDataModalType(null);
                      setViewKycDataCachedVerif(null);
                    }}
                    type={viewKycDataModalType}
                    dsa={dsa}
                    cachedVerif={viewKycDataCachedVerif}
                    isMaker={isMakerUser}
                  />
                </div>
              )}

              {/* Sub-Tab 3: Due Diligence Review Report */}
              {appFormSubTab === "ddl" &&
                (!isMakerUser || hasCheckerGeneratedReport) && (
                  <div className="space-y-4">
                    {(canCheckerSubmitReport ||
                      isCheckerRole ||
                      isCheckerLevel ||
                      isMakerUser ||
                      workflowLevelInfo.currentLevel >= 2) && (
                      <div className="space-y-4">
                        {/* DD Note Modal for Checker */}
                        {isCheckerRole && !isMakerUser && (
                          <Modal
                            open={isDdNoteModalOpen}
                            onClose={() => setIsDdNoteModalOpen(false)}
                            title="Checker Due Diligence Note *"
                            width="max-w-xl"
                          >
                            <div className="space-y-4">
                              <textarea
                                rows={5}
                                className="w-full rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans leading-relaxed"
                                value={checkerDdNote}
                                onChange={(e) => setCheckerDdNote(e.target.value)}
                                placeholder="Enter your due diligence observations here..."
                                autoFocus
                              />
                              <div className="flex justify-end items-center gap-2 pt-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setIsDdNoteModalOpen(false)}
                                  className="h-8 text-xs cursor-pointer"
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={
                                    submittingCheckerReport ||
                                    (!checkerDdNote.trim() && !hasCheckerDdNote)
                                  }
                                  onClick={() => {
                                    handleSubmitCheckerDdReport();
                                    setIsDdNoteModalOpen(false);
                                  }}
                                  className="h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  {submittingCheckerReport
                                    ? "Submitting..."
                                    : "Submit Due Diligence Note"}
                                </Button>
                              </div>
                            </div>
                          </Modal>
                        )}

                        {/* Due Diligence Review Report Card */}
                        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
                          {/* Header */}
                          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-150">
                            <div className="flex items-center gap-2">
                              <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
                              <h3 className="text-sm font-bold text-slate-900">
                                Due Diligence Review Report
                              </h3>
                              <span
                                className={cn(
                                  "text-[10px] font-bold px-2 py-0.5 rounded border",
                                  hasCheckerGeneratedReport
                                    ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                    : "bg-amber-100 text-amber-800 border-amber-300",
                                )}
                              >
                                {hasCheckerGeneratedReport
                                  ? "Generated"
                                  : isCheckerRole
                                    ? "Pending Generation"
                                    : "Pending Checker"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {hasCheckerGeneratedReport && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    type="button"
                                    onClick={() => refreshDdReviewReport()}
                                    disabled={loadingDeviationReport}
                                    className="text-xs font-semibold bg-white text-slate-700 border-slate-300 hover:bg-slate-50 flex items-center gap-1.5 h-8"
                                  >
                                    <RotateCcw
                                      className={cn(
                                        "h-3.5 w-3.5 text-slate-600",
                                        loadingDeviationReport &&
                                          "animate-spin",
                                      )}
                                    />
                                    Refresh
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    type="button"
                                    onClick={handleDownloadDeviationReport}
                                    className="text-xs font-semibold bg-white text-slate-700 border-slate-300 hover:bg-slate-50 flex items-center gap-1.5 h-8"
                                  >
                                    <Download className="h-3.5 w-3.5 text-blue-600" />
                                    Download PDF
                                  </Button>
                                </>
                              )}
                              {isCheckerRole && !isMakerUser && (
                                <Button
                                  data-tour="checker-dd-note-btn"
                                  size="sm"
                                  type="button"
                                  onClick={() => {
                                    const obs =
                                      savedCheckerDdNote?.observations ||
                                      dsa?.latest_due_diligence_note
                                        ?.observations ||
                                      deviationReportData?.dd_note
                                        ?.observations ||
                                      "";
                                    if (!checkerDdNote && obs)
                                      setCheckerDdNote(obs);
                                    setIsDdNoteModalOpen(true);
                                  }}
                                  className={cn(
                                    "h-8 text-xs font-bold flex items-center gap-1.5",
                                    hasCheckerDdNote
                                      ? "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
                                      : "bg-blue-600 hover:bg-blue-700 text-white",
                                  )}
                                >
                                  <Pencil className="h-3 w-3" />
                                  DD Note{" "}
                                  <span className="text-red-500 font-bold">
                                    *
                                  </span>
                                </Button>
                              )}
                            </div>
                          </div>

                          {/* Report Content Body */}
                          {loadingDeviationReport && !deviationReportData ? (
                            <div className="flex items-center justify-center py-10">
                              <Loader2 className="h-5 w-5 animate-spin text-blue-600 mr-2" />
                              <span className="text-xs text-slate-600 font-medium">
                                Fetching due diligence report...
                              </span>
                            </div>
                          ) : !hasCheckerGeneratedReport && isMakerUser ? (
                            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-800">
                              Due Diligence report will become viewable once
                              Checker generates and submits the report.
                            </div>
                          ) : (
                            <div className="p-4 min-h-[780px] h-[780px]">
                              <DocumentViewerBody
                                previewDoc={
                                  backendDocs.find(
                                    isDdReviewReportDocument,
                                  ) || {
                                    document_type:
                                      "DUE_DILIGENCE_REVIEW_REPORT",
                                    file_name: `dsa_dd_review_report_${dsa?.id || ""}.pdf`,
                                    owner_name: dsa?.name,
                                    status: hasCheckerGeneratedReport
                                      ? "Checked"
                                      : "Uploaded",
                                  }
                                }
                                dsaId={dsa?.id}
                                isBankUser={isBankUser}
                                effectiveStatus={
                                  hasCheckerGeneratedReport
                                    ? "Checked"
                                    : "Uploaded"
                                }
                                canVerifyDoc={false}
                                showFooterClose={false}
                                showMetaToolbar={false}
                                onClose={() => {}}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
            </div>
          ) : null}
          {tab === "documents"
            ? (() => {
                const categoryConfigs: Array<{
                  id: DocumentSubTab;
                  label: string;
                  icon: any;
                }> = [
                  { id: "all", label: "All Documents", icon: ClipboardList },
                  { id: "kyc", label: "KYC Documents", icon: ShieldCheck },
                  { id: "exp", label: "Experience Certificates", icon: Award },
                  { id: "other", label: "Other Documents", icon: FileText },
                ];

                const categoryUploadedDocs = allDisplayDocs.filter(
                  (d) =>
                    (docSubTab === "all" || getDocumentCategory(d) === docSubTab) &&
                    (!isCibilReportDocument(d) || canViewCibilReport),
                );
                const categoryMissingDocs = missingProfileDocuments.filter(
                  (d) =>
                    (docSubTab === "all" || getDocumentCategory(d) === docSubTab) &&
                    !isCibilReportDocument(d),
                );
                const uploadableMissingDocs = allUploadableMissingDocs.filter(
                  (d) => docSubTab === "all" || getDocumentCategory(d) === docSubTab,
                );
                const readonlyMissingDocs = categoryMissingDocs.filter(
                  (d) =>
                    !(
                      canMakerReuploadDocs ||
                      (canUploadVisitReport && isVisitReportDocument(d))
                    ),
                );

                const allUploadedCount = allDisplayDocs.filter(
                  (d) => !isCibilReportDocument(d) || canViewCibilReport,
                ).length;
                const kycUploadedCount = allDisplayDocs.filter(
                  (d) =>
                    getDocumentCategory(d) === "kyc" &&
                    (!isCibilReportDocument(d) || canViewCibilReport),
                ).length;
                const expUploadedCount = allDisplayDocs.filter(
                  (d) => getDocumentCategory(d) === "exp",
                ).length;
                const otherUploadedCount = allDisplayDocs.filter(
                  (d) => getDocumentCategory(d) === "other",
                ).length;

                const getCatActionableMissingCount = (catId: string) => {
                  const mandatoryItems = missingProfileDocuments.filter(
                    (d) =>
                      (catId === "all"
                        ? !isCibilReportDocument(d)
                        : getDocumentCategory(d) === catId) &&
                      (canMakerReuploadDocs ||
                        (canUploadVisitReport && isVisitReportDocument(d))),
                  );
                  const mandatoryTypes = new Set(
                    mandatoryItems.map((d) =>
                      String(d.document_type || "").toLowerCase(),
                    ),
                  );
                  const extraDeleted = allUploadableMissingDocs.filter(
                    (d) =>
                      d.isDeleted &&
                      (catId === "all" || getDocumentCategory(d) === catId) &&
                      !mandatoryTypes.has(
                        String(d.document_type || "").toLowerCase(),
                      ),
                  ).length;
                  return mandatoryItems.length + extraDeleted;
                };

                const allMissingCount = getCatActionableMissingCount("all");
                const kycMissingCount = getCatActionableMissingCount("kyc");
                const expMissingCount = getCatActionableMissingCount("exp");
                const otherMissingCount = getCatActionableMissingCount("other");

                const currentCategoryLabel =
                  docSubTab === "all"
                    ? "Documents"
                    : docSubTab === "kyc"
                      ? "KYC Documents"
                      : docSubTab === "exp"
                        ? "Experience Certificates"
                        : "Other Documents";

                return (
                  <div data-tour="maker-documents-section" className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      {/* Sub-Category Toggle Navigation */}
                      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
                        {categoryConfigs.map((cat) => {
                          const isActive = docSubTab === cat.id;
                          const Icon = cat.icon;
                          const uploadedCount =
                            cat.id === "all"
                              ? allUploadedCount
                              : cat.id === "kyc"
                                ? kycUploadedCount
                                : cat.id === "exp"
                                  ? expUploadedCount
                                  : otherUploadedCount;
                          const missingCount =
                            cat.id === "all"
                              ? allMissingCount
                              : cat.id === "kyc"
                                ? kycMissingCount
                                : cat.id === "exp"
                                  ? expMissingCount
                                  : otherMissingCount;
                          const unverifiedCount = allDisplayDocs.filter(
                            (d: any) =>
                              (cat.id === "all" || getDocumentCategory(d) === cat.id) &&
                              getEffectiveDocStatus(d) !== "Verified",
                          ).length;
                          const hasPending =
                            cat.id === "kyc"
                              ? !isAllKycVerified
                              : missingCount > 0 || unverifiedCount > 0;

                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setDocSubTab(cat.id)}
                              className={cn(
                                "flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all",
                                isActive
                                  ? "bg-blue-600 text-white shadow-xs"
                                  : "text-slate-600 hover:text-slate-900 hover:bg-white/80",
                              )}
                            >
                              <Icon
                                className={cn(
                                  "h-3.5 w-3.5",
                                  isActive ? "text-white" : "text-slate-400",
                                )}
                              />
                              <span>{cat.label}</span>
                              {hasPending ? (
                                <span
                                  className="relative flex h-1.5 w-1.5 shrink-0"
                                  title="Pending items in this section"
                                >
                                  <span
                                    className={cn(
                                      "animate-ping absolute inline-flex h-full w-full rounded-full opacity-60",
                                      isActive ? "bg-white" : "bg-sky-400",
                                    )}
                                  />
                                  <span
                                    className={cn(
                                      "relative inline-flex rounded-full h-1.5 w-1.5",
                                      isActive ? "bg-white" : "bg-[#0095da]",
                                    )}
                                  />
                                </span>
                              ) : null}
                              <span
                                className={cn(
                                  "inline-flex items-center justify-center px-1.5 py-0.2 rounded-full text-[10px] font-bold min-w-4 text-center",
                                  isActive
                                    ? "bg-white/25 text-white"
                                    : "bg-slate-200/80 text-slate-600",
                                )}
                              >
                                {uploadedCount}
                              </span>
                              {missingCount > 0 ? (
                                <span
                                  className={cn(
                                    "inline-flex items-center justify-center px-1.5 py-0.2 rounded text-[10px] font-bold",
                                    isActive
                                      ? "bg-amber-100 text-amber-900 border border-amber-200"
                                      : "bg-amber-50 text-amber-800 border border-amber-200/70",
                                  )}
                                  title={`${missingCount} missing document(s)`}
                                >
                                  {missingCount} missing
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Upload Multiple Other Documents (All L1-L7 workflow users, Other Documents subtab) */}
                    {docSubTab === "other" && canUploadOtherDocs && (
                      <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-white p-4 shadow-2xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-blue-600" />
                              <h4 className="text-sm font-bold text-slate-800">
                                Upload Other Documents
                              </h4>
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                                Multiple Allowed
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">
                              {isL2ToL7User
                                ? "Select one or multiple supporting files (.pdf, .jpg, .jpeg, .png · Max 10MB each). Uploaded documents are automatically marked as Verified."
                                : "Select one or multiple supporting files (.pdf, .jpg, .jpeg, .png · Max 10MB each)."}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <input
                              type="text"
                              value={otherDocTitle}
                              onChange={(e) => setOtherDocTitle(e.target.value)}
                              placeholder="Document name / title (e.g. NOC Letter)"
                              disabled={isUploadingOtherDocs}
                              maxLength={191}
                              className="text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 w-56"
                            />
                            <input
                              id={`maker-other-docs-input-${dsa.id}`}
                              type="file"
                              multiple
                              accept=".pdf,.jpg,.jpeg,.png"
                              className="sr-only"
                              disabled={isUploadingOtherDocs}
                              onChange={async (e) => {
                                const files = e.currentTarget.files
                                  ? Array.from(e.currentTarget.files)
                                  : [];
                                e.currentTarget.value = "";
                                if (files.length > 0) {
                                  await handleMakerUploadOtherDocs(files);
                                }
                              }}
                            />
                            <label
                              htmlFor={`maker-other-docs-input-${dsa.id}`}
                              className={cn(
                                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer shadow-sm transition-colors",
                                isUploadingOtherDocs &&
                                  "opacity-60 pointer-events-none",
                              )}
                            >
                              {isUploadingOtherDocs ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <UploadCloud className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {isUploadingOtherDocs
                                  ? otherDocsUploadProgress || "Uploading..."
                                  : "+ Upload Other Document(s)"}
                              </span>
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Uploaded Documents Horizontal List */}
                    <div className="space-y-2">
                      {categoryUploadedDocs.length > 0 && (
                        <div className="hidden lg:grid lg:grid-cols-[40px_minmax(0,1.5fr)_minmax(0,1.15fr)_86px_112px_108px] items-center gap-3 px-4 py-2 rounded-lg border border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <span>Sq.</span>
                          <span>Document Name</span>
                          <span>File Name</span>
                          <span>Date</span>
                          <span>Status</span>
                          <span className="text-right">Actions</span>
                        </div>
                      )}
                      {categoryUploadedDocs.map((doc, docIdx) => {
                        const effectiveStatus = getEffectiveDocStatus(doc);
                        const isDocViewed = viewedDocIds.has(doc.id);
                        const isVisitReport = isVisitReportDocument(doc);
                        const isAppForm = isApplicationFormDocument(doc);
                        const isDdReport = isDdReviewReportDocument(doc);
                        const isCibilReport = isCibilReportDocument(doc);
                        const isEmpanelmentLetter =
                          isEmpanelmentLetterDocument(doc);
                        const isViewOnlyDoc =
                          isAppForm || isCibilReport || isEmpanelmentLetter;
                        const canVerifyCurrentDoc = canApproveDoc(doc);
                        const isPendingVerification =
                          canVerifyCurrentDoc &&
                          effectiveStatus !== "Verified" &&
                          effectiveStatus !== "Failed";
                        const isHigherUploadedOtherDoc =
                          isL2ToL7UploadedOtherDoc(doc);
                        const canModifyOtherDocAsL2ToL7 =
                          isHigherUploadedOtherDoc &&
                          canUploadOtherDocs &&
                          isL2ToL7User;
                        const canReuploadCurrentDoc =
                          ((canMakerReuploadDocs &&
                            !isHigherUploadedOtherDoc) ||
                            canModifyOtherDocAsL2ToL7 ||
                            (isVisitReport && canUploadVisitReport)) &&
                          !isViewOnlyDoc &&
                          !isDdReport;
                        const canDeleteCurrentDoc =
                          ((canMakerReuploadDocs &&
                            !isHigherUploadedOtherDoc) ||
                            canModifyOtherDocAsL2ToL7) &&
                          !isViewOnlyDoc &&
                          !isDdReport &&
                          typeof doc.id === "number";
                        const docType = doc.document_type || doc.type;
                        const isCurrentlyReuploading =
                          reuploadingDocType === String(doc.id ?? docType);
                        const docFy =
                          doc.financial_year ||
                          (doc.remarks &&
                            /financial year:\s*([^|]+)/i
                              .exec(doc.remarks)?.[1]
                              ?.trim());
                        const seqLabel = String(docIdx + 1).padStart(2, "0");
                        const formattedDate = doc.uploaded_at
                          ? formatDate(doc.uploaded_at)
                          : "—";
                        const docDisplayTitle = formatDocumentType(
                          doc.document_type,
                          doc,
                          dsa,
                        );
                        const docActionKey = String(
                          doc.id ?? `${docType}-${docIdx}`,
                        );
                        const reuploadInputId = `reupload-doc-${doc.id || `${docType}-${docIdx}`}`;
                        const isActionMenuOpen =
                          openDocActionMenuKey === docActionKey;
                        const openUpward =
                          categoryUploadedDocs.length > 3 &&
                          docIdx >= categoryUploadedDocs.length - 2;

                        return (
                          <div
                            className={cn(
                              "relative rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 sm:px-4 transition-all hover:border-slate-300 hover:shadow-2xs flex items-center justify-between gap-2.5 lg:grid lg:grid-cols-[40px_minmax(0,1.5fr)_minmax(0,1.15fr)_86px_112px_108px] lg:items-center lg:gap-3 lg:min-h-[48px]",
                              isActionMenuOpen &&
                                "z-30 border-slate-300 shadow-xs",
                            )}
                            key={doc.id}
                          >
                            {/* Desktop lg Sq. */}
                            <div className="hidden lg:flex items-center">
                              <span className="inline-flex h-6 w-7 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600 tabular-nums">
                                {seqLabel}
                              </span>
                            </div>

                            {/* Compact (< lg): Sq + Doc Name + compact meta / Desktop lg: grid cells */}
                            <div className="flex items-center gap-2.5 min-w-0 flex-1 lg:contents">
                              <span className="lg:hidden inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600 tabular-nums">
                                {seqLabel}
                              </span>
                              <div className="min-w-0 flex-1 lg:contents">
                                {/* Doc Name (always single line) */}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0 flex-nowrap">
                                    <p
                                      className="text-sm font-semibold text-slate-950 truncate leading-5"
                                      title={docDisplayTitle}
                                    >
                                      {docDisplayTitle}
                                    </p>
                                    {isItrDocument(doc) && docFy && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 shrink-0 leading-none">
                                        FY {docFy}
                                      </span>
                                    )}
                                  </div>
                                  <p
                                    className="lg:hidden text-[11px] text-slate-500 truncate mt-0.5 tabular-nums"
                                    title={doc.file_name || ""}
                                  >
                                    <span className="font-mono">
                                      {doc.file_name || "—"}
                                    </span>
                                    {" · "}
                                    {formattedDate}
                                  </p>
                                </div>

                                {/* Desktop lg File Name */}
                                <div className="hidden lg:block min-w-0">
                                  <p
                                    className="text-xs text-slate-600 truncate font-mono"
                                    title={doc.file_name || ""}
                                  >
                                    {doc.file_name || "—"}
                                  </p>
                                </div>

                                {/* Desktop lg Date */}
                                <div className="hidden lg:block text-xs text-slate-600 tabular-nums whitespace-nowrap">
                                  {formattedDate}
                                </div>
                              </div>
                            </div>

                            {/* Status + 3-dots Actions */}
                            <div className="flex items-center justify-end gap-2 shrink-0 lg:contents">
                              <div className="flex items-center gap-1.5 whitespace-nowrap">
                                {isViewOnlyDoc ? (
                                  <Badge tone="blue">Generated</Badge>
                                ) : effectiveStatus === "Verified" ? (
                                  <Badge tone="green">
                                    {getDocDisplayStatus(effectiveStatus)}
                                  </Badge>
                                ) : effectiveStatus === "Failed" ? (
                                  <Badge tone="rose">Failed</Badge>
                                ) : isPendingVerification && canVerifyCurrentDoc ? (
                                  <Button
                                    onClick={() => handleVerifyDocument(doc)}
                                    disabled={
                                      verifyingDocKey ===
                                      String(doc.id ?? docType)
                                    }
                                    size="sm"
                                    type="button"
                                    className="font-semibold text-xs px-2.5 h-7 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-all"
                                    title={
                                      !isDocViewed
                                        ? "You must view the document before verifying"
                                        : "Verify this document"
                                    }
                                  >
                                    {verifyingDocKey ===
                                    String(doc.id ?? docType) ? (
                                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                    ) : (
                                      <Check className="h-3 w-3 mr-1" />
                                    )}
                                    {verifyingDocKey ===
                                    String(doc.id ?? docType)
                                      ? "Verifying..."
                                      : "Verify"}
                                  </Button>
                                ) : (
                                  <Badge
                                    tone="amber"
                                    className="border-amber-200 bg-amber-50 text-amber-800"
                                  >
                                    Not Verified
                                  </Badge>
                                )}
                                {isPendingVerification && !isDocViewed && (
                                  <span
                                    className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"
                                    title="View document before verifying"
                                  />
                                )}
                              </div>

                              {/* Actions: View + 3-dot Menu */}
                              <div
                                className="relative flex items-center justify-end gap-1.5 shrink-0"
                                data-doc-action-menu
                              >
                                <Button
                                  onClick={() => openDocPreview(doc)}
                                  disabled={
                                    loadingPreviewDocId ===
                                    (doc.id || "dd_report")
                                  }
                                  size="sm"
                                  type="button"
                                  variant="outline"
                                  className="text-xs px-2.5 h-7 flex items-center gap-1 text-slate-700 hover:bg-slate-50 border-slate-300 shrink-0"
                                >
                                  {loadingPreviewDocId ===
                                  (doc.id || "dd_report") ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
                                  ) : (
                                    <Eye className="h-3.5 w-3.5 text-slate-500" />
                                  )}
                                  <span>View</span>
                                </Button>
                                {canReuploadCurrentDoc && (
                                  <input
                                    accept={
                                      isPhotographDocument(doc)
                                        ? ".png,.jpeg,.jpg"
                                        : ".jpg,.jpeg,.png,.pdf"
                                    }
                                    className="sr-only"
                                    id={reuploadInputId}
                                    type="file"
                                    disabled={isCurrentlyReuploading}
                                    onChange={async (e) => {
                                      const target = e.currentTarget;
                                      const file = target.files?.[0];
                                      if (file) {
                                        target.value = "";
                                        await handleMakerReupload(doc, file);
                                      }
                                    }}
                                  />
                                )}
                                <button
                                  type="button"
                                  aria-label={`Actions for ${docDisplayTitle}`}
                                  aria-haspopup="menu"
                                  aria-expanded={isActionMenuOpen}
                                  title="Document actions"
                                  onClick={() =>
                                    setOpenDocActionMenuKey((prev) =>
                                      prev === docActionKey
                                        ? null
                                        : docActionKey,
                                    )
                                  }
                                  className={cn(
                                    "inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors",
                                    isActionMenuOpen
                                      ? "border-blue-300 bg-blue-50 text-blue-700"
                                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 hover:border-slate-300",
                                  )}
                                >
                                  {isCurrentlyReuploading ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <MoreVertical className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                {isActionMenuOpen && (
                                  <div
                                    role="menu"
                                    className={cn(
                                      "absolute right-0 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-slate-950/5 z-40",
                                      openUpward
                                        ? "bottom-full mb-1.5"
                                        : "top-full mt-1.5",
                                    )}
                                  >
                                    <button
                                      role="menuitem"
                                      type="button"
                                      disabled={
                                        loadingPreviewDocId ===
                                        (doc.id || "dd_report")
                                      }
                                      onClick={() => {
                                        setOpenDocActionMenuKey(null);
                                        openDocPreview(doc);
                                      }}
                                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                    >
                                      {loadingPreviewDocId ===
                                      (doc.id || "dd_report") ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500 shrink-0" />
                                      ) : (
                                        <Eye className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                      )}
                                      <span>View</span>
                                    </button>
                                    {canReuploadCurrentDoc && (
                                      <button
                                        role="menuitem"
                                        type="button"
                                        disabled={isCurrentlyReuploading}
                                        onClick={() => {
                                          setOpenDocActionMenuKey(null);
                                          document
                                            .getElementById(reuploadInputId)
                                            ?.click();
                                        }}
                                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-blue-700 hover:bg-blue-50/70 disabled:opacity-50"
                                      >
                                        {isCurrentlyReuploading ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 shrink-0" />
                                        ) : (
                                          <UploadCloud className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                        )}
                                        <span>
                                          {isCurrentlyReuploading
                                            ? "Replacing..."
                                            : "Re-upload"}
                                        </span>
                                      </button>
                                    )}
                                    {isPendingVerification &&
                                      canVerifyCurrentDoc && (
                                        <button
                                          role="menuitem"
                                          type="button"
                                          disabled={
                                            verifyingDocKey ===
                                            String(doc.id ?? docType)
                                          }
                                          title={
                                            !isDocViewed
                                              ? "You must view the document before verifying"
                                              : "Verify this document"
                                          }
                                          onClick={async () => {
                                            setOpenDocActionMenuKey(null);
                                            await handleVerifyDocument(doc);
                                          }}
                                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-semibold text-emerald-700 hover:bg-emerald-50/70 disabled:opacity-50"
                                        >
                                          <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                          <span>Verify</span>
                                          {!isDocViewed && (
                                            <span className="ml-auto text-[10px] font-medium text-amber-600">
                                              View first
                                            </span>
                                          )}
                                        </button>
                                      )}
                                    {canDeleteCurrentDoc && (
                                      <>
                                        <div className="my-1 border-t border-slate-100" />
                                        <button
                                          role="menuitem"
                                          type="button"
                                          onClick={async () => {
                                            setOpenDocActionMenuKey(null);
                                            if (
                                              !window.confirm(
                                                `Delete "${docDisplayTitle}"? This cannot be undone.`,
                                              )
                                            )
                                              return;
                                            const deletedRes =
                                              await deleteDsaDocument(dsa.id, {
                                                document_id: doc.id,
                                              });
                                            if (deletedRes !== null) {
                                              setOptimisticDeletedDocs(
                                                (prev) => [
                                                  ...prev.filter(
                                                    (item) =>
                                                      item.id !== doc.id,
                                                  ),
                                                  {
                                                    id: doc.id,
                                                    document_type: docType,
                                                    document_title:
                                                      extractOtherDocumentTitle(
                                                        doc,
                                                      ) || undefined,
                                                    file_name:
                                                      doc.file_name ||
                                                      undefined,
                                                    financial_year:
                                                      docFy || undefined,
                                                    is_required: false,
                                                    staff_only: isVisitReport,
                                                  },
                                                ],
                                              );
                                              await Promise.all([
                                                fetchBackendDocuments(true),
                                                fetchDsaDetail(dsa.id),
                                                adminApi
                                                  .getDsaDocumentChecklist(
                                                    dsa.id,
                                                  )
                                                  .then((res: any) => {
                                                    setDocChecklist(
                                                      res?.data ?? res,
                                                    );
                                                    setOptimisticDeletedDocs(
                                                      [],
                                                    );
                                                  })
                                                  .catch(() => {}),
                                              ]);
                                            }
                                          }}
                                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50/70"
                                        >
                                          <Trash2 className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                                          <span>Delete</span>
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {categoryUploadedDocs.length === 0 ? (
                        <div className="py-8 text-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50">
                          <p className="text-sm font-medium text-slate-500">
                            {docSubTab === "all"
                              ? "No documents uploaded for this partner."
                              : docSubTab === "kyc"
                                ? "No KYC documents uploaded for this partner."
                                : docSubTab === "exp"
                                  ? "No experience certificates or financial documents uploaded for this partner."
                                  : "No other documents uploaded for this partner."}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    {/* Upload Additional Year-wise ITR (Maker only, Experience/Financials or All subtab) */}
                    {(docSubTab === "exp" || docSubTab === "all") && canMakerReuploadDocs && (
                      <div className="pt-2">
                        {!showAddItrSlot ? (
                          <div className="flex items-center justify-between p-3 rounded-lg border border-dashed border-blue-200 bg-blue-50/40">
                            <div>
                              <p className="text-xs font-bold text-slate-800">
                                Additional Financial Year ITRs (Optional)
                              </p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                1st Year ITR is mandatory. You can optionally
                                upload 2nd, 3rd, 4th, or 5th Year ITR with
                                computation.
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const uploadedItrYears = allDisplayDocs
                                  .filter((d: any) => {
                                    const t = String(
                                      d.document_type || "",
                                    ).toLowerCase();
                                    return t.startsWith("itr_year_");
                                  })
                                  .map((d: any) => {
                                    const yr = parseInt(
                                      String(d.document_type).replace(
                                        /[^0-9]/g,
                                        "",
                                      ),
                                      10,
                                    );
                                    return isNaN(yr) ? 1 : yr;
                                  });
                                const nextYear =
                                  uploadedItrYears.length > 0
                                    ? Math.max(...uploadedItrYears) + 1
                                    : 2;
                                setExtraItrYearNum(nextYear > 5 ? 2 : nextYear);
                                setShowAddItrSlot(true);
                              }}
                              className="text-xs font-semibold text-blue-700 border-blue-300 hover:bg-blue-100/60 flex items-center gap-1.5 shrink-0"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Upload Another Year ITR
                            </Button>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-blue-600" />
                                <span className="text-sm font-bold text-slate-900">
                                  Upload Year-wise ITR with Computation
                                  (Optional)
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setShowAddItrSlot(false)}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded"
                                title="Close"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="grid sm:grid-cols-3 gap-3 items-end">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  ITR Year Slot:
                                </label>
                                <select
                                  value={extraItrYearNum}
                                  onChange={(e) =>
                                    setExtraItrYearNum(Number(e.target.value))
                                  }
                                  className="w-full text-xs font-semibold px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  {[2, 3, 4, 5].map((yr) => {
                                    const suffix =
                                      yr === 2 ? "nd" : yr === 3 ? "rd" : "th";
                                    return (
                                      <option key={yr} value={yr}>
                                        {yr}
                                        {suffix} Year ITR with computation
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                  Financial Year:
                                </label>
                                <select
                                  value={extraItrFy}
                                  onChange={(e) =>
                                    setExtraItrFy(e.target.value)
                                  }
                                  className="w-full text-xs font-semibold px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  {[
                                    "2024-25",
                                    "2023-24",
                                    "2022-23",
                                    "2021-22",
                                    "2020-21",
                                  ].map((fy) => (
                                    <option key={fy} value={fy}>
                                      FY {fy}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <input
                                  id={`upload-extra-itr-${dsa.id}`}
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png"
                                  className="sr-only"
                                  disabled={isUploadingExtraItr}
                                  onChange={async (e) => {
                                    const file = e.currentTarget.files?.[0];
                                    if (!file) return;
                                    e.currentTarget.value = "";
                                    if (file.size > 10 * 1024 * 1024) {
                                      toast({
                                        title: "File too large",
                                        description:
                                          "Maximum allowed file size is 10MB.",
                                        variant: "warning",
                                      });
                                      return;
                                    }
                                    setIsUploadingExtraItr(true);
                                    try {
                                      const docType = `itr_year_${extraItrYearNum}`;
                                      await uploadDsaDocument(dsa.id, {
                                        file,
                                        document_type: docType,
                                        owner_name: dsa.name,
                                        remarks: `Financial Year: ${extraItrFy} | Uploaded by Maker (${currentUser?.name || "Maker"})`,
                                      });
                                      await fetchDsaDetail(dsa.id);
                                      await fetchBackendDocuments(true);
                                      adminApi
                                        .getDsaDocumentChecklist(dsa.id)
                                        .then((res: any) =>
                                          setDocChecklist(res?.data ?? res),
                                        )
                                        .catch(() => {});
                                      toast({
                                        title: "ITR Document Uploaded",
                                        description: `${extraItrYearNum}${extraItrYearNum === 2 ? "nd" : extraItrYearNum === 3 ? "rd" : "th"} Year ITR (FY ${extraItrFy}) uploaded successfully.`,
                                        variant: "success",
                                      });
                                      setShowAddItrSlot(false);
                                    } catch (err: any) {
                                      toast({
                                        title: "Upload Failed",
                                        description:
                                          err?.message ||
                                          "Failed to upload ITR document.",
                                        variant: "warning",
                                      });
                                    } finally {
                                      setIsUploadingExtraItr(false);
                                    }
                                  }}
                                />
                                <label
                                  htmlFor={`upload-extra-itr-${dsa.id}`}
                                  className={cn(
                                    "w-full inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 transition",
                                    isUploadingExtraItr
                                      ? "opacity-60 cursor-not-allowed"
                                      : "",
                                  )}
                                >
                                  {isUploadingExtraItr ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      Uploading...
                                    </>
                                  ) : (
                                    <>
                                      <UploadCloud className="h-3.5 w-3.5" />
                                      Attach & Upload File
                                    </>
                                  )}
                                </label>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Missing Documents Grid (Maker Upload / AGM Visit Report Upload) */}
                    {uploadableMissingDocs.length > 0 ? (
                      <div className="pt-4 border-t border-slate-100">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                          Upload Missing Documents
                        </h4>
                        <div className="space-y-2">
                          {uploadableMissingDocs.map((document, missingIdx) => {
                            const inputId = `profile-doc-${dsa.id}-${document.slotKey}`;
                            const isStaffOnly = Boolean(document.staff_only);
                            const seqLabel = String(missingIdx + 1).padStart(2, "0");

                            return (
                              <div
                                className={cn(
                                  "rounded-lg border border-dashed px-3.5 py-2.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5",
                                  isStaffOnly
                                    ? "border-amber-200 bg-amber-50/60"
                                    : document.isDeleted
                                      ? "border-rose-200 bg-rose-50/40"
                                      : "border-sky-200 bg-sky-50/50",
                                )}
                                key={document.slotKey}
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-md bg-white/80 border border-slate-200 text-[11px] font-bold text-slate-600 tabular-nums mt-0.5">
                                    {seqLabel}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <p className="font-semibold text-slate-800 text-sm leading-snug">
                                        {document.display_name}
                                      </p>
                                      {isStaffOnly ? (
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                          Bank Staff Only
                                        </span>
                                      ) : document.isDeleted ? (
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 border border-rose-200">
                                          Deleted
                                        </span>
                                      ) : null}
                                    </div>
                                    <p
                                      className={cn(
                                        "text-xs mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5",
                                        isStaffOnly
                                          ? "text-amber-700"
                                          : document.isDeleted
                                            ? "text-rose-700"
                                            : "text-sky-700",
                                      )}
                                    >
                                      <span>{document.requirement}</span>
                                      <span className="text-[11px] text-slate-400 font-normal">
                                        ·{" "}
                                        {isPhotographDocument(document)
                                          ? "Allowed: .png, .jpeg, .jpg (Max 10MB)"
                                          : "Allowed: .pdf, .jpg, .jpeg, .png (Max 10MB)"}
                                      </span>
                                    </p>
                                  </div>
                                </div>
                                <div className="shrink-0 self-end sm:self-center">
                                  <input
                                    accept={
                                      isPhotographDocument(document)
                                        ? ".png,.jpeg,.jpg"
                                        : ".jpg,.jpeg,.png,.pdf"
                                    }
                                    className="sr-only"
                                    id={inputId}
                                    onChange={async (e) => {
                                      const target = e.currentTarget;
                                      const file = target.files?.[0];
                                      if (file) {
                                        target.value = "";
                                        if (file.size > 10 * 1024 * 1024) {
                                          toast({
                                            title: "File too large",
                                            description:
                                              "Maximum allowed file size is 10MB.",
                                            variant: "warning",
                                          });
                                          return;
                                        }
                                        if (isPhotographDocument(document)) {
                                          const isAllowed =
                                            /\.(png|jpe?g)$/i.test(file.name);
                                          if (!isAllowed) {
                                            toast({
                                              title: "Invalid file format",
                                              description:
                                                "Photographs can only be uploaded in .png, .jpeg, or .jpg format.",
                                              variant: "warning",
                                            });
                                            return;
                                          }
                                        }
                                        try {
                                          if (
                                            isVisitReportDocument(
                                              document.document_type,
                                            )
                                          ) {
                                            const actorRole = isMakerUser
                                              ? "Maker"
                                              : "AGM";
                                            await adminApi.uploadDsaVisitReport(
                                              dsa.id,
                                              file,
                                              `Uploaded by ${actorRole} (${currentUser?.name || actorRole})`,
                                            );
                                          } else {
                                            const docTitle = document.document_title || undefined;
                                            const docFy = document.financial_year || undefined;
                                            const remarkParts = [
                                              docTitle ? `Document Title: ${docTitle}` : null,
                                              docFy ? `Financial Year: ${docFy}` : null,
                                              `Uploaded by Maker (${currentUser?.name || "Maker"})`,
                                            ].filter(Boolean);
                                            await uploadDsaDocument(dsa.id, {
                                              file,
                                              document_type:
                                                document.document_type,
                                              document_title: docTitle,
                                              financial_year: docFy,
                                              owner_name: dsa.name,
                                              remarks: remarkParts.join(" | "),
                                            });
                                          }
                                          setOptimisticDeletedDocs((prev) =>
                                            prev.filter(
                                              (item) =>
                                                `del-${item.id ?? item.document_type}` !==
                                                document.slotKey,
                                            ),
                                          );
                                          await Promise.all([
                                            fetchDsaDetail(dsa.id),
                                            fetchBackendDocuments(true),
                                            adminApi
                                              .getDsaDocumentChecklist(dsa.id)
                                              .then((res: any) =>
                                                setDocChecklist(res?.data ?? res),
                                              )
                                              .catch(() => {}),
                                          ]);
                                          toast({
                                            title: "Document Uploaded",
                                            description: `${document.display_name} uploaded successfully.`,
                                            variant: "success",
                                          });
                                        } catch (uploadErr: any) {
                                          toast({
                                            title: "Upload Failed",
                                            description:
                                              uploadErr?.message ||
                                              "Failed to upload document.",
                                            variant: "warning",
                                          });
                                        }
                                      }
                                    }}
                                    type="file"
                                  />
                                  <label
                                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 transition"
                                    htmlFor={inputId}
                                  >
                                    <UploadCloud className="h-3.5 w-3.5" />
                                    Upload
                                  </label>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                    {readonlyMissingDocs.length > 0 ? (
                      <div className="pt-4 border-t border-slate-100">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                          Missing {currentCategoryLabel} (Pending Maker Upload)
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {readonlyMissingDocs.map((document) => (
                            <span
                              key={document.document_type}
                              className="text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-600 border border-slate-200"
                            >
                              {document.display_name}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })()
            : null}

          {tab === "case-activity" ? <DsaCaseActivityTab dsaId={id} /> : null}

          {tab === "agreements"
            ? (() => {
                const isL7Approved = Boolean(
                  dsa &&
                  (dsa.onboarding_status === "APPROVED" ||
                    dsa.onboarding_status === "AGREEMENT_PENDING" ||
                    dsa.onboarding_status === "AGREEMENT_COMPLETED" ||
                    dsa.agreement_status === "SIGNED_UPLOADED" ||
                    dsa.agreement_status === "SIGNED_VERIFIED" ||
                    dsa.operational_status === "ACTIVE" ||
                    workflowLevelInfo.isCompleted ||
                    (Number(dsa.current_approval_level) >= 7 &&
                      ((dsa as any)?.status === "APPROVED" ||
                        (dsa as any)?.action === "APPROVE"))),
                );

                const isDigitalAccepted =
                  String(dsa?.digital_acceptance_status || "").toUpperCase() ===
                    "ACCEPTED" ||
                  String(dsa?.submission_mode || "").toUpperCase() ===
                    "BRANCH_USER" ||
                  String(dsa?.submission_mode || "").toUpperCase() !== "SELF";

                const signedAgreementDoc = (dsa?.documents || []).find(
                  (doc: any) => {
                    const t = String(
                      doc.document_type || doc.type || "",
                    ).toUpperCase();
                    return t === "SIGNED_AGREEMENT" || t === "SIGNED AGREEMENT";
                  },
                );

                const isSignedAgreementUploaded = Boolean(
                  signedAgreementDoc ||
                  dsa?.agreement_status === "SIGNED_UPLOADED" ||
                  dsa?.agreement_status === "SIGNED_VERIFIED",
                );

                const generatedAgreementDoc = (dsa?.documents || []).find(
                  (doc: any) => {
                    const t = String(
                      doc.document_type || doc.type || "",
                    ).toUpperCase();
                    return t === "AGREEMENT" || t === "OFFICIAL_AGREEMENT";
                  },
                );

                // Upload / download of the agreement copy is restricted to
                // Branch Maker and Branch Checker. L7 (HO Credit Head) gets a
                // read-only view of this tab.
                const canManageAgreementFiles =
                  isMakerUserOrLevel || isCheckerUserOrLevel;

                // Only the Branch Checker can approve or reject the signed
                // agreement uploaded by Maker/Checker.
                const canDecideSignedAgreement = isCheckerUserOrLevel;

                return (
                  <div className="py-6 flex justify-center">
                    <Card className="border-slate-200/90 shadow-sm w-full max-w-2xl bg-white">
                      <CardContent className="p-6 space-y-5">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                              <UploadCloud className="h-4 w-4" />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-slate-800">
                                Scanned Physically Executed Agreement
                              </h4>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-full text-xs font-bold border",
                              isSignedAgreementUploaded ||
                                dsa?.agreement_status === "SIGNED_VERIFIED" ||
                                dsa?.operational_status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : dsa?.agreement_status === "SIGNED_REJECTED"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : !isDigitalAccepted
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-slate-50 text-slate-600 border-slate-200",
                            )}
                          >
                            {dsa?.agreement_status === "SIGNED_VERIFIED" ||
                            dsa?.operational_status === "ACTIVE"
                              ? "VERIFIED & ACTIVE"
                              : isSignedAgreementUploaded
                                ? "SIGNED_UPLOADED"
                                : dsa?.agreement_status === "SIGNED_REJECTED"
                                  ? "REJECTED"
                                  : !isDigitalAccepted
                                    ? "AWAITING DIGITAL ACCEPTANCE"
                                    : "AWAITING SUBMISSION"}
                          </span>
                        </div>

                        {/* Existing uploaded signed agreement info if available */}
                        {signedAgreementDoc ? (
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-medium">
                                Submitted File:
                              </span>
                              <span className="font-mono font-semibold text-slate-800 truncate max-w-sm">
                                {signedAgreementDoc.file_name ||
                                  `signed_agreement_${getEffectiveDsaCode(dsa)}.pdf`}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500 font-medium">
                                Document Status:
                              </span>
                              <span className="font-semibold text-emerald-700">
                                {signedAgreementDoc.status ||
                                  dsa?.agreement_status ||
                                  "UPLOADED"}
                              </span>
                            </div>
                            {(signedAgreementDoc.uploaded_at ||
                              signedAgreementDoc.created_at) && (
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-slate-500 font-medium">
                                  Uploaded Date:
                                </span>
                                <span className="text-slate-700">
                                  {formatDate(
                                    signedAgreementDoc.uploaded_at ||
                                      signedAgreementDoc.created_at,
                                  )}
                                </span>
                              </div>
                            )}
                            {signedAgreementDoc.file_url &&
                              canManageAgreementFiles && (
                                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-start">
                                  <Button
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                      const viewUrl = getDocumentUrl(
                                        signedAgreementDoc,
                                        dsa?.id,
                                      );
                                      if (viewUrl) {
                                        window.open(viewUrl, "_blank");
                                      }
                                    }}
                                    className="text-xs h-7 gap-1.5 text-blue-700 border-blue-200 hover:bg-blue-50"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    View Uploaded Document
                                  </Button>
                                </div>
                              )}
                          </div>
                        ) : !isDigitalAccepted ? (
                          <div className="p-4 bg-amber-50/80 rounded-xl border border-amber-200 text-center space-y-1.5">
                            <p className="text-xs font-bold text-amber-950">
                              Empanelment Terms Acceptance Pending
                            </p>
                          </div>
                        ) : (
                          <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/60 text-center space-y-1">
                            <p className="text-xs font-bold text-slate-800">
                              Ready for Signed Agreement Upload
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {canManageAgreementFiles
                                ? "Download official partnership agreement, execute physically, and upload scanned signed copy."
                                : "Awaiting Branch Maker / Branch Checker to download, execute physically and upload the scanned signed copy."}
                            </p>
                          </div>
                        )}

                        {/* File Actions — Branch Maker & Branch Checker only */}
                        {canManageAgreementFiles && (
                          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3">
                            {/* Download Agreement Button */}
                            <Button
                              size="sm"
                              type="button"
                              variant="outline"
                              disabled={
                                !isL7Approved ||
                                !isDigitalAccepted ||
                                actionLoading ||
                                downloadingAgreement
                              }
                              title={
                                !isL7Approved
                                  ? "Agreement download disabled until final approval by L7 is completed."
                                  : !isDigitalAccepted
                                    ? "Agreement download disabled until DSA applicant digitally accepts empanelment terms."
                                    : undefined
                              }
                              onClick={async () => {
                                if (!dsa?.id) return;
                                if (!isDigitalAccepted) {
                                  toast({
                                    title: "Acceptance pending",
                                    description:
                                      "DSA applicant must accept empanelment terms before agreement can be downloaded.",
                                    variant: "warning",
                                  });
                                  return;
                                }
                                try {
                                  setDownloadingAgreement(true);
                                  let res: any = null;
                                  try {
                                    res = await downloadAgreement(dsa.id);
                                  } catch {
                                    // fallback to generation
                                  }
                                  if (!res?.file_url && !res?.document_id) {
                                    try {
                                      await generateAgreement(dsa.id);
                                      res = await downloadAgreement(dsa.id);
                                    } catch {
                                      // fallback
                                    }
                                  }

                                  const apiBase = (
                                    process.env.NEXT_PUBLIC_API_URL ||
                                    "http://localhost:8000/api"
                                  ).replace(/\/api\/?$/, "");

                                  const targetDoc =
                                    generatedAgreementDoc ||
                                    (res
                                      ? {
                                          id: res.document_id,
                                          file_path: res.file_path,
                                          file_url: res.file_url,
                                        }
                                      : null);
                                  const targetUrl = targetDoc
                                    ? getDocumentUrl(targetDoc, dsa.id)
                                    : `${apiBase}/api/v1/dsa/${dsa.id}/agreements/download?download=1`;
                                  const downloadUrl = `${targetUrl}${targetUrl.includes("?") ? "&" : "?"}download=1`;

                                  const link = document.createElement("a");
                                  link.href = downloadUrl;
                                  link.setAttribute(
                                    "download",
                                    `agreement_${dsa.dsa_code || dsa.code || dsa.id}.pdf`,
                                  );
                                  link.target = "_blank";
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                } catch (err: any) {
                                  toast({
                                    title: "Download failed",
                                    description:
                                      err?.message ||
                                      "Failed to download agreement.",
                                    variant: "warning",
                                  });
                                } finally {
                                  setDownloadingAgreement(false);
                                }
                              }}
                              className={cn(
                                "h-9 text-xs font-semibold flex items-center gap-1.5",
                                !isL7Approved ||
                                  !isDigitalAccepted ||
                                  downloadingAgreement
                                  ? "opacity-50 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200"
                                  : "text-slate-700 hover:bg-slate-100 border-slate-300",
                              )}
                            >
                              {downloadingAgreement ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  Downloading...
                                </>
                              ) : (
                                <>
                                  <Download className="h-3.5 w-3.5" />
                                  Download Agreement
                                </>
                              )}
                            </Button>

                            {/* Upload Signed Physical Copy Button */}
                            {dsa?.agreement_status !== "SIGNED_VERIFIED" && (
                              <div>
                                <input
                                  accept=".pdf"
                                  className="sr-only"
                                  id="internalSignedAgreementUpload"
                                  disabled={
                                    !isL7Approved ||
                                    !isDigitalAccepted ||
                                    actionLoading
                                  }
                                  onChange={async (e) => {
                                    const file = e.currentTarget.files?.[0];
                                    if (file) {
                                      if (!isDigitalAccepted) {
                                        toast({
                                          title: "Acceptance pending",
                                          description:
                                            "DSA applicant must accept empanelment terms before signed agreement can be uploaded.",
                                          variant: "warning",
                                        });
                                        return;
                                      }
                                      if (file.size > 10 * 1024 * 1024) {
                                        toast({
                                          title: "File too large",
                                          description:
                                            "Maximum allowed file size is 10MB.",
                                          variant: "warning",
                                        });
                                        return;
                                      }
                                      await uploadSignedAgreement(dsa.id, file);
                                      await fetchDsaDetail(dsa.id);
                                    }
                                  }}
                                  type="file"
                                />
                                <label
                                  className={cn(
                                    "inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition",
                                    !isL7Approved ||
                                      !isDigitalAccepted ||
                                      actionLoading
                                      ? "opacity-50 cursor-not-allowed bg-slate-100 text-slate-400 border border-slate-200"
                                      : "bg-emerald-600 text-white hover:bg-emerald-700 border border-emerald-600 cursor-pointer shadow-sm",
                                  )}
                                  htmlFor={
                                    isL7Approved &&
                                    isDigitalAccepted &&
                                    !actionLoading
                                      ? "internalSignedAgreementUpload"
                                      : undefined
                                  }
                                  title={
                                    !isL7Approved
                                      ? "Upload disabled until final approval by L7 is completed."
                                      : !isDigitalAccepted
                                        ? "Upload disabled until DSA applicant digitally accepts empanelment terms."
                                        : undefined
                                  }
                                >
                                  <UploadCloud className="h-3.5 w-3.5" />
                                  {actionLoading
                                    ? "Uploading..."
                                    : "Upload Signed Physical Copy"}
                                </label>
                              </div>
                            )}

                            {/* Approve Signed Agreement — Branch Checker only */}
                            {canDecideSignedAgreement &&
                              isDigitalAccepted &&
                              (signedAgreementDoc ||
                                isSignedAgreementUploaded) &&
                              dsa?.agreement_status !== "SIGNED_VERIFIED" &&
                              dsa?.operational_status !== "ACTIVE" && (
                                <Button
                                  size="sm"
                                  type="button"
                                  onClick={() =>
                                    setVerifyingAgreementAction("APPROVE")
                                  }
                                  className="h-9 text-xs font-semibold flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Approve &amp; Activate DSA
                                </Button>
                              )}

                            {/* Reject Signed Agreement — Branch Checker only */}
                            {canDecideSignedAgreement &&
                              (signedAgreementDoc ||
                                isSignedAgreementUploaded) &&
                              dsa?.agreement_status !== "SIGNED_VERIFIED" &&
                              dsa?.operational_status !== "ACTIVE" && (
                                <>
                                  <Button
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                      setVerifyingAgreementAction("REJECT")
                                    }
                                    className="h-9 text-xs font-semibold flex items-center gap-1.5 text-rose-700 border-rose-300 hover:bg-rose-50"
                                  >
                                    <AlertCircle className="h-3.5 w-3.5" />
                                    Reject &amp; Request Re-upload
                                  </Button>
                                  <p className="w-full text-center text-[11px] text-slate-500">
                                    Only the Branch Checker can approve or
                                    reject the scanned signed agreement.
                                  </p>
                                </>
                              )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                );
              })()
            : null}
          {tab === "performance" ? (
            <div className="space-y-5">
              <DetailGrid>
                <DetailItem label="Leads sourced" value={leads.length} />
                <DetailItem
                  label="Applications sourced"
                  value={applications.length}
                />
                <DetailItem
                  label="Approved or disbursed"
                  value={approvedApplications}
                />
                <DetailItem
                  label="Disbursed applications"
                  value={disbursedApplications}
                />
                <DetailItem
                  label="Sourced loan value"
                  value={formatCurrency(sourcedLoanValue)}
                />
                <DetailItem
                  label="Commission earned"
                  value={formatCurrency(
                    commissionTotal || dsa.commission_earned,
                  )}
                />
              </DetailGrid>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  User activity analysis
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Performance for users who sourced activity for this DSA.
                </p>
                {agentAnalysis.length ? (
                  <div className="mt-3 overflow-x-auto rounded-md border border-slate-200">
                    <table className="w-full min-w-[700px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="p-3">User</th>
                          <th className="p-3 text-right">Leads</th>
                          <th className="p-3 text-right">Applications</th>
                          <th className="p-3 text-right">
                            Approved / disbursed
                          </th>
                          <th className="p-3 text-right">Conversion</th>
                          <th className="p-3 text-right">Loan value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {agentAnalysis.map((agent) => (
                          <tr key={agent.name}>
                            <td className="p-3 font-semibold text-slate-900">
                              {agent.name}
                            </td>
                            <td className="p-3 text-right text-slate-700">
                              {agent.leads}
                            </td>
                            <td className="p-3 text-right text-slate-700">
                              {agent.applications}
                            </td>
                            <td className="p-3 text-right text-slate-700">
                              {agent.approvedOrDisbursed}
                            </td>
                            <td className="p-3 text-right text-slate-700">
                              {percent(
                                agent.applications
                                  ? (agent.approvedOrDisbursed /
                                      agent.applications) *
                                      100
                                  : 0,
                              )}
                            </td>
                            <td className="p-3 text-right font-medium text-slate-900">
                              {formatCurrency(agent.loanValue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    No user activity has been recorded for this DSA yet.
                  </p>
                )}
              </div>
            </div>
          ) : null}
          {tab === "products" ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Configured Products
                  </h3>
                </div>
                {currentUser?.role === "DSA Manager" &&
                dsa.operational_status === "ACTIVE" ? (
                  <Link href="/dsa/product-setting">
                    <Button size="sm" type="button" variant="outline">
                      Add product
                    </Button>
                  </Link>
                ) : null}
              </div>
              {productConfigs.length ? (
                <div className="grid gap-3 lg:grid-cols-2">
                  {productConfigs.map((config) => (
                    <div
                      className="rounded-md border border-slate-100 p-4"
                      key={config.id}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-950">
                            {config.product}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {config.commissionType} - {config.ranges.length}{" "}
                            range{config.ranges.length === 1 ? "" : "s"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={config.status} />
                          {currentUser?.role === "DSA Manager" ? (
                            <>
                              <Button
                                onClick={() => {
                                  updateItem("dsaProductConfigs", config.id, {
                                    status:
                                      config.status === "Active"
                                        ? "Inactive"
                                        : "Active",
                                  });
                                  toast({
                                    title:
                                      config.status === "Active"
                                        ? "Product Disabled"
                                        : "Product Enabled",
                                    description: `${config.product} has been ${config.status === "Active" ? "disabled" : "re-enabled"} for this DSA.`,
                                    variant: "success",
                                  });
                                }}
                                size="sm"
                                type="button"
                                variant="outline"
                                className={
                                  config.status === "Active"
                                    ? "text-amber-600 hover:bg-amber-50 border-amber-200 font-semibold text-xs"
                                    : "text-emerald-600 hover:bg-emerald-50 border-emerald-200 font-semibold text-xs"
                                }
                              >
                                {config.status === "Active"
                                  ? "Disable"
                                  : "Enable"}
                              </Button>
                              <Button
                                onClick={() => {
                                  deleteItem("dsaProductConfigs", config.id);
                                  if (
                                    applicationProductFilter === config.product
                                  )
                                    setApplicationProductFilter("");
                                }}
                                size="sm"
                                type="button"
                                variant="danger"
                              >
                                Remove
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-3 grid gap-2 text-xs text-slate-500 md:grid-cols-2">
                        <span>URL: {config.loanUrl}</span>
                        <span>
                          Configured: {formatDate(config.configuredAt)}
                        </span>
                        <span>
                          Commission:{" "}
                          {config.ranges.length
                            ? config.ranges
                                .map((range) => formatCommissionDisplay(range))
                                .join(", ")
                            : "Not configured"}
                        </span>
                        <span>
                          Growth rule: current month must beat previous month
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  {dsa.operational_status === "ACTIVE"
                    ? "No products configured for this DSA yet."
                    : "Loan products will be available only after this DSA is verified and onboarded."}
                </p>
              )}
            </div>
          ) : null}
          {tab === "agents" && canManageAgents ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Manage Agents
                  </h3>
                  <p className="text-xs text-slate-500">
                    Agents listed here are linked only to {dsa.name}. New agents
                    are saved under this DSA.
                  </p>
                </div>
                <Button onClick={() => setCreatingAgent(true)} type="button">
                  <Plus className="h-4 w-4" />
                  New Agent
                </Button>
              </div>
              <DataTable
                actions={(item) => (
                  <ActionPair
                    onDelete={() => deleteItem("users", item.id)}
                    onEdit={() => setEditingAgent(item)}
                  />
                )}
                columns={dsaAgentColumns}
                emptyDescription={
                  dsaPortalUsersLoading
                    ? "Fetching authorized portal users from backend..."
                    : "Create an agent from this tab to attach it to this DSA."
                }
                emptyTitle={
                  dsaPortalUsersLoading
                    ? "Loading authorized users..."
                    : "No agents under this DSA"
                }
                items={
                  dsaPortalUsers.length > 0
                    ? dsaPortalUsers.map((u: any) => ({
                        id: String(u.user_id || u.mapping_id || u.id),
                        name: u.name || "Agent",
                        email: u.email || "—",
                        region: u.role_in_dsa || dsa.name,
                        status: u.deactivated_at
                          ? ("Disabled" as const)
                          : ("Active" as const),
                        lastLogin: u.created_at || new Date().toISOString(),
                        role: "DSA Agent" as const,
                      }))
                    : dsaAgents
                }
                pageSize={8}
                searchKeys={["name", "email", "region", "status"]}
              />
            </div>
          ) : null}
          {tab === "apps" ? (
            <div className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Applications by Product
                  </h3>
                  <p className="text-xs text-slate-500">
                    Sorted by product, then application number.
                  </p>
                </div>
                <Select
                  aria-label="application product"
                  className="sm:w-56"
                  onChange={(event) =>
                    setApplicationProductFilter(event.target.value)
                  }
                  value={effectiveApplicationProductFilter}
                >
                  <option value="">All products</option>
                  {configuredProducts.map((product) => (
                    <option key={product} value={product}>
                      {product}
                    </option>
                  ))}
                </Select>
              </div>
              {visibleApplications.length ? (
                visibleApplications.map((app) => (
                  <Link
                    className="flex items-center justify-between rounded-md border border-slate-100 p-3 hover:bg-slate-50"
                    href={`/applications/${app.id}`}
                    key={app.id}
                  >
                    <div>
                      <p className="font-semibold text-slate-950">
                        {app.applicationId}
                      </p>
                      <p className="text-sm text-slate-500">
                        {app.product} - {app.customer} -{" "}
                        {formatCurrency(app.loanAmount)}
                      </p>
                    </div>
                    <StatusBadge status={app.status} />
                  </Link>
                ))
              ) : (
                <p className="text-sm text-slate-500">
                  No applications sourced by this DSA yet.
                </p>
              )}
            </div>
          ) : null}
          {tab === "commission" ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Commission Payouts
                  </h3>
                  <p className="text-xs text-slate-500">
                    Monthly slab-based commission records for this partner.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    const month = new Date().toLocaleString("default", {
                      month: "short",
                      year: "numeric",
                    });
                    const total = commissions.reduce(
                      (sum, c) => sum + c.payout,
                      0,
                    );
                    const tax = Math.round(total * 0.18);
                    const net = total + tax;
                    const invoiceNum = `INV-${Date.now().toString().slice(-6)}`;

                    const invoice = {
                      id: `inv-${Date.now()}`,
                      invoiceNumber: invoiceNum,
                      dsaId: String(dsa.id),
                      dsaName: dsa.name,
                      dsaCode: getEffectiveDsaCode(dsa),
                      month,
                      grossAmount: total,
                      adjustmentAmount: 0,
                      taxAmount: tax,
                      netAmount: net,
                      requestedAmount: net,
                      status: "Raised by DSA" as const,
                      raisedBy: currentUser?.name ?? dsa.contact_person,
                      raisedByRole: (currentUser?.role ?? "DSA Partner") as any,
                      source: "Manual" as const,
                      remarks: `Auto-generated monthly invoice for ${month} from Commission Payouts.`,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                      history: [
                        {
                          id: `event-${Date.now()}`,
                          action: "Raised" as const,
                          actor: currentUser?.name ?? dsa.contact_person,
                          party: "DSA" as const,
                          amount: net,
                          at: new Date().toISOString(),
                          note: "Invoice generated from commission payout records.",
                        },
                      ],
                    };

                    createItem("dsaInvoices", invoice);
                    toast({
                      title: "Invoice Generated & Sent",
                      description: `Monthly invoice for ${month} (${formatCurrency(net)}) has been generated and dispatched to ${dsa.email}.`,
                      variant: "success",
                    });
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2 h-auto flex items-center gap-2"
                >
                  <BadgeIndianRupee className="h-4 w-4" />
                  Generate &amp; Send Monthly Invoice
                </Button>
              </div>
              {commissions.length ? (
                <div className="space-y-3">
                  {commissions.map((commission) => (
                    <div
                      className="grid gap-3 rounded-md border border-slate-100 p-3 md:grid-cols-4"
                      key={commission.id}
                    >
                      <DetailItem label="Month" value={commission.month} />
                      <DetailItem label="Product" value={commission.product} />
                      <DetailItem
                        label="Disbursed"
                        value={formatCurrency(commission.disbursedAmount)}
                      />
                      <DetailItem
                        label="Payout"
                        value={formatCurrency(commission.payout)}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No commission records found for this DSA yet.
                </p>
              )}

              <hr className="my-6 border-slate-200" />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Raised Invoices
                  </h3>
                  <p className="text-xs text-slate-500">
                    Invoices raised and their processing stages.
                  </p>
                </div>
              </div>
              <DataTable
                actions={(item) => (
                  <div className="flex justify-end gap-2">
                    <Button
                      onClick={() => setViewingInvoice(item)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Track
                    </Button>
                    {isBankUser &&
                    item.status !== "Approved" &&
                    item.status !== "Rejected" ? (
                      <>
                        <Button
                          onClick={() => openCounter(item)}
                          size="sm"
                          type="button"
                          variant="secondary"
                        >
                          Counter
                        </Button>
                        <Button
                          onClick={() => closeInvoice("Approved", item)}
                          size="sm"
                          type="button"
                        >
                          Approve
                        </Button>
                        <Button
                          onClick={() => closeInvoice("Rejected", item)}
                          size="sm"
                          type="button"
                          variant="danger"
                        >
                          Reject
                        </Button>
                      </>
                    ) : null}
                    {!isBankUser && item.status === "Countered by Bank" ? (
                      <>
                        <Button
                          onClick={() => openCounter(item)}
                          size="sm"
                          type="button"
                          variant="secondary"
                        >
                          Counter back
                        </Button>
                        <Button
                          onClick={() => {
                            const actor = currentUser?.name ?? dsa.name;
                            const event = makeInvoiceEvent(
                              "Approved",
                              actor,
                              "DSA",
                              item.requestedAmount,
                              "DSA accepted the bank counter proposal.",
                            );
                            updateItem("dsaInvoices", item.id, {
                              approvedAmount: item.requestedAmount,
                              history: [event, ...item.history],
                              status: "Approved",
                              updatedAt: event.at,
                            });
                          }}
                          size="sm"
                          type="button"
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-3 py-1.5 h-auto flex items-center justify-center"
                        >
                          Accept Proposal
                        </Button>
                      </>
                    ) : null}
                  </div>
                )}
                columns={[
                  {
                    cell: (item) => (
                      <span className="font-semibold text-blue-700">
                        {item.invoiceNumber}
                      </span>
                    ),
                    header: "Invoice",
                    key: "invoiceNumber",
                  },
                  { cell: (item) => item.month, header: "Month", key: "month" },
                  {
                    cell: (item) => formatCurrency(item.requestedAmount),
                    header: "Requested",
                    key: "requestedAmount",
                  },
                  {
                    cell: (item) =>
                      item.approvedAmount
                        ? formatCurrency(item.approvedAmount)
                        : "-",
                    header: "Approved",
                    key: "approvedAmount",
                  },
                  {
                    cell: (item) => <StatusBadge status={item.status} />,
                    header: "Status",
                    key: "status",
                  },
                  {
                    cell: (item) => renderInvoiceTracker(item.status),
                    header: "Track",
                    key: "track",
                  },
                ]}
                emptyDescription="No invoices generated or raised for this DSA yet."
                emptyTitle="No invoices found"
                items={store.dsaInvoices.filter(
                  (invoice) => invoice.dsaId === String(dsa.id),
                )}
                searchKeys={["invoiceNumber", "month", "status", "remarks"]}
              />
            </div>
          ) : null}
          {tab === "audit" ? (
            <div className="space-y-3">
              {audit.length ? (
                audit.map((item, idx) => {
                  const action =
                    item.action ||
                    item.event ||
                    item.description ||
                    "Activity logged";
                  const actor =
                    item.actor ||
                    item.user?.name ||
                    item.causer?.name ||
                    "System";
                  const atDate = item.at || item.created_at || item.createdAt;
                  const ip = item.ipAddress || item.ip_address || "Internal";

                  return (
                    <div
                      className="flex gap-3 rounded-md border border-slate-100 p-3"
                      key={item.id || idx}
                    >
                      <FileText className="mt-0.5 h-4 w-4 text-blue-600" />
                      <div>
                        <p className="font-medium text-slate-950">{action}</p>
                        <p className="text-sm text-slate-500">
                          {actor} · {formatDate(atDate)} · {ip}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-slate-500">
                  No activity logs recorded for this DSA yet.
                </p>
              )}
            </div>
          ) : null}
          {tab === "actions" ? (
            <div className="space-y-6">
              {/* Comprehensive Review Remarks & Authority Notes by Role */}
              <div data-tour="workflow-review-section" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 min-w-0 overflow-hidden">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700 shadow-2xs">
                      <ClipboardList className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                        DSA Approval Process &amp; Remarks
                      </h4>
                    </div>
                  </div>
                </div>

                {!dsa?.email_verified_at &&
                  dsa?.onboarding_status !== "REJECTED" &&
                  dsa?.onboarding_status !== "APPROVED" && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-amber-900">
                        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-amber-950">
                            Applicant Email &amp; Consent Verification Pending
                          </p>
                          <p className="text-amber-800 mt-0.5">
                            Submission across all approval stages is locked until the applicant accepts the consent declarations and verifies{" "}
                            <span className="font-semibold">{dsa?.email || "their registered email"}</span>.
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={resendingConsent}
                        onClick={handleResendConsentEmail}
                        className="shrink-0 h-8 text-xs font-semibold border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                      >
                        {resendingConsent ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                            Sending...
                          </>
                        ) : (
                          <>
                            <Mail className="h-3.5 w-3.5 mr-1.5" />
                            Resend Consent Email
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                <div className="space-y-3 min-w-0">
                  {[
                    {
                      level: 1,
                      roleBadge: "Maker",
                      name: "Maker Intake & Verification",
                      role: "Branch Maker",
                      status: resolveStageStatus(
                        1,
                        "LEVEL_1_MAKER",
                        l1Approval?.status,
                        "SUBMITTED",
                      ),
                      remarks: makerRemarks,
                      actionedAt: l1Approval?.actioned_at,
                    },
                    {
                      level: 2,
                      roleBadge: "Checker",
                      name: "Checker Due Diligence",
                      role: "Branch / Sub-Region Checker",
                      status: resolveStageStatus(
                        2,
                        "LEVEL_2_CHECKER",
                        l2Approval?.status,
                        "SUBMITTED",
                      ),
                      remarks: checkerRemarks,
                      actionedAt: l2Approval?.actioned_at,
                    },
                    {
                      level: 3,
                      roleBadge: "Sub-Region Head",
                      name: "Sub-Region Head Review",
                      role: "Sub-Region Head",
                      status: resolveStageStatus(
                        3,
                        "LEVEL_3_SUB_REGION_HEAD",
                        l3Approval?.status,
                        "RECOMMENDED",
                      ),
                      remarks: l3Remarks,
                      actionedAt: l3Approval?.actioned_at,
                    },
                    {
                      level: 4,
                      roleBadge: "DGM",
                      name: "DGM Recommendation",
                      role: "DGM (Conditional)",
                      status: resolveStageStatus(
                        4,
                        "LEVEL_4_DGM",
                        l4Approval?.status,
                        "RECOMMENDED",
                      ),
                      remarks: l4Remarks,
                      actionedAt: l4Approval?.actioned_at,
                    },
                    {
                      level: 5,
                      roleBadge: "Region Head",
                      name: "Region Head Review",
                      role: "Region Head",
                      status: resolveStageStatus(
                        5,
                        "LEVEL_5_REGION_HEAD",
                        l5Approval?.status,
                        "RECOMMENDED",
                      ),
                      remarks: l5Remarks,
                      actionedAt: l5Approval?.actioned_at,
                    },
                    {
                      level: 6,
                      roleBadge: "Credit Officer",
                      name: "HO Credit Appraisal",
                      role: "HO Credit Officer",
                      status: resolveStageStatus(
                        6,
                        "LEVEL_6_HO_CREDIT_OFFICER",
                        l6Approval?.status,
                        "RECOMMENDED",
                      ),
                      remarks: l6Remarks,
                      actionedAt: l6Approval?.actioned_at,
                    },
                    {
                      level: 7,
                      roleBadge: "Credit Head",
                      name: "HO Credit Head Final Sanction",
                      role: "HO Credit Head",
                      status: resolveStageStatus(
                        7,
                        "LEVEL_7_HO_CREDIT_HEAD",
                        l7Approval?.status,
                        workflowLevelInfo.isCompleted
                          ? "APPROVED"
                          : "RECOMMENDED",
                      ),
                      remarks: l7Remarks,
                      actionedAt: l7Approval?.actioned_at,
                    },
                  ].map((step) => {
                    const isDone =
                      step.status === "RECOMMENDED" ||
                      step.status === "SUBMITTED" ||
                      step.status === "APPROVED";
                    const isBypassed = step.status === "SKIPPED";
                    const isActive = step.status === "ACTIVE";
                    const isRejected = step.status === "REJECTED";
                    const isQuery =
                      step.status === "QUERY" || step.status === "QUERY_RAISED";
                    const isReturned =
                      step.status === "REVERTED" ||
                      step.status === "REALLOCATED" ||
                      step.status === "FORWARDED";

                    return (
                      <div
                        key={step.level}
                        className={cn(
                          "rounded-xl border p-4 transition-all shadow-2xs space-y-2.5 min-w-0 overflow-hidden",
                          isDone
                            ? "border-emerald-300/90 bg-emerald-50/30"
                            : isBypassed
                              ? "border-slate-200 bg-slate-50/70 opacity-80"
                              : isActive
                                ? "border-blue-300 bg-blue-50/50 ring-2 ring-blue-400/20 shadow-xs"
                                : isRejected
                                  ? "border-rose-300 bg-rose-50/40 ring-1 ring-rose-200/50"
                                  : "border-slate-200 bg-slate-50/20",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={cn(
                                "inline-flex items-center px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider",
                                isDone
                                  ? "bg-emerald-700 text-white"
                                  : isBypassed
                                    ? "bg-slate-500 text-white"
                                    : isActive
                                      ? "bg-blue-600 text-white"
                                      : isRejected
                                        ? "bg-rose-700 text-white"
                                        : "bg-slate-200 text-slate-700",
                              )}
                            >
                              {step.roleBadge}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {step.name}
                            </span>
                            <span className="text-xs text-slate-500 font-normal">
                              ({step.role})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {step.actionedAt && (
                              <span className="text-xs text-slate-500 font-medium">
                                {formatDate(step.actionedAt)}
                              </span>
                            )}
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border",
                                isDone
                                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                  : isBypassed
                                    ? "bg-slate-100 text-slate-600 border-slate-300"
                                    : isActive
                                      ? "bg-blue-100 text-blue-800 border-blue-300"
                                      : isQuery || isReturned
                                        ? "bg-amber-100 text-amber-800 border-amber-300"
                                        : isRejected
                                          ? "bg-rose-100 text-rose-800 border-rose-300"
                                          : "bg-slate-100 text-slate-500 border-slate-200",
                              )}
                            >
                              {isDone
                                ? step.level === 7
                                  ? "Sanctioned & Approved"
                                  : step.level === 1 || step.level === 2
                                    ? "Submitted"
                                    : "Recommended"
                                : isBypassed
                                  ? "Bypassed (No DGM)"
                                  : isActive
                                    ? "Active Review Queue"
                                    : isQuery
                                      ? "Query Raised"
                                      : isReturned
                                        ? step.status === "REVERTED"
                                          ? "Reverted"
                                          : step.status === "REALLOCATED"
                                            ? "Reallocated"
                                            : "Forwarded"
                                        : isRejected
                                          ? "Rejected"
                                          : "Pending Review"}
                            </span>
                          </div>
                        </div>

                        {!isCalledBackStep(step.status) && step.remarks ? (
                          <p className="text-sm font-bold text-slate-900 whitespace-pre-wrap leading-relaxed py-0.5 break-words [overflow-wrap:anywhere] break-all max-w-full">
                            &ldquo;{step.remarks}&rdquo;
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400 italic py-0.5">
                            {isActive
                              ? "Currently under review. Enter remarks and action decision below."
                              : isBypassed
                                ? "Bypassed per operational workflow rules."
                                : "Awaiting progression from prior review stages."}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Decision Buttons: Rendered per role authority and tour visibility */}
              {(workflowLevelInfo.canUserApprove ||
                isTourOpen ||
                isMakerUser ||
                isCheckerRole ||
                (!isMakerUser && !isCheckerRole)) &&
                !workflowLevelInfo.isCompleted &&
                dsa?.onboarding_status !== "APPROVED" &&
                !workflowLevelInfo.isRejected && (
                  <div className="mt-5 flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200">
                    {/* Role 1: Maker Actions */}
                    {isMakerUser && (
                      <>
                        <Button
                          data-tour="workflow-approve-btn"
                          disabled={actionLoading}
                          onClick={() => {
                            const blockReason = getWorkflowBlockReason();
                            if (blockReason) {
                              toast({
                                title: "Verification Incomplete",
                                description: blockReason,
                                variant: "warning",
                              });
                              return;
                            }
                            setApprovingDsa(dsa);
                          }}
                          size="sm"
                          className="font-bold text-xs py-2 px-4 h-auto shadow-sm flex items-center gap-1.5 transition-all bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          title="Submit to Checker"
                        >
                          <Check className="h-4 w-4" />
                          Submit to Checker
                        </Button>
                      </>
                    )}

                    {/* Role 2: Checker Actions */}
                    {isCheckerRole && !isMakerUser && (
                      <>
                        <Button
                          data-tour="workflow-approve-btn"
                          disabled={actionLoading}
                          onClick={() => {
                            const blockReason = getWorkflowBlockReason();
                            if (blockReason) {
                              toast({
                                title: "Verification Incomplete",
                                description: blockReason,
                                variant: "warning",
                              });
                              return;
                            }
                            setApprovingDsa(dsa);
                          }}
                          size="sm"
                          className="font-bold text-xs py-2 px-4 h-auto shadow-sm flex items-center gap-1.5 transition-all bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          title="Submit to Sub-Region Head"
                        >
                          <Check className="h-4 w-4" />
                          Submit to Sub-Region Head
                        </Button>
                        <Button
                          data-tour="workflow-raise-query-btn"
                          onClick={() => setQueryingDsa(dsa)}
                          size="sm"
                          variant="secondary"
                          className="bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 font-bold text-xs py-2 px-4 h-auto flex items-center gap-1.5 cursor-pointer"
                        >
                          <HelpCircle className="h-4 w-4 text-amber-600" />
                          Raise Query to Maker
                        </Button>
                        <Button
                          data-tour="workflow-reject-btn"
                          onClick={() => {
                            setRejectingDsa(dsa);
                            setRejectionReason("");
                            setRejectionStep("input");
                            setRejectionError("");
                          }}
                          size="sm"
                          variant="secondary"
                          className="bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-300 font-bold text-xs py-2 px-4 h-auto flex items-center gap-1.5 cursor-pointer"
                        >
                          <X className="h-4 w-4 text-rose-600" />
                          Reject Application
                        </Button>
                      </>
                    )}

                    {/* Role 3: Approver Actions (L3 - L7) */}
                    {!isMakerUser && !isCheckerRole && (
                      <>
                        <Button
                          data-tour="workflow-approve-btn"
                          disabled={actionLoading}
                          onClick={() => {
                            const blockReason = getWorkflowBlockReason();
                            if (blockReason) {
                              toast({
                                title: "Verification Incomplete",
                                description: blockReason,
                                variant: "warning",
                              });
                              return;
                            }
                            setApprovingDsa(dsa);
                          }}
                          size="sm"
                          className="font-bold text-xs py-2 px-4 h-auto shadow-sm flex items-center gap-1.5 transition-all bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          title={
                            workflowLevelInfo.currentLevel === 7
                              ? "Sanction & Approve"
                              : workflowLevelInfo.actionLabel || "Recommend Application"
                          }
                        >
                          <Check className="h-4 w-4" />
                          {workflowLevelInfo.currentLevel === 7
                            ? "Sanction & Approve"
                            : workflowLevelInfo.actionLabel || "Recommend Application"}
                        </Button>
                        <Button
                          data-tour="workflow-reallocate-btn"
                          onClick={openReAllocate}
                          size="sm"
                          variant="secondary"
                          title="Hand this case to another authority at Level 3, 4 or 5"
                          className="bg-violet-50 text-violet-800 hover:bg-violet-100 border border-violet-300 font-bold text-xs py-2 px-4 h-auto flex items-center gap-1.5 cursor-pointer"
                        >
                          <Users className="h-4 w-4 text-violet-600" />
                          Re-allocate
                        </Button>
                        <Button
                          data-tour="workflow-revert-btn"
                          onClick={() => setRevertingDsa(dsa)}
                          size="sm"
                          variant="secondary"
                          className="bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 font-bold text-xs py-2 px-4 h-auto flex items-center gap-1.5 cursor-pointer"
                        >
                          <Undo2 className="h-4 w-4 text-amber-600" />
                          {currentRevertTarget?.label || "Revert Application"}
                        </Button>
                        <Button
                          data-tour="workflow-reject-btn"
                          onClick={() => {
                            setRejectingDsa(dsa);
                            setRejectionReason("");
                            setRejectionStep("input");
                            setRejectionError("");
                          }}
                          size="sm"
                          variant="secondary"
                          className="bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-300 font-bold text-xs py-2 px-4 h-auto flex items-center gap-1.5 cursor-pointer"
                        >
                          <X className="h-4 w-4 text-rose-600" />
                          Reject Application
                        </Button>
                      </>
                    )}
                  </div>
                )}
            </div>
          ) : null}
        </CardContent>
      </Card>
      <Modal
        onClose={() => setCreatingAgent(false)}
        open={creatingAgent}
        title={`Create DSA agent - ${dsa.name}`}
      >
        <RecordForm<User>
          fields={agentFields}
          initialValue={{ region: dsa.name, status: "Active" }}
          onCancel={() => setCreatingAgent(false)}
          onSubmit={saveProfileAgent}
          submitLabel="Create agent"
        />
      </Modal>
      <Modal
        onClose={() => setEditingAgent(null)}
        open={Boolean(editingAgent)}
        title="Edit DSA agent"
      >
        {editingAgent ? (
          <RecordForm<User>
            fields={agentFields}
            initialValue={editingAgent}
            onCancel={() => setEditingAgent(null)}
            onSubmit={saveProfileAgentEdit}
            submitLabel="Save agent"
          />
        ) : null}
      </Modal>
      <Modal
        onClose={closeDecisionModals}
        open={Boolean(approvingDsa)}
        title={
          approvingDsa
            ? workflowLevelInfo.currentLevel === 7
              ? "Final Approval— HO Credit Head"
              : `Approve DSA Application`
            : ""
        }
        width="max-w-lg"
      >
        {approvingDsa ? (
          <div className="space-y-4">
            <Field>
              <Label
                htmlFor="approvalRemarks"
                className="flex items-center justify-between text-xs font-bold text-slate-700"
              >
                <span>
                  {workflowLevelInfo.currentLevel === 7
                    ? "Sanction Remarks"
                    : "Approval Remarks"}{" "}
                  <span className="text-rose-500">*</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono font-normal">
                  {approvalRemarks.length}/256
                </span>
              </Label>
              <textarea
                id="approvalRemarks"
                rows={3}
                maxLength={256}
                className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-sans leading-relaxed transition shadow-2xs"
                value={approvalRemarks}
                onChange={(event) => {
                  setApprovalRemarks(event.target.value.slice(0, 256));
                  setApprovalRemarksError("");
                }}
                placeholder={
                  workflowLevelInfo.currentLevel === 7
                    ? "Enter final sanction remarks (max 256 characters)..."
                    : "Enter approval remarks (max 256 characters)..."
                }
              />
              {approvalRemarksError ? (
                <p className="text-xs font-medium text-rose-600 mt-1">
                  {approvalRemarksError}
                </p>
              ) : null}
            </Field>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                variant="secondary"
                type="button"
                onClick={closeDecisionModals}
                className="h-9 px-4 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                className="h-9 px-5 font-bold transition-all bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
                type="button"
                disabled={actionLoading}
                onClick={async () => {
                  if (!approvalRemarks.trim()) {
                    setApprovalRemarksError("Please provide approval remarks.");
                    return;
                  }
                  const modalBlockReason = getWorkflowBlockReason();
                  if (modalBlockReason) {
                    toast({
                      title: "Verification Incomplete",
                      description: modalBlockReason,
                      variant: "warning",
                    });
                    setApprovalRemarksError(modalBlockReason);
                    return;
                  }

                  let updated: any = null;
                  if (workflowLevelInfo.currentLevel === 1) {
                    try {
                      updated = await submitMakerApplication(
                        approvingDsa.id,
                        approvalRemarks.trim(),
                      );
                    } catch {
                      updated = await updateDsaProfile(approvingDsa.id, {
                        action: "APPROVE",
                        remarks: approvalRemarks.trim(),
                      } as any);
                    }
                  } else if (workflowLevelInfo.currentLevel === 2) {
                    if (hasUnverifiedApplicantDocs) {
                      toast({
                        title: "Documents Verification Required",
                        description: `Cannot recommend to Sub-Region Head until all partner documents are verified by Checker (${applicantVerifiedDocsCount}/${applicantReviewDocs.length} checked).`,
                        variant: "warning",
                      });
                      setApprovalRemarksError(
                        "Please verify all partner documents in the Documents tab first.",
                      );
                      return;
                    }
                    if (hasUnverifiedDdlReport) {
                      toast({
                        title: "Due Diligence Report Verification Required",
                        description:
                          "Please view and verify the updated Due Diligence Review Report in the Documents tab before proceeding.",
                        variant: "warning",
                      });
                      setApprovalRemarksError(
                        "Please verify the updated Due Diligence Review Report in the Documents tab first.",
                      );
                      return;
                    }
                    if (hasUnremarkedDeviations) {
                      toast({
                        title: "Deviation Remarks Required",
                        description: `Cannot recommend to Sub-Region Head until remarks on all flagged deviations are submitted by Checker (${deviationRules.length - unremarkedDeviations.length}/${deviationRules.length} completed).`,
                        variant: "warning",
                      });
                      setApprovalRemarksError(
                        "Please submit remarks on all flagged deviations in the Deviations modal first.",
                      );
                      setViewingDeviationsModal(true);
                      return;
                    }
                    if (!hasCheckerDdNote) {
                      toast({
                        title: "Due Diligence Notes Required",
                        description:
                          "Please record due diligence observations before submitting recommendation.",
                        variant: "warning",
                      });
                      setApprovalRemarksError(
                        "Please enter due diligence observations in the Actions tab first.",
                      );
                      return;
                    }
                    if (!hasCheckerGeneratedReport) {
                      toast({
                        title: "Due Diligence Report Required",
                        description:
                          "Please submit the Due Diligence & Deviations Report before recommending to Sub-Region Head.",
                        variant: "warning",
                      });
                      setApprovalRemarksError(
                        "Please submit the Due Diligence Report in the Reports tab first.",
                      );
                      return;
                    }
                    try {
                      updated = await submitCheckerApplication(
                        approvingDsa.id,
                        {
                          remarks: approvalRemarks.trim(),
                          dd_note: {
                            observations:
                              checkerDdNote.trim() ||
                              savedCheckerDdNote?.observations ||
                              approvalRemarks.trim(),
                            remarks: approvalRemarks.trim(),
                            recommendation: "RECOMMEND",
                          },
                        },
                      );
                    } catch {
                      updated = await updateDsaProfile(approvingDsa.id, {
                        action: "APPROVE",
                        remarks: approvalRemarks.trim(),
                      } as any);
                    }
                  } else if (workflowLevelInfo.currentLevel === 3) {
                    try {
                      updated = await updateWorkflowAction(approvingDsa.id, {
                        action: "RECOMMEND",
                        remarks: approvalRemarks.trim(),
                      });
                    } catch {
                      updated = await updateDsaProfile(approvingDsa.id, {
                        action: "APPROVE",
                        remarks: approvalRemarks.trim(),
                      } as any);
                    }
                  } else {
                    try {
                      updated = await updateWorkflowAction(approvingDsa.id, {
                        action: workflowLevelInfo.isFinalStep
                          ? "APPROVE"
                          : "RECOMMEND",
                        remarks: approvalRemarks.trim(),
                      });
                    } catch {
                      updated = await updateDsaProfile(approvingDsa.id, {
                        action: "APPROVE",
                        remarks: approvalRemarks.trim(),
                      } as any);
                    }
                  }

                  if (updated) {
                    toast({
                      title:
                        workflowLevelInfo.currentLevel === 1
                          ? "Application Submitted to Checker"
                          : workflowLevelInfo.currentLevel === 2
                            ? "Application Submitted to Sub-Region Head"
                            : workflowLevelInfo.currentLevel === 3
                              ? "Recommended to DGM"
                              : workflowLevelInfo.currentLevel === 4
                                ? "Recommended to Region Head"
                                : workflowLevelInfo.currentLevel === 5
                                  ? "Recommended to HO Credit Officer"
                                  : workflowLevelInfo.currentLevel === 6
                                    ? "Appraisal Recommended to HO Credit Head"
                                    : "Application Advanced",
                      description:
                        workflowLevelInfo.currentLevel === 7
                          ? `Application #${approvingDsa.dsa_code || approvingDsa.code || approvingDsa.id} sanctioned. DSA Code allotted and Empanelment Letter generated.`
                          : `${approvingDsa.name} approved and forwarded to ${workflowLevelInfo.nextLevelName}.`,
                      variant: "success",
                    });
                    closeDecisionModals();
                    router.push("/dashboard");
                  }
                }}
              >
                {actionLoading
                  ? "Processing..."
                  : workflowLevelInfo.currentLevel === 1
                    ? "Confirm & Submit"
                    : workflowLevelInfo.currentLevel === 2
                      ? "Confirm & Submit"
                      : workflowLevelInfo.currentLevel === 3
                        ? "Confirm & Recommend"
                        : workflowLevelInfo.currentLevel === 4
                          ? "Confirm & Recommend"
                          : workflowLevelInfo.currentLevel === 5
                            ? "Confirm & Recommend"
                            : workflowLevelInfo.currentLevel === 6
                              ? "Confirm & Recommend"
                              : workflowLevelInfo.currentLevel === 7
                                ? "Final Approval"
                                : workflowLevelInfo.actionLabel}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        description=""
        onClose={closeDecisionModals}
        open={Boolean(queryingDsa)}
        title="Raise Query"
        width="max-w-lg"
      >
        <div className="space-y-4">
          <Field>
            <Label htmlFor="queryReason">Query details *</Label>
            <textarea
              id="queryReason"
              rows={3}
              className="w-full rounded-md border border-slate-200 p-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={queryReason}
              onChange={(event) => {
                setQueryReason(event.target.value);
                setQueryError("");
              }}
              placeholder="Enter query details (e.g. Bank statement signature missing, GST registration certificate unclear)"
            />
            {queryError ? (
              <p className="text-xs font-medium text-rose-600">{queryError}</p>
            ) : null}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              type="button"
              onClick={closeDecisionModals}
            >
              Cancel
            </Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold"
              type="button"
              disabled={actionLoading}
              onClick={async () => {
                if (queryingDsa) {
                  if (!queryReason.trim()) {
                    setQueryError(
                      "Please provide query details before submitting.",
                    );
                    return;
                  }
                  const updated = await raiseDsaQuery(queryingDsa.id, {
                    remarks: queryReason.trim(),
                  });
                  if (updated) {
                    // The case now belongs to the Maker, so this user no longer
                    // has a viewable case. Return to the list instead of
                    // landing on a "not at your stage" dead-end.
                    toast({
                      title: "Query Raised to Maker",
                      description: `Query submitted for ${queryingDsa.name}. Case returned to the Level 1 Maker for resolution.`,
                      variant: "success",
                    });
                    closeDecisionModals();
                    router.push("/dashboard");
                  }
                }
              }}
            >
              {actionLoading ? "Processing..." : "Submit Query"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        description=""
        onClose={closeDecisionModals}
        open={Boolean(rejectingDsa)}
        title={
          rejectionStep === "confirm"
            ? "Confirm Application Rejection (Double Validation)"
            : "Reject DSA Application"
        }
        width="max-w-lg"
      >
        {rejectionStep === "input" ? (
          <div className="space-y-4">
            <Field>
              <Label htmlFor="profileRejectionReason">
                Rejection reason <span className="text-rose-600">*</span>
              </Label>
              <textarea
                id="profileRejectionReason"
                rows={3}
                className="w-full rounded-md border border-slate-200 p-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                value={rejectionReason}
                onChange={(event) => {
                  setRejectionReason(event.target.value);
                  setRejectionError("");
                }}
                placeholder="Enter rejection reason"
                maxLength={2000}
              />
              <div className="flex justify-between items-center">
                {rejectionError ? (
                  <p className="text-xs font-medium text-rose-600">
                    {rejectionError}
                  </p>
                ) : (
                  <span />
                )}
                <span className="text-xs text-slate-400">
                  {rejectionReason.trim().length}/2000
                </span>
              </div>
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                type="button"
                onClick={closeDecisionModals}
              >
                Cancel
              </Button>
              <Button
                className="bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-1.5"
                type="button"
                disabled={actionLoading}
                onClick={async () => {
                  if (!rejectingDsa) return;
                  const trimmed = rejectionReason.trim();
                  if (!trimmed) {
                    setRejectionError(
                      "Rejection remark is mandatory and cannot be empty or whitespace only.",
                    );
                    return;
                  }
                  if (trimmed.length > 2000) {
                    setRejectionError(
                      "Rejection remark must not exceed 2000 characters.",
                    );
                    return;
                  }

                  try {
                    const res = await updateWorkflowAction(rejectingDsa.id, {
                      action: "REJECT",
                      remarks: trimmed,
                    });

                    // Check if backend returned confirmation_required (Step 1 response)
                    const isConfirmReq =
                      (res as any)?.status === "confirmation_required" ||
                      (res as any)?.requires_confirmation === true;

                    if (isConfirmReq) {
                      setRejectionConfirmationData((res as any)?.data || res);
                      setRejectionStep("confirm");
                      setRejectionError("");
                    } else if (res) {
                      toast({
                        title: "Application Rejected",
                        description: `Application #${rejectingDsa.code || rejectingDsa.id} has been rejected and moved to Maker bucket.`,
                        variant: "success",
                      });
                      closeDecisionModals();
                      // Rejected is a dead-end for every role — return to dashboard.
                      router.push("/dashboard");
                    }
                  } catch (err: any) {
                    setRejectionError(
                      err?.message || "Failed to initiate rejection.",
                    );
                  }
                }}
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Validating...
                  </>
                ) : (
                  <>
                    <X className="h-3.5 w-3.5" />
                    Reject Application
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          /* Step 2: Confirmation UI */
          <div className="space-y-4">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                Permanent Rejection Confirmation
              </div>
              <p className="text-xs text-rose-700 leading-relaxed">
                Are you sure you want to permanently reject application{" "}
                <strong className="font-mono text-rose-950">
                  {rejectingDsa?.code || `APP0000${rejectingDsa?.id}`}
                </strong>{" "}
                ({rejectingDsa?.name || rejectingDsa?.entity_name})?
              </p>
              <p className="text-[11px] text-rose-600 font-medium">
                âš ï¸ This is a terminal action. The application will be
                immediately moved to the <strong>Maker Rejected Bucket</strong>{" "}
                with the recorded remarks. No further workflow approvals or
                partner code generation will be possible.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-600 pb-1.5 border-b border-slate-200">
                <span className="font-semibold">
                  Reviewing Authority Stage:
                </span>
                <span className="font-bold text-slate-900">
                  {rejectionConfirmationData?.assigned_role ||
                    workflowLevelInfo.levelName}{" "}
                  (Level{" "}
                  {rejectionConfirmationData?.approval_level ||
                    workflowLevelInfo.currentLevel}
                  )
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-600 block mb-1">
                  Recorded Rejection Reason:
                </span>
                <p className="p-2 bg-white rounded border border-slate-200 text-slate-900 font-mono text-[11px] italic break-words">
                  "{rejectionConfirmationData?.remarks || rejectionReason}"
                </p>
              </div>
            </div>

            {rejectionError && (
              <p className="text-xs font-medium text-rose-600">
                {rejectionError}
              </p>
            )}

            <div className="flex justify-between items-center gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                type="button"
                onClick={() => {
                  setRejectionStep("input");
                  setRejectionError("");
                }}
                className="text-xs flex items-center gap-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Edit Reason
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  type="button"
                  onClick={closeDecisionModals}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-2 flex items-center gap-1.5 shadow-sm"
                  type="button"
                  disabled={actionLoading}
                  onClick={async () => {
                    if (!rejectingDsa) return;
                    try {
                      const updated = await updateWorkflowAction(
                        rejectingDsa.id,
                        {
                          action: "REJECT",
                          remarks: rejectionReason.trim(),
                          confirmed: true,
                        },
                      );
                      if (updated) {
                        toast({
                          title: "Application Rejected",
                          description: `Application #${rejectingDsa.code || rejectingDsa.id} has been permanently rejected and routed to Maker Bucket.`,
                          variant: "success",
                        });
                        closeDecisionModals();
                        // Rejected is a dead-end for every role — return to dashboard.
                        router.push("/dashboard");
                      }
                    } catch (err: any) {
                      setRejectionError(
                        err?.message || "Failed to confirm rejection.",
                      );
                    }
                  }}
                >
                  {actionLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    <>
                      <X className="h-3.5 w-3.5" />
                      Confirm &amp; Reject Permanently
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        onClose={() => setViewingLifecycleReason(null)}
        open={Boolean(
          viewingLifecycleReason &&
          canViewDsaLifecycleReason &&
          viewingLifecycleReason.statusReason,
        )}
        title={`${viewingLifecycleReason?.statusReasonAction ?? viewingLifecycleReason?.status ?? "Lifecycle"} reason`}
        width="max-w-md"
      >
        {viewingLifecycleReason ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 p-4">
              <div>
                <p className="text-sm font-semibold text-amber-950">
                  {viewingLifecycleReason.name}
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  {viewingLifecycleReason.statusReasonBy
                    ? `Recorded by ${viewingLifecycleReason.statusReasonBy}`
                    : "Recorded by internal user"}
                  {viewingLifecycleReason.statusReasonAt
                    ? ` on ${formatDate(viewingLifecycleReason.statusReasonAt)}`
                    : ""}
                </p>
              </div>
              <StatusBadge status={viewingLifecycleReason.status} />
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700">
              {viewingLifecycleReason.statusReason}
            </div>
            <div className="flex justify-end">
              <Button
                onClick={() => setViewingLifecycleReason(null)}
                type="button"
                variant="secondary"
              >
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        onClose={() => setDeletingDsa(null)}
        open={Boolean(deletingDsa)}
        title="Permanently delete DSA?"
        width="max-w-lg"
      >
        <div className="space-y-4">
          <div className="rounded-md border border-rose-200 bg-rose-50 p-4">
            <p className="text-sm font-semibold text-rose-900">
              {deletingDsa?.name}
            </p>
            <p className="mt-1 text-xs text-rose-800">
              This removes the DSA record and every linked product, lead,
              application, payout, and document record from the app.
            </p>
          </div>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <DetailItem
              label="Product configs"
              value={allProductConfigs.length}
            />
            <DetailItem label="Leads" value={leads.length} />
            <DetailItem label="Applications" value={applications.length} />
            <DetailItem label="Commissions" value={commissions.length} />
            <DetailItem label="Documents" value={linkedDocumentCount} />
            <DetailItem
              label="Verification checks"
              value={linkedVerificationCount}
            />
            <DetailItem label="Approval records" value={linkedApprovalCount} />
            <DetailItem label="User records" value={linkedUserCount} />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => setDeletingDsa(null)}
              type="button"
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!deletingDsa) return;
                deleteDsaCascade(deletingDsa.id);
                setDeletingDsa(null);
                router.push("/dashboard");
              }}
              type="button"
              variant="danger"
            >
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        onClose={closeLifecycleModals}
        open={Boolean(deactivatingDsa)}
        title="Deactivate DSA Partner?"
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to deactivate{" "}
            <span className="font-bold text-slate-800">
              {deactivatingDsa?.name}
            </span>
            ?
          </p>
          <p className="text-xs text-slate-500">
            This will suspend the DSA, disable their marketing journeys, and
            remove their name from dropdowns across the platform.
          </p>
          <Field>
            <Label htmlFor="deactivationReason">Deactivation reason</Label>
            <textarea
              id="deactivationReason"
              rows={3}
              className="w-full rounded-md border border-slate-200 p-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={lifecycleReason}
              onChange={(event) => {
                setLifecycleReason(event.target.value);
                setLifecycleReasonError("");
              }}
              placeholder="Enter reason visible to Branch, DSA Credit, and Super Admin"
            />
            {lifecycleReasonError ? (
              <p className="text-xs font-medium text-rose-600">
                {lifecycleReasonError}
              </p>
            ) : null}
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              onClick={closeLifecycleModals}
              type="button"
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (deactivatingDsa) {
                  const reason = lifecycleReason.trim();
                  if (!reason) {
                    setLifecycleReasonError(
                      "Add a reason before deactivating this DSA.",
                    );
                    return;
                  }
                  const updated = await updateDsaStatus(deactivatingDsa.id, {
                    operational_status: "SUSPENDED",
                    reason,
                  });
                  if (updated) {
                    await fetchDsaDetail(id);
                    closeLifecycleModals();
                  }
                }
              }}
              type="button"
              variant="danger"
              disabled={actionLoading}
            >
              {actionLoading ? "Processing..." : "Deactivate"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        onClose={closeLifecycleModals}
        open={Boolean(blacklistingDsa)}
        title="Blacklist DSA Partner?"
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to blacklist{" "}
            <span className="font-bold text-slate-800">
              {blacklistingDsa?.name}
            </span>
            ?
          </p>
          <p className="text-xs text-slate-500">
            This will put the partner in the blacklisted DSAs list, suspend
            their marketing journeys, and disable their access.
          </p>
          <Field>
            <Label htmlFor="blacklistReason">Blacklist reason</Label>
            <textarea
              id="blacklistReason"
              rows={3}
              className="w-full rounded-md border border-slate-200 p-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={lifecycleReason}
              onChange={(event) => {
                setLifecycleReason(event.target.value);
                setLifecycleReasonError("");
              }}
              placeholder="Enter reason visible to Branch, DSA Credit, and Super Admin"
            />
            {lifecycleReasonError ? (
              <p className="text-xs font-medium text-rose-600">
                {lifecycleReasonError}
              </p>
            ) : null}
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              onClick={closeLifecycleModals}
              type="button"
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (blacklistingDsa) {
                  const reason = lifecycleReason.trim();
                  if (!reason) {
                    setLifecycleReasonError(
                      "Add a reason before blacklisting this DSA.",
                    );
                    return;
                  }
                  const updated = await updateDsaStatus(blacklistingDsa.id, {
                    operational_status: "TERMINATED",
                    reason,
                  });
                  if (updated) {
                    await fetchDsaDetail(id);
                    closeLifecycleModals();
                  }
                }
              }}
              type="button"
              variant="danger"
              disabled={actionLoading}
            >
              {actionLoading ? "Processing..." : "Blacklist"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        onClose={() => setActivatingDsa(null)}
        open={Boolean(activatingDsa)}
        title="Reactivate DSA Partner?"
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to reactivate{" "}
            <span className="font-bold text-slate-800">
              {activatingDsa?.name}
            </span>
            ?
          </p>
          <p className="text-xs text-slate-500">
            This will set the DSA&apos;s status to Active and restore their
            availability in dropdowns and marketing journeys.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => setActivatingDsa(null)}
              type="button"
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (activatingDsa) {
                  const updated = await updateDsaStatus(activatingDsa.id, {
                    operational_status: "ACTIVE",
                    reason: "Reactivated by admin",
                  });
                  if (updated) {
                    await fetchDsaDetail(id);
                    setActivatingDsa(null);
                  }
                }
              }}
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              disabled={actionLoading}
            >
              {actionLoading ? "Processing..." : "Activate"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        onClose={() => setUnblacklistingDsa(null)}
        open={Boolean(unblacklistingDsa)}
        title="Remove DSA Partner from Blacklist?"
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to remove{" "}
            <span className="font-bold text-slate-800">
              {unblacklistingDsa?.name}
            </span>{" "}
            from the blacklist?
          </p>
          <p className="text-xs text-slate-500">
            This will restore their status to Active and make them available in
            dropdowns and marketing journeys again.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => setUnblacklistingDsa(null)}
              type="button"
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (unblacklistingDsa) {
                  const updated = await updateDsaStatus(unblacklistingDsa.id, {
                    operational_status: "ACTIVE",
                    reason: "Removed from blacklist",
                  });
                  if (updated) {
                    await fetchDsaDetail(id);
                    setUnblacklistingDsa(null);
                  }
                }
              }}
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              disabled={actionLoading}
            >
              {actionLoading ? "Processing..." : "Remove and Activate"}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        onClose={() => setViewingInvoice(null)}
        open={Boolean(viewingInvoice)}
        title="Invoice status tracker"
        width="max-w-2xl"
      >
        {viewingInvoice ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <p className="text-sm font-bold text-slate-950">
                  {viewingInvoice.invoiceNumber}
                </p>
                <p className="text-xs text-slate-500">
                  {viewingInvoice.month} · Requested by{" "}
                  {viewingInvoice.raisedBy}
                </p>
              </div>
              <StatusBadge status={viewingInvoice.status} />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Current status
              </p>
              {renderInvoiceTracker(viewingInvoice.status)}
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Activity logs
              </p>
              <div className="divide-y divide-slate-100 rounded-md border border-slate-150 bg-white">
                {viewingInvoice.history.map((event: any, idx: number) => (
                  <div className="p-3 text-xs" key={event.id || idx}>
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>
                        {event.action} by {event.party}
                      </span>
                      <span>{formatCurrency(event.amount)}</span>
                    </div>
                    <p className="text-slate-500 mt-1">
                      {event.actor} · {formatDate(event.at)}
                    </p>
                    {event.note ? (
                      <p className="mt-1 text-slate-700 italic border-l-2 border-slate-200 pl-2 bg-slate-50/50 p-1">
                        {event.note}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button
                onClick={() => setViewingInvoice(null)}
                type="button"
                variant="secondary"
              >
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        onClose={() => setCounterInvoice(null)}
        open={Boolean(counterInvoice)}
        title="Counter invoice claim"
        width="max-w-md"
      >
        <div className="space-y-4">
          <Field>
            <Label>Original claim</Label>
            <p className="text-sm font-semibold text-slate-900">
              {counterInvoice
                ? formatCurrency(counterInvoice.requestedAmount)
                : "-"}
            </p>
          </Field>
          <Field>
            <Label htmlFor="counterValue">
              Counter amount (gross net payout)
            </Label>
            <Input
              id="counterValue"
              onChange={(event) => setCounterAmount(event.target.value)}
              type="number"
              value={counterAmount}
            />
          </Field>
          <Field>
            <Label htmlFor="counterNote">Counter remarks / basis</Label>
            <textarea
              id="counterNote"
              rows={3}
              className="w-full rounded-md border border-slate-200 p-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={counterNote}
              onChange={(event) => setCounterNote(event.target.value)}
              placeholder="Provide reason for countering this invoice claim."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              onClick={() => setCounterInvoice(null)}
              type="button"
              variant="secondary"
            >
              Cancel
            </Button>
            <Button onClick={submitCounter} type="button">
              Submit Counter
            </Button>
          </div>
        </div>
      </Modal>

      {/* Document Viewer Modal */}
      <Modal
        onClose={() => setPreviewDoc(null)}
        open={Boolean(previewDoc)}
        title={
          previewDoc
            ? formatDocumentType(previewDoc.document_type, previewDoc)
            : "Document Preview"
        }
        description={
          previewDoc
            ? previewDoc.file_name
              ? `${previewDoc.file_name}${previewDoc.size ? ` · ${previewDoc.size}` : ""}`
              : ""
            : ""
        }
        width="max-w-5xl"
        className="h-[88vh] max-h-[88vh]"
        bodyClassName="overflow-hidden flex flex-col p-4 sm:p-5"
      >
        {previewDoc ? (
          <DocumentViewerBody
            key={
              previewDoc.id || previewDoc.file_name || previewDoc.document_type
            }
            previewDoc={previewDoc}
            dsaId={dsa?.id}
            isBankUser={isBankUser}
            effectiveStatus={getEffectiveDocStatus(previewDoc)}
            canVerifyDoc={canApproveDoc(previewDoc)}
            verificationRoleNote={
              isApplicationFormDocument(previewDoc)
                ? undefined
                : !canApproveDoc(previewDoc) &&
                    getEffectiveDocStatus(previewDoc) !== "Verified" &&
                    getEffectiveDocStatus(previewDoc) !== "Failed"
                  ? isDdReviewReportDocument(previewDoc)
                    ? "Only the Checker can verify the DD Review Report"
                    : "Read-only view"
                  : undefined
            }
            onVerify={async () => {
              if (!canApproveDoc(previewDoc)) return;
              const targetDoc = previewDoc;
              if (typeof targetDoc.id === "number") {
                const res = await updateDsaDocumentStatus(dsa.id, {
                  document_id: targetDoc.id,
                  status: "Verified",
                  remarks: `Verified by ${currentUser?.name || "Reviewer"} in viewer modal`,
                });
                await fetchBackendDocuments(true);
                await fetchDsaDetail(dsa.id);
                if (!res) return;
              }
              setManuallyVerifiedDocIds(
                (prev) => new Set([...prev, targetDoc.id]),
              );
              setCheckerVerifiedDocIds(
                (prev) => new Set([...prev, targetDoc.id]),
              );
              setManuallyFailedDocIds((prev) => {
                const next = new Set(prev);
                next.delete(targetDoc.id);
                return next;
              });
              setPreviewDoc(null);
              toast({
                title: "Document Checked",
                description: `${formatDocumentType(targetDoc.document_type, targetDoc)} has been checked successfully.`,
                variant: "success",
              });
            }}
            onReject={async () => {
              if (!canApproveDoc(previewDoc)) return;
              const targetDoc = previewDoc;
              if (typeof targetDoc.id === "number") {
                const res = await updateDsaDocumentStatus(dsa.id, {
                  document_id: targetDoc.id,
                  status: "Failed",
                  remarks: `Rejected by ${currentUser?.name || "Reviewer"} in viewer modal`,
                });
                await fetchBackendDocuments(true);
                await fetchDsaDetail(dsa.id);
                if (!res) return;
              }
              setManuallyFailedDocIds(
                (prev) => new Set([...prev, targetDoc.id]),
              );
              setManuallyVerifiedDocIds((prev) => {
                const next = new Set(prev);
                next.delete(targetDoc.id);
                return next;
              });
              setCheckerVerifiedDocIds((prev) => {
                const next = new Set(prev);
                next.delete(targetDoc.id);
                return next;
              });
              setPreviewDoc(null);
              toast({
                title: "Document Rejected",
                description: `${formatDocumentType(targetDoc.document_type, targetDoc)} has been marked as failed/rejected.`,
                variant: "warning",
              });
            }}
            onClose={() => setPreviewDoc(null)}
          />
        ) : null}
      </Modal>

      {/* Checker Due Diligence (DD) Note Modal (Level 2 through Level 7) */}
      <Modal
        onClose={() => setViewingDdNoteModal(false)}
        open={viewingDdNoteModal}
        title="Checker Due Diligence (DD) Review Note"
        description={`DSA #${getEffectiveDsaCode(dsa)} · ${dsa.name} · Submitted by Checker`}
        width="max-w-3xl"
      >
        <div className="space-y-4">
          {(() => {
            const note =
              savedCheckerDdNote ||
              dsa?.latest_due_diligence_note ||
              dsa?.due_diligence_notes?.[0] ||
              (dsa as any)?.dueDiligenceNotes?.[0] ||
              deviationReportData?.dd_note;

            return (
              <div className="space-y-4">
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300 uppercase tracking-wider">
                        Action: {note?.submitted_at ? "SUBMITTED" : "SUBMIT"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Submitted:{" "}
                      {note?.submitted_at
                        ? formatDate(note.submitted_at)
                        : "On Checker Review Completion"}{" "}
                      · By Checker ID:{" "}
                      {note?.checker_user_id || "Branch Checker"}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadDdNote}
                    className="text-xs font-bold h-8 px-3 flex items-center gap-1.5 bg-white shadow-sm hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-blue-600" />
                    Download Note (.txt)
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <FileCheck2 className="h-3.5 w-3.5 text-blue-600" />
                      Field &amp; Premise Investigation Observations
                    </h4>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 p-3 rounded-md border border-slate-100 min-h-[38px]">
                      {getCleanRemark(note?.observations || checkerDdNote)}
                    </p>
                  </div>

                  {getCleanRemark(note?.exception_remarks) && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-1.5 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        Exception / Deviation Justifications
                      </h4>
                      <p className="text-xs text-amber-800 leading-relaxed whitespace-pre-wrap">
                        {getCleanRemark(note.exception_remarks)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="flex justify-between items-center pt-3 border-t border-slate-150">
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={handleDownloadDdNote}
              className="text-xs font-semibold gap-1.5"
            >
              <Download className="h-3.5 w-3.5 text-slate-600" />
              Download DD Note (.txt)
            </Button>
            <Button
              onClick={() => setViewingDdNoteModal(false)}
              type="button"
              variant="secondary"
              size="sm"
              className="text-xs px-4"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Revert Application Modal (Levels 3 to 7; L1, L2 prohibited) */}
      <Modal
        onClose={closeDecisionModals}
        open={Boolean(revertingDsa) && canRevert}
        title={
          currentRevertTarget
            ? `Revert Application to ${currentRevertTarget.targetRole}`
            : "Revert Application"
        }
        description=""
        width="max-w-lg"
      >
        <div className="space-y-4">
          <Field>
            <Label htmlFor="revertRemarks">
              Revert Reason
              <span className="text-rose-500">*</span>
            </Label>
            <textarea
              id="revertRemarks"
              rows={3}
              className="w-full rounded-md border border-slate-200 p-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={revertReason}
              onChange={(e) => {
                setRevertReason(e.target.value);
                setRevertError("");
              }}
              placeholder="State the discrepancies or additional verification required before this application can be reconsidered."
            />
            {revertError ? (
              <p className="text-xs font-medium text-rose-600 mt-1">
                {revertError}
              </p>
            ) : null}
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              type="button"
              onClick={closeDecisionModals}
            >
              Cancel
            </Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs"
              type="button"
              disabled={actionLoading}
              onClick={async () => {
                if (!revertReason.trim()) {
                  setRevertError(
                    "Please enter a reason for reverting this application.",
                  );
                  return;
                }
                const res = await updateWorkflowAction(revertingDsa.id, {
                  action: "REVERT",
                  remarks: revertReason.trim(),
                });
                if (res) {
                  const targetLabel =
                    currentRevertTarget?.targetRole || "Previous Reviewer";
                  toast({
                    title: "Application Reverted",
                    description: `Application has been sent back to ${targetLabel}'s bucket.`,
                    variant: "warning",
                  });
                  closeDecisionModals();
                  // The case now sits at another authority's stage, so this
                  // user has no viewable case — return to dashboard.
                  router.push("/dashboard");
                }
              }}
            >
              {actionLoading
                ? "Processing..."
                : currentRevertTarget
                  ? `Confirm & ${currentRevertTarget.label}`
                  : "Confirm & Revert"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* -- Task 20C: RE_ALLOCATE modal ------------------------------------- */}
      <Modal
        description={``}
        onClose={closeDecisionModals}
        open={Boolean(reAllocatingDsa) && showReAllocate}
        title="Re-allocate to Another Authority"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reAllocateTarget">Re-allocate To *</Label>
            {eligibleLoading ? (
              <div className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-3 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading eligible authorities...
              </div>
            ) : eligibleUsers.length === 0 ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">
                No other eligible authority is available for this case.
              </div>
            ) : (
              <Select
                className="w-full"
                id="reAllocateTarget"
                onChange={(e) =>
                  setReAllocateTargetId(
                    e.target.value ? Number(e.target.value) : null,
                  )
                }
                value={reAllocateTargetId ? String(reAllocateTargetId) : ""}
              >
                <option value="">Select an authority...</option>
                {eligibleUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} &mdash; {u.role} (Level {u.level})
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reAllocateReason">Reason for Re-allocation *</Label>
            <textarea
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
              id="reAllocateReason"
              maxLength={2000}
              onChange={(e) => setReAllocateReason(e.target.value)}
              placeholder="e.g. Re-allocating to Region Head for expedited approval."
              rows={4}
              value={reAllocateReason}
            />
            <p className="text-[11px] text-slate-500">
              Maximum 2000 characters.
            </p>
          </div>

          {reAllocateError ? (
            <p className="flex items-start gap-1.5 text-xs font-medium text-rose-600">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {reAllocateError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              onClick={closeDecisionModals}
              size="sm"
              type="button"
              variant="secondary"
            >
              Cancel
            </Button>
            <Button
              disabled={
                action20CBusy || eligibleLoading || eligibleUsers.length === 0
              }
              onClick={submitReAllocate}
              size="sm"
              type="button"
              className="bg-violet-600 hover:bg-violet-700 text-white font-bold"
            >
              {action20CBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Users className="h-4 w-4" />
              )}
              Confirm Re-allocation
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        onClose={() => {
          setVerifyingAgreementAction(null);
          setAgreementDecisionRemarks("");
          setAgreementDecisionError("");
        }}
        open={
          Boolean(verifyingAgreementAction) &&
          isCheckerUserOrLevel &&
          (verifyingAgreementAction !== "APPROVE" ||
            String(dsa?.digital_acceptance_status || "").toUpperCase() ===
              "ACCEPTED")
        }
        title={
          verifyingAgreementAction === "APPROVE"
            ? "Approve Signed Agreement & Activate DSA Partner"
            : "Reject Scanned Signed Agreement Copy"
        }
        description={verifyingAgreementAction === "APPROVE" ? "" : ""}
        width="max-w-lg"
      >
        <div className="space-y-4">
          <Field>
            <Label htmlFor="agreementRemarks">
              {verifyingAgreementAction === "APPROVE"
                ? "Checking Remarks"
                : "Rejection Reason & Remarks *"}
            </Label>
            <textarea
              id="agreementRemarks"
              rows={3}
              className="w-full rounded-md border border-slate-200 p-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={agreementDecisionRemarks}
              onChange={(e) => {
                setAgreementDecisionRemarks(e.target.value);
                setAgreementDecisionError("");
              }}
              placeholder={
                verifyingAgreementAction === "APPROVE"
                  ? "e.g. Master agreement signatures and rubber stamp checked on all execution pages. Approved for partner activation."
                  : "e.g. Rubber stamp missing on page 3. Signatures on execution schedule unclear. Please affix firm stamp and re-upload."
              }
            />
            {agreementDecisionError ? (
              <p className="text-xs font-semibold text-rose-600 mt-1">
                {agreementDecisionError}
              </p>
            ) : null}
          </Field>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setVerifyingAgreementAction(null);
                setAgreementDecisionRemarks("");
                setAgreementDecisionError("");
              }}
              disabled={agreementSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={agreementSubmitting}
              onClick={handleSubmitAgreementDecision}
              className={cn(
                "text-xs font-semibold px-4 py-2 text-white",
                verifyingAgreementAction === "APPROVE"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700",
              )}
            >
              {agreementSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Processing...
                </>
              ) : verifyingAgreementAction === "APPROVE" ? (
                "Confirm & Activate Partner"
              ) : (
                "Confirm & Reject Copy"
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Policy Evaluation & Deviations Modal */}
      <Modal
        onClose={() => setViewingDeviationsModal(false)}
        open={viewingDeviationsModal}
        title="Policy Evaluation &amp; Deviation Details"
        width="max-w-6xl"
      >
        <div data-tour="deviations-modal-content" className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
          {deviationRules.length > 0 ? (
            <>
              {/* Top: Standard Policy Evaluation & Deviations Table */}
              <div className="overflow-x-auto border border-slate-300 rounded shadow-xs">
                <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                  <thead className="bg-slate-100">
                    <tr className="text-slate-800 font-bold border-b border-slate-300 text-left">
                      <th className="w-[20%] border border-slate-300 p-2">
                        Parameter
                      </th>
                      <th className="w-[26%] border border-slate-300 p-2">
                        Policy Requirement
                      </th>
                      <th className="w-[12%] border border-slate-300 p-2">
                        Actual Value
                      </th>
                      <th className="w-[30%] border border-slate-300 p-2">
                        Evaluation Remarks / Trigger
                      </th>
                      <th className="w-[12%] border border-slate-300 p-2 text-center">
                        Decision
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-amber-100/90 text-amber-950 font-bold border border-slate-300">
                      <td
                        colSpan={5}
                        className="p-2 border border-slate-300 text-amber-900"
                      >
                        Deviations Flagged (Discretionary Approval Required)
                      </td>
                    </tr>
                    {deviationRules.map((dev: any, idx: number) => {
                      return (
                        <tr key={idx} className="bg-white hover:bg-slate-50">
                          <td className="border border-slate-300 p-2 font-bold text-slate-900 align-top">
                            {dev.parameter ||
                              dev.rule_name ||
                              dev.rule_code ||
                              "N/A"}
                          </td>
                          <td className="border border-slate-300 p-2 text-slate-700 align-top">
                            {dev.policy ||
                              dev.expected_value ||
                              "Standard Criteria"}
                          </td>
                          <td className="border border-slate-300 p-2 font-mono text-slate-900 font-semibold align-top">
                            {dev.actual_value !== undefined &&
                            dev.actual_value !== null
                              ? String(dev.actual_value)
                              : "N/A"}
                          </td>
                          <td className="border border-slate-300 p-2 text-slate-700 align-top">
                            {dev.deviation_trigger ||
                              dev.remarks ||
                              "Deviation Flagged"}
                          </td>
                          <td className="border border-slate-300 p-2 text-center align-top">
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold border border-amber-300 bg-amber-100 text-amber-800 uppercase">
                              {dev.decision || "DEVIATION"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bottom: Separate Table of Deviation Parameter, Policy Requirement and Remark Input for Each Deviation */}
              <div className="space-y-4 pt-1">
                <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                    Authority Deviation Remarks
                  </h3>
                </div>

                {isCheckerLevel && hasUnverifiedDdlReport && (
                  <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-950 flex items-start gap-2.5 mb-2">
                    <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-red-900">
                        Due Diligence Report Verification Required
                      </p>
                      <p className="text-[11px] text-red-800 mt-0.5 leading-relaxed">
                        The Due Diligence Review Report in the Documents tab has
                        been updated and must be verified before saving
                        deviation remarks or proceeding with this workflow.
                      </p>
                    </div>
                  </div>
                )}

                {isCheckerLevel && hasUnremarkedDeviations && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-amber-900">
                        Checker Deviation Remarks Required (
                        {unremarkedDeviations.length} pending)
                      </p>
                      <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                        Per workflow validation, you must record and save
                        remarks on all flagged deviations before submitting your
                        Due Diligence Report or recommending this application to
                        Sub-Region Head.
                      </p>
                    </div>
                  </div>
                )}

                {deviationRules.map((dev: any, idx: number) => {
                  return (
                    <div
                      key={idx}
                      className="border border-slate-300 rounded-lg overflow-hidden bg-white shadow-xs"
                    >
                      {/* Multi-Level Remarks Table with Parameter and Policy Columns */}
                      <table className="w-full text-xs border-collapse border border-slate-300 table-fixed">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800 border-b border-slate-300 font-bold text-left">
                            <th className="py-2 px-3 w-[18%] border-r border-slate-300">
                              Deviation Parameter
                            </th>
                            <th className="py-2 px-3 w-[24%] border-r border-slate-300">
                              Policy Requirement
                            </th>
                            <th className="py-2 px-3 w-[22%] border-r border-slate-300">
                              Authority Role
                            </th>
                            <th className="py-2 px-3 w-[36%]">
                              Deviation Remark
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {DEVIATION_AUTHORITY_ROLES.map(
                            (
                              {
                                level: lvl,
                                role_name,
                                authority_title,
                                badgeClass,
                              },
                              roleIdx,
                            ) => {
                              const stateKey = getRemarkStateKey(dev, lvl, idx);
                              const remarkVal =
                                deviationRemarksState[stateKey] ?? "";
                              const isSaving = savingDeviationId === stateKey;
                              const status = deviationRemarkStatus[stateKey];
                              const canEditThisLevel =
                                canUserEditLevelRemark(lvl);

                              const savedRecord = Array.isArray(
                                dev.remarks_by_level,
                              )
                                ? dev.remarks_by_level.find(
                                    (r: any) => Number(r.level) === lvl,
                                  )
                                : lvl === 2 && dev.remark
                                  ? {
                                      remark: dev.remark,
                                      user_name:
                                        "Checker / Verification Authority",
                                      date: "",
                                    }
                                  : null;

                              return (
                                <tr
                                  key={lvl}
                                  className="align-top hover:bg-slate-50/50"
                                >
                                  {roleIdx === 0 && (
                                    <>
                                      <td
                                        rowSpan={
                                          DEVIATION_AUTHORITY_ROLES.length
                                        }
                                        className="p-3 border-r border-slate-300 bg-white align-top"
                                      >
                                        <div className="font-bold text-slate-900 text-xs sm:text-sm">
                                          {dev.parameter ||
                                            dev.rule_name ||
                                            dev.rule_code ||
                                            "Deviation Parameter"}
                                        </div>
                                        <div className="mt-1.5">
                                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold border border-amber-300 bg-amber-100 text-amber-800 uppercase">
                                            {dev.decision || "DEVIATION"}
                                          </span>
                                          {isCheckerLevel &&
                                            !hasCheckerRemarkForDeviation(
                                              dev,
                                            ) && (
                                              <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-600 text-white uppercase ml-1">
                                                Remark Required
                                              </span>
                                            )}
                                        </div>
                                        {dev.deviation_trigger ||
                                        dev.remarks ? (
                                          <div className="text-[11px] text-slate-500 font-normal mt-2 leading-relaxed">
                                            <span className="font-semibold text-slate-700">
                                              Trigger:
                                            </span>{" "}
                                            {dev.deviation_trigger ||
                                              dev.remarks}
                                          </div>
                                        ) : null}
                                      </td>
                                      <td
                                        rowSpan={
                                          DEVIATION_AUTHORITY_ROLES.length
                                        }
                                        className="p-3 border-r border-slate-300 bg-white align-top text-slate-700"
                                      >
                                        <div className="leading-relaxed">
                                          {dev.policy ||
                                            dev.expected_value ||
                                            "Standard Criteria"}
                                        </div>
                                        {dev.actual_value !== undefined &&
                                        dev.actual_value !== null ? (
                                          <div className="mt-2 text-slate-600 font-normal">
                                            <span className="font-semibold text-slate-700">
                                              Actual Value:
                                            </span>{" "}
                                            <span className="font-mono font-bold text-slate-900">
                                              {String(dev.actual_value)}
                                            </span>
                                          </div>
                                        ) : null}
                                      </td>
                                    </>
                                  )}
                                  <td className="p-3 border-r border-slate-300 bg-slate-50/40">
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${badgeClass}`}
                                    >
                                      L{lvl} &bull; {role_name}
                                    </span>
                                    <div className="text-[11px] text-slate-500 mt-1">
                                      {authority_title}
                                    </div>
                                    {savedRecord?.user_name && (
                                      <div className="text-[11px] text-slate-700 mt-1.5 font-medium">
                                        <div>{savedRecord.user_name}</div>
                                        {savedRecord.date && (
                                          <div className="text-[10px] text-slate-400 font-normal">
                                            {savedRecord.date}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                  <td className="p-3">
                                    {canEditThisLevel ? (
                                      <div className="space-y-1.5">
                                        <textarea
                                          value={remarkVal}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setDeviationRemarksState(
                                              (prev) => ({
                                                ...prev,
                                                [stateKey]: val,
                                              }),
                                            );
                                          }}
                                          disabled={isSaving}
                                          rows={2}
                                          maxLength={2000}
                                          placeholder={`Enter L${lvl} deviation justification & remarks...`}
                                          className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-amber-500 focus:border-amber-500 bg-white"
                                        />
                                        <div className="flex items-center justify-between">
                                          <span
                                            className={`text-[10px] ${remarkVal.length > 2000 ? "text-red-600 font-bold" : "text-slate-400"}`}
                                          >
                                            {remarkVal.length}/2000 characters
                                          </span>
                                          <Button
                                            type="button"
                                            size="sm"
                                            disabled={
                                              isSaving ||
                                              remarkVal.length > 2000
                                            }
                                            onClick={async () => {
                                              await handleSaveDeviationRemark(
                                                dev,
                                                lvl,
                                                idx,
                                              );
                                              await refreshDdReviewReport(true);
                                              if (dsa?.id) {
                                                fetchBackendDocuments(
                                                  true,
                                                ).catch(() => {});
                                              }
                                            }}
                                            className="h-6 px-3 text-[11px] bg-amber-600 hover:bg-amber-700 text-white font-medium"
                                          >
                                            {isSaving ? (
                                              <>
                                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                                Saving...
                                              </>
                                            ) : status?.success ? (
                                              <>
                                                <Check className="h-3 w-3 mr-1 text-emerald-300" />
                                                Saved
                                              </>
                                            ) : (
                                              "Save Remark"
                                            )}
                                          </Button>
                                        </div>
                                        {status?.error && (
                                          <p className="text-[11px] text-red-600 font-medium">
                                            {status.error}
                                          </p>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="text-slate-800 whitespace-pre-wrap leading-relaxed py-1 text-xs">
                                        {savedRecord?.remark ? (
                                          <span className="font-normal text-slate-800">
                                            {savedRecord.remark}
                                          </span>
                                        ) : (
                                          <span className="text-slate-400 italic text-[11px]">
                                            No remark submitted yet
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            },
                          )}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="border border-slate-200 rounded p-6 text-center text-xs text-slate-500">
              No policy deviations recorded for this application.
            </div>
          )}
          <div className="flex justify-end pt-2">
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => setViewingDeviationsModal(false)}
              className="text-xs"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
      {/* Due Diligence Review Report Modal */}
      <Modal
        onClose={() => setViewingDdReportModal(false)}
        open={viewingDdReportModal}
        title="Due Diligence Review Report"
        description={`DSA #${getEffectiveDsaCode(dsa)} · ${dsa.name} · ${dsa.dsa_type || "INDIVIDUAL"}`}
        width="max-w-4xl"
        className="h-[88vh] max-h-[88vh]"
        bodyClassName="overflow-hidden flex flex-col p-4 sm:p-5"
      >
        <DocumentViewerBody
          previewDoc={
            backendDocs.find(isDdReviewReportDocument) || {
              document_type: "DUE_DILIGENCE_REVIEW_REPORT",
              file_name: `dsa_dd_review_report_${dsa?.id || ""}.pdf`,
              owner_name: dsa?.name,
              status: hasCheckerGeneratedReport ? "Checked" : "Uploaded",
            }
          }
          dsaId={dsa?.id}
          isBankUser={isBankUser}
          effectiveStatus={hasCheckerGeneratedReport ? "Checked" : "Uploaded"}
          canVerifyDoc={false}
          showFooterClose={true}
          onClose={() => setViewingDdReportModal(false)}
        />
      </Modal>
      <TourOverlay
        isOpen={isTourOpen}
        activeRole={tourRole}
        onClose={() => {
          setIsTourOpen(false);
          setViewingDeviationsModal(false);
        }}
        onNavigateTab={(t) => setTab(t)}
        onNavigateAppFormSubTab={(st) => setAppFormSubTab(st)}
        onNavigateDocSubTab={(dst) => setDocSubTab(dst)}
        onOpenModal={(modal) => {
          if (modal === "deviations") {
            setViewingDeviationsModal(true);
          } else {
            setViewingDeviationsModal(false);
          }
        }}
      />
    </div>
  );
}
