import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ProductCommissionRange } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    currency: "INR",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(value);
}

type CommissionRangeDisplay = Pick<ProductCommissionRange, "commissionAmount" | "max" | "min" | "rate">;

function formatCommissionRateValue(rate: number) {
  return `${Number(rate.toFixed(2)).toString()}%`;
}

export function usesCommissionAmount(range: Pick<ProductCommissionRange, "max" | "min">) {
  return Number(range.max) > Number(range.min);
}

export function commissionDisplayLabel(range: Pick<ProductCommissionRange, "max" | "min">) {
  return usesCommissionAmount(range) ? "Commission Amount" : "Commission Rate";
}

export function formatCommissionDisplay(range: CommissionRangeDisplay) {
  if (usesCommissionAmount(range)) {
    const fallbackAmount = Math.round((Number(range.max) * Number(range.rate || 0)) / 100);
    const amount = Number(range.commissionAmount ?? fallbackAmount);
    return amount > 0 ? formatCurrency(amount) : "-";
  }

  return formatCommissionRateValue(Number(range.rate || 0));
}

export function formatDate(value?: string | number | null) {
  if (!value) return "N/A";
  if (typeof value === "string") {
    const trimmed = value.trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (isoMatch) {
      return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
    const ddmmyyyyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(trimmed);
    if (ddmmyyyyMatch) {
      return `${ddmmyyyyMatch[1].padStart(2, "0")}/${ddmmyyyyMatch[2].padStart(2, "0")}/${ddmmyyyyMatch[3]}`;
    }
  }
  const date = new Date(value);
  if (isNaN(date.getTime())) return "N/A";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

export function parseDobToIso(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{4}-\d{2}-\d{2}[ T]/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  if (/^\d{8}$/.test(trimmed)) {
    return `${trimmed.slice(0, 4)}-${trimmed.slice(4, 6)}-${trimmed.slice(6, 8)}`;
  }
  if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(trimmed)) {
    const parts = trimmed.split(/[\/\-]/);
    return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
  }
  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  return trimmed;
}

export function calculateAgeFromDob(dobString?: string | null): number | undefined {
  if (!dobString) return undefined;
  const iso = parseDobToIso(dobString);
  const parts = iso.split("-");
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d) && y > 1900) {
      const birthDate = new Date(y, m, d);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      return age >= 0 && age < 130 ? age : undefined;
    }
  }
  const parsed = new Date(dobString);
  if (!isNaN(parsed.getTime())) {
    const today = new Date();
    let age = today.getFullYear() - parsed.getFullYear();
    const monthDiff = today.getMonth() - parsed.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
      age--;
    }
    return age >= 0 && age < 130 ? age : undefined;
  }
  return undefined;
}


export function compactNumber(value: number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 1,
    notation: "compact",
  }).format(value);
}

export function percent(value: number) {
  return `${Math.round(value)}%`;
}
export function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

let lastDsaIdTimestamp = 0;

function padDatePart(value: number, length = 2) {
  return String(value).padStart(length, "0");
}

function formatDsaIdDate(date: Date) {
  return [
    padDatePart(date.getMonth() + 1),
    padDatePart(date.getDate()),
    date.getFullYear(),
  ].join("");
}

function formatDsaIdTime(date: Date) {
  return [
    padDatePart(date.getHours()),
    padDatePart(date.getMinutes()),
  ].join("");
}

export function formatDsaTimestampId(date: Date) {
  return `COSDSA${formatDsaIdDate(date)}${formatDsaIdTime(date)}`;
}

export function seededDsaId(index: number) {
  return formatDsaTimestampId(new Date(2026, 5, 3 - index, 9, 0, 0, index));
}

export function generateDsaId(existingIds: Iterable<string> = []) {
  const reservedIds = new Set(existingIds);
  let timestamp = Math.max(Date.now(), lastDsaIdTimestamp + 60_000);
  let id = "";

  do {
    const date = new Date(timestamp);
    id = formatDsaTimestampId(date);
    timestamp += 60_000;
  } while (reservedIds.has(id));

  lastDsaIdTimestamp = timestamp - 60_000;
  return id;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function titleCase(value: string) {
  return value
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function isCheckerLoggedIn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const rolesStr = localStorage.getItem("auth_roles");
    const roles: string[] = rolesStr ? JSON.parse(rolesStr) : [];
    const userStr = localStorage.getItem("auth_user");
    const user = userStr ? JSON.parse(userStr) : null;
    const sessionUserStr = localStorage.getItem("cosmos_dsa_user");
    const sessionUser = sessionUserStr ? JSON.parse(sessionUserStr) : null;

    const roleStr = String(user?.role || sessionUser?.role || "").toLowerCase();
    const email = String(user?.email || sessionUser?.email || "").toLowerCase();
    const ticket = String(user?.ticket_no || user?.emp_id || sessionUser?.ticket_no || "").toLowerCase();

    const isCheckerRole =
      roles.some((r) => {
        const lower = String(r).toLowerCase();
        return lower.includes("checker") || lower.includes("sub_region") || lower.includes("subregion");
      }) ||
      roleStr.includes("checker") ||
      roleStr.includes("sub-region") ||
      roleStr.includes("sub region") ||
      ticket.startsWith("chk") ||
      email.includes("checker");

    return isCheckerRole;
  } catch {
    return false;
  }
}

export function formatStatusLabel(status: string, isChecker?: boolean): string {
  if (!status) return "";
  const norm = status.trim().toLowerCase();
  if (
    norm === "awaiting_agreement_generate" ||
    norm === "awaiting agreement generate" ||
    norm === "awaiting_agreement_generation"
  ) {
    return "Awaiting Agreement Generation";
  }
  const checker = isChecker !== undefined ? isChecker : isCheckerLoggedIn();
  if (checker) {
    if (norm === "verified") {
      return "Checked";
    }
    return status.replace(/\bVerified\b/g, "Checked").replace(/\bverified\b/g, "checked");
  }
  return status;
}

export function getDsaDisplayStatus(dsa: any): string {
  if (!dsa) return "";
  const agreementStatus = String(dsa.agreement_status || "").toUpperCase();
  const operationalStatus = String(dsa.operational_status || "").toUpperCase();
  const onboardingStatus = String(
    dsa.onboarding_status || dsa.status || "",
  ).toUpperCase();

  // ONLY show ACTIVE status when agreement is verified by Checker AND operational_status is ACTIVE
  if (agreementStatus === "SIGNED_VERIFIED" && operationalStatus === "ACTIVE") {
    return "ACTIVE";
  }

  // Right after L7 approval or when onboarding is approved:
  if (
    onboardingStatus === "APPROVED" ||
    onboardingStatus === "AGREEMENT_COMPLETED" ||
    onboardingStatus === "AWAITING_AGREEMENT_GENERATE" ||
    agreementStatus === "AWAITING_AGREEMENT_GENERATE"
  ) {
    if (agreementStatus === "SIGNED_VERIFIED" && operationalStatus === "ACTIVE") {
      return "ACTIVE";
    }
    if (agreementStatus === "SIGNED_UPLOADED") {
      return "Awaiting Agreement Verification";
    }
    if (
      agreementStatus === "GENERATED" ||
      agreementStatus === "SENT" ||
      agreementStatus === "SIGNED_UPLOAD_PENDING"
    ) {
      return "Agreement Generated";
    }
    return "awaiting_agreement_generate";
  }

  if (onboardingStatus === "AWAITING_AGREEMENT_GENERATE") {
    return "awaiting_agreement_generate";
  }

  return onboardingStatus || "PENDING";
}

export const LEAD_CONSTITUTIONS: Array<{ key: string; label: string }> = [
  { key: "Individual", label: "Individual" },
  { key: "Proprietory", label: "Proprietory" },
  { key: "Partnership", label: "Partnership" },
  { key: "LLP", label: "Limited Liability Partnership (LLP)" },
  { key: "Pvt. Ltd.", label: "Pvt. Ltd. Company" },
  { key: "Public Ltd.", label: "Public Ltd. Company" },
  { key: "Trust", label: "Charitable Trust" },
  { key: "Co-op.Society", label: "Co-op. Society" },
];

export const NON_INDIVIDUAL_CONSTITUTIONS = LEAD_CONSTITUTIONS.filter((c) => c.key !== "Individual");

export function isIndividualConstitution(constitution?: string | null): boolean {
  if (!constitution) return true;
  return ["Individual", "Retired", "housewife", "Housewife", "other", "Other"].includes(constitution);
}

export function buildStateDropdownOptions(
  states: Array<{ state_code?: string; state_name?: string }>,
  branches: Array<{ state?: string }>,
  currentState?: string | null
): string[] {
  const byLower = new Map<string, string>();
  const add = (val?: string | null) => {
    const trimmed = String(val || "").trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!byLower.has(key)) byLower.set(key, trimmed);
  };
  states.forEach((s) => add(s.state_name));
  branches.forEach((b) => add(b.state));
  add(currentState);
  return Array.from(byLower.values()).sort((a, b) => a.localeCompare(b));
}

export function buildCityDropdownOptions(
  selectedState: string | undefined | null,
  states: Array<{ state_code?: string; state_name?: string }>,
  districts: Array<{ district_name?: string; state_code?: string }>,
  branches: Array<{ city?: string; state?: string; district_code?: string }>,
  currentCity?: string | null
): string[] {
  const normState = String(selectedState || "").trim().toLowerCase();
  const matchedState = states.find(
    (s) => String(s.state_name || "").trim().toLowerCase() === normState
  );
  const stateCodeLower = String(matchedState?.state_code || "").trim().toLowerCase();

  const byLower = new Map<string, string>();
  const add = (val?: string | null) => {
    const trimmed = String(val || "").trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!byLower.has(key)) byLower.set(key, trimmed);
  };

  districts
    .filter((d) => !stateCodeLower || String(d.state_code || "").trim().toLowerCase() === stateCodeLower)
    .forEach((d) => add(d.district_name));

  branches
    .filter((b) => !normState || String(b.state || "").trim().toLowerCase() === normState)
    .forEach((b) => add(b.city));

  add(currentCity);
  return Array.from(byLower.values()).sort((a, b) => a.localeCompare(b));
}

export function resolveLocationFromBranch(
  branch: { city?: string; state?: string } | undefined,
  states: Array<{ state_code?: string; state_name?: string }>,
  districts: Array<{ district_name?: string; state_code?: string }>,
  fallback: { city?: string; state?: string } = {}
): { city: string; state: string } {
  const rawState = String(branch?.state || fallback.state || "").trim();
  const matchedState = states.find(
    (s) => String(s.state_name || "").trim().toLowerCase() === rawState.toLowerCase()
  );
  const state = matchedState?.state_name || rawState;
  const stateCodeLower = String(matchedState?.state_code || "").trim().toLowerCase();

  const rawCity = String(branch?.city || fallback.city || "").trim();
  const matchedDistrict = districts.find(
    (d) =>
      (!stateCodeLower || String(d.state_code || "").trim().toLowerCase() === stateCodeLower) &&
      String(d.district_name || "").trim().toLowerCase() === rawCity.toLowerCase()
  );
  const city = matchedDistrict?.district_name || rawCity;
  return { city, state };
}

const BELOW_GRADUATE_PHRASES = [
  "below graduate",
  "undergraduate",
  "under graduate",
  "10th",
  "12th",
  "high school",
  "secondary",
  "senior secondary",
  "matriculation",
  "intermediate",
  "unqualified",
  "illiterate",
  "other",
];

const BELOW_GRADUATE_SHORT_WORDS = ["hsc", "ssc", "none"];

const GRADUATE_PHRASES = [
  "post graduate",
  "postgraduate",
  "professional degree",
  "diploma, iti",
  "diploma",
  "doctorate",
  "above graduate",
  "higher education",
  "chartered accountant",
  "graduate",
  "master",
  "bachelor",
  "degree",
  "b.tech",
  "btech",
  "m.tech",
  "mtech",
  "b.sc",
  "m.sc",
  "b.com",
  "m.com",
];

const GRADUATE_SHORT_WORDS = [
  "iti", "phd", "b.e", "mba", "bsc", "msc", "bcom", "mcom", "bba", "bca", "mca", "llb", "llm", "mbbs", "icwa", "ca", "cs", "cfa", "cwa", "md", "ms",
];

function containsWholeToken(text: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(text);
}

/**
 * Returns true when an education qualification requires mandatory Graduation / PG certificate upload.
 */
export function isQualificationRequiringCertificate(qualification?: string | null): boolean {
  const raw = String(qualification ?? "").trim();
  if (!raw) return false;

  const normalized = raw.replace(/_/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

  if (
    BELOW_GRADUATE_PHRASES.some((p) => normalized.includes(p)) ||
    BELOW_GRADUATE_SHORT_WORDS.some((w) => containsWholeToken(normalized, w))
  ) {
    return false;
  }

  if (
    GRADUATE_PHRASES.some((p) => normalized.includes(p)) ||
    GRADUATE_SHORT_WORDS.some((w) => containsWholeToken(normalized, w))
  ) {
    return true;
  }

  return false;
}

/**
 * Determines if Educational Qualification Certificate is mandatory for a DSA record.
 */
export function isEducationCertificateRequiredForDsa(dsa: any): boolean {
  if (!dsa) return false;
  if (isQualificationRequiringCertificate(dsa.education_qualification)) {
    return true;
  }
  const typeUpper = String(dsa.dsa_type || "").toUpperCase();
  if (typeUpper === "ENTITY" && Array.isArray(dsa.stakeholders)) {
    return dsa.stakeholders.some((s: any) =>
      isQualificationRequiringCertificate(s?.qualification)
    );
  }
  return false;
}

export function formatQualificationCertificateSuffix(qualification?: string | null): string | null {
  const raw = String(qualification ?? "").trim();
  if (!raw || !isQualificationRequiringCertificate(raw)) return null;

  const key = raw.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (key === "graduate") return "Graduation";
  if (key === "post graduate" || key === "postgraduate") return "Post Graduate";
  if (key === "professional degree") return "Professional Degree";
  if (key === "diploma, iti" || key === "diploma iti") return "Diploma, ITI";
  return raw;
}

export function getEducationCertificateLabelForDsa(dsaOrQualification: any): string {
  if (typeof dsaOrQualification === "string" || dsaOrQualification === null || dsaOrQualification === undefined) {
    const suffix = formatQualificationCertificateSuffix(dsaOrQualification);
    return suffix ? `Educational Qualification Certificate (${suffix})` : "Educational Qualification Certificate";
  }

  const labels: string[] = [];
  const mainSuffix = formatQualificationCertificateSuffix(dsaOrQualification.education_qualification);
  if (mainSuffix) labels.push(mainSuffix);

  if (Array.isArray(dsaOrQualification.stakeholders)) {
    for (const s of dsaOrQualification.stakeholders) {
      const stkSuffix = formatQualificationCertificateSuffix(s?.qualification);
      if (stkSuffix) labels.push(stkSuffix);
    }
  }

  const unique = Array.from(new Set(labels));
  if (unique.length === 0) return "Educational Qualification Certificate";
  return `Educational Qualification Certificate (${unique.join(", ")})`;
}
