"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  User,
  CheckCircle2,
  UploadCloud,
  FileText,
  Trash2,
  Plus,
  ArrowRight,
  ArrowLeft,
  Check,
  Building,
  Briefcase,
  Users,
  MapPin,
  Info,
  Loader2,
  ChevronDown,
  Download,
  Mail,
  MailCheck,
  RefreshCw,
  ExternalLink,
  Smartphone,
  Send,
  ShieldAlert,
  ShieldCheck,
  CreditCard,
  Sparkles,
  Home,
  TrendingUp,
} from "lucide-react";
import { adminApi } from "@/apis/admin";
import { authService } from "@/services/authService";
import { useMockStore } from "@/lib/store";
import { getActiveBranchCode, getUserBranchScopeSync, setActiveBranchCode } from "@/lib/branch-scope";
import type { DsaOnboardingDraft, DsaOnboardingDraftSavePayload } from "@/types/dsa";
import { useToast } from "@/components/ui/toast";
import { Button, Card, CardContent, DatePicker, Input, Label, Modal, Select } from "@/components/ui/primitives";
import { cn, formatDate, getEducationCertificateLabelForDsa, isQualificationRequiringCertificate } from "@/lib/utils";
import { withBasePath } from "@/lib/base-path";

export type OnboardingMode = "branch" | "self";
export type DsaType = "INDIVIDUAL" | "ENTITY";

interface DsaOnboardingFormProps {
  mode: OnboardingMode;
  onSuccess?: (dsa: any) => void;
}

interface Stakeholder {
  stakeholder_type: string;
  name: string;
  gender?: string;
  mobile_no: string;
  pan: string;
  aadhaar: string;
  din_dpin_no?: string;
  address?: string;
  state?: string;
  city?: string;
  pinCode?: string;
  date_of_birth?: string;
  qualification?: string;
  pan_verified?: boolean;
  name_locked?: boolean;
  dob_locked?: boolean;
}

interface AssociateConcern {
  associate_name: string;
  associate_address: string;
  associate_constitution: string;
  associate_nature_of_business: string;
}

const createEmptyAssociateConcern = (): AssociateConcern => ({
  associate_name: "",
  associate_address: "",
  associate_constitution: "",
  associate_nature_of_business: "",
});

const CONSTITUTION_OPTIONS = [
  { value: "Proprietorship", label: "Proprietorship / Sole Proprietorship" },
  { value: "Partnership", label: "Partnership Firm" },
  { value: "LLP", label: "Limited Liability Partnership (LLP)" },
  { value: "Pvt Ltd", label: "Private Limited Company" },
  { value: "Public Ltd", label: "Public Limited Company" },
  { value: "Trust", label: "Trust" },
  { value: "Co-op Society", label: "Co-operative Society" },
];

interface DocDef {
  type: string;
  label: string;
  required: boolean | ((state: any) => boolean);
  requirementLabel: string;
  staffOnly?: boolean;
}

const INDIVIDUAL_DOCS: DocDef[] = [
  { type: "recent_photograph", label: "Recent photograph", required: true, requirementLabel: "Mandatory" },
  { type: "pan_card", label: "PAN Card", required: true, requirementLabel: "Mandatory" },
  { type: "aadhaar_card_front", label: "Aadhaar Card (Front / Both Sides)", required: true, requirementLabel: "Mandatory" },
  { type: "aadhaar_card_back", label: "Aadhaar Card (Back Side)", required: false, requirementLabel: "Optional" },
  {
    type: "education_certificate",
    label: "Educational Qualification Certificate (Graduation)",
    required: (state) => isQualificationRequiringCertificate(state?.education_qualification),
    requirementLabel: "Optional (Mandatory for Graduate / PG / Professional)",
  },
  { type: "dsa_consent_dpdp", label: "DSA Consent Format (as per DPDP Act)", required: true, requirementLabel: "Mandatory" },
  { type: "visit_report", label: "Office Visit Report", required: false, requirementLabel: "Optional (Maker Review)", staffOnly: true },
  { type: "brief_profile", label: "Brief profile of DSA", required: false, requirementLabel: "Optional" },
  { type: "other_document", label: "Any other document", required: false, requirementLabel: "Optional" },
];

const ENTITY_DOCS: DocDef[] = [
  { type: "entity_pan_card", label: "Business Entity PAN Card", required: true, requirementLabel: "Mandatory" },
  { type: "stakeholder_photograph", label: "At least one Key Person / Partner / Director — Photograph", required: true, requirementLabel: "Mandatory" },
  { type: "stakeholder_pan_card", label: "At least one Key Person / Partner / Director — PAN Card", required: true, requirementLabel: "Mandatory" },
  { type: "stakeholder_aadhaar_card_front", label: "At least one Key Person / Partner / Director — Aadhaar Card (Front / Both Sides)", required: true, requirementLabel: "Mandatory" },
  { type: "stakeholder_aadhaar_card_back", label: "At least one Key Person / Partner / Director — Aadhaar Card (Back Side)", required: false, requirementLabel: "Optional" },
  {
    type: "education_certificate",
    label: "Educational Qualification Certificate (Graduation)",
    required: (state) =>
      isQualificationRequiringCertificate(state?.education_qualification) ||
      (Array.isArray(state?.stakeholders) &&
        state.stakeholders.some((s: any) => isQualificationRequiringCertificate(s?.qualification))),
    requirementLabel: "Optional (Mandatory for Graduate / PG / Professional)",
  },
  { type: "dsa_consent_dpdp", label: "DSA Consent Format (as per DPDP Act)", required: true, requirementLabel: "Mandatory" },
  { type: "partnership_deed", label: "Partnership Deed (if applicable)", required: false, requirementLabel: "Optional" },
  { type: "visit_report", label: "Office Visit Report", required: false, requirementLabel: "Optional (Maker Review)", staffOnly: true },
  { type: "brief_profile", label: "Brief profile of DSA entity", required: false, requirementLabel: "Optional" },
  { type: "other_document", label: "Any other document", required: false, requirementLabel: "Optional" },
];

const FALLBACK_TITLE_OPTIONS = [
  { key: "Mr.", label: "Mr." },
  { key: "Mrs.", label: "Mrs." },
  { key: "Ms.", label: "Ms." },
  { key: "M/s", label: "M/s" },
  { key: "Miss", label: "Miss" },
  { key: "Master", label: "Master" },
  { key: "Dr.", label: "Dr." },
];

const FALLBACK_EDUCATION_OPTIONS = [
  { key: "Professional Degree", label: "Professional Degree" },
  { key: "Post Graduate", label: "Post Graduate" },
  { key: "Graduate", label: "Graduate" },
  { key: "Undergraduate", label: "Undergraduate" },
  { key: "Diploma, ITI", label: "Diploma, ITI" },
  { key: "HSC & below", label: "HSC & below" },
];

const FALLBACK_STATE_OPTIONS = [
  { key: "Maharashtra", label: "Maharashtra" },
  { key: "Gujarat", label: "Gujarat" },
  { key: "Karnataka", label: "Karnataka" },
  { key: "Telangana", label: "Telangana" },
  { key: "Delhi", label: "Delhi" },
  { key: "Tamil Nadu", label: "Tamil Nadu" },
  { key: "Madhya Pradesh", label: "Madhya Pradesh" },
  { key: "Rajasthan", label: "Rajasthan" },
  { key: "Andhra Pradesh", label: "Andhra Pradesh" },
  { key: "Uttar Pradesh", label: "Uttar Pradesh" },
  { key: "West Bengal", label: "West Bengal" },
  { key: "Kerala", label: "Kerala" },
  { key: "Punjab", label: "Punjab" },
  { key: "Haryana", label: "Haryana" },
  { key: "Goa", label: "Goa" },
];

const FALLBACK_CITY_OPTIONS: Array<{ key: string; label: string; stateKey?: string }> = [
  // Maharashtra
  { key: "Mumbai", label: "Mumbai", stateKey: "MAHARASHTRA" },
  { key: "Pune", label: "Pune", stateKey: "MAHARASHTRA" },
  { key: "Nagpur", label: "Nagpur", stateKey: "MAHARASHTRA" },
  { key: "Nashik", label: "Nashik", stateKey: "MAHARASHTRA" },
  { key: "Aurangabad (Chhatrapati Sambhajinagar)", label: "Aurangabad (Chhatrapati Sambhajinagar)", stateKey: "MAHARASHTRA" },
  { key: "Thane", label: "Thane", stateKey: "MAHARASHTRA" },
  { key: "Navi Mumbai", label: "Navi Mumbai", stateKey: "MAHARASHTRA" },
  { key: "Kolhapur", label: "Kolhapur", stateKey: "MAHARASHTRA" },
  { key: "Solapur", label: "Solapur", stateKey: "MAHARASHTRA" },
  // Gujarat
  { key: "Ahmedabad", label: "Ahmedabad", stateKey: "GUJARAT" },
  { key: "Surat", label: "Surat", stateKey: "GUJARAT" },
  { key: "Vadodara", label: "Vadodara", stateKey: "GUJARAT" },
  { key: "Rajkot", label: "Rajkot", stateKey: "GUJARAT" },
  { key: "Gandhinagar", label: "Gandhinagar", stateKey: "GUJARAT" },
  // Karnataka
  { key: "Bengaluru", label: "Bengaluru", stateKey: "KARNATAKA" },
  { key: "Mysuru", label: "Mysuru", stateKey: "KARNATAKA" },
  { key: "Hubballi", label: "Hubballi", stateKey: "KARNATAKA" },
  // Telangana
  { key: "Hyderabad", label: "Hyderabad", stateKey: "TELANGANA" },
  { key: "Secunderabad", label: "Secunderabad", stateKey: "TELANGANA" },
  // Delhi
  { key: "New Delhi", label: "New Delhi", stateKey: "DELHI" },
  { key: "Delhi", label: "Delhi", stateKey: "DELHI" },
  // Tamil Nadu
  { key: "Chennai", label: "Chennai", stateKey: "TAMIL_NADU" },
  { key: "Coimbatore", label: "Coimbatore", stateKey: "TAMIL_NADU" },
  // Madhya Pradesh
  { key: "Indore", label: "Indore", stateKey: "MADHYA_PRADESH" },
  { key: "Bhopal", label: "Bhopal", stateKey: "MADHYA_PRADESH" },
  // Rajasthan
  { key: "Jaipur", label: "Jaipur", stateKey: "RAJASTHAN" },
  // Uttar Pradesh
  { key: "Lucknow", label: "Lucknow", stateKey: "UTTAR_PRADESH" },
  { key: "Kanpur", label: "Kanpur", stateKey: "UTTAR_PRADESH" },
  { key: "Noida", label: "Noida", stateKey: "UTTAR_PRADESH" },
  // West Bengal
  { key: "Kolkata", label: "Kolkata", stateKey: "WEST_BENGAL" },
  // Kerala
  { key: "Kochi", label: "Kochi", stateKey: "KERALA" },
  // Goa
  { key: "Panaji", label: "Panaji", stateKey: "GOA" },
];

const DEFAULT_BUSINESS_LICENSE_OPTIONS = [
  { key: "SHOP_ACT", label: "Shop Act" },
  { key: "UDYAM", label: "Udyam" },
];

function CheckboxDropdown({
  id,
  options,
  selectedKeys,
  onChange,
  placeholder = "Select Business License(s)",
  className,
}: {
  id?: string;
  options: { key: string; label: string }[];
  selectedKeys: string[];
  onChange: (keys: string[]) => void;
  placeholder?: string;
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleToggle = (key: string) => {
    if (selectedKeys.includes(key)) {
      onChange(selectedKeys.filter((k) => k !== key));
    } else {
      onChange([...selectedKeys, key]);
    }
  };

  const handleSelectAll = () => {
    onChange(options.map((o) => o.key));
  };

  const handleClearAll = () => {
    onChange([]);
  };

  const selectedLabels = useMemo(() => {
    return selectedKeys
      .map((k) => options.find((o) => o.key === k)?.label || k)
      .filter(Boolean);
  }, [selectedKeys, options]);

  return (
    <div className={`relative w-full ${className || ""}`} ref={containerRef}>
      <button
        id={id}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-9 w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50 disabled:pointer-events-none disabled:bg-slate-50"
      >
        <div className="flex items-center gap-1.5 overflow-hidden text-left truncate">
          {selectedKeys.length === 0 ? (
            <span className="text-slate-400 font-normal truncate">{placeholder}</span>
          ) : (
            <div className="flex items-center gap-1.5 truncate">
              <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 shrink-0">
                {selectedKeys.length} selected
              </span>
              <span className="truncate text-slate-700 font-medium max-w-[180px] sm:max-w-[260px]">
                {selectedLabels.join(", ")}
              </span>
            </div>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1 rounded-lg border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-black/5">
          <div className="flex items-center justify-between pb-2 px-1 border-b border-slate-100 text-[11px]">
            <span className="font-semibold text-slate-600">
              {selectedKeys.length} of {options.length} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-blue-600 hover:text-blue-800 font-medium transition-colors"
              >
                Select All
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-slate-500 hover:text-rose-600 font-medium transition-colors"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="mt-1.5 max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
            {options.map((opt) => {
              const isChecked = selectedKeys.includes(opt.key);
              return (
                <label
                  key={opt.key}
                  className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                    isChecked
                      ? "bg-blue-50 text-blue-900 font-medium"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggle(opt.key)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span className="flex-1 select-none leading-tight">{opt.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const getDraftKey = (mode: string, userId?: string | number | null) =>
  userId ? `cosmos_dsa_onboarding_v2_${mode}_${userId}` : `cosmos_dsa_onboarding_v2_${mode}`;
const SELF_DRAFT_TOKEN_KEY = "cosmos_self_onboarding_draft_token";

function generateSelfDraftToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  }
  return `selfdraft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
}

function getDraftStepLabel(stepNum: number, type: string): string {
  const labels: Record<number, string> = {
    1: "DSA Type & Identity",
    2: "Address & Premises",
    3: "Bank Details",
    4: type === "ENTITY" ? "Entity Stakeholders" : "References",
    5: "Document Uploads",
    6: "Review & Submit",
  };
  return labels[stepNum] || "In Progress";
}

/** Completed years from an ISO (YYYY-MM-DD) DOB. Blank when DOB is missing/invalid. */
export function ageFromIsoDob(iso: string): string {
  if (!iso) return "";
  const dob = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const beforeBirthday = now.getMonth() - dob.getMonth() < 0 ||
    (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? String(age) : "";
}

function maskAadhaar(val: string): string {
  if (!val) return "";
  const raw = val.replace(/[^0-9Xx]/g, "");
  if (raw.length < 4) return val;
  const last4 = raw.slice(-4);
  return `XXXX-XXXX-${last4}`;
}

function base64ToFile(base64: string, filename: string): File {
  try {
    const arr = base64.split(",");
    const mime = arr[0].match(/:(.*?);/)?.[1] || "application/octet-stream";
    const bstr = atob(arr[1] || "");
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  } catch {
    return new File([], filename, { type: "application/octet-stream" });
  }
}

function parseUploadedDocs(rawDocs: any): Record<string, { file: File; base64: string; name: string; size: string }> {
  if (!rawDocs || typeof rawDocs !== "object") return {};
  const result: Record<string, { file: File; base64: string; name: string; size: string }> = {};
  for (const [key, val] of Object.entries(rawDocs as Record<string, any>)) {
    if (val && typeof val === "object" && val.base64 && val.name) {
      result[key] = {
        file: base64ToFile(val.base64, val.name),
        base64: val.base64,
        name: val.name,
        size: val.size || "Attached",
      };
    }
  }
  return result;
}

function readDraft(mode: string, userId?: string | number | null): any {
  if (typeof window === "undefined") return null;
  try {
    const key = getDraftKey(mode, userId);
    const raw = sessionStorage.getItem(key) || localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getDocDisplayLabel(key: string, docList?: DocDef[]): string {
  const found = docList?.find((d) => d.type === key);
  if (found) return found.label;

  const map: Record<string, string> = {
    pan_card: "PAN Card",
    aadhaar_card: "Aadhaar Card",
    aadhaar_card_front: "Aadhaar Card (Front / Both Sides)",
    aadhaar_card_back: "Aadhaar Card (Back Side)",
    recent_photograph: "Recent Photograph",
    education_certificate: "Educational Qualification Certificate",
    dsa_consent_dpdp: "DSA Consent & Declaration (DPDP Act)",
    visit_report: "Office Visit Report",
    brief_profile: "Brief Profile of DSA",
    itr_returns: "IT Returns with Computation",
    other_document: "Other Supporting Document",
    gst_certificate: "GST Certificate",
    rent_agreement: "Rent Agreement (Residence / office as applicable)",
    address_proof: "Address Proof",
    experience_certificate: "Experience / Empanelment Certificate",
    board_resolution: "Board Resolution",
    business_license_shop_act: "Shop Act License",
    business_license_udyam: "Udyam Registration Certificate",
    business_license: "Registered Business License",
    entity_pan_card: "Entity PAN Card",
    stakeholder_photograph: "Key Person / Director Photograph",
    stakeholder_pan_card: "Key Person / Director PAN Card",
    stakeholder_aadhaar_card: "Key Person / Director Aadhaar Card",
    stakeholder_aadhaar_card_front: "Key Person / Director Aadhaar Card (Front / Both Sides)",
    stakeholder_aadhaar_card_back: "Key Person / Director Aadhaar Card (Back Side)",
    bank_proof: "Bank Account Proof / Cancelled Cheque",
  };

  if (map[key]) return map[key];

  if (key.startsWith("business_license_")) {
    const sub = key.replace("business_license_", "").replace(/_/g, " ").toUpperCase();
    return `Registered Business Proof (${sub})`;
  }

  return key
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export function DsaOnboardingForm({ mode, onSuccess }: DsaOnboardingFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { createItem, currentUser } = useMockStore();

  const [isMounted, setIsMounted] = useState<boolean>(false);

  const [step, setStep] = useState<number>(1);
  const [dsaType, setDsaType] = useState<DsaType>("INDIVIDUAL");
  const [branches, setBranches] = useState<any[]>([]);
  const [loadingBranches, setLoadingBranches] = useState<boolean>(true);
  const [branchId, setBranchId] = useState<string>("");

  const subscribeToActiveBranch = useCallback((callback: () => void) => {
    if (typeof window === "undefined") return () => {};
    window.addEventListener("branch:change", callback);
    window.addEventListener("user:refreshed", callback);
    window.addEventListener("storage", callback);
    return () => {
      window.removeEventListener("branch:change", callback);
      window.removeEventListener("user:refreshed", callback);
      window.removeEventListener("storage", callback);
    };
  }, []);

  const activeBranchCode = useSyncExternalStore(
    subscribeToActiveBranch,
    () => (mode === "branch" ? getActiveBranchCode() : ""),
    () => (mode === "branch" ? "ALL" : "")
  );

  const branchScope = useMemo(
    () => getUserBranchScopeSync(currentUser, branches),
    [currentUser, branches]
  );

  // For makers/checkers, only show their assigned branches in the form dropdown
  const visibleBranches = useMemo(() => {
    if (!branchScope.isBranchRestricted || branchScope.branchCodes.length === 0) return branches;
    return branches.filter((b: any) =>
      branchScope.branchCodes.includes(String(b.branch_code || "").trim().toUpperCase())
    );
  }, [branches, branchScope]);

  const normalizedActiveBranchCode = activeBranchCode.trim().toUpperCase();
  const isValidTopBranchSelected = Boolean(
    normalizedActiveBranchCode &&
    normalizedActiveBranchCode !== "ALL" &&
    branchScope.branchCodes.includes(normalizedActiveBranchCode)
  );
  const requiresTopBranchSelection = Boolean(
    mode === "branch" &&
    branchScope.isBranchRestricted &&
    branchScope.assignedBranches.length > 0 &&
    !isValidTopBranchSelected
  );

  // Derive branchId cleanly from top-bar selection in branch mode (zero setState-in-effect, never fallback on "ALL")
  const effectiveBranchId = useMemo(() => {
    if (mode !== "branch") return branchId;
    if (branches.length === 0) return "";
    if (branchScope.isBranchRestricted && branchScope.assignedBranches.length > 0) {
      if (!isValidTopBranchSelected) return "";
      const match = branches.find(
        (b: { branch_code?: string }) =>
          String(b.branch_code || "").trim().toUpperCase() === normalizedActiveBranchCode
      );
      return match ? String(match.id ?? match.branch_id ?? "") : "";
    }
    if (isValidTopBranchSelected) {
      const match = branches.find(
        (b: { branch_code?: string }) =>
          String(b.branch_code || "").trim().toUpperCase() === normalizedActiveBranchCode
      );
      if (match) return String(match.id ?? match.branch_id ?? "");
    }
    const userBranchCode = (
      authService.getUser()?.branch_code ||
      authService.getUser()?.branch_codes?.[0] ||
      ""
    )
      .trim()
      .toUpperCase();
    const assignedBranch = userBranchCode
      ? branches.find(
          (b: { branch_code?: string }) =>
            String(b.branch_code || "").trim().toUpperCase() === userBranchCode
        )
      : null;
    const preferred = assignedBranch || branches[0];
    return String(preferred.id ?? preferred.branch_id ?? "");
  }, [mode, branchId, branches, branchScope, isValidTopBranchSelected, normalizedActiveBranchCode]);

  const activeAssignedBranchInfo = useMemo(() => {
    const matched = branches.find(
      (b: { id?: number | string; branch_id?: number | string }) =>
        String(b.id ?? b.branch_id) === String(effectiveBranchId)
    );
    if (matched) return matched;
    if (!normalizedActiveBranchCode || normalizedActiveBranchCode === "ALL") return null;
    return (
      branchScope.assignedBranches.find(
        (b) => b.branch_code.toUpperCase() === normalizedActiveBranchCode
      ) || null
    );
  }, [branches, effectiveBranchId, normalizedActiveBranchCode, branchScope.assignedBranches]);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedDsa, setSubmittedDsa] = useState<any | null>(null);
  const [createdDsaId, setCreatedDsaId] = useState<number | string | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<number | null>(null);
  const [draftLoading, setDraftLoading] = useState<boolean>(false);
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [selfView, setSelfView] = useState<"form" | "draft">("form");
  const [selfDraft, setSelfDraft] = useState<DsaOnboardingDraft | null>(null);
  const [selfDraftActive, setSelfDraftActive] = useState<boolean>(mode !== "self");
  const [deleteSelfDraftOpen, setDeleteSelfDraftOpen] = useState<boolean>(false);
  const [deletingSelfDraft, setDeletingSelfDraft] = useState<boolean>(false);

  const activeDraftIdRef = useRef<number | null>(null);
  const draftUpdatedAtRef = useRef<string | null>(null);
  const submittedDsaRecordRef = useRef<any | null>(null);
  const uploadedDocKeysRef = useRef<Set<string>>(new Set());
  const selfDraftTokenRef = useRef<string | null>(null);
  const selfDraftExistsRef = useRef<boolean>(false);
  const selfDraftActiveRef = useRef<boolean>(mode !== "self");
  const draftHydratedRef = useRef<boolean>(false);
  const draftSaveInFlightRef = useRef<boolean>(false);
  const draftSavePromiseRef = useRef<Promise<void> | null>(null);
  const draftEpochRef = useRef<number>(0);
  const branchKycTempIdRef = useRef<string | null>(null);
  const pendingDraftSaveRef = useRef<DsaOnboardingDraftSavePayload | null>(null);
  const lastSavedDraftJsonRef = useRef<string>("");
  const submittedDsaRef = useRef<boolean>(false);
  const prevStepRef = useRef<number>(1);
  const resumedDraftBranchRef = useRef<{ branchId?: number | null; branchCode?: string | null } | null>(null);

  useEffect(() => {
    activeDraftIdRef.current = activeDraftId;
  }, [activeDraftId]);

  useEffect(() => {
    selfDraftExistsRef.current = Boolean(selfDraft);
  }, [selfDraft]);

  useEffect(() => {
    selfDraftActiveRef.current = selfDraftActive;
  }, [selfDraftActive]);

  useEffect(() => {
    submittedDsaRef.current = Boolean(submittedDsa);
  }, [submittedDsa]);

  // Self-Onboarding OTP verification state
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [otpVerified, setOtpVerified] = useState<boolean>(mode === "branch");
  const [otpValue, setOtpValue] = useState<string>("");
  const [otpReferenceId, setOtpReferenceId] = useState<string>("");
  const [isSendingOtp, setIsSendingOtp] = useState<boolean>(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<boolean>(false);
  const [emailOtpSent, setEmailOtpSent] = useState<boolean>(false);
  const [emailDeliveryNote, setEmailDeliveryNote] = useState<string>("");
  const [smsDeliveryNote, setSmsDeliveryNote] = useState<string>("");
  const [selfEmail, setSelfEmail] = useState<string>("");

  // Form Fields - Individual
  const [applicantTitle, setApplicantTitle] = useState<string>("");
  const [titleOptions, setTitleOptions] = useState<{ key: string; label: string }[]>(FALLBACK_TITLE_OPTIONS);
  const [loadingTitle, setLoadingTitle] = useState<boolean>(false);
  const [firstName, setFirstName] = useState<string>("");
  const [middleName, setMiddleName] = useState<string>("");
  const [lastName, setLastName] = useState<string>("");
  const [dateOfBirth, setDateOfBirth] = useState<string>(""); // ISO YYYY-MM-DD for payload
  const [displayDob, setDisplayDob] = useState<string>("");   // DD/MM/YYYY for display
  const [aadhaarNo, setAadhaarNo] = useState<string>("");
  const [isAadhaarFocused, setIsAadhaarFocused] = useState<boolean>(false);
  // Age is derived from DOB. Only kept as its own editable field when DOB is absent
  // (e.g. PAN response returned no DOB), which is why it starts blank.
  const [age, setAge] = useState<string>("");
  const [educationQualification, setEducationQualification] = useState<string>("");
  const [educationOptions, setEducationOptions] = useState<{ key: string; label: string }[]>(FALLBACK_EDUCATION_OPTIONS);
  const [loadingEducation, setLoadingEducation] = useState<boolean>(false);

  // Form Fields - Entity
  const [entityName, setEntityName] = useState<string>("");
  const [constitution, setConstitution] = useState<string>("");
  const [natureOfBusiness, setNatureOfBusiness] = useState<string>("");
  const [dateOfRegistration, setDateOfRegistration] = useState<string>("");
  const [stakeholders, setStakeholders] = useState<Stakeholder[]>([
    {
      stakeholder_type: "",
      name: "",
      gender: "",
      mobile_no: "",
      pan: "",
      aadhaar: "",
      din_dpin_no: "",
      address: "",
      state: "",
      city: "",
      pinCode: "",
    },
  ]);
  const [associateConcerns, setAssociateConcerns] = useState<AssociateConcern[]>([
    createEmptyAssociateConcern(),
  ]);
  const [establishmentYear, setEstablishmentYear] = useState<string>("");
  const [keyPersonDetails, setKeyPersonDetails] = useState<string>("");

  // Common Identity / Contact
  const [pan, setPan] = useState<string>("");
  const [isVerifyingPan, setIsVerifyingPan] = useState<boolean>(false);
  const [panVerified, setPanVerified] = useState<boolean>(false);
  const [panVerificationData, setPanVerificationData] = useState<{
    fullName?: string;
    aadhaarLinked?: string;
    maskedAadhaar?: string;
    category?: string;
    email?: string;
    referenceId?: string;
    panAutofilledFields?: {
      firstName?: boolean;
      lastName?: boolean;
      dob?: boolean;
      aadhaar?: boolean;
      entityName?: boolean;
    };
  } | null>(null);
  const [extraItrYears, setExtraItrYears] = useState<number[]>([2]);
  const availableFinancialYears = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    // Exactly matches ItrPolicy.php: lastCompletedStart is month < 4 ? year - 2 : year - 1
    const lastCompletedStart = currentMonth < 4 ? currentYear - 2 : currentYear - 1;
    const years: string[] = [];
    for (let start = lastCompletedStart; start >= lastCompletedStart - 5; start--) {
      const endYearShort = String((start + 1) % 100).padStart(2, "0");
      years.push(`${start}-${endYearShort}`);
    }
    return years;
  }, []);
  const [itrFinancialYears, setItrFinancialYears] = useState<Record<string, string>>(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const lastCompletedStart = currentMonth < 4 ? currentYear - 2 : currentYear - 1;
    const y0 = `${lastCompletedStart}-${String((lastCompletedStart + 1) % 100).padStart(2, "0")}`;
    const y1 = `${lastCompletedStart - 1}-${String(lastCompletedStart % 100).padStart(2, "0")}`;
    const y2 = `${lastCompletedStart - 2}-${String((lastCompletedStart - 1) % 100).padStart(2, "0")}`;
    return {
      itr_year_1: y0,
      itr_year_2: y1,
      itr_year_3: y2,
    };
  });
  const [showAadhaarBack, setShowAadhaarBack] = useState<boolean>(false);
  const [verifyingStakeholderIdx, setVerifyingStakeholderIdx] = useState<number | null>(null);
  const [email, setEmail] = useState<string>("");
  const [mobile, setMobile] = useState<string>("");
  const [contactPerson, setContactPerson] = useState<string>("");
  const [gstApplicable, setGstApplicable] = useState<boolean>(false);
  const [gstNumber, setGstNumber] = useState<string>("");
  const [shopActNumber, setShopActNumber] = useState<string>("");
  const [udyamNumber, setUdyamNumber] = useState<string>("");
  const [experienceYears, setExperienceYears] = useState<string>("0");
  const [priorExperienceDetails, setPriorExperienceDetails] = useState<string>("");
  const [selectedLicenses, setSelectedLicenses] = useState<string[]>([]);
  const [businessLicenseOptions, setBusinessLicenseOptions] = useState<Array<{ key: string; label: string }>>(DEFAULT_BUSINESS_LICENSE_OPTIONS);
  const hasExperience = experienceYears !== "0" && experienceYears !== "";
  const hasLicense = selectedLicenses.length > 0;

  // Address Details
  const [address, setAddress] = useState<string>("");
  const [city, setCity] = useState<string>("");
  const [stateName, setStateName] = useState<string>("");
  const [pincode, setPincode] = useState<string>("");
  const [isOfficeSameAsResidence, setIsOfficeSameAsResidence] = useState<boolean>(true);
  const [officeAddress, setOfficeAddress] = useState<string>("");
  const [officeCity, setOfficeCity] = useState<string>("");
  const [officeStateName, setOfficeStateName] = useState<string>("");
  const [officePincode, setOfficePincode] = useState<string>("");
  const [businessPremisesOwnership, setBusinessPremisesOwnership] = useState<"" | "Owned" | "Rented">("");
  const [stateOptions, setStateOptions] = useState<Array<{ key: string; label: string }>>(FALLBACK_STATE_OPTIONS);
  const [cityOptions, setCityOptions] = useState<Array<{ key: string; label: string; stateKey?: string }>>(FALLBACK_CITY_OPTIONS);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);

  // Banking Details
  const [bankName, setBankName] = useState<string>("");
  const [accountName, setAccountName] = useState<string>("");
  const [accountNumber, setAccountNumber] = useState<string>("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState<string>("");
  const [accountType, setAccountType] = useState<string>("");
  const [ifsc, setIfsc] = useState<string>("");

  // Entity Financial Highlights & Experience with other Banks
  const [lastFinancialYear, setLastFinancialYear] = useState<string>("2026-27");
  const [lastFyNetSales, setLastFyNetSales] = useState<string>("");
  const [lastFyNetProfitAfterTax, setLastFyNetProfitAfterTax] = useState<string>("");
  const [otherBanksExperience, setOtherBanksExperience] = useState<Array<{
    bank_or_institution_name: string;
    empanelment_since_year: string;
    empanelled_loan_products: string;
    products_mobilized_last_3_years: string;
    avg_ticket_size_lakhs: string;
    commission_rate_percent: string;
    avg_disbursed_proposals_per_month: string;
  }>>([
    {
      bank_or_institution_name: "",
      empanelment_since_year: "",
      empanelled_loan_products: "",
      products_mobilized_last_3_years: "",
      avg_ticket_size_lakhs: "",
      commission_rate_percent: "",
      avg_disbursed_proposals_per_month: "",
    },
  ]);

  const addBankExperience = () => {
    setOtherBanksExperience((prev) => [
      ...prev,
      {
        bank_or_institution_name: "",
        empanelment_since_year: "",
        empanelled_loan_products: "",
        products_mobilized_last_3_years: "",
        avg_ticket_size_lakhs: "",
        commission_rate_percent: "",
        avg_disbursed_proposals_per_month: "",
      },
    ]);
  };

  const removeBankExperience = (index: number) => {
    setOtherBanksExperience((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const updateBankExperience = (index: number, field: string, value: string) => {
    setOtherBanksExperience((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = { ...updated[index], [field]: value };
      }
      return updated;
    });
  };

  // References
  const [reference1Name, setReference1Name] = useState<string>("");
  const [reference1Contact, setReference1Contact] = useState<string>("");
  const [reference2Name, setReference2Name] = useState<string>("");
  const [reference2Contact, setReference2Contact] = useState<string>("");

  // Documents State
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, { file: File; base64: string; name: string; size: string }>>({});
  const [visitReportRemarks, setVisitReportRemarks] = useState<string>("");

  // Declaration
  const [declarationAgreed, setDeclarationAgreed] = useState<boolean>(false);

  // Switch between GST and Non-GST business proofs cleanly
  const handleGstToggle = (applicable: boolean) => {
    setGstApplicable(applicable);
    if (applicable) {
      setSelectedLicenses([]);
      setShopActNumber("");
      setUdyamNumber("");
      setUploadedDocs((prev) => {
        const next = { ...prev };
        delete next["business_license_shop_act"];
        delete next["business_license_udyam"];
        return next;
      });
    } else {
      setGstNumber("");
      setUploadedDocs((prev) => {
        const next = { ...prev };
        delete next["gst_certificate"];
        return next;
      });
    }
  };

  // Mark client mount to eliminate hydration mismatch
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Fetch branches on mount and initialize selection for self mode
  useEffect(() => {
    let mounted = true;
    setLoadingBranches(true);
    adminApi.getBranchesDropdown()
      .then((res: any) => {
        const list = res?.data ?? res ?? [];
        if (mounted && Array.isArray(list) && list.length > 0) {
          setBranches(list);
          if (mode === "self") {
            setBranchId((curr) => {
              if (curr && list.some((b: any) => String(b.id ?? b.branch_id) === String(curr))) {
                return curr;
              }
              const activeCode = getActiveBranchCode();
              if (activeCode && activeCode !== "ALL") {
                const activeMatch = list.find(
                  (b: any) => String(b.branch_code || "").trim().toUpperCase() === activeCode.trim().toUpperCase()
                );
                if (activeMatch) return String(activeMatch.id ?? activeMatch.branch_id ?? "");
              }
              const userBranchCode = (authService.getUser()?.branch_code || authService.getUser()?.branch_codes?.[0] || "").trim().toUpperCase();
              const assignedBranch = userBranchCode
                ? list.find((b: any) => String(b.branch_code || "").trim().toUpperCase() === userBranchCode)
                : null;
              const preferred = assignedBranch || list[0];
              return String(preferred.id ?? preferred.branch_id ?? "");
            });
          }
        }
      })
      .catch(() => {
        if (mounted) {
          const fallback = [
            { id: 1, branch_name: "Main Branch", branch_code: "BR001" },
          ];
          setBranches(fallback);
          if (mode === "self") {
            setBranchId((curr) => curr || "1");
          }
        }
      })
      .finally(() => {
        if (mounted) setLoadingBranches(false);
      });
    return () => {
      mounted = false;
    };
  }, [mode]);

  // Fetch title options from master values API
  useEffect(() => {
    let mounted = true;
    setLoadingTitle(true);
    adminApi
      .getMasterValuesDropdown("title")
      .then((res: any) => {
        if (!mounted) return;
        const items = Array.isArray(res) ? res : res?.data || [];
        if (items.length > 0) {
          setTitleOptions(
            items.map((item: any) => ({
              key: item.meta_value || item.meta_key,
              label: item.meta_value || item.meta_key,
            }))
          );
        }
      })
      .catch(() => {
        // Retain fallback options
      })
      .finally(() => {
        if (mounted) setLoadingTitle(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Fetch education qualifications from master values API
  useEffect(() => {
    let mounted = true;
    setLoadingEducation(true);
    adminApi
      .getMasterValuesDropdown("education")
      .then((res: any) => {
        if (!mounted) return;
        const items = Array.isArray(res) ? res : res?.data || [];
        if (items.length > 0) {
          setEducationOptions(
            items.map((item: any) => ({
              key: item.meta_value || item.meta_key,
              label: item.meta_value || item.meta_key,
            }))
          );
        }
      })
      .catch(() => {
        // Retain fallback options
      })
      .finally(() => {
        if (mounted) setLoadingEducation(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Fetch states and cities from master values API
  useEffect(() => {
    let mounted = true;
    setLoadingStates(true);
    adminApi
      .getMasterValuesDropdown("state")
      .then((res: any) => {
        if (!mounted) return;
        const items = Array.isArray(res) ? res : res?.data || [];
        if (items.length > 0) {
          setStateOptions(
            items.map((item: any) => ({
              key: item.meta_value || item.meta_key,
              label: item.meta_value || item.meta_key,
            }))
          );
        }
      })
      .catch(() => {
        // Retain fallback state options
      })
      .finally(() => {
        if (mounted) setLoadingStates(false);
      });

    setLoadingCities(true);
    adminApi
      .getMasterValuesDropdown("city")
      .then((res: any) => {
        if (!mounted) return;
        const items = Array.isArray(res) ? res : res?.data || [];
        if (items.length > 0) {
          setCityOptions(
            items.map((item: any) => {
              const metaKey = String(item.meta_key || "");
              const statePrefix = metaKey.includes(":") ? metaKey.split(":")[0] : "";
              return {
                key: item.meta_value || item.meta_key,
                label: item.meta_value || item.meta_key,
                stateKey: statePrefix,
              };
            })
          );
        }
      })
      .catch(() => {
        // Retain fallback city options
      })
      .finally(() => {
        if (mounted) setLoadingCities(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // State-wise filtered city options for Residence Address
  const stateCodeForResidence = useMemo(() => {
    if (!stateName) return "";
    return stateName.toUpperCase().replace(/[\s-]+/g, "_");
  }, [stateName]);

  const availableResidenceCities = useMemo(() => {
    if (!stateCodeForResidence) return [];
    return cityOptions.filter((c) => c.stateKey === stateCodeForResidence);
  }, [stateCodeForResidence, cityOptions]);

  const resolvedResidenceCityOptions = useMemo(() => {
    if (city && !availableResidenceCities.some((o) => o.key === city)) {
      return [{ key: city, label: city, stateKey: stateCodeForResidence }, ...availableResidenceCities];
    }
    return availableResidenceCities;
  }, [city, availableResidenceCities, stateCodeForResidence]);

  const handleStateChange = (newState: string) => {
    setStateName(newState);
    if (isOfficeSameAsResidence) {
      setOfficeStateName(newState);
    }
    if (!newState) {
      setCity("");
      if (isOfficeSameAsResidence) setOfficeCity("");
      return;
    }
    const newCode = newState.toUpperCase().replace(/[\s-]+/g, "_");
    const matchingCities = cityOptions.filter((c) => c.stateKey === newCode);
    if (city && matchingCities.length > 0 && !matchingCities.some((c) => c.key === city)) {
      setCity("");
      if (isOfficeSameAsResidence) setOfficeCity("");
    }
  };

  // State-wise filtered city options for Office Address
  const stateCodeForOffice = useMemo(() => {
    if (!officeStateName) return "";
    return officeStateName.toUpperCase().replace(/[\s-]+/g, "_");
  }, [officeStateName]);

  const availableOfficeCities = useMemo(() => {
    if (!stateCodeForOffice) return [];
    return cityOptions.filter((c) => c.stateKey === stateCodeForOffice);
  }, [stateCodeForOffice, cityOptions]);

  const resolvedOfficeCityOptions = useMemo(() => {
    if (officeCity && !availableOfficeCities.some((o) => o.key === officeCity)) {
      return [{ key: officeCity, label: officeCity, stateKey: stateCodeForOffice }, ...availableOfficeCities];
    }
    return availableOfficeCities;
  }, [officeCity, availableOfficeCities, stateCodeForOffice]);

  const handleOfficeStateChange = (newState: string) => {
    setOfficeStateName(newState);
    if (!newState) {
      setOfficeCity("");
      return;
    }
    const newCode = newState.toUpperCase().replace(/[\s-]+/g, "_");
    const matchingCities = cityOptions.filter((c) => c.stateKey === newCode);
    if (officeCity && matchingCities.length > 0 && !matchingCities.some((c) => c.key === officeCity)) {
      setOfficeCity("");
    }
  };

  const resolvedStateOptions = useMemo(() => {
    if (stateName && !stateOptions.some((o) => o.key === stateName)) {
      return [{ key: stateName, label: stateName }, ...stateOptions];
    }
    return stateOptions;
  }, [stateName, stateOptions]);

  const resolvedOfficeStateOptions = useMemo(() => {
    if (officeStateName && !stateOptions.some((o) => o.key === officeStateName)) {
      return [{ key: officeStateName, label: officeStateName }, ...stateOptions];
    }
    return stateOptions;
  }, [officeStateName, stateOptions]);

  // PAN autofill is authoritative for Aadhaar: once populated from verified PAN the field is locked.
  // If the PAN response carried no Aadhaar it stays blank and remains completely editable for manual entry.
  const isAadhaarLocked = Boolean(
    panVerified &&
    (panVerificationData?.panAutofilledFields?.aadhaar || panVerificationData?.maskedAadhaar)
  );

  // Age is shown read-only whenever it can be derived from DOB, and remains
  // completely editable when DOB is blank.
  const derivedAge = ageFromIsoDob(dateOfBirth);
  const resolvedAge = derivedAge || age;
  const isAgeLocked = Boolean(derivedAge);

  const isProprietorshipEntity = dsaType === "ENTITY" && Boolean(constitution && constitution.toLowerCase().includes("proprietor"));
  const isFirstNameLocked = Boolean(!isProprietorshipEntity && panVerified && (panVerificationData?.panAutofilledFields?.firstName || firstName));
  const isLastNameLocked = Boolean(!isProprietorshipEntity && panVerified && (panVerificationData?.panAutofilledFields?.lastName || lastName));
  const isDobLocked = Boolean(!isProprietorshipEntity && panVerified && (panVerificationData?.panAutofilledFields?.dob || dateOfBirth));
  const isEntityNameLocked = Boolean(!isProprietorshipEntity && panVerified && (panVerificationData?.panAutofilledFields?.entityName || entityName));

  // Mirror DOB into age. Clearing DOB leaves a manual age editable; the derived value
  // always takes precedence so the two can never disagree.
  useEffect(() => {
    if (derivedAge) setAge(derivedAge);
  }, [derivedAge]);

  // Keep office address in sync when "Keep same as residential" toggle is active (Individual only).
  useEffect(() => {
    if (dsaType === "INDIVIDUAL" && isOfficeSameAsResidence) {
      setOfficeAddress(address);
      setOfficeStateName(stateName);
      setOfficeCity(city);
      setOfficePincode(pincode);
    }
  }, [dsaType, isOfficeSameAsResidence, address, stateName, city, pincode]);

  // For Entity DSA, keep address in sync with officeAddress so that any internal consumers or validation
  // referring to address always see the office address.
  useEffect(() => {
    if (dsaType === "ENTITY") {
      setAddress(officeAddress);
      setStateName(officeStateName);
      setCity(officeCity);
      setPincode(officePincode);
    }
  }, [dsaType, officeAddress, officeStateName, officeCity, officePincode]);

  // Ensure branchId always resolves to a valid existing branch in self mode
  useEffect(() => {
    if (mode === "branch") return;
    if (branches.length > 0) {
      const exists = branches.some((b: any) => String(b.id ?? b.branch_id) === String(branchId));
      if (!exists) {
        setBranchId(String(branches[0].id ?? branches[0].branch_id ?? ""));
      }
    }
  }, [branches, branchId, mode]);

  // Keep contact person updated for Individual DSA
  useEffect(() => {
    if (dsaType === "INDIVIDUAL") {
      const full = [firstName, lastName].filter(Boolean).join(" ");
      if (full) setContactPerson(full);
    }
  }, [firstName, lastName, dsaType]);

  // Ensure top-bar branch scope matches resumed backend draft once branch list loads
  useEffect(() => {
    if (mode !== "branch" || branches.length === 0 || !resumedDraftBranchRef.current) return;
    const { branchId: targetId, branchCode: targetCode } = resumedDraftBranchRef.current;
    const matched = branches.find(
      (b: any) =>
        (targetId != null && String(b.id ?? b.branch_id) === String(targetId)) ||
        (targetCode && String(b.branch_code || "").trim().toUpperCase() === targetCode.trim().toUpperCase())
    );
    if (matched?.branch_code) {
      setActiveBranchCode(String(matched.branch_code));
      resumedDraftBranchRef.current = null;
    }
  }, [mode, branches]);

  // Helper to apply draft fields from either backend draft or local session draft
  const applyDraftPayload = useCallback((data: Record<string, any>) => {
    if (!data || typeof data !== "object") return;
    if (data.submittedDsa) {
      setSubmittedDsa(data.submittedDsa);
      return;
    }
    if (data.createdDsaId && mode === "self") setCreatedDsaId(data.createdDsaId);
    if (typeof data.draftKycTempId === "string" && data.draftKycTempId.trim()) {
      branchKycTempIdRef.current = data.draftKycTempId.trim();
    }
    if (data.step) setStep(data.step);
    if (data.dsaType) setDsaType(data.dsaType);
    if (data.branchId && mode === "self") setBranchId(data.branchId);
    if (data.otpSent !== undefined) setOtpSent(Boolean(data.otpSent));
    if (data.otpVerified !== undefined) setOtpVerified(Boolean(data.otpVerified));
    if (data.uploadedDocs) setUploadedDocs(parseUploadedDocs(data.uploadedDocs));
    if (Array.isArray(data.extraItrYears)) {
      const years = [...data.extraItrYears];
      if (data.uploadedDocs?.itr_year_2 && !years.includes(2)) years.push(2);
      setExtraItrYears(years.sort((a, b) => a - b));
    } else if (data.extraItrYears === undefined) {
      setExtraItrYears([2]);
    }
    if (data.itrFinancialYears && typeof data.itrFinancialYears === "object") setItrFinancialYears(data.itrFinancialYears);
    if (data.applicantTitle !== undefined) setApplicantTitle(data.applicantTitle);
    if (data.firstName !== undefined) setFirstName(data.firstName);
    if (data.middleName !== undefined) setMiddleName(data.middleName);
    if (data.lastName !== undefined) setLastName(data.lastName);
    if (data.dateOfBirth !== undefined) {
      setDateOfBirth(data.dateOfBirth);
      if (data.dateOfBirth) {
        const parts = data.dateOfBirth.split("-");
        if (parts.length === 3) setDisplayDob(`${parts[2]}/${parts[1]}/${parts[0]}`);
      }
    }
    if (data.age !== undefined) setAge(String(data.age));
    if (data.aadhaarNo !== undefined) setAadhaarNo(data.aadhaarNo);
    if (data.educationQualification !== undefined) setEducationQualification(data.educationQualification);
    if (data.entityName !== undefined) setEntityName(data.entityName);
    if (data.constitution !== undefined) setConstitution(data.constitution);
    if (data.natureOfBusiness !== undefined) setNatureOfBusiness(data.natureOfBusiness);
    if (data.dateOfRegistration !== undefined) setDateOfRegistration(String(data.dateOfRegistration ?? ""));
    if (data.stakeholders) {
      setStakeholders(
        data.stakeholders.map((s: any) => ({
          ...s,
          date_of_birth: s.date_of_birth || s.dateOfBirth || s.dob || "",
        }))
      );
    }
    if (Array.isArray(data.associateConcerns)) {
      setAssociateConcerns(
        data.associateConcerns.length > 0
          ? data.associateConcerns.map((ac: any) => ({
              associate_name: ac.associate_name || "",
              associate_address: ac.associate_address || "",
              associate_constitution: ac.associate_constitution || "",
              associate_nature_of_business: ac.associate_nature_of_business || "",
            }))
          : [createEmptyAssociateConcern()]
      );
    }
    if (data.establishmentYear !== undefined) setEstablishmentYear(String(data.establishmentYear ?? ""));
    if (data.keyPersonDetails !== undefined) setKeyPersonDetails(String(data.keyPersonDetails ?? ""));
    if (data.pan !== undefined) setPan(data.pan);
    if (data.panVerified !== undefined) setPanVerified(Boolean(data.panVerified));
    if (data.panVerificationData !== undefined) setPanVerificationData(data.panVerificationData);

    const restoredSelfEmail = data.selfEmail || (mode === "self" && data.email ? data.email : "");
    if (restoredSelfEmail) setSelfEmail(restoredSelfEmail);

    if (data.email !== undefined) {
      setEmail(data.email);
    } else if (data.panVerificationData?.email) {
      setEmail(String(data.panVerificationData.email).trim());
    }
    if (data.mobile !== undefined) setMobile(data.mobile);
    if (data.contactPerson !== undefined) setContactPerson(data.contactPerson);
    if (data.gstApplicable !== undefined) setGstApplicable(data.gstApplicable);
    if (data.gstNumber !== undefined) setGstNumber(data.gstNumber);
    if (data.shopActNumber !== undefined) setShopActNumber(data.shopActNumber);
    if (data.udyamNumber !== undefined) setUdyamNumber(data.udyamNumber);
    if (data.experienceYears !== undefined) {
      setExperienceYears(String(data.experienceYears));
    } else if (data.hasExperience !== undefined) {
      setExperienceYears(data.hasExperience ? "1" : "0");
    }
    if (data.priorExperienceDetails !== undefined) setPriorExperienceDetails(data.priorExperienceDetails);
    if (Array.isArray(data.selectedLicenses)) {
      if (data.selectedLicenses.includes("GST")) {
        setGstApplicable(true);
      }
      setSelectedLicenses(
        data.selectedLicenses
          .map((k: string) => {
            if (k === "SHOP_ACT_LICENSE") return "SHOP_ACT";
            if (k === "UDYAM_REGISTRATION") return "UDYAM";
            return k;
          })
          .filter((k: string) => ["SHOP_ACT", "UDYAM"].includes(k))
      );
    } else if (data.hasLicense !== undefined) {
      setSelectedLicenses(data.hasLicense ? ["SHOP_ACT"] : []);
    }
    if (data.address !== undefined) setAddress(data.address);
    if (data.city !== undefined) setCity(data.city);
    if (data.stateName !== undefined) setStateName(data.stateName);
    if (data.pincode !== undefined) setPincode(data.pincode);
    if (data.isOfficeSameAsResidence !== undefined) {
      setIsOfficeSameAsResidence(data.isOfficeSameAsResidence);
    } else if (data.hasCurrentAddress !== undefined) {
      setIsOfficeSameAsResidence(!data.hasCurrentAddress);
    }
    if (data.officeAddress !== undefined) setOfficeAddress(data.officeAddress);
    else if (data.currentAddress !== undefined) setOfficeAddress(data.currentAddress);
    if (data.officeCity !== undefined) setOfficeCity(data.officeCity);
    else if (data.currentCity !== undefined) setOfficeCity(data.currentCity);
    if (data.officeStateName !== undefined) setOfficeStateName(data.officeStateName);
    else if (data.currentStateName !== undefined) setOfficeStateName(data.currentStateName);
    if (data.officePincode !== undefined) setOfficePincode(data.officePincode);
    else if (data.currentPincode !== undefined) setOfficePincode(data.currentPincode);
    if (data.dsaType === "ENTITY") {
      const effOfficeAddr = data.officeAddress || data.address || "";
      const effOfficeCity = data.officeCity || data.city || "";
      const effOfficeState = data.officeStateName || data.stateName || "";
      const effOfficePin = data.officePincode || data.pincode || "";
      if (effOfficeAddr) {
        setOfficeAddress(effOfficeAddr);
        setAddress(effOfficeAddr);
      }
      if (effOfficeCity) {
        setOfficeCity(effOfficeCity);
        setCity(effOfficeCity);
      }
      if (effOfficeState) {
        setOfficeStateName(effOfficeState);
        setStateName(effOfficeState);
      }
      if (effOfficePin) {
        setOfficePincode(effOfficePin);
        setPincode(effOfficePin);
      }
      setIsOfficeSameAsResidence(false);
    }
    if (data.businessPremisesOwnership !== undefined) setBusinessPremisesOwnership(data.businessPremisesOwnership);
    if (data.bankName !== undefined) setBankName(data.bankName);
    if (data.accountName !== undefined) setAccountName(data.accountName);
    if (data.accountNumber !== undefined) setAccountNumber(data.accountNumber);
    if (data.confirmAccountNumber !== undefined) setConfirmAccountNumber(data.confirmAccountNumber);
    if (data.accountType !== undefined) setAccountType(data.accountType);
    if (data.ifsc !== undefined) setIfsc(data.ifsc);
    if (data.lastFinancialYear !== undefined) setLastFinancialYear(data.lastFinancialYear);
    if (data.lastFyNetSales !== undefined) setLastFyNetSales(String(data.lastFyNetSales));
    if (data.lastFyNetProfitAfterTax !== undefined) setLastFyNetProfitAfterTax(String(data.lastFyNetProfitAfterTax));
    if (Array.isArray(data.otherBanksExperience) && data.otherBanksExperience.length > 0) {
      setOtherBanksExperience(data.otherBanksExperience);
    }
    if (data.reference1Name !== undefined) setReference1Name(data.reference1Name);
    if (data.reference1Contact !== undefined) setReference1Contact(data.reference1Contact);
    if (data.reference2Name !== undefined) setReference2Name(data.reference2Name);
    if (data.reference2Contact !== undefined) setReference2Contact(data.reference2Contact);
    if (data.visitReportRemarks !== undefined) setVisitReportRemarks(data.visitReportRemarks);
    if (data.declarationAgreed !== undefined) setDeclarationAgreed(data.declarationAgreed);
  }, [mode]);

  // Restore draft state: backend ?draftId= in branch mode, single-draft backend in self mode
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (mode === "branch") {
      const params = new URLSearchParams(window.location.search);
      const queryDraftId = params.get("draftId");
      if (!queryDraftId || !/^\d+$/.test(queryDraftId)) {
        draftHydratedRef.current = true;
        return;
      }

      let active = true;
      draftHydratedRef.current = false;
      setDraftLoading(true);
      adminApi
        .getDsaDraft(Number(queryDraftId))
        .then((res) => {
          if (!active) return;
          const draft = res?.data;
          if (!draft) {
            throw new Error("Draft application not found.");
          }
          setActiveDraftId(draft.id);
          activeDraftIdRef.current = draft.id;
          draftUpdatedAtRef.current = draft.updated_at ?? null;
          if (draft.branch_code) {
            setActiveBranchCode(draft.branch_code);
          }
          resumedDraftBranchRef.current = {
            branchId: draft.branch_id,
            branchCode: draft.branch_code ?? null,
          };
          const payload: Record<string, any> = {
            ...(draft.payload || {}),
            dsaType: draft.payload?.dsaType || draft.dsa_type,
            step: draft.payload?.step || draft.current_step,
            branchId: draft.payload?.branchId || String(draft.branch_id),
          };
          applyDraftPayload(payload);
          prevStepRef.current = Number(payload.step || 1);
          const applicantNamePreview =
            (payload.dsaType === "ENTITY"
              ? payload.entityName
              : [payload.applicantTitle, payload.firstName, payload.middleName, payload.lastName]
                  .filter(Boolean)
                  .join(" ")) || null;
          lastSavedDraftJsonRef.current = JSON.stringify({
            branch_id: draft.branch_id,
            dsa_type: payload.dsaType || "INDIVIDUAL",
            current_step: Number(payload.step || 1),
            applicant_name: applicantNamePreview,
            pan: (payload.pan || "").trim().toUpperCase() || null,
            mobile: (payload.mobile || "").trim() || null,
            email: (payload.email || payload.selfEmail || "").trim() || null,
            payload,
          });
          setDraftStatus("saved");
        })
        .catch((err: any) => {
          if (!active) return;
          toast({
            title: "Unable to Load Draft",
            description: err?.data?.message || err?.message || "Draft application could not be loaded or accessed.",
            variant: "destructive",
          });
        })
        .finally(() => {
          if (active) {
            draftHydratedRef.current = true;
            setDraftLoading(false);
          }
        });

      return () => {
        active = false;
      };
    }

    const params = new URLSearchParams(window.location.search);
    const shouldAutoResume = params.get("resumeDraft") === "1";
    const storedToken = localStorage.getItem(SELF_DRAFT_TOKEN_KEY);

    if (!storedToken) {
      selfDraftTokenRef.current = null;
      selfDraftExistsRef.current = false;
      selfDraftActiveRef.current = true;
      setSelfDraft(null);
      setSelfDraftActive(true);
      draftHydratedRef.current = true;
      return;
    }

    let active = true;
    selfDraftTokenRef.current = storedToken;
    draftHydratedRef.current = false;
    setDraftLoading(true);
    adminApi
      .getSelfDsaDraft(storedToken)
      .then((res) => {
        if (!active) return;
        const draft = res?.data ?? null;
        if (!draft) {
          localStorage.removeItem(SELF_DRAFT_TOKEN_KEY);
          selfDraftTokenRef.current = null;
          selfDraftExistsRef.current = false;
          selfDraftActiveRef.current = true;
          setSelfDraft(null);
          setSelfDraftActive(true);
          return;
        }

        selfDraftExistsRef.current = true;
        setSelfDraft(draft);

        if (shouldAutoResume) {
          const payload: Record<string, any> = {
            ...(draft.payload || {}),
            dsaType: draft.payload?.dsaType || draft.dsa_type,
            step: draft.payload?.step || draft.current_step,
            branchId: draft.payload?.branchId || (draft.branch_id ? String(draft.branch_id) : ""),
          };
          applyDraftPayload(payload);
          prevStepRef.current = Number(payload.step || 1);
          const applicantNamePreview =
            (payload.dsaType === "ENTITY"
              ? payload.entityName
              : [payload.applicantTitle, payload.firstName, payload.middleName, payload.lastName]
                  .filter(Boolean)
                  .join(" ")) || null;
          lastSavedDraftJsonRef.current = JSON.stringify({
            draft_token: storedToken,
            branch_id: draft.branch_id ?? null,
            dsa_type: payload.dsaType || "INDIVIDUAL",
            current_step: Number(payload.step || 1),
            applicant_name: applicantNamePreview,
            pan: (payload.pan || "").trim().toUpperCase() || null,
            mobile: (payload.mobile || "").trim() || null,
            email: (payload.email || payload.selfEmail || "").trim() || null,
            payload,
          });
          selfDraftActiveRef.current = true;
          setSelfDraftActive(true);
          setDraftStatus("saved");
        } else {
          selfDraftActiveRef.current = false;
          setSelfDraftActive(false);
        }
      })
      .catch(() => {
        if (!active) return;
        selfDraftActiveRef.current = true;
        setSelfDraftActive(true);
      })
      .finally(() => {
        if (active) {
          draftHydratedRef.current = true;
          setDraftLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [mode, applyDraftPayload, toast]);

  const clearDraft = () => {
    draftEpochRef.current += 1;
    branchKycTempIdRef.current = null;
    setCreatedDsaId(null);
    submittedDsaRecordRef.current = null;
    uploadedDocKeysRef.current.clear();
    draftUpdatedAtRef.current = null;
    setActiveDraftId(null);
    activeDraftIdRef.current = null;
    pendingDraftSaveRef.current = null;
    lastSavedDraftJsonRef.current = "";
    setDraftStatus("idle");
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has("draftId") || url.searchParams.has("resumeDraft")) {
          url.searchParams.delete("draftId");
          url.searchParams.delete("resumeDraft");
          window.history.replaceState(null, "", url.toString());
        }
      } catch {}
      if (mode === "self") {
        localStorage.removeItem(SELF_DRAFT_TOKEN_KEY);
        selfDraftTokenRef.current = null;
        selfDraftExistsRef.current = false;
        setSelfDraft(null);
        selfDraftActiveRef.current = true;
        setSelfDraftActive(true);
      }
      const key = getDraftKey(mode, currentUser?.id);
      const legacyKey = getDraftKey(mode);
      try {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
        if (legacyKey !== key) {
          localStorage.removeItem(legacyKey);
          sessionStorage.removeItem(legacyKey);
        }
        sessionStorage.removeItem(`cosmos_dsa_pending_verification_${mode}`);
      } catch (e) {
        console.warn("Failed to clear draft:", e);
      }
    }
  };

  const resetFormFields = (targetType: DsaType = "INDIVIDUAL") => {
    setStep(1);
    prevStepRef.current = 1;
    setDsaType(targetType);

    if (mode === "self") {
      setBranchId(branches.length > 0 ? String(branches[0].id ?? branches[0].branch_id ?? "") : "");
      setOtpSent(false);
      setOtpVerified(false);
      setOtpValue("");
      setOtpReferenceId("");
      setEmailOtpSent(false);
      setEmailDeliveryNote("");
      setSmsDeliveryNote("");
      setSelfEmail("");
    } else {
      setOtpVerified(true);
    }

    setPan("");
    setIsVerifyingPan(false);
    setPanVerified(false);
    setPanVerificationData(null);
    setVerifyingStakeholderIdx(null);

    setApplicantTitle("");
    setFirstName("");
    setMiddleName("");
    setLastName("");
    setDateOfBirth("");
    setDisplayDob("");
    setAge("");
    setAadhaarNo("");
    setIsAadhaarFocused(false);
    setEducationQualification("");

    setEntityName("");
    setConstitution("");
    setNatureOfBusiness("");
    setDateOfRegistration("");
    setStakeholders([
      {
        stakeholder_type: "",
        name: "",
        gender: "",
        mobile_no: "",
        pan: "",
        aadhaar: "",
        din_dpin_no: "",
      },
    ]);
    setAssociateConcerns([createEmptyAssociateConcern()]);
    setEstablishmentYear("");
    setKeyPersonDetails("");

    setEmail("");
    setMobile("");
    setContactPerson("");
    setGstApplicable(false);
    setGstNumber("");
    setShopActNumber("");
    setUdyamNumber("");
    setExperienceYears("0");
    setPriorExperienceDetails("");
    setSelectedLicenses([]);

    setAddress("");
    setCity("");
    setStateName("");
    setPincode("");
    setIsOfficeSameAsResidence(targetType === "INDIVIDUAL");
    setOfficeAddress("");
    setOfficeCity("");
    setOfficeStateName("");
    setOfficePincode("");
    setBusinessPremisesOwnership("");

    setBankName("");
    setAccountName("");
    setAccountNumber("");
    setConfirmAccountNumber("");
    setAccountType("");
    setIfsc("");
    setLastFinancialYear("2026-27");
    setLastFyNetSales("");
    setLastFyNetProfitAfterTax("");
    setOtherBanksExperience([{
      bank_or_institution_name: "",
      empanelment_since_year: "",
      empanelled_loan_products: "",
      products_mobilized_last_3_years: "",
      avg_ticket_size_lakhs: "",
      commission_rate_percent: "",
      avg_disbursed_proposals_per_month: "",
    }]);

    setReference1Name("");
    setReference1Contact("");
    setReference2Name("");
    setReference2Contact("");

    setUploadedDocs({});
    setShowAadhaarBack(false);
    setExtraItrYears([2]);
    setItrFinancialYears(() => {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      const lastCompletedStart = currentMonth < 4 ? currentYear - 2 : currentYear - 1;
      const y0 = `${lastCompletedStart}-${String((lastCompletedStart + 1) % 100).padStart(2, "0")}`;
      const y1 = `${lastCompletedStart - 1}-${String(lastCompletedStart % 100).padStart(2, "0")}`;
      const y2 = `${lastCompletedStart - 2}-${String((lastCompletedStart - 1) % 100).padStart(2, "0")}`;
      return {
        itr_year_1: y0,
        itr_year_2: y1,
        itr_year_3: y2,
      };
    });
    setVisitReportRemarks("");
    setDeclarationAgreed(false);
    setCreatedDsaId(null);
    submittedDsaRecordRef.current = null;
    uploadedDocKeysRef.current.clear();
    setSubmittedDsa(null);
  };

  const handleResumeSelfDraft = () => {
    if (!selfDraft) return;
    const payload: Record<string, any> = {
      ...(selfDraft.payload || {}),
      dsaType: selfDraft.payload?.dsaType || selfDraft.dsa_type,
      step: selfDraft.payload?.step || selfDraft.current_step,
      branchId: selfDraft.payload?.branchId || (selfDraft.branch_id ? String(selfDraft.branch_id) : ""),
    };
    applyDraftPayload(payload);
    prevStepRef.current = Number(payload.step || 1);
    const token = selfDraftTokenRef.current || localStorage.getItem(SELF_DRAFT_TOKEN_KEY) || "";
    if (token) {
      selfDraftTokenRef.current = token;
      const applicantNamePreview =
        (payload.dsaType === "ENTITY"
          ? payload.entityName
          : [payload.applicantTitle, payload.firstName, payload.middleName, payload.lastName]
              .filter(Boolean)
              .join(" ")) || null;
      lastSavedDraftJsonRef.current = JSON.stringify({
        draft_token: token,
        branch_id: selfDraft.branch_id ?? null,
        dsa_type: payload.dsaType || "INDIVIDUAL",
        current_step: Number(payload.step || 1),
        applicant_name: applicantNamePreview,
        pan: (payload.pan || "").trim().toUpperCase() || null,
        mobile: (payload.mobile || "").trim() || null,
        email: (payload.email || payload.selfEmail || "").trim() || null,
        payload,
      });
    }
    selfDraftActiveRef.current = true;
    setSelfDraftActive(true);
    setDraftStatus("saved");
    setSelfView("form");
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("resumeDraft", "1");
        window.history.replaceState(null, "", url.toString());
      } catch {}
    }
    toast({
      title: "Draft Resumed",
      description: `Continuing from Step ${payload.step || 1}: ${getDraftStepLabel(Number(payload.step || 1), String(payload.dsaType || "INDIVIDUAL"))}`,
      variant: "info",
    });
  };

  const handleConfirmDeleteSelfDraft = async () => {
    draftEpochRef.current += 1;
    pendingDraftSaveRef.current = null;
    setDeletingSelfDraft(true);
    try {
      if (draftSavePromiseRef.current) {
        try {
          await draftSavePromiseRef.current;
        } catch {}
      }
      const token = selfDraftTokenRef.current || (typeof window !== "undefined" ? localStorage.getItem(SELF_DRAFT_TOKEN_KEY) : null);
      if (token) {
        try {
          await adminApi.deleteSelfDsaDraft(token);
        } catch (err: any) {
          if (err?.status !== 404) {
            throw err;
          }
        }
      }
      submittedDsaRef.current = false;
      clearDraft();
      resetFormFields("INDIVIDUAL");
      setDeleteSelfDraftOpen(false);
      setSelfView("form");
      toast({
        title: "Draft Deleted Permanently",
        description: "Your saved self-onboarding draft has been permanently removed.",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "Failed to Delete Draft",
        description: err?.data?.message || err?.message || "Could not delete the onboarding draft.",
        variant: "destructive",
      });
    } finally {
      setDeletingSelfDraft(false);
    }
  };

  const handleSwitchDsaType = (newType: DsaType) => {
    if (newType === dsaType) return;
    resetFormFields(newType);

    toast({
      title: `${newType === "INDIVIDUAL" ? "Individual" : "Entity"} DSA Selected`,
      description: "Started fresh onboarding application.",
      variant: "info",
    });
  };

  const flushBackendDraft = useCallback(async (useKeepalive = false) => {
    if (submittedDsaRef.current || !draftHydratedRef.current) return;
    if (mode === "self" && !selfDraftActiveRef.current) return;
    const body = pendingDraftSaveRef.current;
    if (!body || draftSaveInFlightRef.current) return;

    const sig = JSON.stringify(body);
    if (sig === lastSavedDraftJsonRef.current) {
      pendingDraftSaveRef.current = null;
      return;
    }

    const canKeepalive = useKeepalive && sig.length < 55000;
    const epoch = draftEpochRef.current;
    draftSaveInFlightRef.current = true;
    setDraftStatus("saving");
    const runSave = (async () => {
      try {
        if (mode === "self") {
          const res = selfDraftExistsRef.current
            ? await adminApi.updateSelfDsaDraft(body, { keepalive: canKeepalive })
            : await adminApi.createSelfDsaDraft(body, { keepalive: canKeepalive });
          if (epoch !== draftEpochRef.current || submittedDsaRef.current) return;
          const saved = res?.data;
          if (saved) {
            selfDraftExistsRef.current = true;
            setSelfDraft(saved);
            if (typeof window !== "undefined") {
              try {
                const url = new URL(window.location.href);
                url.searchParams.set("resumeDraft", "1");
                window.history.replaceState(null, "", url.toString());
              } catch {}
            }
          }
        } else {
          const targetId = activeDraftIdRef.current;
          const payloadWithLock =
            targetId && draftUpdatedAtRef.current
              ? { ...body, expected_updated_at: draftUpdatedAtRef.current }
              : body;
          const res = targetId
            ? await adminApi.updateDsaDraft(targetId, payloadWithLock, { keepalive: canKeepalive })
            : await adminApi.createDsaDraft(body, { keepalive: canKeepalive });
          if (epoch !== draftEpochRef.current || submittedDsaRef.current) return;
          const saved = res?.data;
          if (saved?.updated_at) {
            draftUpdatedAtRef.current = saved.updated_at;
          }
          if (saved?.id && !targetId) {
            activeDraftIdRef.current = saved.id;
            setActiveDraftId(saved.id);
            if (typeof window !== "undefined") {
              try {
                const url = new URL(window.location.href);
                url.searchParams.set("draftId", String(saved.id));
                window.history.replaceState(null, "", url.toString());
              } catch {}
            }
          }
        }
        lastSavedDraftJsonRef.current = sig;
        if (pendingDraftSaveRef.current && JSON.stringify(pendingDraftSaveRef.current) === sig) {
          pendingDraftSaveRef.current = null;
        }
        setDraftStatus("saved");
      } catch (err: any) {
        if (epoch !== draftEpochRef.current || submittedDsaRef.current) return;
        console.warn("Failed to save DSA onboarding draft:", err);
        if (err?.status === 409) {
          pendingDraftSaveRef.current = null;
          setDraftStatus("error");
          toast({
            title: "Draft Modified by Another User",
            description: err?.data?.message || err?.message || "Another user in your branch updated this draft. Reload the page to see latest changes.",
            variant: "destructive",
          });
          return;
        }
        setDraftStatus("error");
      } finally {
        draftSaveInFlightRef.current = false;
        draftSavePromiseRef.current = null;
        if (
          epoch === draftEpochRef.current &&
          pendingDraftSaveRef.current &&
          !submittedDsaRef.current &&
          JSON.stringify(pendingDraftSaveRef.current) !== lastSavedDraftJsonRef.current
        ) {
          void flushBackendDraft(false);
        }
      }
    })();
    draftSavePromiseRef.current = runSave;
    await runSave;
  }, [mode, toast]);

  // Persist draft state in database (both Branch Maker multiple drafts and Self-Onboarding single draft)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key = getDraftKey(mode, currentUser?.id);
      if (submittedDsa) {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
        return;
      }

      const serializedDocs: Record<string, { base64: string; name: string; size: string }> = {};
      for (const [docKey, docVal] of Object.entries(uploadedDocs)) {
        if (docVal && docVal.base64) {
          serializedDocs[docKey] = {
            base64: docVal.base64,
            name: docVal.name,
            size: docVal.size,
          };
        }
      }

      const draft = {
        ...(mode === "self" ? { createdDsaId } : {}),
        step,
        dsaType,
        branchId: effectiveBranchId,
        otpSent,
        otpVerified,
        uploadedDocs: serializedDocs,
        extraItrYears,
        itrFinancialYears,
        applicantTitle,
        firstName,
        middleName,
        lastName,
        dateOfBirth,
        age,
        aadhaarNo,
        educationQualification,
        entityName,
        constitution,
        natureOfBusiness,
        dateOfRegistration,
        stakeholders,
        associateConcerns,
        establishmentYear,
        keyPersonDetails,
        pan,
        panVerified,
        panVerificationData,
        selfEmail,
        email,
        mobile,
        contactPerson,
        gstApplicable,
        gstNumber,
        shopActNumber,
        udyamNumber,
        hasExperience,
        hasLicense,
        experienceYears,
        priorExperienceDetails,
        selectedLicenses,
        address,
        city,
        stateName,
        pincode,
        isOfficeSameAsResidence,
        officeAddress,
        officeCity,
        officeStateName,
        officePincode,
        businessPremisesOwnership,
        bankName,
        accountName,
        accountNumber,
        confirmAccountNumber,
        accountType,
        ifsc,
        lastFinancialYear,
        lastFyNetSales,
        lastFyNetProfitAfterTax,
        otherBanksExperience,
        reference1Name,
        reference1Contact,
        reference2Name,
        reference2Contact,
        visitReportRemarks,
        declarationAgreed,
        draftKycTempId:
          mode === "branch"
            ? (branchKycTempIdRef.current ||= generateSelfDraftToken())
            : (otpReferenceId || selfDraftTokenRef.current || undefined),
      };

      const isCheckerAccount =
        mode === "branch" &&
        (currentUser?.role === "Checker" || currentUser?.role?.toLowerCase() === "checker");
      if (!draftHydratedRef.current || draftLoading || isCheckerAccount || isSubmitting) {
        return;
      }

      if (mode === "branch" && (!effectiveBranchId || !/^\d+$/.test(String(effectiveBranchId)))) {
        return;
      }

      if (mode === "self" && !selfDraftActiveRef.current) {
        return;
      }

      const hasExistingRecord = mode === "branch" ? activeDraftIdRef.current !== null : selfDraftExistsRef.current;
      const hasMeaningfulProgress =
        hasExistingRecord ||
        step > 1 ||
        (mode === "self" && otpVerified) ||
        Boolean(
          pan.trim() ||
          firstName.trim() ||
          lastName.trim() ||
          entityName.trim() ||
          constitution.trim() ||
          natureOfBusiness.trim() ||
          dateOfRegistration.trim() ||
          mobile.trim() ||
          selfEmail.trim() ||
          email.trim() ||
          Object.keys(serializedDocs).length > 0 ||
          address.trim() ||
          officeAddress.trim() ||
          bankName.trim() ||
          accountNumber.trim() ||
          reference1Name.trim() ||
          reference2Name.trim() ||
          stakeholders.some((s) => (s.name || "").trim() || (s.pan || "").trim() || (s.mobile_no || "").trim())
        );

      if (!hasMeaningfulProgress) return;

      const applicantNamePreview =
        dsaType === "ENTITY"
          ? entityName.trim() || null
          : [applicantTitle, firstName, middleName, lastName].filter(Boolean).join(" ").trim() || null;

      let selfToken: string | undefined = undefined;
      if (mode === "self") {
        selfToken = selfDraftTokenRef.current || localStorage.getItem(SELF_DRAFT_TOKEN_KEY) || generateSelfDraftToken();
        selfDraftTokenRef.current = selfToken;
        localStorage.setItem(SELF_DRAFT_TOKEN_KEY, selfToken);
      }

      const parsedBranchId = effectiveBranchId && /^\d+$/.test(String(effectiveBranchId)) ? Number(effectiveBranchId) : null;
      const body: DsaOnboardingDraftSavePayload = {
        ...(selfToken ? { draft_token: selfToken } : {}),
        branch_id: parsedBranchId,
        dsa_type: dsaType,
        current_step: step,
        applicant_name: applicantNamePreview,
        pan: pan.trim().toUpperCase() || null,
        mobile: mobile.trim() || null,
        email: (email.trim() || selfEmail.trim()) || null,
        payload: draft,
      };

      const sig = JSON.stringify(body);
      if (sig === lastSavedDraftJsonRef.current) return;

      pendingDraftSaveRef.current = body;
      const stepChanged = step !== prevStepRef.current;
      prevStepRef.current = step;

      const timer = window.setTimeout(() => {
        void flushBackendDraft(false);
      }, stepChanged ? 50 : 750);

      return () => window.clearTimeout(timer);
    } catch (e) {
      console.warn("Failed to save onboarding draft:", e);
    }
  }, [
    mode,
    currentUser?.role,
    draftLoading,
    selfDraftActive,
    isSubmitting,
    submittedDsa,
    step,
    dsaType,
    effectiveBranchId,
    otpSent,
    otpVerified,
    uploadedDocs,
    extraItrYears,
    itrFinancialYears,
    applicantTitle,
    firstName,
    middleName,
    lastName,
    dateOfBirth,
    age,
    aadhaarNo,
    educationQualification,
    entityName,
    constitution,
    natureOfBusiness,
    dateOfRegistration,
    stakeholders,
    associateConcerns,
    establishmentYear,
    keyPersonDetails,
    pan,
    panVerified,
    panVerificationData,
    selfEmail,
    email,
    mobile,
    contactPerson,
    gstApplicable,
    gstNumber,
    shopActNumber,
    udyamNumber,
    hasExperience,
    hasLicense,
    experienceYears,
    priorExperienceDetails,
    selectedLicenses,
    address,
    city,
    stateName,
    pincode,
    isOfficeSameAsResidence,
    officeAddress,
    officeCity,
    officeStateName,
    officePincode,
    businessPremisesOwnership,
    bankName,
    accountName,
    accountNumber,
    confirmAccountNumber,
    accountType,
    ifsc,
    lastFinancialYear,
    lastFyNetSales,
    lastFyNetProfitAfterTax,
    otherBanksExperience,
    reference1Name,
    reference1Contact,
    reference2Name,
    reference2Contact,
    visitReportRemarks,
    declarationAgreed,
    createdDsaId,
    flushBackendDraft,
  ]);

  // Flush pending backend draft when user leaves tab/navigates away mid-journey
  useEffect(() => {
    const handleVisibilityOrHide = (event?: Event) => {
      if (document.visibilityState === "hidden" || event?.type === "pagehide") {
        void flushBackendDraft(true);
      }
    };
    window.addEventListener("pagehide", handleVisibilityOrHide);
    document.addEventListener("visibilitychange", handleVisibilityOrHide);
    return () => {
      window.removeEventListener("pagehide", handleVisibilityOrHide);
      document.removeEventListener("visibilitychange", handleVisibilityOrHide);
      void flushBackendDraft(false);
    };
  }, [flushBackendDraft]);

  // Prevent accidental navigation during onboarding
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!submittedDsa && (step > 1 || Boolean(pan || firstName || entityName))) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [submittedDsa, step, pan, firstName, entityName]);

  const docEvaluationState = {
    mode,
    dsaType,
    constitution,
    business_premises_ownership: businessPremisesOwnership,
    gst_applicable: gstApplicable,
    has_experience: hasExperience,
    has_license: hasLicense,
    education_qualification: educationQualification,
    stakeholders,
  };

  const isAadhaarBackVisible =
    showAadhaarBack ||
    Boolean(
      uploadedDocs[dsaType === "INDIVIDUAL" ? "aadhaar_card_back" : "stakeholder_aadhaar_card_back"]
    );

  const currentDocList = useMemo(() => {
    const isEduCertRequired =
      dsaType === "INDIVIDUAL"
        ? isQualificationRequiringCertificate(educationQualification)
        : isQualificationRequiringCertificate(educationQualification) ||
          stakeholders.some((s) => isQualificationRequiringCertificate(s.qualification));

    const baseList = (dsaType === "INDIVIDUAL" ? INDIVIDUAL_DOCS : ENTITY_DOCS).filter((d) => {
      if (d.type === "education_certificate" && !isEduCertRequired) {
        return false;
      }
      if (
        (d.type === "aadhaar_card_back" || d.type === "stakeholder_aadhaar_card_back") &&
        !isAadhaarBackVisible
      ) {
        return false;
      }
      if (
        d.type === "experience_certificate" ||
        d.type === "business_license" ||
        d.type === "rent_agreement" ||
        d.type === "address_proof" ||
        d.type === "dsa_consent_dpdp" ||
        d.type === "gst_certificate" ||
        d.type === "board_resolution"
      )
        return false;
      if (d.staffOnly || d.type === "visit_report") {
        if (mode !== "branch") return false;
        const roleStr = String(currentUser?.role || "");
        if (roleStr === "DSA Partner" || roleStr === "Customer" || roleStr.includes("Checker")) return false;
      }
      return true;
    });

    const dynamicDocs: DocDef[] = [];

    // Prior experience / empanelment certificate: populates when experience is selected > 0 OR other banks experience entered
    const hasOtherBanksExp = otherBanksExperience.some(
      (b) => (b.bank_or_institution_name || "").trim().length > 0
    );
    if ((experienceYears !== "0" && experienceYears !== "") || hasOtherBanksExp) {
      dynamicDocs.push({
        type: "experience_certificate",
        label: "Experience Certificates / Empanelment Letters / Payout Sheets from Banks / FIs",
        required: false,
        requirementLabel: "Optional",
      });
    }

    // GST Certificate: populates only when user selected GST details (GST Applicable Yes)
    const hasGst = Boolean(gstApplicable);
    if (hasGst) {
      dynamicDocs.push({
        type: "gst_certificate",
        label: "GST Certificate",
        required: true,
        requirementLabel: "Mandatory",
      });
    }

    // Dynamic business licenses selected from dropdown with checkboxes (Shop Act / Udyam) - ONLY when GST is not applicable
    if (!gstApplicable) {
      selectedLicenses.forEach((licKey) => {
        const opt = businessLicenseOptions.find((o) => o.key === licKey);
        const licLabel = opt?.label || (licKey === "SHOP_ACT" ? "Shop Act" : licKey === "UDYAM" ? "Udyam" : licKey);
        dynamicDocs.push({
          type: `business_license_${licKey.toLowerCase()}`,
          label: `Registered Business Proof — ${licLabel}`,
          required: true,
          requirementLabel: "Mandatory",
        });
      });
    }

    // Board Resolution for Entity: populates only when constitution requires it
    if (dsaType === "ENTITY" && ["LLP", "Pvt Ltd", "Public Ltd", "Trust", "Co-op Society"].includes(constitution)) {
      dynamicDocs.push({
        type: "board_resolution",
        label: "Board Resolution — LLP / Pvt. Ltd. / Public Ltd. / Trust / Society",
        required: true,
        requirementLabel: "Mandatory",
      });
    }

    // Insert dynamic business & experience documents before optional documents (Other docs)
    let list = [...baseList];
    const insertIdx = list.findIndex((d) => d.type === "other_document");
    if (insertIdx !== -1) {
      list.splice(insertIdx, 0, ...dynamicDocs);
    } else {
      list.push(...dynamicDocs);
    }

    // Dynamic Rental Proof / Rent Agreement: populates only when premises are rented
    if (businessPremisesOwnership === "Rented") {
      const otherDocIdx = list.findIndex((d) => d.type === "other_document");
      const rentalDoc: DocDef = {
        type: "rent_agreement",
        label: "Rent Agreement (Residence / office as applicable)",
        required: true,
        requirementLabel: "Mandatory",
      };
      if (otherDocIdx !== -1) {
        list.splice(otherDocIdx, 0, rentalDoc);
      } else {
        list.push(rentalDoc);
      }
    }

    // Dynamic Address Proof: populates only when premises are self owned
    if (businessPremisesOwnership === "Owned") {
      const otherDocIdx = list.findIndex((d) => d.type === "other_document");
      const addressDoc: DocDef = {
        type: "address_proof",
        label: "Address Proof",
        required: true,
        requirementLabel: "Mandatory",
      };
      if (otherDocIdx !== -1) {
        list.splice(otherDocIdx, 0, addressDoc);
      } else {
        list.push(addressDoc);
      }
    }

    const resolvedEduLabel = getEducationCertificateLabelForDsa(
      dsaType === "INDIVIDUAL"
        ? educationQualification
        : {
            dsa_type: dsaType,
            education_qualification: educationQualification,
            stakeholders,
          }
    );

    return list.map((d) =>
      d.type === "education_certificate" ? { ...d, label: resolvedEduLabel } : d
    );
  }, [
    dsaType,
    mode,
    currentUser?.role,
    experienceYears,
    selectedLicenses,
    businessLicenseOptions,
    businessPremisesOwnership,
    gstApplicable,
    gstNumber,
    constitution,
    isAadhaarBackVisible,
    educationQualification,
    stakeholders,
  ]);

  const allItrYears = useMemo(() => {
    const base = [1];
    const combined = [...base, ...extraItrYears];
    return Array.from(new Set(combined)).sort((a, b) => a - b);
  }, [extraItrYears]);

  const itrDocDefs: DocDef[] = useMemo(() => {
    return allItrYears.map((yr) => {
      const suffix = yr === 1 ? "st" : yr === 2 ? "nd" : yr === 3 ? "rd" : "th";
      return {
        type: `itr_year_${yr}`,
        label: `${yr}${suffix} Year ITR with computation`,
        required: yr === 1,
        requirementLabel: yr === 1 ? "Mandatory" : "Optional",
      };
    });
  }, [allItrYears]);

  const aadhaarDocDefs: DocDef[] = useMemo(() => {
    if (dsaType === "INDIVIDUAL") {
      const list: DocDef[] = [
        {
          type: "aadhaar_card_front",
          label: "Aadhaar Card (Front / Both Sides)",
          required: true,
          requirementLabel: "Mandatory",
        },
      ];
      if (isAadhaarBackVisible) {
        list.push({
          type: "aadhaar_card_back",
          label: "Aadhaar Card (Back Side)",
          required: false,
          requirementLabel: "Optional",
        });
      }
      return list;
    }
    const list: DocDef[] = [
      {
        type: "stakeholder_aadhaar_card_front",
        label: "Aadhaar Card (Front / Both Sides)",
        required: true,
        requirementLabel: "Mandatory",
      },
    ];
    if (isAadhaarBackVisible) {
      list.push({
        type: "stakeholder_aadhaar_card_back",
        label: "Aadhaar Card (Back Side)",
        required: false,
        requirementLabel: "Optional",
      });
    }
    return list;
  }, [dsaType, isAadhaarBackVisible]);

  const isDocRequired = (doc: DocDef) => {
    if (typeof doc.required === "function") {
      return doc.required(docEvaluationState);
    }
    return Boolean(doc.required);
  };

  const handleFileUpload = (docType: string, file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File Size Exceeds Limit",
        description: `"${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum allowed limit of 10MB. Please select a smaller file.`,
        variant: "destructive",
      });
      return;
    }

    const isPhotographDoc =
      docType === "recent_photograph" ||
      docType === "stakeholder_photograph" ||
      docType.toLowerCase().includes("photograph");

    if (isPhotographDoc) {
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

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      const sizeKb = (file.size / 1024).toFixed(1) + " KB";
      setUploadedDocs((prev) => ({
        ...prev,
        [docType]: {
          file,
          base64,
          name: file.name,
          size: sizeKb,
        },
      }));
      toast({
        title: "Document attached",
        description: `${file.name} ready for upload.`,
        variant: "success",
      });
    };
    reader.readAsDataURL(file);
  };

  const removeDoc = (docType: string) => {
    setUploadedDocs((prev) => {
      const copy = { ...prev };
      delete copy[docType];
      return copy;
    });
  };

  const handleSendOtp = async () => {
    if (!mobile || mobile.replace(/\D/g, "").length !== 10) {
      toast({ title: "Mobile Required", description: "Enter valid 10-digit mobile number.", variant: "warning" });
      return;
    }
    if (!selfEmail || !selfEmail.trim()) {
      toast({ title: "Email Required", description: "Enter applicant email address.", variant: "warning" });
      return;
    }
    const selectedBranch = branches.find((b) => String(b.id ?? b.branch_id) === String(branchId)) || branches[0];
    const validBranchId = selectedBranch ? Number(selectedBranch.id ?? selectedBranch.branch_id) : (Number(branchId) || 1);

    setIsSendingOtp(true);
    try {
      const applicantName = dsaType === "INDIVIDUAL" ? `${firstName} ${lastName}`.trim() : entityName;
      const res: any = await adminApi.sendSelfOnboardingOtp({
        mobile,
        branch_id: validBranchId,
        email: selfEmail.trim() || undefined,
        name: applicantName || undefined,
      });
      setOtpSent(true);
      setOtpValue("");
      const refId = res?.data?.reference_id || res?.reference_id;
      if (refId) setOtpReferenceId(refId);

      const note = res?.data?.note || res?.note;
      const emailSent = res?.data?.email_sent ?? res?.email_sent;
      const emailNote = res?.data?.email_note ?? res?.email_note;

      if (emailSent) {
        setEmailOtpSent(true);
      }
      setSmsDeliveryNote(note || "SMS dispatched");
      setEmailDeliveryNote(emailNote || (emailSent ? `Sent to ${selfEmail}` : ""));

      let description = res?.message || `OTP sent to ${mobile}.`;
      if (selfEmail.trim() && emailSent) {
        description = `OTP dispatched to mobile (+91 ${mobile}) and email (${selfEmail.trim()}). Enter code from either channel.`;
      }

      toast({
        title: "OTP Dispatched",
        description,
        variant: "success",
      });
    } catch (err: any) {
      setOtpSent(false);
      setOtpValue("");
      setOtpReferenceId("");
      setEmailOtpSent(false);
      const msg = err?.data?.message || err?.message || "Failed to send OTP.";
      toast({
        title: "Cannot Send OTP",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const trimmedOtp = otpValue.trim();
    if (!trimmedOtp || trimmedOtp.length !== 6) {
      toast({ title: "Invalid OTP", description: "Please enter 6-digit OTP.", variant: "warning" });
      return;
    }
    const selectedBranch = branches.find((b) => String(b.id ?? b.branch_id) === String(branchId)) || branches[0];
    const validBranchId = selectedBranch ? Number(selectedBranch.id ?? selectedBranch.branch_id) : (Number(branchId) || 1);

    setIsVerifyingOtp(true);
    try {
      const res: any = await adminApi.verifySelfOnboardingOtp({
        mobile,
        otp: trimmedOtp,
        reference_id: otpReferenceId || undefined,
        branch_id: validBranchId,
        dsa_type: dsaType,
      });
      setOtpVerified(true);
      if (res?.data?.dsa_id) {
        setCreatedDsaId(res.data.dsa_id);
      }
      if (typeof document !== "undefined") {
        (document.activeElement as HTMLElement)?.blur();
      }
      toast({
        title: "Mobile Verified",
        description: res?.message || "Mobile number successfully verified.",
        variant: "success",
      });
    } catch (err: any) {
      setOtpVerified(false);
      const msg = err?.data?.message || err?.message || "Verification failed. Please check OTP and try again.";
      toast({
        title: "Verification Failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const parseDobOrDoi = (dateStr: string): { iso: string; display: string } | null => {
    if (!dateStr) return null;
    const trimmed = dateStr.trim();
    const dMmmY = trimmed.match(/^(\d{1,2})[-/]([A-Za-z]{3})[-/](\d{4})$/);
    if (dMmmY) {
      const day = dMmmY[1].padStart(2, "0");
      const monthNames: Record<string, string> = {
        jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
        jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
      };
      const month = monthNames[dMmmY[2].toLowerCase()] || "01";
      const year = dMmmY[3];
      return { iso: `${year}-${month}-${day}`, display: `${day}/${month}/${year}` };
    }
    const dmy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) {
      const day = dmy[1].padStart(2, "0");
      const month = dmy[2].padStart(2, "0");
      const year = dmy[3];
      return { iso: `${year}-${month}-${day}`, display: `${day}/${month}/${year}` };
    }
    const ymd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymd) {
      const year = ymd[1];
      const month = ymd[2].padStart(2, "0");
      const day = ymd[3].padStart(2, "0");
      return { iso: `${year}-${month}-${day}`, display: `${day}/${month}/${year}` };
    }
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return { iso: `${year}-${month}-${day}`, display: `${day}/${month}/${year}` };
    }
    return null;
  };

  const handleVerifyPan = async () => {
    const trimmedPan = pan.trim().toUpperCase();
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;
    if (!trimmedPan || !panRegex.test(trimmedPan)) {
      toast({
        title: "Valid PAN Required",
        description: "Please enter a valid 10-character PAN format (e.g. ABCDE1234F).",
        variant: "warning",
      });
      return;
    }

    setIsVerifyingPan(true);
    const isEntity = dsaType === "ENTITY";
    if (isEntity && !constitution.trim()) {
      setIsVerifyingPan(false);
      toast({
        title: "Constitution Required",
        description: "Please select constitution of business before verifying PAN.",
        variant: "warning",
      });
      return;
    }
    const resolvedContactMobile = mobile.trim() || undefined;
    const resolvedContactEmail = (selfEmail.trim() || email.trim()) || undefined;

    try {
      // Duplicate pre-check on PAN / Mobile / Email
      try {
        const dupCheck: any = await adminApi.checkDsaDuplicate({
          pan: trimmedPan,
          mobile: resolvedContactMobile,
          email: resolvedContactEmail,
          exclude_id: createdDsaId || undefined,
        }).catch((e: any) => e?.data ?? e);

        if (
          dupCheck?.status === false ||
          dupCheck?.exists === true ||
          dupCheck?.message?.includes("already exists") ||
          dupCheck?.error?.includes("already exists")
        ) {
          setPanVerified(false);
          toast({
            title: "Submission Failed",
            description: "A DSA record with this PAN, Email, or Mobile already exists.",
            variant: "destructive",
          });
          return;
        }
      } catch (dupErr: any) {
        const dupMsg = String(dupErr?.data?.message || dupErr?.message || "");
        if (dupMsg.toLowerCase().includes("already exists")) {
          setPanVerified(false);
          toast({
            title: "Submission Failed",
            description: "A DSA record with this PAN, Email, or Mobile already exists.",
            variant: "destructive",
          });
          return;
        }
      }

      const resolvedKycTempId =
        mode === "self"
          ? (otpReferenceId || selfDraftTokenRef.current || undefined)
          : (branchKycTempIdRef.current ||= generateSelfDraftToken());
      const res: any = isEntity
        ? await adminApi.verifyPanEntity({
            pan: trimmedPan,
            dsa_temp_id: resolvedKycTempId,
            entity_name: entityName || undefined,
            mobile: resolvedContactMobile,
            email: resolvedContactEmail,
          })
        : await adminApi.verifyPanAdvance({
            pan: trimmedPan,
            dsa_temp_id: resolvedKycTempId,
            mobile: resolvedContactMobile,
            email: resolvedContactEmail,
          });

      const resData = res?.data ?? res;
      const isSuccess = Boolean(res?.success || resData?.status === "SUCCESS" || resData?.statusCode === 101);
      const detailsData = resData?.details?.data || resData?.details?.result || resData?.data || resData?.result || resData;

      if (isSuccess && detailsData) {
        const panApiEmail =
          detailsData?.email ||
          detailsData?.emailAddress ||
          detailsData?.email_id ||
          resData?.details?.data?.email ||
          resData?.data?.email ||
          res?.data?.details?.data?.email ||
          res?.data?.email;

        const resolvedName =
          detailsData.fullName ||
          detailsData.name ||
          detailsData.entity_name ||
          "";

        const autofilled: {
          firstName?: boolean;
          lastName?: boolean;
          dob?: boolean;
          aadhaar?: boolean;
          entityName?: boolean;
        } = {};

        setPan(trimmedPan);
        setPanVerified(true);

        // 1. Name & Identity Population
        if (dsaType === "INDIVIDUAL") {
          let resolvedFirst = String(
            detailsData.firstName ??
            detailsData.first_name ??
            detailsData.givenName ??
            detailsData.given_name ??
            "",
          ).trim();
          let resolvedMiddle = String(
            detailsData.middleName ??
            detailsData.middle_name ??
            detailsData.midName ??
            detailsData.mid_name ??
            detailsData.secondName ??
            detailsData.second_name ??
            detailsData.fatherName ??
            detailsData.father_name ??
            "",
          ).trim();
          let resolvedLast = String(
            detailsData.lastName ??
            detailsData.last_name ??
            detailsData.surName ??
            detailsData.surname ??
            "",
          ).trim();

          if (!resolvedFirst && resolvedName) {
            const parts = String(resolvedName).trim().split(/\s+/);
            if (parts.length === 1) {
              resolvedFirst = parts[0];
            } else if (parts.length === 2) {
              resolvedFirst = parts[0];
              resolvedLast = parts[1];
            } else if (parts.length >= 3) {
              resolvedFirst = parts[0];
              resolvedMiddle = parts.slice(1, -1).join(" ");
              resolvedLast = parts[parts.length - 1];
            }
          }

          // If middle name is identical to last name, clear middle name
          if (resolvedMiddle && resolvedLast && resolvedMiddle.toLowerCase() === resolvedLast.toLowerCase()) {
            resolvedMiddle = "";
          }

          if (resolvedFirst) {
            setFirstName(resolvedFirst);
            autofilled.firstName = true;
          }
          setMiddleName(resolvedMiddle);
          if (resolvedLast) {
            setLastName(resolvedLast);
            autofilled.lastName = true;
          }
          if (detailsData.gender) {
            const g = String(detailsData.gender).toLowerCase();
            if (g === "male" && !applicantTitle) setApplicantTitle("Mr.");
            else if (g === "female" && !applicantTitle) setApplicantTitle("Mrs.");
          }
        } else {
          // ENTITY Mode
          if (resolvedName) {
            if (detailsData.category !== "P" || !entityName) {
              setEntityName(resolvedName);
              autofilled.entityName = true;
            }
            if (!contactPerson) {
              setContactPerson(resolvedName);
            }
          }
          if (!constitution && detailsData.category) {
            const cat = String(detailsData.category).toUpperCase();
            if (cat === "C" || cat === "COMPANY") setConstitution("Pvt Ltd");
            else if (cat === "F" || cat === "FIRM" || cat === "PARTNERSHIP") setConstitution("Partnership");
            else if (cat === "T" || cat === "TRUST") setConstitution("Trust");
            else if (cat === "P" || cat === "PROPRIETORSHIP") setConstitution("Proprietorship");
            else if (cat === "L" || cat === "LLP") setConstitution("LLP");
          }
        }

        // 2. Date of Birth / Incorporation
        const dobOrDoi = detailsData.dobOrDoi || detailsData.dateOfIncorporation || detailsData.doi;
        if (dobOrDoi) {
          const parsed = parseDobOrDoi(dobOrDoi);
          if (parsed) {
            setDateOfBirth(parsed.iso);
            setDisplayDob(parsed.display);
            autofilled.dob = true;
          }
        }

        // 3. Contact Info
        if (detailsData.phone && !mobile) {
          setMobile(String(detailsData.phone).replace(/\D/g, "").slice(0, 10));
        }
        if (panApiEmail) {
          const cleanEmail = String(panApiEmail).trim();
          setEmail(cleanEmail);
          if (!selfEmail) {
            setSelfEmail(cleanEmail);
          }
        }

        // 3b. Aadhaar Auto-Population
        if (detailsData.maskedAadhaarNumber) {
          const raw = String(detailsData.maskedAadhaarNumber).replace(/[^0-9Xx]/g, "").slice(0, 12).toUpperCase();
          if (raw.length > 8) {
            setAadhaarNo(`${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`);
          } else if (raw.length > 4) {
            setAadhaarNo(`${raw.slice(0, 4)}-${raw.slice(4)}`);
          } else {
            setAadhaarNo(raw);
          }
          autofilled.aadhaar = true;
        }

        setPanVerificationData({
          fullName: resolvedName,
          aadhaarLinked: detailsData.aadhaarLinked,
          maskedAadhaar: detailsData.maskedAadhaarNumber,
          category: detailsData.category,
          email: panApiEmail ? String(panApiEmail).trim() : undefined,
          referenceId: resData?.reference_id || resData?.details?.referenceId,
          panAutofilledFields: autofilled,
        });

        // 4. Address Details (Step 2)
        const addrParts = [
          detailsData.buildingName,
          detailsData.streetName,
          detailsData.locality,
        ].filter(Boolean);
        const combinedAddress = addrParts.join(", ");

        if (isEntity) {
          if (combinedAddress) {
            setOfficeAddress(combinedAddress);
            setAddress(combinedAddress);
          }
          if (detailsData.state) {
            setOfficeStateName(detailsData.state);
            setStateName(detailsData.state);
          }
          if (detailsData.city) {
            setOfficeCity(detailsData.city);
            setCity(detailsData.city);
          }
          if (detailsData.pinCode) {
            const pin = String(detailsData.pinCode).slice(0, 6);
            setOfficePincode(pin);
            setPincode(pin);
          }
        } else {
          if (combinedAddress) setAddress(combinedAddress);
          if (detailsData.state) setStateName(detailsData.state);
          if (detailsData.city) setCity(detailsData.city);
          if (detailsData.pinCode) setPincode(String(detailsData.pinCode).slice(0, 6));
        }

        toast({
          title: isEntity ? "Entity PAN Verified & Auto-Populated" : "PAN Verified & Auto-Populated",
          description: `Verified for ${resolvedName || trimmedPan}. ${isEntity ? "Corporate entity" : "Personal"} & address fields auto-populated across pages.`,
          variant: "success",
        });
      } else {
        setPanVerified(false);
        const errMsg = String(res?.message || resData?.message || "");
        const isDuplicate = errMsg.toLowerCase().includes("already exists");
        toast({
          title: isDuplicate ? "Submission Failed" : isEntity ? "Entity PAN Verification Failed" : "PAN Verification Failed",
          description: isDuplicate ? "A DSA record with this PAN, Email, or Mobile already exists." : (res?.message || "Invalid PAN or record not found."),
          variant: "destructive",
        });
      }
    } catch (err: any) {
      setPanVerified(false);
      const msg = String(err?.data?.message || err?.message || (isEntity ? "Could not connect to Karza verification gateway." : "Could not connect to ScoreMe verification gateway."));
      const isDuplicate = msg.toLowerCase().includes("already exists");
      toast({
        title: isDuplicate ? "Submission Failed" : "Verification Request Failed",
        description: isDuplicate ? "A DSA record with this PAN, Email, or Mobile already exists." : msg,
        variant: "destructive",
      });
    } finally {
      setIsVerifyingPan(false);
    }
  };

  const handleVerifyStakeholderPan = async (index: number) => {
    const s = stakeholders[index];
    const trimmedPan = s?.pan?.trim()?.toUpperCase();
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;
    if (!trimmedPan || !panRegex.test(trimmedPan)) {
      toast({
        title: "Valid PAN Required",
        description: "Please enter a valid 10-character PAN format for stakeholder.",
        variant: "warning",
      });
      return;
    }

    setVerifyingStakeholderIdx(index);
    try {
      const resolvedKycTempId =
        mode === "self"
          ? (otpReferenceId || selfDraftTokenRef.current || undefined)
          : (branchKycTempIdRef.current ||= generateSelfDraftToken());
      const res: any = await adminApi.verifyPanAdvance({
        pan: trimmedPan,
        dsa_temp_id: resolvedKycTempId,
        is_stakeholder: true,
      } as any);
      const resData = res?.data ?? res;
      const isSuccess = Boolean(res?.success || resData?.status === "SUCCESS");
      const detailsData = resData?.details?.data || resData?.data || resData;

      if (isSuccess && detailsData) {
        setStakeholders((prev) => {
          const next = [...prev];
          const updated = { ...next[index] };
          const resolvedStakeholderName = detailsData.fullName || detailsData.name;
          if (resolvedStakeholderName) {
            updated.name = resolvedStakeholderName;
            updated.name_locked = true;
          }
          const rawDob = detailsData.date_of_birth || detailsData.dateOfBirth || detailsData.dob || detailsData.dobOrDoi;
          if (rawDob) {
            const parsed = parseDobOrDoi(rawDob);
            if (parsed) {
              updated.date_of_birth = parsed.iso;
              updated.dob_locked = true;
            }
          }
          updated.pan_verified = true;
          if (detailsData.phone && !updated.mobile_no) {
            updated.mobile_no = String(detailsData.phone).replace(/\D/g, "").slice(0, 10);
          }
          if (detailsData.maskedAadhaarNumber && !updated.aadhaar) {
            updated.aadhaar = String(detailsData.maskedAadhaarNumber).trim().toUpperCase();
          }

          if (detailsData.gender) {
            const g = String(detailsData.gender).trim().toLowerCase();
            if (g === "m" || g === "male") updated.gender = "Male";
            else if (g === "f" || g === "female") updated.gender = "Female";
            else if (g === "o" || g === "other") updated.gender = "Other";
            else updated.gender = detailsData.gender;
          }

          const addrParts = [
            detailsData.buildingName,
            detailsData.streetName,
            detailsData.locality,
          ].filter(Boolean);
          const combinedAddress = detailsData.address || addrParts.join(", ");
          if (combinedAddress) updated.address = combinedAddress;

          if (detailsData.state) {
            const rawState = String(detailsData.state).trim();
            const matchedState = stateOptions.find(
              (o) => o.key.toLowerCase() === rawState.toLowerCase() || o.label.toLowerCase() === rawState.toLowerCase()
            );
            updated.state = matchedState ? matchedState.key : rawState;
          }

          if (detailsData.city) {
            const rawCity = String(detailsData.city).trim();
            const stateCode = (updated.state || "").toUpperCase().replace(/[\s-]+/g, "_");
            const stateCities = stateCode ? cityOptions.filter((c) => c.stateKey === stateCode) : cityOptions;
            const matchedCity = stateCities.find(
              (c) => c.key.toLowerCase() === rawCity.toLowerCase() || c.label.toLowerCase() === rawCity.toLowerCase()
            );
            updated.city = matchedCity ? matchedCity.key : rawCity;
          }

          const rawPin = detailsData.pinCode || detailsData.pincode;
          if (rawPin) {
            updated.pinCode = String(rawPin).replace(/\D/g, "").slice(0, 6);
          }

          next[index] = updated;
          return next;
        });
        toast({
          title: "Stakeholder PAN Verified",
          description: `Verified for ${detailsData.fullName || trimmedPan}. Details auto-populated.`,
          variant: "success",
        });
      } else {
        toast({
          title: "Stakeholder PAN Verification Failed",
          description: res?.message || "Invalid PAN or record not found.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Verification Error",
        description: err?.message || "Failed to verify stakeholder PAN.",
        variant: "destructive",
      });
    } finally {
      setVerifyingStakeholderIdx(null);
    }
  };

  const handleAddStakeholder = () => {
    setStakeholders((prev) => [
      ...prev,
      {
        stakeholder_type: "",
        name: "",
        gender: "",
        mobile_no: "",
        pan: "",
        aadhaar: "",
        din_dpin_no: "",
        address: "",
        state: "",
        city: "",
        pinCode: "",
        date_of_birth: "",
        qualification: "",
        pan_verified: false,
        name_locked: false,
        dob_locked: false,
      },
    ]);
  };

  const handleRemoveStakeholder = (idx: number) => {
    if (stakeholders.length <= 1) {
      toast({ title: "At least one stakeholder required", variant: "warning" });
      return;
    }
    setStakeholders((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateStakeholder = (idx: number, key: keyof Stakeholder, val: string) => {
    setStakeholders((prev) => {
      const copy = [...prev];
      const prevPan = copy[idx]?.pan;
      copy[idx] = { ...copy[idx], [key]: val };
      if (key === "pan" && val !== prevPan) {
        copy[idx].pan_verified = false;
        copy[idx].name_locked = false;
        copy[idx].dob_locked = false;
      }
      return copy;
    });
  };

  const handleStakeholderStateChange = (idx: number, newState: string) => {
    setStakeholders((prev) => {
      const copy = [...prev];
      const s = copy[idx];
      const newCode = newState ? newState.toUpperCase().replace(/[\s-]+/g, "_") : "";
      const matchingCities = newCode ? cityOptions.filter((c) => c.stateKey === newCode) : [];
      const shouldResetCity = !newState || (s.city && matchingCities.length > 0 && !matchingCities.some((c) => c.key.toLowerCase() === s.city?.toLowerCase()));
      copy[idx] = {
        ...s,
        state: newState,
        city: shouldResetCity ? "" : s.city,
      };
      return copy;
    });
  };

  const handleAddAssociateConcern = () => {
    setAssociateConcerns((prev) => [...prev, createEmptyAssociateConcern()]);
  };

  const handleRemoveAssociateConcern = (idx: number) => {
    setAssociateConcerns((prev) => {
      if (prev.length <= 1) {
        return [createEmptyAssociateConcern()];
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleUpdateAssociateConcern = (idx: number, key: keyof AssociateConcern, val: string) => {
    setAssociateConcerns((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [key]: val };
      return copy;
    });
  };

  const validateStep = (currentStep: number): boolean => {
    if (currentStep === 1) {
      if (mode === "branch") {
        const hasMatchedBranch = branches.some((b) => String(b.id ?? b.branch_id) === String(effectiveBranchId));
        if (requiresTopBranchSelection || !effectiveBranchId || !hasMatchedBranch) {
          toast({
            title: "Branch Selection Required",
            description: "Please select a specific branch from the top Branch Scope dropdown before proceeding.",
            variant: "warning",
          });
          return false;
        }
      }
      if (mode === "self" && !otpVerified) {
        toast({ title: "OTP Verification Required", description: "Please verify mobile number before proceeding.", variant: "warning" });
        return false;
      }
      const isProprietorship = dsaType === "ENTITY" && Boolean(constitution && constitution.toLowerCase().includes("proprietor"));
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;
      if (!isProprietorship) {
        if (!pan || !panRegex.test(pan.trim())) {
          toast({ title: "Valid PAN Required", description: "Valid 10-character PAN format (e.g. ABCDE1234F) is mandatory.", variant: "warning" });
          return false;
        }
      } else {
        // Proprietorship: individual PAN is required (proprietor is a natural person)
        if (!pan || !panRegex.test(pan.trim())) {
          toast({ title: "Proprietor PAN Required", description: "Proprietor individual PAN (e.g. ABCDE1234F) is mandatory for Sole Proprietorship.", variant: "warning" });
          return false;
        }
      }
      const resolvedEmail = email.trim() || selfEmail.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!resolvedEmail || !emailRegex.test(resolvedEmail)) {
        toast({ title: "Valid Email Required", description: "Valid email address is mandatory.", variant: "warning" });
        return false;
      }
      if (resolvedEmail.length > 191) {
        toast({ title: "Email Too Long", description: "Email address cannot exceed 191 characters.", variant: "warning" });
        return false;
      }
      if (!mobile || mobile.replace(/\D/g, "").length !== 10) {
        toast({ title: "Valid Mobile Required", description: "10-digit mobile number is mandatory.", variant: "warning" });
        return false;
      }

      if (dsaType === "INDIVIDUAL") {
        if (!applicantTitle) {
          toast({ title: "Title Required", description: "Please select title.", variant: "warning" });
          return false;
        }
        if (!firstName.trim() || !lastName.trim()) {
          toast({ title: "Name Required", description: "First and Last name are mandatory.", variant: "warning" });
          return false;
        }
        if (!dateOfBirth) {
          toast({ title: "Date of Birth Required", description: "Please enter date of birth.", variant: "warning" });
          return false;
        }
        if (!educationQualification) {
          toast({ title: "Qualification Required", description: "Please select highest qualification.", variant: "warning" });
          return false;
        }
        const unhyphenatedAadhaar = aadhaarNo.replace(/-/g, "").trim();
        const isMaskedAadhaar = /^[0-9X]{12}$/i.test(unhyphenatedAadhaar);
        const cleanAadhaar = aadhaarNo.replace(/\D/g, "");
        if (!aadhaarNo.trim()) {
          toast({ title: "Aadhaar Required", description: "Aadhaar number is mandatory.", variant: "warning" });
          return false;
        }
        if (cleanAadhaar.length !== 12 && !isMaskedAadhaar) {
          toast({ title: "Invalid Aadhaar", description: "Aadhaar number must be exactly 12 digits or verified masked Aadhaar.", variant: "warning" });
          return false;
        }
      } else {
        if (!constitution.trim()) {
          toast({ title: "Constitution Required", description: "Constitution of business is mandatory for Entity.", variant: "warning" });
          return false;
        }
        if (!entityName.trim()) {
          toast({ title: "Entity Name Required", description: "Please enter registered entity name.", variant: "warning" });
          return false;
        }
        if (!natureOfBusiness.trim()) {
          toast({ title: "Nature of Business Required", description: "Please enter nature of business.", variant: "warning" });
          return false;
        }
        if (!dateOfRegistration) {
          toast({ title: "Date of Registration Required", description: "Please enter date of registration.", variant: "warning" });
          return false;
        }
        if (!contactPerson.trim()) {
          toast({ title: "Contact Person Required", description: "Key contact person name is mandatory.", variant: "warning" });
          return false;
        }
      }

      if (gstApplicable) {
        if (!gstNumber || gstNumber.trim().length < 15) {
          toast({ title: "GST Number Required", description: "Valid 15-character GSTIN is mandatory.", variant: "warning" });
          return false;
        }
      } else {
        if (!selectedLicenses || selectedLicenses.length === 0) {
          toast({
            title: "Business Proof Required",
            description: "Please select and update either Shop Act or Udyam as Registered Business Proof.",
            variant: "warning",
          });
          return false;
        }
        if (selectedLicenses.includes("SHOP_ACT") && !shopActNumber.trim()) {
          toast({ title: "Shop Act Number Required", description: "Please enter Shop Act license / registration number.", variant: "warning" });
          return false;
        }
        if (selectedLicenses.includes("UDYAM") && !udyamNumber.trim()) {
          toast({ title: "Udyam Number Required", description: "Please enter Udyam registration number.", variant: "warning" });
          return false;
        }
      }
      return true;
    }

    if (currentStep === 2) {
      if (dsaType === "INDIVIDUAL") {
        if (!address.trim() || !city.trim() || !stateName.trim() || !pincode.trim()) {
          toast({ title: "Residence Address Required", description: "Complete residence address, city, state, and pincode are mandatory.", variant: "warning" });
          return false;
        }
        if (address.trim().length > 500) {
          toast({ title: "Address Too Long", description: "Residence address cannot exceed 500 characters.", variant: "warning" });
          return false;
        }
        if (pincode.trim().length !== 6 || !/^\d{6}$/.test(pincode.trim())) {
          toast({ title: "Residence Pincode Invalid", description: "Residence pincode must be exactly 6 digits.", variant: "warning" });
          return false;
        }
        if (!isOfficeSameAsResidence) {
          if (!officeAddress.trim() || !officeCity.trim() || !officeStateName.trim() || !officePincode.trim()) {
            toast({ title: "Office Address Required", description: "Complete office address, city, state, and pincode are mandatory when distinct.", variant: "warning" });
            return false;
          }
          if (officeAddress.trim().length > 500) {
            toast({ title: "Office Address Too Long", description: "Office address cannot exceed 500 characters.", variant: "warning" });
            return false;
          }
          if (officePincode.trim().length !== 6 || !/^\d{6}$/.test(officePincode.trim())) {
            toast({ title: "Office Pincode Invalid", description: "Office address pincode must be exactly 6 digits.", variant: "warning" });
            return false;
          }
        }
      } else {
        if (!officeAddress.trim() || !officeCity.trim() || !officeStateName.trim() || !officePincode.trim()) {
          toast({ title: "Office Address Required", description: "Complete office address, city, state, and pincode are mandatory.", variant: "warning" });
          return false;
        }
        if (officeAddress.trim().length > 500) {
          toast({ title: "Office Address Too Long", description: "Office address cannot exceed 500 characters.", variant: "warning" });
          return false;
        }
        if (officePincode.trim().length !== 6 || !/^\d{6}$/.test(officePincode.trim())) {
          toast({ title: "Office Pincode Invalid", description: "Office address pincode must be exactly 6 digits.", variant: "warning" });
          return false;
        }
      }
      if (!businessPremisesOwnership) {
        toast({ title: "Premises Ownership Required", description: "Please select business premises ownership.", variant: "warning" });
        return false;
      }
      return true;
    }

    if (currentStep === 3) {
      if (!bankName.trim() || !accountName.trim() || !accountNumber.trim() || !accountType || !ifsc.trim()) {
        toast({ title: "Bank Details Required", description: "All bank account details including account type are mandatory.", variant: "warning" });
        return false;
      }
      if (accountNumber !== confirmAccountNumber) {
        toast({ title: "Account Numbers Mismatch", description: "Account number and confirmation do not match.", variant: "warning" });
        return false;
      }
      const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
      if (!ifscRegex.test(ifsc.trim())) {
        toast({ title: "Invalid IFSC Code", description: "Enter a valid 11-character IFSC code (e.g. COSB0000001).", variant: "warning" });
        return false;
      }

      // Account Holder Name must match applicant name (Individual) or entity name / contact person (Entity)
      const cleanStr = (s: string) =>
        s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
      const accClean = cleanStr(accountName);

      const checkMatch = (targetName: string, minTokens = 1): boolean => {
        const targetClean = cleanStr(targetName);
        if (!targetClean || !accClean) return false;
        if (accClean === targetClean) return true;
        if (accClean.includes(targetClean)) return true;

        const accTokens = accClean.split(" ").filter((t) => t.length >= 2);
        const targetTokens = targetClean.split(" ").filter((t) => t.length >= 2);
        if (accTokens.length === 0 || targetTokens.length === 0) return false;

        const overlap = accTokens.filter((t) => targetTokens.includes(t));
        const requiredOverlap = Math.min(minTokens, targetTokens.length);
        return requiredOverlap > 0 && overlap.length >= requiredOverlap && accTokens.length >= requiredOverlap;
      };

      if (dsaType === "ENTITY") {
        const entName = entityName.trim();
        const contactName = contactPerson.trim();
        const entMatch = entName ? checkMatch(entName, 2) : false;
        const contactMatch = contactName ? checkMatch(contactName, 1) : false;

        if (!entMatch && !contactMatch) {
          const desc = entName && contactName && cleanStr(entName) !== cleanStr(contactName)
            ? `Account holder name ("${accountName}") must match entity name ("${entName}") or contact person ("${contactName}").`
            : `Account holder name ("${accountName}") must match entity legal name ("${entName || contactName}").`;

          toast({
            title: "Account Holder Name Mismatch",
            description: desc,
            variant: "warning",
          });
          return false;
        }
      } else {
        const fullName = (
          `${firstName} ${middleName ? `${middleName} ` : ""}${lastName}`.replace(/\s+/g, " ").trim() ||
          (panVerificationData?.fullName || "").trim()
        );
        if (fullName && !checkMatch(fullName, 1)) {
          toast({
            title: "Account Holder Name Mismatch",
            description: `Account holder name ("${accountName}") must match applicant name ("${fullName}").`,
            variant: "warning",
          });
          return false;
        }
      }
      return true;
    }

    if (currentStep === 4) {
      if (!reference1Name.trim() || !reference1Contact.trim() || !reference2Name.trim() || !reference2Contact.trim()) {
        toast({ title: "Two References Required", description: "Both reference persons with valid mobile numbers are mandatory.", variant: "warning" });
        return false;
      }
      if (reference1Contact.replace(/\D/g, "").length !== 10 || reference2Contact.replace(/\D/g, "").length !== 10) {
        toast({ title: "Invalid Reference Mobile", description: "Both references must have 10-digit mobile numbers.", variant: "warning" });
        return false;
      }
      if (reference1Contact.replace(/\D/g, "") === reference2Contact.replace(/\D/g, "")) {
        toast({ title: "Duplicate Reference Contact", description: "Reference 1 and Reference 2 cannot have the same mobile number.", variant: "warning" });
        return false;
      }
      if (dsaType === "ENTITY") {
        if (stakeholders.length === 0) {
          toast({ title: "Stakeholder Required", description: "At least one key stakeholder must be added.", variant: "warning" });
          return false;
        }
        for (let i = 0; i < stakeholders.length; i++) {
          const s = stakeholders[i];
          if (!s.stakeholder_type.trim() || !s.name.trim() || !s.pan.trim() || !s.mobile_no.trim() || !s.date_of_birth?.trim()) {
            toast({
              title: `Stakeholder ${i + 1} Incomplete`,
              description: "Role, Name, PAN, Mobile, and Date of Birth are mandatory for each key person.",
              variant: "warning",
            });
            return false;
          }
          const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;
          if (!panRegex.test(s.pan.trim())) {
            toast({
              title: `Stakeholder ${i + 1} Invalid PAN`,
              description: "Enter a valid 10-character PAN format for stakeholder.",
              variant: "warning",
            });
            return false;
          }
          if (s.mobile_no.replace(/\D/g, "").length !== 10) {
            toast({
              title: `Stakeholder ${i + 1} Invalid Mobile`,
              description: "Enter a valid 10-digit mobile number for stakeholder.",
              variant: "warning",
            });
            return false;
          }
          const isStakeholderMasked = s.aadhaar ? /^[0-9X]{12}$/i.test(s.aadhaar.trim()) : false;
          if (s.aadhaar && s.aadhaar.replace(/\D/g, "").length !== 12 && !isStakeholderMasked) {
            toast({
              title: `Stakeholder ${i + 1} Invalid Aadhaar`,
              description: "Aadhaar number must be 12 digits.",
              variant: "warning",
            });
            return false;
          }
        }
        if (establishmentYear.trim()) {
          const yr = Number(establishmentYear.trim());
          const maxYr = new Date().getFullYear() + 1;
          if (!/^\d{4}$/.test(establishmentYear.trim()) || yr < 1900 || yr > maxYr) {
            toast({
              title: "Invalid Establishment Year",
              description: `Enter a valid 4-digit establishment year between 1900 and ${maxYr}.`,
              variant: "warning",
            });
            return false;
          }
        }
      }
      return true;
    }

    if (currentStep === 5) {
      const missing: string[] = [];

      for (const d of currentDocList) {
        if (!isDocRequired(d) || d.type === "visit_report") continue;

        if (d.type === "aadhaar_card_front") {
          const hasFront = Boolean(uploadedDocs["aadhaar_card_front"] || uploadedDocs["aadhaar_card"]);
          if (!hasFront) {
            missing.push(d.label);
          }
        } else if (d.type === "stakeholder_aadhaar_card_front") {
          const hasFront = Boolean(uploadedDocs["stakeholder_aadhaar_card_front"] || uploadedDocs["stakeholder_aadhaar_card"]);
          if (!hasFront) {
            missing.push(d.label);
          }
        } else if (!uploadedDocs[d.type]) {
          missing.push(d.label);
        }
      }

      if (!uploadedDocs["itr_year_1"]) {
        missing.push("1st Year ITR with computation");
      }

      if (!uploadedDocs["dsa_consent_dpdp"]) {
        missing.push("DSA Consent Form (signed)");
      }

      if (missing.length > 0) {
        toast({
          title: "Mandatory Documents Missing",
          description: `Please attach: ${missing.slice(0, 2).join(", ")}${missing.length > 2 ? ` and ${missing.length - 2} more` : ""}`,
          variant: "warning",
        });
        return false;
      }
      return true;
    }

    return true;
  };

  const handleNext = async () => {
    if (!validateStep(step)) {
      return;
    }
    if (step === 1) {
      if (pan.trim()) {
        try {
          const dupCheck: any = await adminApi.checkDsaDuplicate({
            pan: pan.trim().toUpperCase(),
            mobile: mobile.trim() || undefined,
            email: (selfEmail.trim() || email.trim()) || undefined,
            gst: gstApplicable && gstNumber.trim() ? gstNumber.trim().toUpperCase() : undefined,
            exclude_id: createdDsaId || undefined,
          }).catch((e: any) => e?.data ?? e);

          if (
            dupCheck?.status === false ||
            dupCheck?.exists === true ||
            dupCheck?.message?.includes("already exists") ||
            dupCheck?.error?.includes("already exists")
          ) {
            toast({
              title: "Submission Failed",
              description: "A DSA record with this PAN, Email, or Mobile already exists.",
              variant: "destructive",
            });
            return;
          }
        } catch (dupErr: any) {
          const dupMsg = String(dupErr?.data?.message || dupErr?.message || "");
          if (dupMsg.toLowerCase().includes("already exists")) {
            toast({
              title: "Submission Failed",
              description: "A DSA record with this PAN, Email, or Mobile already exists.",
              variant: "destructive",
            });
            return;
          }
        }
      }
    }
    setStep((prev) => Math.min(prev + 1, 6));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    setStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async () => {
    if (mode === "branch" && (currentUser?.role === "Checker" || currentUser?.role?.toLowerCase() === "checker")) {
      toast({
        title: "Unauthorized Action",
        description: "Only Maker can onboard a DSA. Checker is not authorized.",
        variant: "destructive",
      });
      return;
    }

    if (!gstApplicable && (!selectedLicenses || selectedLicenses.length === 0)) {
      toast({
        title: "Business Proof Required",
        description: "Please select and update either Shop Act or Udyam as Registered Business Proof.",
        variant: "warning",
      });
      setStep(1);
      return;
    }

    if (!uploadedDocs["dsa_consent_dpdp"]) {
      toast({
        title: "DSA Consent Form Required",
        description: "Please download, sign, and upload the DSA Consent Form before submitting.",
        variant: "warning",
      });
      setStep(5);
      return;
    }

    const matchedBranch = branches.find((b) => String(b.id ?? b.branch_id) === String(effectiveBranchId));
    if (mode === "branch" && (requiresTopBranchSelection || !effectiveBranchId || !matchedBranch)) {
      toast({
        title: "Branch Selection Required",
        description: "Please select a specific branch from the top Branch Scope dropdown before submitting.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    const selectedBranch = matchedBranch || (mode === "self" ? branches[0] : undefined);
    const validBranchId = selectedBranch ? Number(selectedBranch.id ?? selectedBranch.branch_id) : (Number(effectiveBranchId) || 1);

    const resolvedPriorExperience =
      priorExperienceDetails.trim() ||
      (experienceYears !== "0" && experienceYears !== ""
        ? `${experienceYears} years in financial products distribution`
        : "Fresher / No prior experience");

    const resolvedBusinessProof = gstApplicable
      ? "GST Certificate"
      : selectedLicenses.length > 0
      ? selectedLicenses
          .map((k) => businessLicenseOptions.find((o) => o.key === k)?.label || k)
          .join(",")
      : undefined;

    const resolvedPremisesOwnership =
      businessPremisesOwnership === "Owned"
        ? "Self Owned"
        : businessPremisesOwnership === "Rented"
        ? "Rented / Leased Premises"
        : undefined;

    // Base payload — fields required by both DsaBranchSubmitRequest & DsaSelfSubmitRequest
    const payload: any = {
      dsa_type: dsaType,
      branch_id: validBranchId,
      pan: pan.toUpperCase(),
      email: email.trim() || selfEmail.trim(),
      mobile,
      contact_person: contactPerson || undefined,
      applicant_prior_experience: resolvedPriorExperience,
      experience_years: experienceYears || "0",
      registered_business_proof: resolvedBusinessProof,
      gst_applicable: gstApplicable,
      gst: gstApplicable && gstNumber ? gstNumber.trim().toUpperCase() : undefined,
      shop_act_no: !gstApplicable && selectedLicenses.includes("SHOP_ACT") && shopActNumber.trim() ? shopActNumber.trim() : undefined,
      udyam_no: !gstApplicable && selectedLicenses.includes("UDYAM") && udyamNumber.trim() ? udyamNumber.trim() : undefined,
      business_license_no: !gstApplicable ? ([
        selectedLicenses.includes("SHOP_ACT") ? shopActNumber.trim() : null,
        selectedLicenses.includes("UDYAM") ? udyamNumber.trim() : null,
      ].filter(Boolean).join(", ") || undefined) : undefined,
      address: dsaType === "ENTITY" ? officeAddress : address,
      city: dsaType === "ENTITY" ? officeCity : city,
      state: dsaType === "ENTITY" ? officeStateName : stateName,
      pincode: dsaType === "ENTITY" ? officePincode : pincode,
      office_address_different: dsaType === "ENTITY" ? false : !isOfficeSameAsResidence,
      office_address_line_1: dsaType === "ENTITY" ? officeAddress : (isOfficeSameAsResidence ? address : officeAddress),
      office_city: dsaType === "ENTITY" ? officeCity : (isOfficeSameAsResidence ? city : officeCity),
      office_state: dsaType === "ENTITY" ? officeStateName : (isOfficeSameAsResidence ? stateName : officeStateName),
      office_pincode: dsaType === "ENTITY" ? officePincode : (isOfficeSameAsResidence ? pincode : officePincode),
      business_premises_ownership: resolvedPremisesOwnership,
      bank_name: bankName,
      account_name: accountName,
      account_number: accountNumber,
      account_type: accountType,
      ifsc: ifsc.toUpperCase(),
    };

    // Type-specific fields — only send what belongs to the chosen DSA type
    if (dsaType === "INDIVIDUAL") {
      if (applicantTitle) payload.applicant_title = applicantTitle;
      payload.name = [applicantTitle, firstName, middleName, lastName].filter(Boolean).join(" ");
      payload.first_name = firstName;
      if (middleName) payload.middle_name = middleName;
      payload.last_name = lastName;
      payload.date_of_birth = dateOfBirth;
      payload.education_qualification = educationQualification;
      payload.aadhaar_no = aadhaarNo.replace(/-/g, "").toUpperCase();
      // AgePolicy reads Dsa.age in preference to date_of_birth, so send the resolved
      // value (derived from DOB, or the manual entry when DOB is blank).
      if (resolvedAge) payload.age = Number(resolvedAge);
    } else {
      payload.entity_name = entityName;
      payload.constitution = constitution;
      payload.nature_of_business = natureOfBusiness;
      payload.date_of_registration = dateOfRegistration;
      if (dateOfBirth) payload.date_of_birth = dateOfBirth;
      if (resolvedAge) payload.age = Number(resolvedAge);
      const propStk = stakeholders.find((s) => {
        const t = (s.stakeholder_type || "").toLowerCase();
        return t.includes("propriet") || t.includes("proprit");
      }) || stakeholders[0];
      if (dateOfBirth) {
        payload.date_of_birth = dateOfBirth;
      } else if (propStk?.date_of_birth) {
        payload.date_of_birth = propStk.date_of_birth;
      }

      payload.stakeholders = stakeholders.map((s) => {
        const rawDob = (s.date_of_birth || (s as any).dateOfBirth || (s as any).dob || "").trim();
        let formattedDob = rawDob || undefined;
        if (formattedDob) {
          const match = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(formattedDob);
          if (match) {
            const [, d, m, y] = match;
            formattedDob = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
          }
        }
        return {
          stakeholder_type: s.stakeholder_type,
          name: s.name,
          date_of_birth: formattedDob || s.date_of_birth || undefined,
          qualification: s.qualification || undefined,
          mobile_no: s.mobile_no,
          pan: s.pan.toUpperCase(),
          aadhaar: s.aadhaar || undefined,
          din_dpin_no: s.din_dpin_no || undefined,
          gender: s.gender || undefined,
          city: s.city || undefined,
          state: s.state || undefined,
          pinCode: s.pinCode || undefined,
          address: s.address || undefined,
        };
      });

      const cleanedConcerns = associateConcerns
        .map((c) => ({
          associate_name: c.associate_name.trim(),
          associate_address: c.associate_address.trim(),
          associate_constitution: c.associate_constitution.trim(),
          associate_nature_of_business: c.associate_nature_of_business.trim(),
        }))
        .filter(
          (c) =>
            c.associate_name ||
            c.associate_address ||
            c.associate_constitution ||
            c.associate_nature_of_business
        );
      if (cleanedConcerns.length > 0) {
        payload.associate_concerns = cleanedConcerns;
      }
      if (establishmentYear.trim()) {
        payload.establishment_year = Number(establishmentYear.trim());
      }
      if (keyPersonDetails.trim()) {
        payload.key_person_details = keyPersonDetails.trim();
      }
    }

    // Two References (for both Individual and Entity)
    payload.reference_1_name = reference1Name.trim();
    payload.reference_1_contact_no = reference1Contact.replace(/\D/g, "");
    payload.reference_2_name = reference2Name.trim();
    payload.reference_2_contact_no = reference2Contact.replace(/\D/g, "");

    // Key Financial Highlights & Other Banks Experience (for both Individual and Entity)
    if (lastFinancialYear) payload.last_financial_year = lastFinancialYear;
    if (lastFyNetSales) payload.last_fy_net_sales = Number(lastFyNetSales) || 0;
    if (lastFyNetProfitAfterTax) payload.last_fy_net_profit_after_tax = Number(lastFyNetProfitAfterTax) || 0;

    const filteredBanks = otherBanksExperience
      .filter((b) => (b.bank_or_institution_name || "").trim().length > 0)
      .map((b) => ({
        bank_or_institution_name: (b.bank_or_institution_name || "").trim(),
        empanelment_since_year: b.empanelment_since_year ? Number(b.empanelment_since_year) : null,
        empanelled_loan_products: (b.empanelled_loan_products || "").trim(),
        products_mobilized_last_3_years: (b.products_mobilized_last_3_years || "").trim(),
        avg_ticket_size_lakhs: b.avg_ticket_size_lakhs ? Number(b.avg_ticket_size_lakhs) : null,
        commission_rate_percent: b.commission_rate_percent ? Number(b.commission_rate_percent) : null,
        avg_disbursed_proposals_per_month: b.avg_disbursed_proposals_per_month ? Number(b.avg_disbursed_proposals_per_month) : null,
      }));

    if (filteredBanks.length > 0) {
      payload.other_banks_experience = filteredBanks;
      const first = filteredBanks[0];
      payload.bank_or_institution_name = first.bank_or_institution_name;
      payload.empanelment_since_year = first.empanelment_since_year;
      payload.empanelled_loan_products = first.empanelled_loan_products;
      payload.products_mobilized_last_3_years = first.products_mobilized_last_3_years;
      payload.avg_ticket_size_lakhs = first.avg_ticket_size_lakhs;
      payload.commission_rate_percent = first.commission_rate_percent;
      payload.avg_disbursed_proposals_per_month = first.avg_disbursed_proposals_per_month;
    }

    try {
      for (const [, docData] of Object.entries(uploadedDocs)) {
        if (docData.file && docData.file.size > 10 * 1024 * 1024) {
          toast({
            title: "File Size Exceeds Limit",
            description: `Document "${docData.name}" (${(docData.file.size / (1024 * 1024)).toFixed(1)}MB) exceeds 10MB limit. Please re-upload a smaller file before submitting.`,
            variant: "destructive",
          });
          setStep(5);
          setIsSubmitting(false);
          return;
        }
      }

      let resultDsa: any = submittedDsaRecordRef.current;
      let dsaId: number | string = resultDsa?.id || resultDsa?.dsa_code || "";

      if (!resultDsa || !dsaId) {
        if (mode === "self") {
          if (selfDraftTokenRef.current) {
            payload.draft_token = selfDraftTokenRef.current;
          }
          const kycTemp = otpReferenceId || selfDraftTokenRef.current;
          if (kycTemp) payload.dsa_temp_id = kycTemp;
          const res = await adminApi.submitSelfOnboarding(payload);
          resultDsa = res?.data ?? res;
          dsaId = resultDsa?.id || resultDsa?.dsa_code || "";
        } else {
          if (activeDraftIdRef.current) {
            payload.draft_id = activeDraftIdRef.current;
          }
          if (branchKycTempIdRef.current) {
            payload.dsa_temp_id = branchKycTempIdRef.current;
          }
          const res = await adminApi.submitBranchOnboarding(payload);
          resultDsa = res?.data ?? res;
          dsaId = resultDsa?.id || resultDsa?.dsa_code || "";
        }
        if (!dsaId) {
          throw new Error("Application submission did not return a valid DSA identifier. Please retry.");
        }
        submittedDsaRecordRef.current = resultDsa;
      }

      if (resultDsa?.id) {
        setCreatedDsaId(resultDsa.id);
      }

      const docEntries = Object.entries(uploadedDocs).filter(
        ([docType]) =>
          docType !== "education_certificate" ||
          currentDocList.some((d) => d.type === "education_certificate")
      );
      for (const [docType, docData] of docEntries) {
        const uploadSig = `${docType}:${docData.name}:${docData.size}`;
        if (uploadedDocKeysRef.current.has(uploadSig)) {
          continue;
        }
        try {
          if (docType === "visit_report" && mode === "branch") {
            await adminApi.uploadDsaVisitReport(dsaId, docData.file, visitReportRemarks);
          } else {
            const isItrDoc = docType.startsWith("itr_");
            const selectedFy = isItrDoc ? (itrFinancialYears[docType] || (docType === "itr_year_1" ? availableFinancialYears[0] : docType === "itr_year_2" ? availableFinancialYears[1] : availableFinancialYears[2])) : undefined;

            await adminApi.uploadDsaDocument(dsaId, {
              document_type: docType,
              document_base64: docData.base64,
              file_name: docData.name,
              financial_year: selectedFy,
              remarks: isItrDoc && selectedFy ? `Financial Year: ${selectedFy}` : "Attached during onboarding",
            });
          }
          uploadedDocKeysRef.current.add(uploadSig);
        } catch (uploadErr: any) {
          console.error(`Doc upload failure for ${docType}:`, uploadErr);
          const docDef = currentDocList.find((d) => d.type === docType);
          const docLabel = docDef?.label || docData.name || docType;
          const errorMsg =
            uploadErr?.data?.message ||
            uploadErr?.message ||
            (typeof uploadErr === "string" ? uploadErr : "Document upload failed");

          toast({
            title: `Upload Failed: ${docLabel}`,
            description: `${errorMsg}. Application submission stopped. Please review your documents and try again.`,
            variant: "destructive",
          });

          // Stop immediately and fallback to Step 5 (Document Upload)
          setStep(5);
          window.scrollTo({ top: 0, behavior: "smooth" });
          setIsSubmitting(false);
          return;
        }
      }

      // Verify document checklist after uploads
      try {
        const checklistRes = await adminApi.getDsaDocumentChecklist(dsaId);
        const checklist = checklistRes?.data ?? checklistRes;
        if (checklist && checklist.is_complete === false && checklist.missing_mandatory_count > 0) {
          const missing = (checklist.missing_mandatory_documents ?? []).filter((docName: string) => {
            const lower = docName.toLowerCase();
            if (lower.includes("visit report")) return false;
            if (lower.includes("experience") || lower.includes("empanelment")) return false;
            return true;
          });
          if (missing.length > 0) {
            toast({
              title: "Mandatory Documents Missing",
              description: `Verification check: ${missing.length} document(s) missing: ${missing.slice(0, 2).join(", ")}${missing.length > 2 ? ` and ${missing.length - 2} more` : ""}. Please attach required documents before completing submission.`,
              variant: "destructive",
            });
            setStep(5);
            window.scrollTo({ top: 0, behavior: "smooth" });
            setIsSubmitting(false);
            return;
          }
        }
      } catch (checklistErr: any) {
        console.warn("Checklist verification notice:", checklistErr);
      }

      const applicantName = dsaType === "INDIVIDUAL" ? `${firstName} ${lastName}`.trim() : entityName;
      const newDsaRecord = {
        id: String(dsaId || Date.now()),
        code: String(resultDsa?.dsa_code || resultDsa?.code || `DSA-2026-${Math.floor(10000 + Math.random() * 90000)}`),
        name: applicantName,
        businessType: dsaType === "INDIVIDUAL" ? "Individual" : constitution,
        contactPerson: contactPerson || applicantName,
        email,
        mobile,
        pan: pan.toUpperCase(),
        status: "Submitted",
        onboarding_status: "SUBMITTED",
        operational_status: "PENDING_VERIFICATION",
        current_approval_level: 1,
        tier: "Bronze",
        onboardingDate: new Date().toISOString(),
        manager: currentUser?.name || "Branch Maker",
        branchId: validBranchId,
        created_by_user_id: currentUser?.id,
        applicant_prior_experience: resolvedPriorExperience,
        registered_business_proof: resolvedBusinessProof,
        business_premises_ownership: resolvedPremisesOwnership,
        bank: {
          bankName,
          accountName,
          accountNumber,
          ifsc: ifsc.toUpperCase(),
        },
        address: dsaType === "ENTITY" ? officeAddress : address,
        city: dsaType === "ENTITY" ? officeCity : city,
        state: dsaType === "ENTITY" ? officeStateName : stateName,
        pincode: dsaType === "ENTITY" ? officePincode : pincode,
        office_address_different: dsaType === "ENTITY" ? false : !isOfficeSameAsResidence,
        office_address_line_1: dsaType === "ENTITY" ? officeAddress : (isOfficeSameAsResidence ? address : officeAddress),
        office_city: dsaType === "ENTITY" ? officeCity : (isOfficeSameAsResidence ? city : officeCity),
        office_state: dsaType === "ENTITY" ? officeStateName : (isOfficeSameAsResidence ? stateName : officeStateName),
        office_pincode: dsaType === "ENTITY" ? officePincode : (isOfficeSameAsResidence ? pincode : officePincode),
        dsa_type: dsaType,
        documents: Object.keys(uploadedDocs).map((t) => ({
          document_type: t,
          status: "Pending",
          file_name: uploadedDocs[t]?.name || "Document",
        })),
      };

      try {
        createItem("dsas", newDsaRecord as any);
      } catch (storeErr) {
        console.warn("Local store sync warning:", storeErr);
      }

      submittedDsaRef.current = true;
      clearDraft();
      try {
        sessionStorage.removeItem(`cosmos_dsa_pending_verification_${mode}`);
      } catch {}
      setSubmittedDsa(resultDsa || newDsaRecord);
      toast({
        title: "Application Submitted Successfully",
        description: `DSA record created with code ${newDsaRecord.code}. Sent to verification queue.`,
        variant: "success",
      });

      if (onSuccess) {
        onSuccess(resultDsa || newDsaRecord);
      }
    } catch (err: any) {
      console.warn("Backend submit error:", err);

      let errorMessage =
        err?.data?.message ||
        err?.message ||
        (typeof err === "string" ? err : "Failed to submit DSA application. Please check the details and try again.");

      if (err?.data?.errors && typeof err.data.errors === "object") {
        const errorList = Object.values(err.data.errors).flat().join(" ");
        if (errorList) errorMessage = errorList;
      }

      toast({
        title: "Submission Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isMounted) {
    return (
      <div className="mx-auto max-w-6xl py-12 px-4 sm:px-6">
        <div className="h-64 rounded-xl border border-slate-200 bg-white shadow-sm flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <span className="text-xs text-slate-500 font-medium">Loading onboarding application...</span>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "branch" && (currentUser?.role === "Checker" || currentUser?.role?.toLowerCase() === "checker")) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <div className="rounded-full bg-rose-100 p-4 mb-4 text-rose-600">
          <ShieldAlert className="h-12 w-12" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Access Denied (403 Forbidden)</h1>
        <p className="text-slate-600 max-w-md mb-6 text-sm">
          Only Maker can onboard a DSA. Checker accounts are not authorized to onboard a DSA or access this form.
        </p>
        <Link href="/">
          <Button variant="primary">Return to Dashboard</Button>
        </Link>
      </div>
    );
  }

  if (submittedDsa) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center w-full min-h-[calc(100vh-10rem)] p-4 sm:p-6 my-auto">
        <Card className="w-full max-w-2xl border-emerald-200 bg-white shadow-xl overflow-hidden text-center mx-auto">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 py-8 px-6 text-white">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm mb-4">
              <CheckCircle2 className="h-10 w-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Application Submitted Successfully!</h2>
            <p className="mt-2 text-emerald-100 text-sm">
              {mode === "branch"
                ? "The DSA registration has been routed directly to the Branch Maker verification queue."
                : "Thank you for registering. A verification link has been sent to your email."}
            </p>
          </div>

          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-5 text-left space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-semibold uppercase text-slate-500">DSA Application Number</span>
                <span className="font-mono text-base font-bold text-blue-700">
                  {submittedDsa.code || submittedDsa.dsa_code || "DSA-2026-PENDING"}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Applicant / Entity</span>
                <span className="font-semibold text-slate-900">{submittedDsa.name || entityName || `${firstName} ${lastName}`}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">DSA Type</span>
                <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                  {dsaType}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
              {mode === "branch" ? (
                <>
                  <Button
                    onClick={() => {
                      clearDraft();
                      router.push("/dashboard");
                    }}
                    className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    View Dashboard
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      submittedDsaRef.current = false;
                      clearDraft();
                      setSubmittedDsa(null);
                      setStep(1);
                      setUploadedDocs({});
                      setApplicantTitle("");
                      setFirstName("");
                      setLastName("");
                      setMiddleName("");
                      setPan("");
                      setSelfEmail("");
                      setEmail("");
                      setMobile("");
                      setAadhaarNo("");
                      setDateOfBirth("");
                      setEntityName("");
                      setDateOfRegistration("");
                      setAddress("");
                      setCity("");
                      setStateName("");
                      setPincode("");
                      setBankName("");
                      setAccountName("");
                      setAccountNumber("");
                      setConfirmAccountNumber("");
                      setAccountType("");
                      setIfsc("");
                      setReference1Name("");
                      setReference1Contact("");
                      setReference2Name("");
                      setReference2Contact("");
                      setDeclarationAgreed(false);
                    }}
                    className="w-full sm:w-auto"
                  >
                    Onboard Another DSA
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => {
                    clearDraft();
                    router.push("/login");
                  }}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Return to Login
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl py-6 px-4 sm:px-6">
      {/* Header Banner */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Direct Selling Agent (DSA) Onboarding
          </h1>
          {draftStatus === "saving" && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <Loader2 className="h-3 w-3 animate-spin" /> Saving draft...
            </span>
          )}
          {draftStatus === "saved" && (activeDraftId || selfDraft) && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" /> Draft saved
            </span>
          )}
        </div>
        {mode === "branch" && (
          <button
            type="button"
            onClick={async () => {
              await flushBackendDraft(false);
              router.push("/dashboard");
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-300 rounded-lg px-3 py-2 bg-white shadow-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
          </button>
        )}
      </div>

      {mode === "self" && !draftLoading && (
        <div className="mb-6 inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
          <Button
            onClick={() => setSelfView("form")}
            size="sm"
            type="button"
            variant={selfView === "form" ? "secondary" : "ghost"}
          >
            Self Onboarding Application
          </Button>
          <Button
            onClick={() => setSelfView("draft")}
            size="sm"
            type="button"
            variant={selfView === "draft" ? "secondary" : "ghost"}
          >
            Draft
            <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              {selfDraft ? 1 : 0}
            </span>
          </Button>
        </div>
      )}

      {(mode === "branch" ? (!isMounted || draftLoading) : draftLoading) ? (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardContent className="flex items-center justify-center py-16 text-sm text-slate-500 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>{mode === "branch" ? "Loading branch configuration..." : "Loading saved draft..."}</span>
          </CardContent>
        </Card>
      ) : mode === "self" && selfView === "draft" ? (
        <Card className="border-slate-200 shadow-md bg-white">
          <CardContent className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Saved Self-Onboarding Draft</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only 1 draft can be saved at a time in self-onboarding. Resume from where you left off or permanently delete it to start fresh.
                </p>
              </div>
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800">
                {selfDraft ? "1 / 1 Draft Saved" : "0 / 1 Draft"}
              </span>
            </div>

            {selfDraft ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {selfDraft.applicant_name || "Untitled Self-Onboarding Draft"}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {selfDraft.dsa_type === "ENTITY" ? "Entity" : "Individual"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                      <FileText className="h-3 w-3" />
                      Step {selfDraft.current_step} / 6: {getDraftStepLabel(Number(selfDraft.current_step || 1), selfDraft.dsa_type)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    {selfDraft.branch_name ? (
                      <span>
                        Branch: <strong className="text-slate-800">{selfDraft.branch_name}{selfDraft.branch_code ? ` (${selfDraft.branch_code})` : ""}</strong>
                      </span>
                    ) : null}
                    {selfDraft.pan ? <span>PAN: <strong className="font-mono text-slate-800">{selfDraft.pan}</strong></span> : null}
                    {selfDraft.mobile ? <span>Mobile: <strong className="text-slate-800">{selfDraft.mobile}</strong></span> : null}
                    {selfDraft.email ? <span>Email: <strong className="text-slate-800">{selfDraft.email}</strong></span> : null}
                    {(selfDraft.uploaded_docs_count ?? 0) > 0 ? (
                      <span>{selfDraft.uploaded_docs_count} document(s) attached</span>
                    ) : null}
                  </div>
                  {selfDraft.updated_at ? (
                    <p className="text-[11px] text-slate-500">
                      Last saved on {formatDate(selfDraft.updated_at)}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={handleResumeSelfDraft}
                    className="gap-1.5"
                  >
                    Resume <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteSelfDraftOpen(true);
                    }}
                    className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                </div>
              </div>
            ) : (
              <div className="py-14 text-center text-slate-500">
                <FileText className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                <p className="text-sm font-semibold text-slate-700">No saved onboarding draft</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Start filling your self-onboarding form and it will automatically be saved here (maximum 1 draft).
                </p>
                <Button type="button" size="sm" variant="primary" onClick={() => setSelfView("form")}>
                  Go to Onboarding Form
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : requiresTopBranchSelection ? (
        <Card className="border-amber-200 bg-amber-50/40 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-12 px-6 text-center max-w-lg mx-auto space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 border border-amber-200 text-amber-700">
              <Building2 className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900">
                Select a Branch to Start Onboarding
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Maker must choose a specific branch before starting DSA onboarding. <span className="font-semibold text-slate-800">All Assigned Branches</span> cannot be used here — please select a branch from the <span className="font-semibold text-slate-800">Branch Scope</span> dropdown at the top bar.
              </p>
            </div>
            <Button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                window.dispatchEvent(new CustomEvent("branch:open-selector"));
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold gap-2"
            >
              <Building2 className="h-4 w-4" />
              Choose Branch from Top Dropdown
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {mode === "self" && selfDraft && !selfDraftActive && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs">
              <div className="flex items-start gap-2.5 text-amber-950">
                <FileText className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Saved Draft Available:</span>{" "}
                  <span>
                    {selfDraft.applicant_name || "Untitled Draft"} — Step {selfDraft.current_step} / 6 (
                    {getDraftStepLabel(Number(selfDraft.current_step || 1), selfDraft.dsa_type)}). Only 1 draft can be saved during self-onboarding.
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button type="button" size="sm" variant="primary" onClick={handleResumeSelfDraft} className="gap-1">
                  Resume Draft <ArrowRight className="h-3 w-3" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteSelfDraftOpen(true);
                  }}
                  className="border-rose-200 text-rose-600 hover:bg-rose-50 gap-1"
                >
                  <Trash2 className="h-3 w-3" /> Delete Draft
                </Button>
              </div>
            </div>
          )}

          {mode === "branch" && branchScope.isBranchRestricted && activeAssignedBranchInfo && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-sky-950">
                <Building2 className="h-4 w-4 text-sky-600 shrink-0" />
                <span>
                  Onboarding under Branch:{" "}
                  <strong className="font-bold">
                    {activeAssignedBranchInfo.branch_name || activeAssignedBranchInfo.branch_code}
                    {activeAssignedBranchInfo.branch_code ? ` (${activeAssignedBranchInfo.branch_code})` : ""}
                  </strong>
                </span>
              </div>
              {branchScope.assignedBranches.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.dispatchEvent(new CustomEvent("branch:open-selector"));
                  }}
                  className="font-semibold text-sky-700 hover:text-sky-900 hover:underline cursor-pointer"
                >
                  Change Branch
                </button>
              )}
            </div>
          )}

          {/* Stepper Progress Bar */}
      <div className="mb-8">
        <div className="hidden sm:grid sm:grid-cols-6 gap-2">
          {[
            { id: 1, name: "DSA Type & Identity", desc: "Type & Contact" },
            { id: 2, name: "Address & Premises", desc: "Location Details" },
            { id: 3, name: "Bank Details", desc: "Payout Account" },
            { id: 4, name: dsaType === "ENTITY" ? "Stakeholders" : "References", desc: dsaType === "ENTITY" ? "Entity Stakeholders" : "Two References" },
            { id: 5, name: "Document Uploads", desc: "Checklist Matrix" },
            { id: 6, name: "Review & Submit", desc: "DPDP Declaration" },
          ].map((s) => {
            const isDone = s.id < step;
            const isCurrent = s.id === step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (isDone) setStep(s.id);
                }}
                disabled={!isDone && !isCurrent}
                className={`flex flex-col w-full text-left border-t-4 pt-2.5 transition-colors ${
                  isDone
                    ? "border-blue-600 text-blue-900 cursor-pointer"
                    : isCurrent
                    ? "border-blue-600 text-blue-900 font-bold"
                    : "border-slate-200 text-slate-400 cursor-not-allowed"
                }`}
              >
                <div className="flex items-center gap-1">
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                    isDone ? "bg-blue-600 text-white" : isCurrent ? "bg-blue-100 text-blue-800" : "bg-slate-200 text-slate-600"
                  }`}>
                    {isDone ? "✓" : s.id}
                  </span>
                  <span className="text-xs font-semibold">{s.name}</span>
                </div>
                {/* <span className="text-[11px] text-slate-500 mt-0.5 truncate">{s.desc}</span> */}
              </button>
            );
          })}
        </div>

        {/* Mobile Stepper */}
        <div className="sm:hidden flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
          <span className="font-semibold text-slate-700">
            Step {step} of 6: {[
              "DSA Type & Identity",
              "Address & Premises",
              "Bank Details",
              dsaType === "ENTITY" ? "Entity Stakeholders" : "References",
              "Document Uploads",
              "Review & Submit",
            ][step - 1]}
          </span>
          <span className="text-blue-600 font-bold">{Math.round((step / 6) * 100)}%</span>
        </div>
      </div>

      {/* Main Form Body */}
      <Card className="border-slate-200 shadow-md bg-white">
        <CardContent className="p-6 sm:p-8">
          {/* STEP 1: DSA TYPE & IDENTITY */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Select DSA Type & Basic Information</h3>
              </div>

              {/* DSA Type Radio Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSwitchDsaType("INDIVIDUAL")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSwitchDsaType("INDIVIDUAL");
                    }
                  }}
                  className={`cursor-pointer rounded-xl border p-4 transition-all flex items-start gap-3.5 ${
                    dsaType === "INDIVIDUAL"
                      ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className={`p-2.5 rounded-lg ${dsaType === "INDIVIDUAL" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-slate-900">Individual DSA</h4>
                      {dsaType === "INDIVIDUAL" && <Check className="h-4 w-4 text-blue-600" />}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Single professional applicant operating under personal PAN and credentials.
                    </p>
                  </div>
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSwitchDsaType("ENTITY")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSwitchDsaType("ENTITY");
                    }
                  }}
                  className={`cursor-pointer rounded-xl border p-4 transition-all flex items-start gap-3.5 ${
                    dsaType === "ENTITY"
                      ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20 shadow-sm"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <div className={`p-2.5 rounded-lg ${dsaType === "ENTITY" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-slate-900">Entity / Corporate DSA</h4>
                      {dsaType === "ENTITY" && <Check className="h-4 w-4 text-blue-600" />}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Proprietorship, Sole Proprietorship, Partnership, LLP, Pvt Ltd, Public Ltd, Trust, or Co-operative Society.
                    </p>
                  </div>
                </div>
              </div>

              {/* Entity Constitution Selector on First Page */}
              {dsaType === "ENTITY" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-3 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <Label htmlFor="constitution" className="text-sm font-bold text-slate-800 uppercase tracking-wider block">
                        Constitution of Business <span className="text-rose-500">*</span>
                      </Label>
                    </div>
                    <Select
                      id="constitution"
                      value={constitution}
                      required
                      onChange={(e) => {
                        const val = e.target.value;
                        setConstitution(val);
                        if (val.toLowerCase().includes("proprietor")) {
                          setPanVerified(false);
                          setPanVerificationData(null);
                        }
                      }}
                      className="mt-1 sm:mt-0 h-9 bg-white text-sm w-full sm:w-80"
                    >
                      <option value="">Select Constitution</option>
                      {CONSTITUTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </Select>
                  </div>
                </div>
              )}



              {/* Branch Selection & Contact Verification (Public Self-Onboarding) */}
              {mode === "self" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-purple-50 text-purple-600 border border-purple-200 rounded-xl flex items-center justify-center">
                        <Smartphone className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                          Mobile OTP Authentication & Branch Selection
                        </h4> 
                      </div>
                    </div>
                    {otpVerified && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Mobile & Email Verified
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="branch_id" className="text-sm font-bold text-slate-700 leading-none">
                          Select Home Branch *
                        </Label>
                      </div>
                      <Select
                        id="branch_id"
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                        disabled={loadingBranches}
                        className="mt-1.5 h-9 bg-white"
                      >
                        {loadingBranches ? (
                          <option value="">Loading branches...</option>
                        ) : (
                          <>
                            <option value="">Select Home Branch</option>
                            {visibleBranches.map((b, idx) => {
                              const val = String(b.id ?? b.branch_id ?? idx + 1);
                              return (
                                <option key={val} value={val}>
                                  {b.branch_name}{b.branch_code ? ` (${b.branch_code})` : ""}
                                </option>
                              );
                            })}
                          </>
                        )}
                      </Select>
                    </div>

                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="self_mobile" className="text-sm font-bold text-slate-700 leading-none">
                          Applicant Mobile Number *
                        </Label>
                      </div>
                      <Input
                        id="self_mobile"
                        disabled={false}
                        value={mobile}
                        onChange={(e) => {
                          setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                          setOtpSent(false);
                          setOtpVerified(false);
                          setOtpValue("");
                          setOtpReferenceId("");
                          setEmailOtpSent(false);
                        }}
                        placeholder="10-digit mobile number"
                        maxLength={10}
                        className="mt-1.5 font-mono text-sm h-9 bg-white cursor-text focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                      />
                    </div>

                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="self_email" className="text-sm font-bold text-slate-700 leading-none">
                          Applicant Email Address *
                        </Label>
                      </div>
                      <Input
                        id="self_email"
                        disabled={false}
                        type="email"
                        maxLength={191}
                        value={selfEmail}
                        onChange={(e) => {
                          setSelfEmail(e.target.value);
                          setOtpSent(false);
                          setOtpVerified(false);
                          setOtpValue("");
                          setOtpReferenceId("");
                          setEmailOtpSent(false);
                        }}
                        placeholder="applicant@example.com"
                        className="mt-1.5 text-sm h-9 bg-white cursor-text focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {/* Actions / Status before verification */}
                  {!otpVerified && (
                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                      <Button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={isSendingOtp || mobile.length !== 10 || !selfEmail.trim()}
                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm flex items-center gap-1.5"
                      >
                        {isSendingOtp ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        {isSendingOtp
                          ? "Dispatching OTP..."
                          : otpSent
                          ? "Resend to Mobile & Email"
                          : "Send OTP (SMS & Email)"}
                      </Button>
                    </div>
                  )}

                  {/* OTP Verification & Channel Status Box */}
                  {otpSent && (
                    <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-blue-100 pb-2.5">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-950">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            {otpVerified ? "Mobile & Email Identity Verified" : "OTP Dispatched Successfully"}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200">
                            <Smartphone className="h-3 w-3 text-emerald-600" />
                            SMS: +91 {mobile}
                          </span>
                          {selfEmail.trim() ? (
                            <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200">
                              <Mail className="h-3.5 w-3.5 text-indigo-600" />
                              Email: {selfEmail}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                              Email not provided
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-1">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="otp_code_input" className="text-sm font-bold text-slate-700 leading-none">
                            Enter 6-Digit OTP *
                          </Label>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-3">
                          <Input
                            id="otp_code_input"
                            value={otpValue}
                            disabled={otpVerified}
                            tabIndex={otpVerified ? -1 : 0}
                            onChange={(e) => {
                              setOtpValue(e.target.value.replace(/\D/g, "").slice(0, 6));
                              if (otpVerified) setOtpVerified(false);
                            }}
                            placeholder="• • • • • •"
                            maxLength={6}
                            className={cn(
                              "font-mono text-center tracking-[0.4em] text-base font-bold bg-white w-48 h-9 shrink-0",
                              otpVerified && "disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed pointer-events-none select-none focus:ring-0 focus:outline-none focus:border-slate-200"
                            )}
                          />
                          <Button
                            type="button"
                            onClick={handleVerifyOtp}
                            disabled={isVerifyingOtp || otpValue.length !== 6 || otpVerified}
                            tabIndex={otpVerified ? -1 : 0}
                            className={cn(
                              "text-xs font-semibold whitespace-nowrap h-9 px-4 shrink-0 flex items-center gap-1.5",
                              otpVerified
                                ? "bg-emerald-600 text-white opacity-90 cursor-default pointer-events-none select-none focus:ring-0 focus:outline-none"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white"
                            )}
                          >
                            {isVerifyingOtp ? (
                              <span className="flex items-center gap-1.5">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Verifying...
                              </span>
                            ) : otpVerified ? (
                              <span className="flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                              </span>
                            ) : (
                              "Verify OTP"
                            )}
                          </Button>

                          <div className="flex items-center gap-1.5 text-xs text-slate-500 pl-1 sm:pl-2">
                            <span>Didn't receive the OTP?</span>
                            <button
                              type="button"
                              onClick={handleSendOtp}
                              disabled={isSendingOtp || mobile.length !== 10 || !selfEmail.trim()}
                              className="text-blue-600 hover:underline font-semibold disabled:opacity-50 inline-flex items-center gap-1"
                            >
                              {isSendingOtp ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                              Resend to Mobile & Email
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Instant Identity Verification (PAN API) */}
              {!isProprietorshipEntity && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl flex items-center justify-center">
                        <CreditCard className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                          PAN Verification
                        </h4>
                      </div>
                    </div>
                    {panVerified && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        PAN Verified
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 max-w-xl">
                    <div className="flex-1 flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="pan_number_top" className="text-sm font-bold text-slate-700 leading-none">
                          {dsaType === "INDIVIDUAL" ? "Individual PAN Number *" : "Entity PAN Number *"}
                        </Label>
                      </div>
                      <Input
                        id="pan_number_top"
                        value={pan}
                        disabled={panVerified}
                        tabIndex={panVerified ? -1 : 0}
                        onChange={(e) => {
                          setPan(e.target.value.toUpperCase().slice(0, 10));
                          setPanVerified(false);
                          setPanVerificationData(null);
                        }}
                        placeholder="ABCDE1234F"
                        className={cn(
                          "mt-1.5 font-mono uppercase text-sm tracking-wider h-9 bg-white cursor-text focus:ring-2 focus:ring-blue-100 focus:border-blue-500",
                          panVerified && "disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed pointer-events-none select-none focus:ring-0 focus:outline-none focus:border-slate-200"
                        )}
                        maxLength={10}
                        required
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={handleVerifyPan}
                      disabled={isVerifyingPan || pan.trim().length !== 10 || panVerified}
                      tabIndex={panVerified ? -1 : 0}
                      className={cn(
                        "text-xs font-semibold whitespace-nowrap h-9 px-4 shrink-0 flex items-center justify-center gap-1.5 transition-all shadow-sm",
                        panVerified
                          ? "bg-emerald-600 text-white opacity-90 cursor-default pointer-events-none select-none focus:ring-0 focus:outline-none"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      )}
                    >
                      {isVerifyingPan ? (
                        <span className="flex items-center gap-1.5">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Verifying PAN...
                        </span>
                      ) : panVerified ? (
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" /> Verify & Auto-Fill
                        </span>
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {/* INDIVIDUAL FORM FIELDS */}
              {dsaType === "INDIVIDUAL" && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl flex items-center justify-center">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                            Individual Personal Details
                          </h4>
                        </div>
                      </div>
                    </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6 items-start">
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="applicant_title" className="text-sm font-bold text-slate-700 leading-none">Title *</Label>
                      </div>
                      <Select
                        id="applicant_title"
                        value={applicantTitle}
                        onChange={(e) => setApplicantTitle(e.target.value)}
                        className="mt-1.5 h-9 bg-white"
                      >
                        <option value="">{loadingTitle ? "Loading..." : "Select Title"}</option>
                        {titleOptions.map((opt) => (
                          <option key={opt.key} value={opt.key}>{opt.label}</option>
                        ))}
                        {applicantTitle && !titleOptions.some((o) => o.key === applicantTitle) && (
                          <option value={applicantTitle}>{applicantTitle}</option>
                        )}
                      </Select>
                    </div>
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="first_name" className="text-sm font-bold text-slate-700 leading-none">First Name *</Label>
                      </div>
                      <Input
                        id="first_name"
                        value={firstName}
                        onChange={(e) => {
                          if (isFirstNameLocked) return;
                          setFirstName(e.target.value);
                        }}
                        readOnly={isFirstNameLocked}
                        aria-readonly={isFirstNameLocked}
                        title={isFirstNameLocked ? "Verified from PAN record and locked." : undefined}
                        placeholder="e.g. Ramesh"
                        className={`mt-1.5 h-9 ${isFirstNameLocked ? "bg-slate-100 text-slate-600 cursor-not-allowed" : "bg-white"}`}
                      />
                    </div>
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="middle_name" className="text-sm font-bold text-slate-700 leading-none">Middle Name (Optional)</Label>
                      </div>
                      <Input
                        id="middle_name"
                        value={middleName}
                        onChange={(e) => setMiddleName(e.target.value)}
                        placeholder="e.g. Kumar"
                        className="mt-1.5 h-9 bg-white"
                      />
                    </div>
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="last_name" className="text-sm font-bold text-slate-700 leading-none">Last Name *</Label>
                      </div>
                      <Input
                        id="last_name"
                        value={lastName}
                        onChange={(e) => {
                          if (isLastNameLocked) return;
                          setLastName(e.target.value);
                        }}
                        readOnly={isLastNameLocked}
                        aria-readonly={isLastNameLocked}
                        title={isLastNameLocked ? "Verified from PAN record and locked." : undefined}
                        placeholder="e.g. Sharma"
                        className={`mt-1.5 h-9 ${isLastNameLocked ? "bg-slate-100 text-slate-600 cursor-not-allowed" : "bg-white"}`}
                      />
                    </div>
                    <div className="flex flex-col" title={isDobLocked ? "Verified from PAN record and locked." : undefined}>
                      <div className="h-5 flex items-center">
                        <Label htmlFor="date_of_birth" className="text-sm font-bold text-slate-700 leading-none">Date of Birth *</Label>
                      </div>
                      <DatePicker
                        id="date_of_birth"
                        value={dateOfBirth}
                        disabled={isDobLocked}
                        onChange={(e) => {
                          if (isDobLocked) return;
                          const v = e.target.value;
                          setDateOfBirth(v);
                          if (v) {
                            const parts = v.split("-");
                            if (parts.length === 3) setDisplayDob(`${parts[2]}/${parts[1]}/${parts[0]}`);
                          } else {
                            setDisplayDob("");
                          }
                        }}
                        max={new Date().toISOString().slice(0, 10)}
                        placeholder="DD/MM/YYYY"
                        className={`mt-1.5 ${isDobLocked ? "bg-slate-100 text-slate-600 cursor-not-allowed" : ""}`}
                        required
                      />
                    </div>
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="age" className="text-sm font-bold text-slate-700 leading-none">Age *</Label>
                      </div>
                      <Input
                        id="age"
                        name="age"
                        inputMode="numeric"
                        autoComplete="off"
                        value={resolvedAge}
                        readOnly={isAgeLocked}
                        aria-readonly={isAgeLocked}
                        title={
                          isAgeLocked
                            ? "Derived from Date of Birth and locked."
                            : "Date of Birth is blank, so age can be entered manually."
                        }
                        onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
                        placeholder={isAgeLocked ? "" : "Enter age"}
                        className={`mt-1.5 h-9 ${
                          isAgeLocked ? "bg-slate-100 text-slate-600" : "bg-white"
                        }`}
                        maxLength={3}
                      />
                    </div>
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="aadhaar_no" className="text-sm font-bold text-slate-700 leading-none">Aadhaar Number *</Label>
                      </div>
                      <Input
                        id="aadhaar_no"
                        name="aadhaar_no"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        value={isAadhaarLocked ? maskAadhaar(aadhaarNo) : isAadhaarFocused ? aadhaarNo : maskAadhaar(aadhaarNo)}
                        onFocus={() => { if (!isAadhaarLocked) setIsAadhaarFocused(true); }}
                        onBlur={() => setIsAadhaarFocused(false)}
                        readOnly={isAadhaarLocked}
                        aria-readonly={isAadhaarLocked}
                        title={
                          isAadhaarLocked
                            ? "Auto-populated from the PAN verification response and locked."
                            : undefined
                        }
                        onChange={(e) => {
                          if (isAadhaarLocked) return;
                          const val = e.target.value;
                          const raw = val.replace(/[^0-9Xx]/g, "").slice(0, 12).toUpperCase();
                          if (raw.length > 8) {
                            setAadhaarNo(`${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`);
                          } else if (raw.length > 4) {
                            setAadhaarNo(`${raw.slice(0, 4)}-${raw.slice(4)}`);
                          } else {
                            setAadhaarNo(raw);
                          }
                        }}
                        placeholder="XXXX-XXXX-XXXX"
                        className={`mt-1.5 font-mono tracking-wider h-9 ${
                          isAadhaarLocked ? "bg-slate-100 text-slate-600" : "bg-white"
                        }`}
                        maxLength={14}
                        required
                      />
                    </div>
                    {mode === "branch" ? (
                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="branch_mobile" className="text-sm font-bold text-slate-700 leading-none">Mobile Number *</Label>
                        </div>
                        <Input
                          id="branch_mobile"
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                          placeholder="9876543210"
                          className="mt-1.5 font-mono h-9 bg-white"
                          maxLength={10}
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="email" className="text-sm font-bold text-slate-700 leading-none">Email Address *</Label>
                        </div>
                        <Input
                          id="email"
                          type="email"
                          maxLength={191}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="ramesh.sharma@example.com"
                          className="mt-1.5 h-9 bg-white"
                        />
                      </div>
                    )}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="education" className="text-sm font-bold text-slate-700 leading-none">Highest Qualification *</Label>
                      </div>
                      <Select
                        id="education"
                        value={educationQualification}
                        onChange={(e) => setEducationQualification(e.target.value)}
                        className="mt-1.5 h-9 bg-white"
                      >
                        <option value="">{loadingEducation ? "Loading qualifications..." : "Select Qualification"}</option>
                        {educationOptions.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                        {educationQualification && !educationOptions.some((o) => o.key === educationQualification) && (
                          <option value={educationQualification}>{educationQualification}</option>
                        )}
                      </Select>
                    </div>
                  </div>

                  {mode === "branch" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-start">
                      <div className="flex flex-col md:col-span-2">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="email" className="text-sm font-bold text-slate-700 leading-none">Email Address *</Label>
                        </div>
                        <Input
                          id="email"
                          type="email"
                          maxLength={191}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="ramesh.sharma@example.com"
                          className="mt-1.5 h-9 bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* GST & Business Details Block */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-sm">
                  {/* GST Registration Applicable */}
                  <div className="flex flex-wrap items-center gap-4 pb-3 border-b border-slate-200/80">
                    <div>
                      <span className="text-sm font-bold text-slate-800">GST Registration Applicable?</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-sm cursor-pointer font-bold text-slate-700">
                        <input
                          type="radio"
                          name="individual_gst_applicable"
                          checked={gstApplicable}
                          onChange={() => handleGstToggle(true)}
                        />
                        Yes
                      </label>
                      <label className="flex items-center gap-1.5 text-sm cursor-pointer font-bold text-slate-700">
                        <input
                          type="radio"
                          name="individual_gst_applicable"
                          checked={!gstApplicable}
                          onChange={() => handleGstToggle(false)}
                        />
                        No
                      </label>
                    </div>
                  </div>

                  {gstApplicable && (
                    <div className="pt-1">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="individual_gst_number" className="text-sm font-bold text-slate-700 leading-none">GSTIN / GST Number *</Label>
                      </div>
                      <Input
                        id="individual_gst_number"
                        value={gstNumber}
                        onChange={(e) => setGstNumber(e.target.value.toUpperCase().slice(0, 15))}
                        placeholder="27FGHIJ5678K1Z5"
                        className="mt-1.5 font-mono uppercase max-w-sm h-9 bg-white text-sm"
                        maxLength={15}
                      />
                    </div>
                  )}

                  {/* Prior Experience & Registered Business Proof */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="experience_years" className="text-sm font-bold text-slate-700 leading-none">
                          DSA Experience
                        </Label>
                      </div>
                      <Select
                        id="experience_years"
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        className="mt-1.5 h-9 bg-white text-sm"
                      >
                        <option value="0">0 (No prior experience)</option>
                        <option value="1">1 year</option>
                        <option value="2">2 years</option>
                        <option value="3">3 years</option>
                        <option value="3+">3+ years</option>
                      </Select>
                      {experienceYears !== "0" && experienceYears !== "" && (
                        <Input
                          id="experience_details"
                          value={priorExperienceDetails}
                          onChange={(e) => setPriorExperienceDetails(e.target.value)}
                          placeholder="Prior experience summary"
                          className="mt-2 text-sm h-9 bg-white"
                        />
                      )}
                    </div>

                    {!gstApplicable && (
                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="individual_business_licenses" className="text-sm font-bold text-slate-700 leading-none">
                            Registered Business Proof *
                          </Label>
                        </div>
                        <CheckboxDropdown
                          id="individual_business_licenses"
                          placeholder="Business Proof (Shop Act / Udyam)"
                          options={businessLicenseOptions}
                          selectedKeys={selectedLicenses}
                          className="mt-1.5 text-sm"
                          onChange={(keys) => {
                            setSelectedLicenses(keys);
                            if (!keys.includes("SHOP_ACT")) {
                              setShopActNumber("");
                              setUploadedDocs((prev) => {
                                const next = { ...prev };
                                delete next["business_license_shop_act"];
                                return next;
                              });
                            }
                            if (!keys.includes("UDYAM")) {
                              setUdyamNumber("");
                              setUploadedDocs((prev) => {
                                const next = { ...prev };
                                delete next["business_license_udyam"];
                                return next;
                              });
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Dynamic License Number Fields for Individual */}
                  {!gstApplicable && (selectedLicenses.includes("SHOP_ACT") || selectedLicenses.includes("UDYAM")) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      {selectedLicenses.includes("SHOP_ACT") && (
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="individual_shop_act_number" className="text-sm font-bold text-slate-700 leading-none">
                              Shop Act License / Registration Number *
                            </Label>
                          </div>
                          <Input
                            id="individual_shop_act_number"
                            value={shopActNumber}
                            onChange={(e) => setShopActNumber(e.target.value.toUpperCase())}
                            placeholder="e.g. MH/PUN/SHOP/12345"
                            className="mt-1.5 text-sm font-mono uppercase h-9 bg-white"
                          />
                        </div>
                      )}
                      {selectedLicenses.includes("UDYAM") && (
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="individual_udyam_number" className="text-sm font-bold text-slate-700 leading-none">
                              Udyam Registration Number *
                            </Label>
                          </div>
                          <Input
                            id="individual_udyam_number"
                            value={udyamNumber}
                            onChange={(e) => setUdyamNumber(e.target.value.toUpperCase())}
                            placeholder="e.g. UDYAM-MH-00-1234567"
                            className="mt-1.5 text-sm font-mono uppercase h-9 bg-white"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
                </div>
              )}

              {/* ENTITY FORM FIELDS */}
              {dsaType === "ENTITY" && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl flex items-center justify-center">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                            Corporate / Business Entity Details
                          </h4>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="entity_name" className="text-sm font-bold text-slate-700 leading-none">
                            {isProprietorshipEntity ? "Entity / Firm Name *" : "Entity Legal Name *"}
                          </Label>
                        </div>
                        <Input
                          id="entity_name"
                          value={entityName}
                          onChange={(e) => {
                            if (isEntityNameLocked) return;
                            setEntityName(e.target.value);
                          }}
                          readOnly={isEntityNameLocked}
                          aria-readonly={isEntityNameLocked}
                          title={isEntityNameLocked ? "Verified from PAN record and locked." : undefined}
                          placeholder={isProprietorshipEntity ? "e.g. Apex Financial Enterprises" : "e.g. Apex Financial Solutions Pvt Ltd"}
                          className={`mt-1.5 h-9 text-sm ${isEntityNameLocked ? "bg-slate-100 text-slate-600 cursor-not-allowed" : "bg-white"}`}
                        />
                      </div>

                      {isProprietorshipEntity && (
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="proprietor_pan_manual" className="text-sm font-bold text-slate-700 leading-none">
                              Proprietor Individual PAN Number *
                            </Label>
                          </div>
                          <Input
                            id="proprietor_pan_manual"
                            value={pan}
                            onChange={(e) => setPan(e.target.value.toUpperCase().slice(0, 10))}
                            placeholder="ABCDE1234F"
                            maxLength={10}
                            className="mt-1.5 h-9 text-sm font-mono uppercase bg-white"
                          />
                        </div>
                      )}

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="nature_of_business" className="text-sm font-bold text-slate-700 leading-none">Nature of Business *</Label>
                        </div>
                        <Input
                          id="nature_of_business"
                          value={natureOfBusiness}
                          onChange={(e) => setNatureOfBusiness(e.target.value)}
                          placeholder="Loan Distribution & Financial Services"
                          className="mt-1.5 h-9 bg-white text-sm"
                        />
                      </div>

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="date_of_registration" className="text-sm font-bold text-slate-700 leading-none">
                            Date of Registration *
                          </Label>
                        </div>
                        <DatePicker
                          id="date_of_registration"
                          value={dateOfRegistration}
                          onChange={(e) => setDateOfRegistration(e.target.value)}
                          max={new Date().toISOString().slice(0, 10)}
                          placeholder="DD/MM/YYYY"
                          className="mt-1.5"
                          required
                        />
                      </div>

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="contact_person" className="text-sm font-bold text-slate-700 leading-none">Key Contact Person Name *</Label>
                        </div>
                        <Input
                          id="contact_person"
                          value={contactPerson}
                          onChange={(e) => setContactPerson(e.target.value)}
                          placeholder="e.g. Vikram Malhotra"
                          className="mt-1.5 h-9 bg-white text-sm"
                        />
                      </div>

                      {mode === "branch" && (
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="entity_mobile" className="text-sm font-bold text-slate-700 leading-none">Official Contact Mobile *</Label>
                          </div>
                          <Input
                            id="entity_mobile"
                            value={mobile}
                            onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                            placeholder="9899988877"
                            className="mt-1.5 font-mono h-9 bg-white text-sm"
                            maxLength={10}
                          />
                        </div>
                      )}

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="entity_email" className="text-sm font-bold text-slate-700 leading-none">Official Contact Email *</Label>
                        </div>
                        <Input
                          id="entity_email"
                          type="email"
                          maxLength={191}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="info@apexfin.com"
                          className="mt-1.5 h-9 bg-white text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* GST & Business Details Block */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-sm">
                  {/* GST Registration Applicable */}
                  <div className="flex flex-wrap items-center gap-4 pb-3 border-b border-slate-200/80">
                    <div>
                      <span className="text-sm font-bold text-slate-800">GST Registration Applicable?</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-sm cursor-pointer font-bold text-slate-700">
                        <input
                          type="radio"
                          name="entity_gst_applicable"
                          checked={gstApplicable}
                          onChange={() => handleGstToggle(true)}
                        />
                        Yes
                      </label>
                      <label className="flex items-center gap-1.5 text-sm cursor-pointer font-bold text-slate-700">
                        <input
                          type="radio"
                          name="entity_gst_applicable"
                          checked={!gstApplicable}
                          onChange={() => handleGstToggle(false)}
                        />
                        No
                      </label>
                    </div>
                  </div>

                  {gstApplicable && (
                    <div className="pt-1">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="gst_number" className="text-sm font-bold text-slate-700 leading-none">GSTIN / GST Number *</Label>
                      </div>
                      <Input
                        id="gst_number"
                        value={gstNumber}
                        onChange={(e) => setGstNumber(e.target.value.toUpperCase().slice(0, 15))}
                        placeholder="27FGHIJ5678K1Z5"
                        className="mt-1.5 font-mono uppercase max-w-sm h-9 bg-white text-sm"
                        maxLength={15}
                      />
                    </div>
                  )}

                  {/* Entity Prior Experience & Registered Business Proof */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label htmlFor="entity_experience_years" className="text-sm font-bold text-slate-700 leading-none">
                          DSA Experience
                        </Label>
                      </div>
                      <Select
                        id="entity_experience_years"
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        className="mt-1.5 h-9 bg-white text-sm"
                      >
                        <option value="0">0 (No prior experience)</option>
                        <option value="1">1 year</option>
                        <option value="2">2 years</option>
                        <option value="3">3 years</option>
                        <option value="3+">3+</option>
                      </Select>
                      {experienceYears !== "0" && experienceYears !== "" && (
                        <Input
                          id="entity_experience_details"
                          value={priorExperienceDetails}
                          onChange={(e) => setPriorExperienceDetails(e.target.value)}
                          placeholder="Prior experience summary"
                          className="mt-2 text-sm h-9 bg-white"
                        />
                      )}
                    </div>

                    {!gstApplicable && (
                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="entity_business_licenses" className="text-sm font-bold text-slate-700 leading-none">
                            Entity Registered Business Proof *
                          </Label>
                        </div>
                        <CheckboxDropdown
                          id="entity_business_licenses"
                          placeholder="Business Proof (Shop Act / Udyam)"
                          options={businessLicenseOptions}
                          selectedKeys={selectedLicenses}
                          className="mt-1.5 text-sm"
                          onChange={(keys) => {
                            setSelectedLicenses(keys);
                            if (!keys.includes("SHOP_ACT")) {
                              setShopActNumber("");
                              setUploadedDocs((prev) => {
                                const next = { ...prev };
                                delete next["business_license_shop_act"];
                                return next;
                              });
                            }
                            if (!keys.includes("UDYAM")) {
                              setUdyamNumber("");
                              setUploadedDocs((prev) => {
                                const next = { ...prev };
                                delete next["business_license_udyam"];
                                return next;
                              });
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Dynamic License Number Fields for Entity */}
                  {!gstApplicable && (selectedLicenses.includes("SHOP_ACT") || selectedLicenses.includes("UDYAM")) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      {selectedLicenses.includes("SHOP_ACT") && (
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="entity_shop_act_number" className="text-sm font-bold text-slate-700 leading-none">
                              Shop Act License / Registration Number *
                            </Label>
                          </div>
                          <Input
                            id="entity_shop_act_number"
                            value={shopActNumber}
                            onChange={(e) => setShopActNumber(e.target.value.toUpperCase())}
                            placeholder="e.g. MH/PUN/SHOP/12345"
                            className="mt-1.5 text-sm font-mono uppercase h-9 bg-white"
                          />
                        </div>
                      )}
                      {selectedLicenses.includes("UDYAM") && (
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="entity_udyam_number" className="text-sm font-bold text-slate-700 leading-none">
                              Udyam Registration Number *
                            </Label>
                          </div>
                          <Input
                            id="entity_udyam_number"
                            value={udyamNumber}
                            onChange={(e) => setUdyamNumber(e.target.value.toUpperCase())}
                            placeholder="e.g. UDYAM-MH-00-1234567"
                            className="mt-1.5 text-sm font-mono uppercase h-9 bg-white"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: ADDRESS & PREMISES */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-900">Address Details</h3>
              <div className="space-y-4">
                {/* Residence Address Section (Only for INDIVIDUAL) */}
                {dsaType === "INDIVIDUAL" && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl flex items-center justify-center">
                          <Home className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                            Residence Address
                          </h4>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="address" className="text-sm font-bold text-slate-700 leading-none">Residence Address *</Label>
                        </div>
                        <textarea
                          id="address"
                          rows={3}
                          maxLength={500}
                          value={address}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAddress(val);
                            if (isOfficeSameAsResidence) {
                              setOfficeAddress(val);
                            }
                          }}
                          placeholder="House/Flat No., Building, Street, Landmark"
                          className="mt-1.5 w-full rounded-md border border-slate-300 p-2.5 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="state" className="text-sm font-bold text-slate-700 leading-none">State *</Label>
                          </div>
                          <Select
                            id="state"
                            value={stateName}
                            onChange={(e) => handleStateChange(e.target.value)}
                            className="mt-1.5 bg-white"
                            disabled={loadingStates}
                          >
                            <option value="">{loadingStates ? "Loading states..." : "Select State"}</option>
                            {resolvedStateOptions.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="city" className="text-sm font-bold text-slate-700 leading-none">City *</Label>
                          </div>
                          <Select
                            id="city"
                            value={city}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCity(val);
                              if (isOfficeSameAsResidence) {
                                setOfficeCity(val);
                              }
                            }}
                            className="mt-1.5 bg-white"
                            disabled={!stateName || loadingCities}
                          >
                            <option value="">
                              {!stateName
                                ? "Select State first"
                                : loadingCities
                                ? "Loading cities..."
                                : "Select City"}
                            </option>
                            {resolvedResidenceCityOptions.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="pincode" className="text-sm font-bold text-slate-700 leading-none">Pincode (6 digits) *</Label>
                          </div>
                          <Input
                            id="pincode"
                            value={pincode}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                              setPincode(val);
                              if (isOfficeSameAsResidence) {
                                setOfficePincode(val);
                              }
                            }}
                            placeholder="400001"
                            className="mt-1.5 font-mono bg-white"
                            maxLength={6}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Office Address Section */}
                <div className={cn(
                  "rounded-xl border border-slate-200 bg-slate-50/70 p-5 shadow-sm transition-all",
                  (dsaType === "ENTITY" || !isOfficeSameAsResidence) && "space-y-4"
                )}>
                  <div className={cn(
                    "flex flex-col sm:flex-row sm:items-center justify-between gap-2",
                    (dsaType === "ENTITY" || !isOfficeSameAsResidence) && "border-b border-slate-200/80 pb-3"
                  )}>
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl flex items-center justify-center">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                          Office Address
                        </h4>
                      </div>
                    </div>

                    {dsaType === "INDIVIDUAL" && (
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-bold text-slate-800">Keep same as residential</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOfficeSameAsResidence}
                          onClick={() => {
                            const next = !isOfficeSameAsResidence;
                            setIsOfficeSameAsResidence(next);
                            if (next) {
                              setOfficeAddress(address);
                              setOfficeStateName(stateName);
                              setOfficeCity(city);
                              setOfficePincode(pincode);
                            } else {
                              // Clear immediately so the fields read as blank the moment the
                              // toggle flips, without waiting for the sync effect above.
                              setOfficeAddress("");
                              setOfficeStateName("");
                              setOfficeCity("");
                              setOfficePincode("");
                            }
                          }}
                          className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 ${
                            isOfficeSameAsResidence ? "bg-blue-600" : "bg-slate-300"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              isOfficeSameAsResidence ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Office Address Fields (Hidden when toggled same as residential for INDIVIDUAL, always shown for ENTITY) */}
                  {(dsaType === "ENTITY" || !isOfficeSameAsResidence) && (
                    <div className="space-y-3">
                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label htmlFor="office_address" className="text-sm font-bold text-slate-700 leading-none">Office Address *</Label>
                        </div>
                        <textarea
                          id="office_address"
                          rows={3}
                          maxLength={500}
                          value={officeAddress}
                          onChange={(e) => {
                            const val = e.target.value;
                            setOfficeAddress(val);
                            if (dsaType === "ENTITY") {
                              setAddress(val);
                            }
                          }}
                          placeholder="House/Flat No., Building, Street, Landmark"
                          className="mt-1.5 w-full rounded-md border border-slate-300 p-2.5 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="office_state" className="text-sm font-bold text-slate-700 leading-none">State *</Label>
                          </div>
                          <Select
                            id="office_state"
                            value={officeStateName}
                            onChange={(e) => {
                              const val = e.target.value;
                              handleOfficeStateChange(val);
                              if (dsaType === "ENTITY") {
                                setStateName(val);
                              }
                            }}
                            className="mt-1.5 bg-white"
                            disabled={loadingStates}
                          >
                            <option value="">{loadingStates ? "Loading states..." : "Select State"}</option>
                            {resolvedOfficeStateOptions.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="office_city" className="text-sm font-bold text-slate-700 leading-none">City *</Label>
                          </div>
                          <Select
                            id="office_city"
                            value={officeCity}
                            onChange={(e) => {
                              const val = e.target.value;
                              setOfficeCity(val);
                              if (dsaType === "ENTITY") {
                                setCity(val);
                              }
                            }}
                            className="mt-1.5 bg-white"
                            disabled={!officeStateName || loadingCities}
                          >
                            <option value="">
                              {!officeStateName
                                ? "Select State first"
                                : loadingCities
                                ? "Loading cities..."
                                : "Select City"}
                            </option>
                            {resolvedOfficeCityOptions.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label htmlFor="office_pincode" className="text-sm font-bold text-slate-700 leading-none">Pincode (6 digits) *</Label>
                          </div>
                          <Input
                            id="office_pincode"
                            value={officePincode}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                              setOfficePincode(val);
                              if (dsaType === "ENTITY") {
                                setPincode(val);
                              }
                            }}
                            placeholder="411001"
                            className="mt-1.5 font-mono bg-white"
                            maxLength={6}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Premises Ownership */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-3 shadow-sm">
                  <div className="border-b border-slate-200/80 pb-3">
                    <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Business Premises Ownership <span className="text-red-500 font-bold ml-0.5" style={{ color: "#ef4444" }}>*</span>
                    </h4>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-6">
                    <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer text-slate-800 hover:text-slate-900">
                      <input
                        type="radio"
                        name="ownership"
                        checked={businessPremisesOwnership === "Owned"}
                        onChange={() => {
                          setBusinessPremisesOwnership("Owned");
                          if (uploadedDocs["rent_agreement"]) {
                            removeDoc("rent_agreement");
                          }
                        }}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span>Self Owned Premises</span>
                    </label>

                    <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer text-blue-700 hover:text-blue-800">
                      <input
                        type="radio"
                        name="ownership"
                        checked={businessPremisesOwnership === "Rented"}
                        onChange={() => {
                          setBusinessPremisesOwnership("Rented");
                          if (uploadedDocs["address_proof"]) {
                            removeDoc("address_proof");
                          }
                        }}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span>Rent Agreement (Residence / office as applicable)</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: BANK DETAILS */}
          {step === 3 && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-900">Bank Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="bank_name" className="text-sm font-bold text-slate-700 leading-none">Bank Name *</Label>
                  <Input
                    id="bank_name"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. Cosmos Co-operative Bank Ltd."
                    className="mt-1.5 text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="account_name" className="text-sm font-bold text-slate-700 leading-none">Account Holder Name *</Label>
                  <Input
                    id="account_name"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Exact name as in bank records"
                    className="mt-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="account_number" className="text-sm font-bold text-slate-700 leading-none">Account Number *</Label>
                  <Input
                    id="account_number"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="e.g. 50100012345678"
                    className="mt-1.5 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="confirm_account_number" className="text-sm font-bold text-slate-700 leading-none">Confirm Account Number *</Label>
                  <Input
                    id="confirm_account_number"
                    value={confirmAccountNumber}
                    onChange={(e) => setConfirmAccountNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="Re-enter account number"
                    className="mt-1.5 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="account_type" className="text-sm font-bold text-slate-700 leading-none">Account Type *</Label>
                  <Select
                    id="account_type"
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as any)}
                    className="mt-1.5 text-sm"
                  >
                    <option value="">Select Account Type</option>
                    <option value="Current">Current Account</option>
                    <option value="Savings">Savings Account</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="ifsc" className="text-sm font-bold text-slate-700 leading-none">IFSC Code *</Label>
                  <Input
                    id="ifsc"
                    value={ifsc}
                    onChange={(e) => setIfsc(e.target.value.toUpperCase().slice(0, 11))}
                    placeholder="e.g. COSB0000001"
                    className="mt-1.5 font-mono uppercase text-sm"
                    maxLength={11}
                  />
                </div>
              </div>

              {/* KEY FINANCIAL HIGHLIGHTS & OTHER BANKS EXPERIENCE */}
              <div className="space-y-6 pt-4 border-t border-slate-200">
                {/* Key Financial Highlights */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                  <div>
                    <span className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <TrendingUp className="h-4 w-4 text-blue-600" />
                      Key Financial Highlights of Applicant{dsaType === "ENTITY" ? " Entity" : ""}
                    </span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Financial metrics as per latest audited/filed financial year
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="last_financial_year" className="text-sm font-bold text-slate-700 leading-none">
                          Last F.Y.
                        </Label>
                        <Select
                          id="last_financial_year"
                          value={lastFinancialYear}
                          onChange={(e) => setLastFinancialYear(e.target.value)}
                          className="mt-1.5 text-sm"
                        >
                          <option value="2026-27">2026-27</option>
                          <option value="2025-26">2025-26</option>
                          <option value="2024-25">2024-25</option>
                          <option value="2023-24">2023-24</option>
                          <option value="2022-23">2022-23</option>
                          <option value="2021-22">2021-22</option>
                          <option value="2020-21">2020-21</option>
                        </Select>
                      </div>

                      <div>
                        <Label htmlFor="last_fy_net_sales" className="text-sm font-bold text-slate-700 leading-none">
                          Net Sales / Revenue (₹)
                        </Label>
                        <Input
                          id="last_fy_net_sales"
                          type="number"
                          step="0.01"
                          min="0"
                          value={lastFyNetSales}
                          onChange={(e) => setLastFyNetSales(e.target.value)}
                          placeholder="e.g. 5000000"
                          className="mt-1.5 font-mono text-sm"
                        />
                      </div>

                      <div>
                        <Label htmlFor="last_fy_net_profit_after_tax" className="text-sm font-bold text-slate-700 leading-none">
                          Net Profit after Tax (₹)
                        </Label>
                        <Input
                          id="last_fy_net_profit_after_tax"
                          type="number"
                          step="0.01"
                          value={lastFyNetProfitAfterTax}
                          onChange={(e) => setLastFyNetProfitAfterTax(e.target.value)}
                          placeholder="e.g. 850000"
                          className="mt-1.5 font-mono text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Details of DSA Experience with other Banks / Institutions */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                          <Building className="h-4 w-4 text-blue-600" />
                          Details of DSA Experience with other Banks / Institutions
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Please enclose payout sheets / supportive documents / empanelment letters / experience certificates issued by the Banks / FIs for reference.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addBankExperience}
                        className="text-xs font-semibold flex items-center gap-1 shrink-0 self-start sm:self-auto border-blue-300 text-blue-700 hover:bg-blue-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Another Bank / FI
                      </Button>
                    </div>

                    <div className="space-y-4">
                      {otherBanksExperience.map((bank, index) => (
                        <div
                          key={index}
                          className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 relative shadow-sm"
                        >
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                              Bank / Institution #{index + 1}
                            </span>
                            {otherBanksExperience.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeBankExperience(index)}
                                className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 transition-colors"
                                title="Remove this bank"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="sm:col-span-2">
                              <Label className="text-xs font-bold text-slate-700 leading-none">
                                Name of the Bank / Financial Institution / Others
                              </Label>
                              <Input
                                value={bank.bank_or_institution_name || ""}
                                onChange={(e) => updateBankExperience(index, "bank_or_institution_name", e.target.value)}
                                placeholder="e.g. HDFC Bank, ICICI Bank, SBI"
                                className="mt-1 text-sm"
                              />
                            </div>

                            <div>
                              <Label className="text-xs font-bold text-slate-700 leading-none">
                                Empanelment since (Year)
                              </Label>
                              <Input
                                type="number"
                                min="1980"
                                max={new Date().getFullYear()}
                                value={bank.empanelment_since_year || ""}
                                onChange={(e) => updateBankExperience(index, "empanelment_since_year", e.target.value)}
                                placeholder="e.g. 2020"
                                className="mt-1 font-mono text-sm"
                              />
                            </div>

                            <div>
                              <Label className="text-xs font-bold text-slate-700 leading-none">
                                Empanelment for which Loan Products
                              </Label>
                              <Input
                                value={bank.empanelled_loan_products || ""}
                                onChange={(e) => updateBankExperience(index, "empanelled_loan_products", e.target.value)}
                                placeholder="e.g. Home Loan, LAP, Business Loan"
                                className="mt-1 text-sm"
                              />
                            </div>

                            <div>
                              <Label className="text-xs font-bold text-slate-700 leading-none">
                                Type of Products mobilized during last 3 years
                              </Label>
                              <Input
                                value={bank.products_mobilized_last_3_years || ""}
                                onChange={(e) => updateBankExperience(index, "products_mobilized_last_3_years", e.target.value)}
                                placeholder="e.g. Retail Mortgages, MSME"
                                className="mt-1 text-sm"
                              />
                            </div>

                            <div>
                              <Label className="text-xs font-bold text-slate-700 leading-none">
                                Average ticket size (₹)
                              </Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={bank.avg_ticket_size_lakhs || ""}
                                onChange={(e) => updateBankExperience(index, "avg_ticket_size_lakhs", e.target.value)}
                                placeholder="e.g. 3500000"
                                className="mt-1 font-mono text-sm"
                              />
                            </div>

                            <div>
                              <Label className="text-xs font-bold text-slate-700 leading-none">
                                Commission rate (%)
                              </Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={bank.commission_rate_percent || ""}
                                onChange={(e) => updateBankExperience(index, "commission_rate_percent", e.target.value)}
                                placeholder="e.g. 0.75"
                                className="mt-1 font-mono text-sm"
                              />
                            </div>

                            <div>
                              <Label className="text-xs font-bold text-slate-700 leading-none">
                                Average No. of proposals disbursed per month (Nos.)
                              </Label>
                              <Input
                                type="number"
                                min="0"
                                value={bank.avg_disbursed_proposals_per_month || ""}
                                onChange={(e) => updateBankExperience(index, "avg_disbursed_proposals_per_month", e.target.value)}
                                placeholder="e.g. 8"
                                className="mt-1 font-mono text-sm"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
            </div>
          )}

          {/* STEP 4: REFERENCES / STAKEHOLDERS */}
          {step === 4 && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-900">
                {dsaType === "ENTITY" ? "Entity Stakeholders" : "References"}
              </h3>

              {/* Two References Section (Individual & Entity — above Stakeholders for Entity) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                <span className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-blue-600" />
                  References
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="ref1_name" className="text-sm font-bold text-slate-700 leading-none">Reference 1: Full Name *</Label>
                    <Input
                      id="ref1_name"
                      value={reference1Name}
                      onChange={(e) => setReference1Name(e.target.value)}
                      placeholder="e.g. Suresh Patel"
                      className="mt-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="ref1_contact" className="text-sm font-bold text-slate-700 leading-none">Reference 1: Contact Number *</Label>
                    <Input
                      id="ref1_contact"
                      value={reference1Contact}
                      onChange={(e) => setReference1Contact(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="9811122233"
                      className="mt-1.5 font-mono text-sm"
                      maxLength={10}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="ref2_name" className="text-sm font-bold text-slate-700 leading-none">Reference 2: Full Name *</Label>
                    <Input
                      id="ref2_name"
                      value={reference2Name}
                      onChange={(e) => setReference2Name(e.target.value)}
                      placeholder="e.g. Amit Sharma"
                      className="mt-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <Label htmlFor="ref2_contact" className="text-sm font-bold text-slate-700 leading-none">Reference 2: Contact Number *</Label>
                    <Input
                      id="ref2_contact"
                      value={reference2Contact}
                      onChange={(e) => setReference2Contact(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      placeholder="9822233344"
                      className="mt-1.5 font-mono text-sm"
                      maxLength={10}
                    />
                  </div>
                </div>
              </div>

              {/* Stakeholders Section (Entity DSA Only) */}
              {dsaType === "ENTITY" && (
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <Briefcase className="h-4 w-4 text-blue-600" />
                        Key Persons / Partners / Directors
                      </h4>
                    </div>
                    <Button
                      type="button"
                      onClick={handleAddStakeholder}
                      variant="outline"
                      className="text-xs gap-1 border-blue-300 text-blue-700 hover:bg-blue-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Stakeholder
                    </Button>
                  </div>

                  <div className="space-y-4">
                    {stakeholders.map((s, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm relative">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
                          <span className="text-sm font-bold text-slate-800">Stakeholder #{idx + 1}</span>
                          {stakeholders.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveStakeholder(idx)}
                              className="text-rose-600 hover:text-rose-800 text-xs font-semibold flex items-center gap-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">Role / Designation *</Label>
                            <Select
                              value={s.stakeholder_type}
                              onChange={(e) => handleUpdateStakeholder(idx, "stakeholder_type", e.target.value)}
                              className="mt-1.5 text-sm"
                            >
                              <option value="">Select Role</option>
                              <option value="Director">Director</option>
                              <option value="Partner">Partner</option>
                              <option value="Proprietor">Proprietor</option>
                              <option value="Managing Trustee">Managing Trustee</option>
                              <option value="Authorized Signatory">Authorized Signatory</option>
                            </Select>
                          </div>
                          <div>
                            <div className="flex items-center justify-between">
                              <Label className="text-sm font-bold text-slate-700 leading-none">Full Name *</Label>
                              {s.name_locked && (
                                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  PAN Verified
                                </span>
                              )}
                            </div>
                            <Input
                              value={s.name}
                              onChange={(e) => {
                                if (s.name_locked) return;
                                handleUpdateStakeholder(idx, "name", e.target.value);
                              }}
                              readOnly={Boolean(s.name_locked)}
                              aria-readonly={Boolean(s.name_locked)}
                              title={s.name_locked ? "Auto-populated from PAN record and locked." : undefined}
                              placeholder="e.g. Vikram Malhotra"
                              className={`mt-1.5 text-sm ${s.name_locked ? "bg-slate-100 text-slate-600 cursor-not-allowed" : "bg-white"}`}
                            />
                          </div>
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">Mobile Number *</Label>
                            <Input
                              value={s.mobile_no}
                              onChange={(e) => handleUpdateStakeholder(idx, "mobile_no", e.target.value.replace(/\D/g, "").slice(0, 10))}
                              placeholder="9899988877"
                              className="mt-1.5 text-sm font-mono"
                              maxLength={10}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                          <div>
                            <div className="flex items-center justify-between">
                              <Label className="text-sm font-bold text-slate-700 leading-none">Individual PAN *</Label>
                              {s.pan_verified && (
                                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  Verified
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 flex items-center gap-1.5">
                              <Input
                                value={s.pan}
                                onChange={(e) => handleUpdateStakeholder(idx, "pan", e.target.value.toUpperCase().slice(0, 10))}
                                placeholder="ABCDE1111A"
                                className="text-sm font-mono uppercase h-9 flex-1"
                                maxLength={10}
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={verifyingStakeholderIdx === idx || !s.pan || s.pan.length !== 10}
                                onClick={() => handleVerifyStakeholderPan(idx)}
                                className="h-9 shrink-0 px-2.5 text-xs flex items-center gap-1 font-semibold"
                              >
                                {verifyingStakeholderIdx === idx ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  "Verify"
                                )}
                              </Button>
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center justify-between">
                              <Label className="text-sm font-bold text-slate-700 leading-none">Date of Birth *</Label>
                              {s.dob_locked && (
                                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  PAN Verified
                                </span>
                              )}
                            </div>
                            <DatePicker
                              value={s.date_of_birth || ""}
                              disabled={Boolean(s.dob_locked)}
                              onChange={(e) => {
                                if (s.dob_locked) return;
                                handleUpdateStakeholder(idx, "date_of_birth", e.target.value);
                              }}
                              max={new Date().toISOString().slice(0, 10)}
                              placeholder="DD/MM/YYYY"
                              className={`mt-1.5 ${s.dob_locked ? "bg-slate-100 text-slate-600 cursor-not-allowed" : ""}`}
                            />
                          </div>
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">Education Qualification</Label>
                            <Select
                              value={s.qualification || ""}
                              onChange={(e) => handleUpdateStakeholder(idx, "qualification", e.target.value)}
                              className="mt-1.5 text-sm bg-white"
                            >
                              <option value="">Select Qualification</option>
                              {educationOptions.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                              {s.qualification && !educationOptions.some((o) => o.key === s.qualification) && (
                                <option value={s.qualification}>{s.qualification}</option>
                              )}
                            </Select>
                          </div>
                        </div>

                        {/* Row 3: Aadhaar, DIN & Gender */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">Aadhaar Number *</Label>
                            <Input
                              value={s.aadhaar}
                              onChange={(e) => handleUpdateStakeholder(idx, "aadhaar", e.target.value.replace(/[^0-9Xx]/g, "").slice(0, 12).toUpperCase())}
                              placeholder="999988887777"
                              className="mt-1.5 text-sm font-mono"
                              maxLength={12}
                              autoComplete="off"
                              autoCorrect="off"
                              autoCapitalize="off"
                              spellCheck={false}
                              aria-autocomplete="none"
                              data-lpignore="true"
                            />
                          </div>
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">DIN / DPIN Number (Optional)</Label>
                            <Input
                              value={s.din_dpin_no || ""}
                              onChange={(e) => handleUpdateStakeholder(idx, "din_dpin_no", e.target.value)}
                              placeholder="01234567"
                              className="mt-1.5 text-sm font-mono"
                            />
                          </div>
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">Gender</Label>
                            <Select
                              value={s.gender || ""}
                              onChange={(e) => handleUpdateStakeholder(idx, "gender", e.target.value)}
                              className="mt-1.5 text-sm bg-white"
                            >
                              <option value="">Select Gender</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </Select>
                          </div>
                        </div>

                        {/* Row 4: Address */}
                        <div className="grid grid-cols-1 gap-3 mt-3">
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">Address</Label>
                            <Input
                              value={s.address || ""}
                              onChange={(e) => handleUpdateStakeholder(idx, "address", e.target.value)}
                              placeholder="House/Flat No., Building, Street, Landmark"
                              className="mt-1.5 text-sm bg-white"
                            />
                          </div>
                        </div>

                        {/* Row 4: State, City, Pincode */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">State</Label>
                            <Select
                              value={s.state || ""}
                              onChange={(e) => handleStakeholderStateChange(idx, e.target.value)}
                              className="mt-1.5 text-sm bg-white"
                              disabled={loadingStates}
                            >
                              <option value="">{loadingStates ? "Loading states..." : "Select State"}</option>
                              {(s.state && !stateOptions.some((o) => o.key === s.state)
                                ? [{ key: s.state, label: s.state }, ...stateOptions]
                                : stateOptions
                              ).map((st) => (
                                <option key={st.key} value={st.key}>
                                  {st.label}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">City</Label>
                            {(() => {
                              const sStateCode = s.state ? s.state.toUpperCase().replace(/[\s-]+/g, "_") : "";
                              const matchingCities = sStateCode ? cityOptions.filter((c) => c.stateKey === sStateCode) : [];
                              const resolvedCities = s.city && !matchingCities.some((c) => c.key === s.city)
                                ? [{ key: s.city, label: s.city, stateKey: sStateCode }, ...matchingCities]
                                : matchingCities;

                              return (
                                <Select
                                  value={s.city || ""}
                                  onChange={(e) => handleUpdateStakeholder(idx, "city", e.target.value)}
                                  className="mt-1.5 text-sm bg-white"
                                  disabled={!s.state || loadingCities}
                                >
                                  <option value="">
                                    {!s.state
                                      ? "Select State first"
                                      : loadingCities
                                      ? "Loading cities..."
                                      : "Select City"}
                                  </option>
                                  {resolvedCities.map((c) => (
                                    <option key={c.key} value={c.key}>
                                      {c.label}
                                    </option>
                                  ))}
                                </Select>
                              );
                            })()}
                          </div>
                          <div>
                            <Label className="text-sm font-bold text-slate-700 leading-none">Pincode</Label>
                            <Input
                              value={s.pinCode || ""}
                              onChange={(e) =>
                                handleUpdateStakeholder(
                                  idx,
                                  "pinCode",
                                  e.target.value.replace(/\D/g, "").slice(0, 6)
                                )
                              }
                              placeholder="400001"
                              className="mt-1.5 text-sm font-mono bg-white"
                              maxLength={6}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Associate Concerns Section (below Stakeholders) */}
                  <div className="pt-6 border-t border-slate-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            Associate Concerns <span className="text-xs font-normal text-slate-500">(if any)</span>
                          </h3>
                          <p className="text-xs text-slate-500">
                            Details of sister concerns or associate entities, if applicable
                          </p>
                        </div>
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={handleAddAssociateConcern} className="gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50">
                        <Plus className="h-4 w-4" /> Add Associate Concern
                      </Button>
                    </div>

                    <div className="space-y-4">
                      {associateConcerns.map((assoc, idx) => (
                        <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-4">
                          <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                            <span className="text-sm font-bold text-slate-800">Associate Concern #{idx + 1}</span>
                            {(associateConcerns.length > 1 ||
                              assoc.associate_name ||
                              assoc.associate_address ||
                              assoc.associate_constitution ||
                              assoc.associate_nature_of_business) && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() => handleRemoveAssociateConcern(idx)}
                                className="h-8 w-8 text-rose-500 hover:bg-rose-50"
                                title={associateConcerns.length > 1 ? "Remove Associate Concern" : "Clear Associate Concern"}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <Label className="text-sm font-bold text-slate-700 leading-none">Name</Label>
                              <Input
                                value={assoc.associate_name}
                                onChange={(e) => handleUpdateAssociateConcern(idx, "associate_name", e.target.value)}
                                placeholder="e.g. Apex Wealth Management LLP"
                                className="mt-1.5 text-sm bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-sm font-bold text-slate-700 leading-none">Address</Label>
                              <Input
                                value={assoc.associate_address}
                                onChange={(e) => handleUpdateAssociateConcern(idx, "associate_address", e.target.value)}
                                placeholder="Full address of associate concern"
                                className="mt-1.5 text-sm bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-sm font-bold text-slate-700 leading-none">Constitution</Label>
                              <Select
                                value={assoc.associate_constitution}
                                onChange={(e) => handleUpdateAssociateConcern(idx, "associate_constitution", e.target.value)}
                                className="mt-1.5 text-sm bg-white"
                              >
                                <option value="">Select Constitution</option>
                                {CONSTITUTION_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                              </Select>
                            </div>
                            <div>
                              <Label className="text-sm font-bold text-slate-700 leading-none">Nature of Business</Label>
                              <Input
                                value={assoc.associate_nature_of_business}
                                onChange={(e) => handleUpdateAssociateConcern(idx, "associate_nature_of_business", e.target.value)}
                                placeholder="e.g. Financial Advisory / Mutual Funds"
                                className="mt-1.5 text-sm bg-white"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Independent Entity Establishment & Key Person Details (below Associate Concerns) */}
                  <div className="pt-6 border-t border-slate-200">
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-4">
                      <div className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2">
                        <div className="h-8 w-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                          <Briefcase className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">Entity Establishment &amp; Key Person Details</h4>
                          <p className="text-xs text-slate-500">Independent details for the applicant entity</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <Label className="text-sm font-bold text-slate-700 leading-none">Establishment year</Label>
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={establishmentYear}
                            onChange={(e) => setEstablishmentYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                            placeholder="e.g. 2018"
                            maxLength={4}
                            className="mt-1.5 text-sm bg-white font-mono"
                          />
                        </div>
                        <div>
                          <Label className="text-sm font-bold text-slate-700 leading-none">Key person details</Label>
                          <Input
                            value={keyPersonDetails}
                            onChange={(e) => setKeyPersonDetails(e.target.value)}
                            placeholder="e.g. Vikram Singhania - Managing Director (+91 9811122233)"
                            className="mt-1.5 text-sm bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: DOCUMENT UPLOAD CHECKLIST */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {dsaType === "INDIVIDUAL" ? "Individual DSA" : "Entity DSA"} — Document Checklist
                    </h3>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                    Attached: {currentDocList.filter((d) => {
                      if (d.type === "aadhaar_card_front") {
                        return Boolean(uploadedDocs["aadhaar_card_front"] || uploadedDocs["aadhaar_card"]);
                      }
                      if (d.type === "stakeholder_aadhaar_card_front") {
                        return Boolean(uploadedDocs["stakeholder_aadhaar_card_front"] || uploadedDocs["stakeholder_aadhaar_card"]);
                      }
                      return Boolean(uploadedDocs[d.type]);
                    }).length} / {currentDocList.length}
                  </span>
                </div>
              </div>

              {/* Document Items Matrix */}
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden shadow-sm">
                <div className="bg-slate-100/80 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 grid grid-cols-12 gap-3">
                  <span className="col-span-8 sm:col-span-9">Document Name</span>
                  <span className="col-span-4 sm:col-span-3 text-right">Action / Upload</span>
                </div>

                {currentDocList
                  .filter((doc) => doc.type !== "dsa_consent_dpdp" && !doc.type.includes("aadhaar") && !doc.type.startsWith("itr_"))
                  .map((doc) => {
                    const required = isDocRequired(doc);
                    const attached = uploadedDocs[doc.type];

                    return (
                      <div
                        key={doc.type}
                        className={`px-4 py-3.5 text-xs grid grid-cols-12 gap-3 items-center transition-colors ${
                          attached ? "bg-emerald-50/30" : "bg-white hover:bg-slate-50/50"
                        }`}
                      >
                        {/* Document Label */}
                        <div className="col-span-8 sm:col-span-9">
                          <div className="flex items-center gap-2">
                            <FileText className={`h-4 w-4 flex-shrink-0 ${attached ? "text-emerald-600" : "text-slate-400"}`} />
                            <span className="text-sm font-bold text-slate-800">
                              {doc.label}
                              {required ? (
                                <span className="text-red-500 font-bold ml-0.5" style={{ color: "#ef4444" }}>*</span>
                              ) : (
                                <span className="text-xs font-normal text-slate-400 ml-1.5">(Optional)</span>
                              )}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block font-normal ml-6 mt-0.5">
                            {doc.type === "recent_photograph" || doc.type === "stakeholder_photograph" || doc.type.toLowerCase().includes("photograph")
                              ? "Allowed formats: .png, .jpeg, .jpg (Max 10MB)"
                              : "Allowed formats: .pdf, .jpg, .jpeg, .png (Max 10MB)"}
                          </span>
                          {attached && (
                            <span className="text-[11px] text-emerald-700 font-medium ml-6 block mt-0.5">
                              ✓ {attached.name} ({attached.size})
                            </span>
                          )}
                        </div>

                        {/* File Upload Button / Remove Button */}
                        <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-2">
                          {attached ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Attached
                              </span>
                              <button
                                type="button"
                                onClick={() => removeDoc(doc.type)}
                                className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-50"
                                title="Remove file"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <label className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-400 transition-colors">
                              <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
                              <span>Attach</span>
                              <input
                                type="file"
                                accept={
                                  doc.type === "recent_photograph" || doc.type === "stakeholder_photograph" || doc.type.toLowerCase().includes("photograph")
                                    ? ".png,.jpeg,.jpg"
                                    : ".pdf,.jpg,.jpeg,.png"
                                }
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    e.target.value = "";
                                    handleFileUpload(doc.type, f);
                                  }
                                }}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* Separate Section: Aadhaar Card (Front & Back) */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white divide-y divide-slate-200">
                <div className="bg-slate-100/80 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-blue-600 text-white shadow-xs">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">
                        {dsaType === "INDIVIDUAL"
                          ? "Aadhaar Card"
                          : "Key Person / Partner / Director — Aadhaar Card"}
                      </h4>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                    Mandatory
                  </span>
                </div>

                <div className="divide-y divide-slate-150">
                  {aadhaarDocDefs.map((doc) => {
                    const attached =
                      uploadedDocs[doc.type] ||
                      (doc.type === "aadhaar_card_front"
                        ? uploadedDocs["aadhaar_card"]
                        : doc.type === "stakeholder_aadhaar_card_front"
                        ? uploadedDocs["stakeholder_aadhaar_card"]
                        : undefined);
                    const isBackDoc =
                      doc.type === "aadhaar_card_back" ||
                      doc.type === "stakeholder_aadhaar_card_back";

                    return (
                      <div
                        key={doc.type}
                        className={`px-4 py-3.5 text-xs grid grid-cols-12 gap-3 items-center transition-colors ${
                          attached ? "bg-emerald-50/30" : "bg-white hover:bg-slate-50/50"
                        }`}
                      >
                        {/* Document Label & Formats - matching ITR */}
                        <div className="col-span-8 sm:col-span-9">
                          <div className="flex items-center gap-2">
                            <FileText className={`h-4 w-4 flex-shrink-0 ${attached ? "text-emerald-600" : "text-slate-400"}`} />
                            <span className="text-sm font-bold text-slate-800">
                              {doc.label} {doc.required && <span className="text-red-500 font-bold ml-0.5" style={{ color: "#ef4444" }}>*</span>}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block font-normal ml-6 mt-0.5">
                            {!isBackDoc
                              ? "Upload front side, or single file with both sides. Allowed formats: .pdf, .jpg, .jpeg, .png (Max 10MB)"
                              : "Allowed formats: .pdf, .jpg, .jpeg, .png (Max 10MB)"}
                          </span>
                          {attached && (
                            <span className="text-[11px] text-emerald-700 font-medium ml-6 block mt-0.5">
                              ✓ {attached.name} ({attached.size})
                            </span>
                          )}
                        </div>

                        {/* File Upload Button / Remove Button */}
                        <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-2">
                          {isBackDoc && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowAadhaarBack(false);
                                removeDoc(doc.type);
                              }}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded"
                              title="Remove back side upload"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {attached ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Attached
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  removeDoc(doc.type);
                                  if (doc.type === "aadhaar_card_front") removeDoc("aadhaar_card");
                                  if (doc.type === "stakeholder_aadhaar_card_front") removeDoc("stakeholder_aadhaar_card");
                                }}
                                className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-50"
                                title="Remove file"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <label className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-400 transition-colors">
                              <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
                              <span>Attach</span>
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    e.target.value = "";
                                    handleFileUpload(doc.type, f);
                                  }
                                }}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ITR-like Add More Button (Max 2 docs allowed) */}
                {aadhaarDocDefs.length < 2 && (
                  <div className="flex justify-end p-2.5 border-t border-slate-200 bg-slate-50/60">
                    <button
                      type="button"
                      onClick={() => setShowAadhaarBack(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-blue-300 rounded-md shadow-2xs hover:bg-blue-50 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      + Add Back Side
                    </button>
                  </div>
                )}
              </div>

              {/* Separate Section: Income Tax Returns (ITR with computation) */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white divide-y divide-slate-200">
                <div className="bg-slate-100/80 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg bg-blue-600 text-white shadow-xs">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">
                        Income Tax Returns
                      </h4>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                    1st Year Mandatory (Additional Years Optional)
                  </span>
                </div>

                <div className="divide-y divide-slate-150">
                  {itrDocDefs.map((doc, idx) => {
                    const yrNum = allItrYears[idx];
                    const attached = uploadedDocs[doc.type];
                    const isExtraYear = yrNum > 1;

                    return (
                      <div
                        key={doc.type}
                        className={`px-4 py-3.5 text-xs grid grid-cols-12 gap-3 items-center transition-colors ${
                          attached ? "bg-emerald-50/30" : "bg-white hover:bg-slate-50/50"
                        }`}
                      >
                        {/* Document Label & Formats - matching Ref Pic 3 */}
                        <div className="col-span-8 sm:col-span-9">
                          <div className="flex items-center gap-2">
                            <FileText className={`h-4 w-4 flex-shrink-0 ${attached ? "text-emerald-600" : "text-slate-400"}`} />
                            <span className="text-sm font-bold text-slate-800">
                              {doc.label} {doc.required && <span className="text-red-500 font-bold ml-0.5" style={{ color: "#ef4444" }}>*</span>}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block font-normal ml-6 mt-0.5">
                            Allowed formats: .pdf, .jpg, .jpeg, .png (Max 10MB)
                          </span>
                          <div className="ml-6 mt-2 flex items-center gap-2">
                            <label className="text-[11px] font-semibold text-slate-600">Financial Year:</label>
                            <select
                              value={itrFinancialYears[doc.type] || availableFinancialYears[idx] || ""}
                              onChange={(e) => {
                                const selectedYear = e.target.value;
                                setItrFinancialYears((prev) => ({
                                  ...prev,
                                  [doc.type]: selectedYear,
                                }));
                              }}
                              className="text-xs font-semibold px-2 py-0.5 bg-white border border-slate-300 rounded shadow-2xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            >
                              {availableFinancialYears.map((fy) => (
                                <option key={fy} value={fy}>
                                  FY {fy}
                                </option>
                              ))}
                            </select>
                          </div>
                          {attached && (
                            <span className="text-[11px] text-emerald-700 font-medium ml-6 block mt-1">
                              ✓ {attached.name} ({attached.size}) — FY {itrFinancialYears[doc.type] || availableFinancialYears[idx] || ""}
                            </span>
                          )}
                        </div>

                        {/* File Upload Button / Remove Button */}
                        <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-2">
                          {isExtraYear && (
                            <button
                              type="button"
                              onClick={() => {
                                setExtraItrYears((prev) => prev.filter((y) => y !== yrNum));
                                removeDoc(doc.type);
                                setItrFinancialYears((prev) => {
                                  const copy = { ...prev };
                                  delete copy[doc.type];
                                  return copy;
                                });
                              }}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded"
                              title="Remove this extra year"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {attached ? (
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Attached
                              </span>
                              <button
                                type="button"
                                onClick={() => removeDoc(doc.type)}
                                className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-50"
                                title="Remove file"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <label className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-400 transition-colors">
                              <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
                              <span>Attach</span>
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    e.target.value = "";
                                    handleFileUpload(doc.type, f);
                                  }
                                }}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end p-2.5 border-t border-slate-200 bg-slate-50/60">
                  <button
                    type="button"
                    onClick={() => {
                      const currentYears = new Set([1, ...extraItrYears]);
                      let nextYear = 2;
                      while (currentYears.has(nextYear)) {
                        nextYear++;
                      }
                      setExtraItrYears((prev) => [...prev, nextYear]);
                      setItrFinancialYears((prev) => ({
                        ...prev,
                        [`itr_year_${nextYear}`]:
                          prev[`itr_year_${nextYear}`] ||
                          availableFinancialYears[nextYear - 1] ||
                          availableFinancialYears[availableFinancialYears.length - 1] ||
                          "2022-23",
                      }));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-blue-300 rounded-md shadow-2xs hover:bg-blue-50 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Another Year ITR
                  </button>
                </div>
              </div>

              {/* 16. DSA Consent Form Download & Signed Upload */}
              <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50/70 to-indigo-50/40 p-4 sm:p-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Left: Icon, Title & Mandatory Badge */}
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-blue-600 text-white shadow-sm flex-shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900">DSA Consent Form <span className="text-red-500 font-bold ml-0.5" style={{ color: "#ef4444" }}>*</span></h4>
                    </div>
                  </div>

                  {/* Right: Actions (Download & Upload/Attached) */}
                  <div className="flex items-center flex-wrap gap-3 sm:justify-end">
                    {/* Download option */}
                    <a
                      href={withBasePath("/documents/Cosmos_Bank_DSA_Consent_Form.pdf")}
                      download="Cosmos_Bank_DSA_Consent_Form.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-blue-700 shadow-sm hover:bg-blue-50 hover:border-blue-400 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5 text-blue-600" />
                      <span>Download Consent Form</span>
                    </a>

                    {/* Upload area */}
                    {uploadedDocs["dsa_consent_dpdp"] ? (
                      <div className="flex items-center gap-2 p-1.5 px-3 rounded-lg border border-emerald-200 bg-emerald-50/90 shadow-sm">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                        <div className="text-left">
                          <p className="text-xs font-semibold text-emerald-900 truncate max-w-[180px]">
                            {uploadedDocs["dsa_consent_dpdp"].name}
                          </p>
                          <p className="text-[10px] text-emerald-700">
                            Attached ({uploadedDocs["dsa_consent_dpdp"].size})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDoc("dsa_consent_dpdp")}
                          className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-100 transition-colors ml-1"
                          title="Remove signed consent form"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-blue-600 bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors">
                        <UploadCloud className="h-4 w-4" />
                        <span>Upload Signed Form</span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              e.target.value = "";
                              handleFileUpload("dsa_consent_dpdp", f);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Remarks for Bank Staff Visit Report */}
              {mode === "branch" && uploadedDocs["visit_report"] && (
                <div className="pt-2">
                  <Label htmlFor="visit_remarks" className="text-sm font-bold text-slate-700 leading-none">Office Visit Report Remarks</Label>
                  <Input
                    id="visit_remarks"
                    value={visitReportRemarks}
                    onChange={(e) => setVisitReportRemarks(e.target.value)}
                    placeholder="e.g. Physical premises verified by Branch Maker on site."
                    className="mt-1.5 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {/* STEP 6: REVIEW & FINAL SUBMISSION */}
          {step === 6 && (
            <div className="space-y-6">
              {/* Formal Report Header */}
              <div className="text-center pb-3 border-b-2 border-slate-900">
                <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-900">
                  DSA Application Review &amp; Declaration
                </h2>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-0.5">
                  ({dsaType === "ENTITY" ? "Corporate Entity Application" : "Individual Application"})
                </p>
              </div>

              {/* Application Top Metadata Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 text-xs gap-y-1.5 text-slate-700 font-medium pb-2 border-b border-slate-200">
                <div>
                  <span className="font-bold text-slate-900">Application Type:</span>{" "}
                  <span className="font-bold text-blue-700">{dsaType}</span>
                </div>
                <div className="sm:text-right">
                  <span className="font-bold text-slate-900">Review Date:</span> {formatDate(new Date().toISOString())}
                </div>
                {mode === "branch" && effectiveBranchId && (
                  <div className="sm:text-right">
                    <span className="font-bold text-slate-900">Home Branch:</span>{" "}
                    <span className="font-semibold text-slate-800">{branches.find((b) => String(b.id ?? b.branch_id) === String(effectiveBranchId))?.branch_name || effectiveBranchId}</span>
                  </div>
                )}
              </div>

              {/* SECTION 1: APPLICANT / ENTITY DETAILS */}
              <div>
                <div className="bg-[#0f172a] text-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-t">
                  SECTION 1: {dsaType === "INDIVIDUAL" ? "Applicant Details" : "Entity Details"}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                    <tbody>
                      {dsaType === "INDIVIDUAL" ? (
                        <>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Applicant Full Name:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-bold text-slate-900">
                              {applicantTitle ? `${applicantTitle} ` : ""}{firstName} {middleName} {lastName}
                            </td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Date of Birth:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">{formatDate(dateOfBirth)}</td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">PAN Number:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono font-bold text-slate-900">
                              {pan}
                            </td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Aadhaar Number:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">
                              {aadhaarNo ? maskAadhaar(aadhaarNo) : "N/A"}
                            </td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Mobile Number:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{mobile}</td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Email Address:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">{email || selfEmail}</td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Highest Qualification:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">{educationQualification || "N/A"}</td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Prior Experience:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900 font-medium">
                              {priorExperienceDetails.trim() || (experienceYears === "0" ? "0 (No prior experience)" : `${experienceYears} yrs`)}
                            </td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">GST Registration:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">
                              {gstApplicable ? `Applicable (${gstNumber})` : "Not Applicable"}
                            </td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Registered Business Proof:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">
                              {!gstApplicable ? (
                                selectedLicenses.length > 0
                                  ? selectedLicenses.map((k) => businessLicenseOptions.find((o) => o.key === k)?.label || k).join(", ")
                                  : "None"
                              ) : "GST Registered"}
                            </td>
                          </tr>
                          {!gstApplicable && (shopActNumber || udyamNumber) && (
                            <tr>
                              {shopActNumber && udyamNumber ? (
                                <>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Shop Act License No:</td>
                                  <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{shopActNumber}</td>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Udyam Registration No:</td>
                                  <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{udyamNumber}</td>
                                </>
                              ) : shopActNumber ? (
                                <>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Shop Act License No:</td>
                                  <td colSpan={3} className="bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{shopActNumber}</td>
                                </>
                              ) : (
                                <>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Udyam Registration No:</td>
                                  <td colSpan={3} className="bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{udyamNumber}</td>
                                </>
                              )}
                            </tr>
                          )}
                        </>
                      ) : (
                        <>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Entity Legal Name:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-bold text-slate-900">{entityName || "N/A"}</td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Constitution:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">{constitution || "N/A"}</td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Nature of Business:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">{natureOfBusiness || "N/A"}</td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Key Contact Person:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-semibold text-slate-900">{contactPerson || "N/A"}</td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Date of Registration:</td>
                            <td colSpan={3} className="bg-white border border-slate-300 p-2.5 text-slate-900">
                              {dateOfRegistration ? formatDate(dateOfRegistration) : "N/A"}
                            </td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Entity PAN Number:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono font-bold text-slate-900">
                              {pan}
                            </td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">GST Registration:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">
                              {gstApplicable ? `Applicable (${gstNumber})` : "Not Applicable"}
                            </td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Official Mobile:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{mobile}</td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Official Email:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">{email || selfEmail}</td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Prior Experience:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">
                              {priorExperienceDetails.trim() || (experienceYears === "0" ? "0 (No prior experience)" : `${experienceYears} yrs`)}
                            </td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Registered Business Proof:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">
                              {!gstApplicable ? (
                                selectedLicenses.length > 0
                                  ? selectedLicenses.map((k) => businessLicenseOptions.find((o) => o.key === k)?.label || k).join(", ")
                                  : "None"
                              ) : "GST Registered"}
                            </td>
                          </tr>
                          {!gstApplicable && (shopActNumber || udyamNumber) && (
                            <tr>
                              {shopActNumber && udyamNumber ? (
                                <>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Shop Act License No:</td>
                                  <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{shopActNumber}</td>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Udyam Registration No:</td>
                                  <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{udyamNumber}</td>
                                </>
                              ) : shopActNumber ? (
                                <>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Shop Act License No:</td>
                                  <td colSpan={3} className="bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{shopActNumber}</td>
                                </>
                              ) : (
                                <>
                                  <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Udyam Registration No:</td>
                                  <td colSpan={3} className="bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{udyamNumber}</td>
                                </>
                              )}
                            </tr>
                          )}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SECTION 2: ADDRESS & PREMISES DETAILS */}
              <div>
                <div className="bg-[#0f172a] text-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-t">
                  SECTION 2: Address Details
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                    <tbody>
                      {dsaType === "INDIVIDUAL" ? (
                        <>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">
                              Residential Address:
                            </td>
                            <td colSpan={3} className="bg-white border border-slate-300 p-2.5 text-slate-900">
                              {address ? `${address}, ${city}, ${stateName} - ${pincode}` : `${city}, ${stateName} - ${pincode}`}
                            </td>
                          </tr>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">
                              Operating / Office Address:
                            </td>
                            <td colSpan={3} className="bg-white border border-slate-300 p-2.5 text-slate-900">
                              {isOfficeSameAsResidence
                                ? `${address ? `${address}, ` : ""}${city}, ${stateName} - ${pincode} (Same as Residential Address)`
                                : `${officeAddress ? `${officeAddress}, ` : ""}${officeCity}, ${officeStateName} - ${officePincode}`}
                            </td>
                          </tr>
                        </>
                      ) : (
                        <tr>
                          <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">
                            Office Address:
                          </td>
                          <td colSpan={3} className="bg-white border border-slate-300 p-2.5 text-slate-900">
                            {officeAddress ? `${officeAddress}, ${officeCity}, ${officeStateName} - ${officePincode}` : `${officeCity}, ${officeStateName} - ${officePincode}`}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">
                          Business Premises Ownership:
                        </td>
                        <td colSpan={3} className="bg-white border border-slate-300 p-2.5 font-semibold text-slate-900">
                          {businessPremisesOwnership === "Owned"
                            ? "Self Owned"
                            : businessPremisesOwnership === "Rented"
                            ? "Rented / Leased Premises"
                            : "Not Specified"}
                        </td>
                      </tr>
                      {mode === "branch" && visitReportRemarks && (
                        <tr>
                          <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">
                            Visit Report Remarks:
                          </td>
                          <td colSpan={3} className="bg-white border border-slate-300 p-2.5 text-slate-900">
                            {visitReportRemarks}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SECTION 3: BANK DETAILS */}
              <div>
                <div className="bg-[#0f172a] text-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-t">
                  SECTION 3: Bank Account Details
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                    <tbody>
                      <tr>
                        <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Bank Name:</td>
                        <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-bold text-slate-900">{bankName || "N/A"}</td>
                        <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Account Holder Name:</td>
                        <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-semibold text-slate-900">{accountName || "N/A"}</td>
                      </tr>
                      <tr>
                        <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Account Number:</td>
                        <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono font-bold text-slate-900">{accountNumber || "N/A"}</td>
                        <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Account Type:</td>
                        <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-semibold text-slate-900">{accountType || ""}</td>
                      </tr>
                      <tr>
                        <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">IFSC Code:</td>
                        <td colSpan={3} className="bg-white border border-slate-300 p-2.5 font-mono font-bold text-slate-900">{ifsc || "N/A"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                  <>
                    {/* Key Financial Highlights */}
                    <div className="mt-3">
                      <div className="bg-slate-700 text-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-t">
                        Key Financial Highlights of Applicant{dsaType === "ENTITY" ? " Entity" : ""}
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 font-bold">
                              <th className="border border-slate-300 p-2 text-left w-1/2">Particulars</th>
                              <th className="border border-slate-300 p-2 text-left w-1/2">Last F.Y. {lastFinancialYear ? `(${lastFinancialYear})` : ""}</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-slate-300 p-2 font-medium text-slate-700">Net Sales / Revenue</td>
                              <td className="border border-slate-300 p-2 font-mono font-bold text-slate-900">
                                {lastFyNetSales ? (!isNaN(Number(lastFyNetSales)) ? `₹ ${Number(lastFyNetSales).toLocaleString("en-IN")}` : `₹ ${lastFyNetSales}`) : "—"}
                              </td>
                            </tr>
                            <tr>
                              <td className="border border-slate-300 p-2 font-medium text-slate-700">Net Profit after Tax</td>
                              <td className="border border-slate-300 p-2 font-mono font-bold text-slate-900">
                                {lastFyNetProfitAfterTax ? (!isNaN(Number(lastFyNetProfitAfterTax)) ? `₹ ${Number(lastFyNetProfitAfterTax).toLocaleString("en-IN")}` : `₹ ${lastFyNetProfitAfterTax}`) : "—"}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Details of DSA Experience with other Banks / Institutions */}
                    <div className="mt-3">
                      <div className="bg-slate-700 text-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-t">
                        Details of DSA Experience with other Banks / Institutions
                      </div>
                      <div className="overflow-x-auto">
                        {otherBanksExperience.filter((b) => (b.bank_or_institution_name || "").trim().length > 0).length === 0 ? (
                          <div className="p-3 border border-slate-300 bg-white text-xs text-slate-500 italic">
                            No prior experience with other banks / institutions declared.
                          </div>
                        ) : (
                          <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 font-bold">
                                <th className="border border-slate-300 p-2 text-center w-10">#</th>
                                <th className="border border-slate-300 p-2 text-left w-[20%]">Bank / FI</th>
                                <th className="border border-slate-300 p-2 text-center w-16">Since</th>
                                <th className="border border-slate-300 p-2 text-left">Empanelled Products</th>
                                <th className="border border-slate-300 p-2 text-left">Products (Last 3 Yrs)</th>
                                <th className="border border-slate-300 p-2 text-right w-24">Avg Ticket</th>
                                <th className="border border-slate-300 p-2 text-right w-16">Comm. %</th>
                                <th className="border border-slate-300 p-2 text-center w-16">Disb/Mo</th>
                              </tr>
                            </thead>
                            <tbody>
                              {otherBanksExperience
                                .filter((b) => (b.bank_or_institution_name || "").trim().length > 0)
                                .map((b, idx) => (
                                  <tr key={idx} className="bg-white">
                                    <td className="border border-slate-300 p-2 text-center text-slate-500">{idx + 1}</td>
                                    <td className="border border-slate-300 p-2 font-bold text-slate-900">{b.bank_or_institution_name}</td>
                                    <td className="border border-slate-300 p-2 text-center font-mono">{b.empanelment_since_year || "—"}</td>
                                    <td className="border border-slate-300 p-2">{b.empanelled_loan_products || "—"}</td>
                                    <td className="border border-slate-300 p-2">{b.products_mobilized_last_3_years || "—"}</td>
                                    <td className="border border-slate-300 p-2 text-right font-mono">
                                      {b.avg_ticket_size_lakhs ? (!isNaN(Number(b.avg_ticket_size_lakhs)) ? `₹ ${Number(b.avg_ticket_size_lakhs).toLocaleString("en-IN")}` : `₹ ${b.avg_ticket_size_lakhs}`) : "—"}
                                    </td>
                                    <td className="border border-slate-300 p-2 text-right font-mono">
                                      {b.commission_rate_percent ? `${b.commission_rate_percent}%` : "—"}
                                    </td>
                                    <td className="border border-slate-300 p-2 text-center font-mono">{b.avg_disbursed_proposals_per_month || "—"}</td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>
                  </>
              </div>

              {/* SECTION 4: REFERENCES / STAKEHOLDERS */}
              <div>
                <div className="bg-[#0f172a] text-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-t">
                  SECTION 4: {dsaType === "ENTITY" ? "References & Key Entity Stakeholders" : "Independent References"}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold">
                        <th className="border border-slate-300 p-2 text-center w-12">Sr.</th>
                        <th className="border border-slate-300 p-2 text-left w-[20%]">Reference</th>
                        <th className="border border-slate-300 p-2 text-left">Full Name</th>
                        <th className="border border-slate-300 p-2 text-left w-[25%]">Mobile Number</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-white">
                        <td className="border border-slate-300 p-2 text-slate-500 font-medium text-center w-12">1</td>
                        <td className="border border-slate-300 p-2 font-semibold text-slate-800">Reference 1</td>
                        <td className="border border-slate-300 p-2 font-bold text-slate-900">{reference1Name || "N/A"}</td>
                        <td className="border border-slate-300 p-2 font-mono text-slate-800">{reference1Contact || "N/A"}</td>
                      </tr>
                      <tr className="bg-white">
                        <td className="border border-slate-300 p-2 text-slate-500 font-medium text-center w-12">2</td>
                        <td className="border border-slate-300 p-2 font-semibold text-slate-800">Reference 2</td>
                        <td className="border border-slate-300 p-2 font-bold text-slate-900">{reference2Name || "N/A"}</td>
                        <td className="border border-slate-300 p-2 font-mono text-slate-800">{reference2Contact || "N/A"}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                {dsaType === "ENTITY" && (
                  stakeholders.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 font-bold">
                            <th className="border border-slate-300 p-2 text-center w-10">Sr.</th>
                            <th className="border border-slate-300 p-2 text-left w-[16%]">Role / Designation</th>
                            <th className="border border-slate-300 p-2 text-left">Full Name</th>
                            <th className="border border-slate-300 p-2 text-left w-[10%]">Gender</th>
                            <th className="border border-slate-300 p-2 text-left w-[13%]">Mobile</th>
                            <th className="border border-slate-300 p-2 text-left w-[12%]">PAN</th>
                            <th className="border border-slate-300 p-2 text-left w-[13%]">Aadhaar</th>
                            <th className="border border-slate-300 p-2 text-left w-[18%]">Location</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stakeholders.map((s, idx) => (
                            <tr key={idx} className="bg-white">
                              <td className="border border-slate-300 p-2 font-bold text-slate-600 text-center w-10">{idx + 1}</td>
                              <td className="border border-slate-300 p-2 font-semibold text-slate-800">{s.stakeholder_type || "N/A"}</td>
                              <td className="border border-slate-300 p-2 font-bold text-slate-900">{s.name || "N/A"}</td>
                              <td className="border border-slate-300 p-2 text-slate-800">{s.gender || "—"}</td>
                              <td className="border border-slate-300 p-2 font-mono text-slate-800">{s.mobile_no || "N/A"}</td>
                              <td className="border border-slate-300 p-2 font-mono font-semibold text-slate-800">{s.pan || "N/A"}</td>
                              <td className="border border-slate-300 p-2 font-mono text-slate-800">{s.aadhaar ? maskAadhaar(s.aadhaar) : "N/A"}</td>
                              <td className="border border-slate-300 p-2 text-slate-700">
                                {[s.city, s.state, s.pinCode].filter(Boolean).join(", ") || "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-300 p-4 text-xs text-slate-500 italic">
                      No stakeholders added.
                    </div>
                  )
                )}
                {dsaType === "ENTITY" && (
                  <div className="mt-3 space-y-3">
                    <div>
                      <div className="bg-slate-700 text-white px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-t">
                        Details of Associate Concerns (if any)
                      </div>
                      {associateConcerns.filter(
                        (c) =>
                          c.associate_name.trim() ||
                          c.associate_address.trim() ||
                          c.associate_constitution.trim() ||
                          c.associate_nature_of_business.trim()
                      ).length === 0 ? (
                        <div className="p-3 border border-slate-300 bg-white text-xs text-slate-500 italic">
                          No associate concerns declared.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 font-bold">
                                <th className="border border-slate-300 p-2 text-center w-10">Sr.</th>
                                <th className="border border-slate-300 p-2 text-left">Name</th>
                                <th className="border border-slate-300 p-2 text-left">Address</th>
                                <th className="border border-slate-300 p-2 text-left w-[18%]">Constitution</th>
                                <th className="border border-slate-300 p-2 text-left">Nature of Business</th>
                              </tr>
                            </thead>
                            <tbody>
                              {associateConcerns
                                .filter(
                                  (c) =>
                                    c.associate_name.trim() ||
                                    c.associate_address.trim() ||
                                    c.associate_constitution.trim() ||
                                    c.associate_nature_of_business.trim()
                                )
                                .map((c, idx) => (
                                  <tr key={idx} className="bg-white">
                                    <td className="border border-slate-300 p-2 text-center text-slate-500">{idx + 1}</td>
                                    <td className="border border-slate-300 p-2 font-bold text-slate-900">{c.associate_name || "N/A"}</td>
                                    <td className="border border-slate-300 p-2 text-slate-800">{c.associate_address || "N/A"}</td>
                                    <td className="border border-slate-300 p-2 text-slate-800">{c.associate_constitution || "N/A"}</td>
                                    <td className="border border-slate-300 p-2 text-slate-800">{c.associate_nature_of_business || "N/A"}</td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                        <tbody>
                          <tr>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Establishment year:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 font-mono text-slate-900">{establishmentYear || "N/A"}</td>
                            <td className="w-[25%] bg-slate-50 border border-slate-300 p-2.5 font-bold text-slate-700">Key person details:</td>
                            <td className="w-[25%] bg-white border border-slate-300 p-2.5 text-slate-900">{keyPersonDetails || "N/A"}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 5: DOCUMENTS ATTACHED */}
              <div>
                <div className="bg-[#0f172a] text-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-t flex items-center justify-between">
                  <span>SECTION 5: Uploaded Documents Checklist</span>
                  <span className="text-[11px] font-normal normal-case opacity-90">
                    {Object.keys(uploadedDocs).filter((k) => k !== "education_certificate" || currentDocList.some((d) => d.type === "education_certificate")).length} Files Attached
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-300 text-xs table-fixed">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold">
                        <th className="border border-slate-300 p-2 text-center w-12">Sr.</th>
                        <th className="border border-slate-300 p-2 text-left">Document Name</th>
                        <th className="border border-slate-300 p-2 text-center w-28">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(uploadedDocs).filter(([key]) => key !== "education_certificate" || currentDocList.some((d) => d.type === "education_certificate")).length > 0 ? (
                        Object.entries(uploadedDocs)
                          .filter(([key]) => key !== "education_certificate" || currentDocList.some((d) => d.type === "education_certificate"))
                          .map(([key, item], idx) => (
                          <tr key={key} className="bg-white">
                            <td className="border border-slate-300 p-2 text-slate-500 font-medium text-center w-12">{idx + 1}</td>
                            <td className="border border-slate-300 p-2 font-bold text-slate-800">
                              {getDocDisplayLabel(key, currentDocList)}
                            </td>
                            <td className="border border-slate-300 p-2 text-center w-28">
                              <span className="inline-flex items-center text-emerald-700 font-bold text-[11px]">
                                <CheckCircle2 className="h-3.5 w-3.5 mr-0.5 text-emerald-600" /> Attached
                              </span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="border border-slate-300 p-3 text-center text-slate-400 italic">
                            No documents attached yet
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SECTION 6: DECLARATION & DPDP ACT CONSENT */}
              <div>
                <div className="bg-[#0f172a] text-white px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-t">
                  SECTION 6: Consent &amp; Declaration
                </div>
                <div className="border border-slate-300 border-t-0 p-4 space-y-3 bg-white">
                  <p className="text-xs text-slate-700 leading-relaxed text-justify">
                    I/We hereby declare that all information and documents furnished above are true, complete, and authentic.
                    I/We grant express consent to Cosmos Co-operative Bank Ltd. to verify details, conduct due diligence,
                    and process my personal and business data strictly for empanelment, origination, and regulatory compliance as formalized in the attached signed DSA consent document.
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">Signed Consent Form Status:</span>
                      {uploadedDocs["dsa_consent_dpdp"] ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Uploaded ({uploadedDocs["dsa_consent_dpdp"].name})
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                          Signed Form Pending Upload in Step 5
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Form Actions Footer */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={isSubmitting}
                className="gap-1.5 text-xs font-semibold"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Button>
            ) : <div />}

            {step < 6 ? (
              <Button
                type="button"
                onClick={handleNext}
                className="gap-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
              >
                Continue <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || !uploadedDocs["dsa_consent_dpdp"]}
                className="gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 shadow-md"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Application...
                  </>
                ) : (
                  "Submit DSA Application"
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
        </>
      )}

      <Modal
        open={deleteSelfDraftOpen}
        onClose={() => {
          if (!deletingSelfDraft) setDeleteSelfDraftOpen(false);
        }}
        title="Delete Self-Onboarding Draft"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Are you sure you want to permanently delete your saved self-onboarding draft
            {selfDraft?.applicant_name ? (
              <>
                {" "}for <span className="font-semibold text-slate-900">{selfDraft.applicant_name}</span>
              </>
            ) : null}
            ? This hard-delete cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={deletingSelfDraft}
              onClick={() => setDeleteSelfDraftOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={deletingSelfDraft}
              onClick={handleConfirmDeleteSelfDraft}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              {deletingSelfDraft ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete Permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
