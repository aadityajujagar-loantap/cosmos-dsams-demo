"use client";

import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  Plus,
  Search,
  Copy,
  Check,
  Send,
  HelpCircle,
  FileCheck,
  XCircle,
  Banknote,
  Share2,
  Filter,
  Eye,
  RefreshCw,
  Building2,
  User,
  Layers,
  FileText,
  Edit3,
  ChevronDown,
  X,
  AlertTriangle,
  MoreHorizontal,
  Download,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Clock,
  ArrowUpDown,
  ExternalLink,
  Link2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronRight,
  ChevronLeft,
  CreditCard,
  Smartphone,
  ShieldCheck,
  Briefcase,
} from "lucide-react";
import {
  fetchLeads,
  fetchLeadById,
  createLead,
  updateLead,
  generateShareableToken,
  fetchMakerQueue,
  fetchCheckerQueue,
  forwardToChecker,
  raiseLeadQuery,
  respondLeadQuery,
  checkLeadCbsStatus,
  confirmLeadCbsStatus,
  rejectLead,
  cancelLead,
  fetchLeadReports,
  sendLeadOtp,
  verifyLeadOtp,
  LeadData,
  LeadFacility,
  LeadCbsStatusCheck,
} from "@/apis/lead";
import { adminApi, fetchLoanProducts, fetchLoanTypesByProduct, getMasterValues, verifyPanAdvance, fetchBranchesDropdown, fetchDsasDropdown } from "@/apis/admin";
import { PageHeader } from "@/components/module";
import { Button, Card, CardContent, CardHeader, Modal, StatusBadge, Tabs, Input, Select, Label, DatePicker, Textarea } from "@/components/ui/primitives";
import { useMockStore } from "@/lib/store";
import { useToast } from "@/components/ui/toast";
import {
  formatCurrency,
  formatDate,
  parseDobToIso,
  calculateAgeFromDob,
  cn,
  formatStatusLabel,
  LEAD_CONSTITUTIONS,
  isIndividualConstitution,
  buildStateDropdownOptions,
  buildCityDropdownOptions,
  resolveLocationFromBranch,
} from "@/lib/utils";
import { getLoanPurposeOptionsFromApi } from "@/lib/loan-purpose";

const INITIAL_CREATE_FORM: Partial<LeadData> = {
  DSACode: "",
  dsa_code: "",
  constitution: "Individual",
  pincode: "",
  city: "",
  state: "",
  Branch_id: "",
  title: "",
  first_name: "",
  middle_name: "",
  last_name: "",
  gender: "",
  dob: "",
  age: undefined,
  address: "",
  mobile: "",
  email: "",
  employment_type: "",
  occupation_type: "",
  employer_business_name: "",
  avg_gross_monthly_income: undefined,
  avg_net_monthly_income: undefined,
  existing_monthly_repayment_obligation: undefined,
  entity_name: "",
  doi: "",
  business_address: "",
  proprietor_partner_director_name: "",
  avg_annual_gross_income: undefined,
  avg_annual_net_income: undefined,
  annual_gross_turnover_last_fy: undefined,
  pan_no: "",
  loan_product_id: undefined,
  loan_type_id: undefined,
  loan_purpose: "",
  loan_amount_required: 0,
  loan_period_months: 0,
};

function SearchableDsaSelect({
  dsaList,
  selectedCode,
  onSelect,
  onOpenChange,
}: {
  dsaList: any[];
  selectedCode: string;
  onSelect: (code: string) => void;
  onOpenChange?: (isOpen: boolean) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const selectedDsa = dsaList.find((d) => d.dsa_code === selectedCode);

  const filteredList = dsaList.filter((dsa) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      (dsa.dsa_code || "").toLowerCase().includes(q) ||
      (dsa.name || "").toLowerCase().includes(q) ||
      (dsa.label || "").toLowerCase().includes(q) ||
      (dsa.mobile || "").toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        onOpenChange?.(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onOpenChange]);

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          onOpenChange?.(next);
        }}
        className={`w-full h-10 border rounded-lg px-3.5 text-sm font-medium cursor-pointer transition-all flex items-center justify-between bg-white shadow-2xs ${
          isOpen
            ? "border-blue-500 ring-2 ring-blue-500/20 shadow-xs"
            : selectedCode
            ? "border-blue-400 text-slate-900 bg-blue-50/20 font-bold"
            : "border-slate-200 text-slate-500 hover:border-slate-300"
        }`}
      >
        <span className="truncate">
          {selectedDsa
            ? selectedDsa.label || `${selectedDsa.name} (${selectedDsa.dsa_code})`
            : "-- Search / Select DSA Partner --"}
        </span>
        <div className="flex items-center gap-1.5 ml-2 shrink-0">
          {selectedCode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect("");
              }}
              className="p-0.5 text-slate-400 hover:text-red-500 rounded-md hover:bg-slate-100 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180 text-blue-600" : ""}`} />
        </div>
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-2.5 space-y-2 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-blue-500" />
            <input
              type="text"
              autoFocus
              placeholder="Search by DSA Code, Name, or Mobile..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="max-h-52 overflow-y-auto space-y-1 divide-y divide-slate-100/60 pr-1">
            {filteredList.length === 0 ? (
              <div className="p-3 text-center text-slate-400 text-[11px] font-medium">
                No matching DSA partner found
              </div>
            ) : (
              filteredList.map((dsa) => {
                const isSelected = dsa.dsa_code === selectedCode;
                return (
                  <div
                    key={dsa.id || dsa.dsa_code}
                    onClick={() => {
                      onSelect(dsa.dsa_code);
                      setIsOpen(false);
                      setSearchQuery("");
                      onOpenChange?.(false);
                    }}
                    className={`p-2 rounded-xl cursor-pointer flex items-center justify-between text-xs transition-colors ${
                      isSelected
                        ? "bg-blue-50 text-blue-900 font-bold border border-blue-200/80"
                        : "hover:bg-slate-50 text-slate-800 font-medium"
                    }`}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold text-slate-900">{dsa.name}</span>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                        <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold">{dsa.dsa_code}</span>
                        {dsa.mobile && <span>📱 {dsa.mobile}</span>}
                      </div>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-blue-600 shrink-0 ml-2" />}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LeadDetailItem({
  label,
  value,
  className,
  subvalue,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
  subvalue?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg bg-slate-50/70 border border-slate-200/70 px-3.5 py-2.5 transition-colors hover:bg-slate-50/90",
        className
      )}
    >
      <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
        {label}
      </p>
      <div className="mt-1 text-xs sm:text-sm font-semibold text-slate-900 break-words leading-relaxed">
        {value || "—"}
      </div>
      {subvalue && <div className="mt-1">{subvalue}</div>}
    </div>
  );
}

function LeadSectionBlock({
  icon: Icon,
  iconColor = "text-blue-600",
  iconBg = "bg-blue-50 border-blue-200/80",
  title,
  action,
  children,
  className,
  collapsible = false,
  defaultOpen = true,
}: {
  icon?: any;
  iconColor?: string;
  iconBg?: string;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={cn("rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3.5", className)}>
      <div
        className={cn(
          "flex items-center justify-between",
          isOpen ? "pb-3 border-b border-slate-100" : "",
          collapsible && "cursor-pointer select-none hover:opacity-90"
        )}
        onClick={collapsible ? () => setIsOpen(!isOpen) : undefined}
      >
        <div className="flex items-center gap-2.5">
          {Icon && (
            <div className={cn("p-1.5 rounded-lg border flex items-center justify-center shrink-0", iconBg, iconColor)}>
              <Icon className="h-4 w-4" />
            </div>
          )}
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            {title}
          </h4>
        </div>
        <div className="flex items-center gap-2" onClick={(e) => collapsible && e.stopPropagation()}>
          {action}
          {collapsible && (
            <button
              type="button"
              className="p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition flex items-center gap-1 text-[11px] font-medium"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(!isOpen);
              }}
              aria-label={isOpen ? "Collapse section" : "Expand section"}
            >
              <span className="text-slate-400 text-[10px] uppercase font-bold">{isOpen ? "Collapse" : "Expand"}</span>
              <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", !isOpen && "-rotate-90")} />
            </button>
          )}
        </div>
      </div>
      {(!collapsible || isOpen) && children}
    </div>
  );
}

function CollapsibleQueryList({
  queries,
  responseText,
  setResponseText,
  setActiveQueryId,
  handleRespondQuerySubmit,
}: {
  queries: any[];
  responseText: string;
  setResponseText: (val: string) => void;
  setActiveQueryId: (id: any) => void;
  handleRespondQuerySubmit: (e: React.FormEvent) => void;
}) {
  const [showAll, setShowAll] = useState(false);

  const sortedQueries = useMemo(() => {
    return [...queries].sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : Number(a.id || 0);
      const timeB = b.created_at ? new Date(b.created_at).getTime() : Number(b.id || 0);
      return timeB - timeA;
    });
  }, [queries]);

  if (sortedQueries.length === 0) {
    return <p className="text-xs text-slate-400 italic py-1">No queries raised on this lead.</p>;
  }

  // Show only latest row when collapsed; all rows when expanded
  const displayedQueries = showAll ? sortedQueries : [sortedQueries[0]];
  const olderCount = sortedQueries.length - 1;

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
            <tr>
              <th className="p-2.5">Date & Time</th>
              <th className="p-2.5">Type</th>
              <th className="p-2.5">Query</th>
              <th className="p-2.5">Response</th>
              <th className="p-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {displayedQueries.map((q, idx) => (
              <tr key={q.id || idx} className={cn("hover:bg-slate-50/50", idx === 0 && !showAll && "bg-amber-50/20")}>
                <td className="p-2.5 font-mono text-slate-600 text-[11px] whitespace-nowrap align-top">
                  {q.created_at ? new Date(q.created_at).toLocaleString() : "—"}
                  {idx === 0 && (
                    <span className="ml-1.5 text-[9px] font-bold text-amber-700 bg-amber-100/80 px-1 py-0.5 rounded uppercase">
                      Latest
                    </span>
                  )}
                </td>
                <td className="p-2.5 font-bold uppercase text-amber-700 text-[11px] align-top whitespace-nowrap">
                  {q.query_type}
                </td>
                <td className="p-2.5 text-slate-800 align-top max-w-xs break-words">
                  {q.query_text}
                </td>
                <td className="p-2.5 align-top max-w-sm">
                  {q.response_text ? (
                    <div className="text-xs text-emerald-800 bg-emerald-50/90 p-2 rounded border border-emerald-200">
                      {q.response_text}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="Type response..."
                        className="flex-1 min-w-[140px] border border-slate-200 rounded px-2 py-1 text-xs bg-white focus:outline-blue-500"
                        onChange={(e) => setResponseText(e.target.value)}
                      />
                      <Button
                        size="sm"
                        className="h-7 text-xs px-2.5"
                        onClick={(e) => {
                          setActiveQueryId(q.id);
                          handleRespondQuerySubmit(e);
                        }}
                      >
                        Respond
                      </Button>
                    </div>
                  )}
                </td>
                <td className="p-2.5 align-top whitespace-nowrap">
                  <StatusBadge status={q.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {olderCount > 0 && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowAll(!showAll)}
            className="h-7 text-[11px] text-blue-600 hover:text-blue-800 hover:bg-blue-50 font-semibold gap-1.5 cursor-pointer"
          >
            <span>{showAll ? "Collapse older queries" : `Show ${olderCount} older ${olderCount === 1 ? "query" : "queries"}`}</span>
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", showAll && "rotate-180")} />
          </Button>
        </div>
      )}
    </div>
  );
}

function CollapsibleAuditTrail({ histories }: { histories: any[] }) {
  const [showAll, setShowAll] = useState(false);

  const sortedHistories = useMemo(() => {
    return [...histories].sort((a, b) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : Number(a.id || 0);
      const timeB = b.created_at ? new Date(b.created_at).getTime() : Number(b.id || 0);
      return timeB - timeA;
    });
  }, [histories]);

  if (sortedHistories.length === 0) {
    return <p className="text-xs text-slate-400 italic py-1">No status history recorded yet.</p>;
  }

  // Show only latest row when collapsed; all rows when expanded
  const displayedHistories = showAll ? sortedHistories : [sortedHistories[0]];
  const olderCount = sortedHistories.length - 1;

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-slate-200 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
            <tr>
              <th className="p-2.5">Date & Time</th>
              <th className="p-2.5">Old Status</th>
              <th className="p-2.5">New Status</th>
              <th className="p-2.5">Role</th>
              <th className="p-2.5">Remarks / Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {displayedHistories.map((sh, idx) => (
              <tr key={idx} className={cn("hover:bg-slate-50/50", idx === 0 && !showAll && "bg-blue-50/20")}>
                <td className="p-2.5 font-mono text-slate-600 text-[11px]">
                  {sh.created_at ? new Date(sh.created_at).toLocaleString() : "—"}
                  {idx === 0 && (
                    <span className="ml-1.5 text-[9px] font-bold text-blue-700 bg-blue-100/80 px-1 py-0.5 rounded uppercase">
                      Latest
                    </span>
                  )}
                </td>
                <td className="p-2.5"><StatusBadge status={sh.old_status || "INITIAL"} /></td>
                <td className="p-2.5"><StatusBadge status={sh.new_status} /></td>
                <td className="p-2.5 font-bold uppercase text-purple-700 text-[11px]">{sh.action_by_type || "SYSTEM"}</td>
                <td className="p-2.5 text-slate-700">{sh.remarks || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {olderCount > 0 && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowAll(!showAll)}
            className="h-7 text-[11px] text-blue-600 hover:text-blue-800 hover:bg-blue-50 font-semibold gap-1.5 cursor-pointer"
          >
            <span>{showAll ? "Collapse older history" : `Show ${olderCount} older history ${olderCount === 1 ? "entry" : "entries"}`}</span>
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", showAll && "rotate-180")} />
          </Button>
        </div>
      )}
    </div>
  );
}

export function LeadManagementScreen() {
  const { currentUser } = useMockStore();
  const { toast } = useToast();

  const userRole = (currentUser?.role || (currentUser as any)?.role_name || "").toLowerCase();
  const rawRoles: string[] = Array.isArray((currentUser as any)?.roles)
    ? (currentUser as any).roles.map((r: any) => String(typeof r === "string" ? r : r.name || r.slug || "").toLowerCase())
    : [];

  const isDsa =
    Boolean((currentUser as any)?.dsa_code || (currentUser as any)?.dsa || (currentUser as any)?.role_in_dsa) ||
    userRole === "dsa" ||
    userRole === "dsa partner" ||
    userRole === "dsa agent" ||
    (userRole.includes("dsa") && !userRole.includes("maker") && !userRole.includes("checker") && !userRole.includes("admin")) ||
    rawRoles.some((r) => r === "dsa" || (r.includes("dsa") && !r.includes("maker") && !r.includes("checker")));

  const isBankMaker =
    userRole.includes("maker") ||
    userRole.includes("branch user") ||
    rawRoles.some((r) => r.includes("maker") || r.includes("branch user"));

  const isBankChecker =
    userRole.includes("checker") ||
    rawRoles.some((r) => r.includes("checker"));

  const isBankUser = !isDsa && (isBankMaker || isBankChecker || Boolean((currentUser as any)?.branch_code));
  const queueLabel = isBankChecker ? "Checker Queue" : "Maker Queue";
  const queueTabKey = isBankChecker ? "checker-queue" : "maker-queue";

  const [activeTab, setActiveTab] = useState(() => (isBankUser ? queueTabKey : "all-leads"));
  const tabInitializedRef = useRef(false);

  useEffect(() => {
    if (!tabInitializedRef.current && isBankUser) {
      tabInitializedRef.current = true;
      setActiveTab(queueTabKey);
    }
  }, [isBankUser, queueTabKey]);
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<LeadData[]>([]);
  const [queueItems, setQueueItems] = useState<LeadData[]>([]);
  const [reports, setReports] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [applicationNoFilter, setApplicationNoFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fromDateFilter, setFromDateFilter] = useState("");
  const [toDateFilter, setToDateFilter] = useState("");

  // Pagination state (default 10)
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalLeadsCount, setTotalLeadsCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Helper to normalize status string
  const getNormalizedStatus = (rawStatus?: string): string => {
    if (!rawStatus) return "NEW";
    const s = rawStatus.toUpperCase().trim();
    if (s.includes("NEW")) return "NEW";
    if (s.includes("PROCESS")) return "IN_PROCESS";
    if (s.includes("QUERY")) return "QUERY";
    if (s.includes("SANCTION")) return "SANCTIONED";
    if (s.includes("READY")) return "READY_TO_DISBURSE";
    if (s.includes("DISBURSE")) return "DISBURSED";
    if (s.includes("MANUAL")) return "MANUAL_REVIEW";
    if (s.includes("REJECT")) return "REJECTED";
    if (s.includes("CANCEL")) return "CANCELLED";
    return s;
  };

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isShareDropdownOpen, setIsShareDropdownOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isQueryModalOpen, setIsQueryModalOpen] = useState(false);
  const [isCbsCheckModalOpen, setIsCbsCheckModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  // Selected lead for detail/action
  const [selectedLead, setSelectedLead] = useState<LeadData | null>(null);
  const [editForm, setEditForm] = useState<Partial<LeadData>>({});
  const [cancellationReason, setCancellationReason] = useState("");

  // Confirmation Modal state for branch user status actions
  const [confirmActionModal, setConfirmActionModal] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: "blue" | "emerald" | "red" | "amber";
    onConfirm: () => void;
  } | null>(null);

  const confirmAction = (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmLabel = "Yes, Proceed",
    variant: "blue" | "emerald" | "red" | "amber" = "blue"
  ) => {
    setConfirmActionModal({
      open: true,
      title,
      message,
      confirmLabel,
      variant,
      onConfirm,
    });
  };

  const [showRawJson, setShowRawJson] = useState(false);

  // Form states
  const [shareableUrl, setShareableUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedShareDsaCode, setSelectedShareDsaCode] = useState<string>("");
  const [selectedShareProductId, setSelectedShareProductId] = useState<number | undefined>(undefined);
  const [generatingLink, setGeneratingLink] = useState(false);

  // Master Data
  const [products, setProducts] = useState<any[]>([]);
  const [loanTypes, setLoanTypes] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [states, setStates] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [titles, setTitles] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [employmentTypes, setEmploymentTypes] = useState<any[]>([]);
  const [occupationTypes, setOccupationTypes] = useState<any[]>([]);
  const [activeOccupationTypes, setActiveOccupationTypes] = useState<any[]>([]);
  const [deviationTypes, setDeviationTypes] = useState<any[]>([]);
  const [loanPurposes, setLoanPurposes] = useState<any[]>([]);
  const [dsaList, setDsaList] = useState<any[]>([]);
  const [constitutions, setConstitutions] = useState<any[]>([]);

  // PAN Verification State
  const [verifyingPan, setVerifyingPan] = useState(false);
  const [panVerified, setPanVerified] = useState(false);
  const [panMessage, setPanMessage] = useState<string | null>(null);
  const [panMeta, setPanMeta] = useState<{
    panStatus?: string;
    nameMatch?: string;
    dobMatch?: string;
    seedingStatus?: string;
  } | null>(null);

  // Mobile OTP State
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpReferenceId, setOtpReferenceId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpMessage, setOtpMessage] = useState<string | null>(null);

  // Create Form State
  const [createForm, setCreateForm] = useState<Partial<LeadData>>(INITIAL_CREATE_FORM);

  // Action Form States
  const [queryText, setQueryText] = useState("");
  const [queryType, setQueryType] = useState("clarification");
  const [responseText, setResponseText] = useState("");
  const [activeQueryId, setActiveQueryId] = useState<number | null>(null);

  const [rejectionReason, setRejectionReason] = useState("");

  // CBS Status Check + Deviation confirmation state (Checker only)
  const [cbsLoanAccountNo, setCbsLoanAccountNo] = useState("");
  const [cbsLoanAccountError, setCbsLoanAccountError] = useState<string | null>(null);
  const [cbsExecutionDate, setCbsExecutionDate] = useState(new Date().toISOString().split("T")[0]);
  const [checkingCbs, setCheckingCbs] = useState(false);
  const [loadingCbsModalData, setLoadingCbsModalData] = useState(false);
  const [confirmingCbs, setConfirmingCbs] = useState(false);
  const [activeCbsCheck, setActiveCbsCheck] = useState<LeadCbsStatusCheck | null>(null);
  const [cbsConfirmRemarks, setCbsConfirmRemarks] = useState("");
  const [showAllCbsHistory, setShowAllCbsHistory] = useState(false);
  const [hasDeviation, setHasDeviation] = useState<string>("No");
  const [deviationType, setDeviationType] = useState<string>("");
  const [deviationOptions, setDeviationOptions] = useState<any[]>([]);
  const [loadingDeviationOptions, setLoadingDeviationOptions] = useState(false);
  const [selectedDeviations, setSelectedDeviations] = useState<string[]>([]);
  const [deviationSearch, setDeviationSearch] = useState("");

  // Separate static master data loading (fetches ONCE)
  const [masterLoaded, setMasterLoaded] = useState(false);
  const [masterLoading, setMasterLoading] = useState(false);

  const loadStaticMasterData = async () => {
    if (masterLoaded || masterLoading) return;
    try {
      setMasterLoading(true);
      const [prodRes, branchRes, stateRes, distRes, titleRes, genderRes, empRes, occRes, devRes, purpRes, dsaRes, constRes] = await Promise.all([
        fetchLoanProducts(),
        fetchBranchesDropdown(),
        adminApi.getStatesDropdown().catch(() => ({ data: [] })),
        adminApi.getDistrictsDropdown("").catch(() => ({ data: [] })),
        getMasterValues({ group: "title" }),
        getMasterValues({ group: "gender" }),
        getMasterValues({ group: "employment_type" }),
        getMasterValues({ group: "occupation_type" }),
        getMasterValues({ group: "deviation_type" }),
        getMasterValues({ group: "loan_purpose" }),
        fetchDsasDropdown(),
        getMasterValues({ group: "constitution" }),
      ]);

      const prods = prodRes?.data?.data || prodRes?.data || prodRes || [];
      setProducts(Array.isArray(prods) ? prods : []);

      const branchItems = branchRes?.data || branchRes || [];
      setBranches(Array.isArray(branchItems) ? branchItems : []);

      const stateItems = stateRes?.data || stateRes || [];
      setStates(Array.isArray(stateItems) ? stateItems : []);

      const distItems = distRes?.data || distRes || [];
      setDistricts(Array.isArray(distItems) ? distItems : []);

      setTitles(Array.isArray(titleRes?.data || titleRes) ? (titleRes?.data || titleRes) : []);
      setGenders(Array.isArray(genderRes?.data || genderRes) ? (genderRes?.data || genderRes) : []);
      setEmploymentTypes(Array.isArray(empRes?.data || empRes) ? (empRes?.data || empRes) : []);
      setOccupationTypes(Array.isArray(occRes?.data || occRes) ? (occRes?.data || occRes) : []);
      setDeviationTypes(Array.isArray(devRes?.data || devRes) ? (devRes?.data || devRes) : []);
      setLoanPurposes(Array.isArray(purpRes?.data || purpRes) ? (purpRes?.data || purpRes) : []);

      const dsaItems = dsaRes?.data || dsaRes || [];
      setDsaList(Array.isArray(dsaItems) ? dsaItems : []);

      const constItems = constRes?.data || constRes || [];
      setConstitutions(Array.isArray(constItems) ? constItems : []);

      setMasterLoaded(true);
    } catch (err) {
      console.error("Failed to load static master data:", err);
    } finally {
      setMasterLoading(false);
    }
  };

  // Fast Lead Data Loader (fetches ONLY active view data on pagination, filters & tab changes)
  const loadLeadDataOnly = async (page = currentPage, limit = perPage) => {
    try {
      setLoading(true);
      const queryParams: Record<string, any> = {
        page: page,
        per_page: limit,
      };

      if (search.trim()) queryParams.search = search.trim();
      if (applicationNoFilter.trim()) queryParams.application_no = applicationNoFilter.trim();
      if (statusFilter && statusFilter !== "ALL") queryParams.status = statusFilter;
      if (fromDateFilter) queryParams.from_date = fromDateFilter;
      if (toDateFilter) queryParams.to_date = toDateFilter;

      if (activeTab !== "all-leads" && isBankUser) {
        const queueRes = isBankChecker
          ? await fetchCheckerQueue(queryParams)
          : await fetchMakerQueue(queryParams);
        const qItems = queueRes?.data?.items || [];
        setQueueItems(qItems);
        if (queueRes?.data?.pagination) {
          setTotalLeadsCount(queueRes.data.pagination.total || qItems.length);
          setTotalPages(queueRes.data.pagination.total_pages || 1);
        } else {
          setTotalLeadsCount(qItems.length);
          setTotalPages(1);
        }
      } else {
        const leadsRes = await fetchLeads(queryParams);
        const items = leadsRes?.data?.items || [];
        setLeads(items);

        if (leadsRes?.data?.pagination) {
          setTotalLeadsCount(leadsRes.data.pagination.total || items.length);
          setTotalPages(leadsRes.data.pagination.total_pages || 1);
        } else {
          setTotalLeadsCount(items.length);
          setTotalPages(1);
        }

        if (isBankUser) {
          try {
            const queueRes = isBankChecker ? await fetchCheckerQueue() : await fetchMakerQueue();
            setQueueItems(queueRes?.data?.items || []);
          } catch {}
        }
      }
    } catch (err: any) {
      console.error("Failed to fetch lead data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setApplicationNoFilter("");
    setStatusFilter("ALL");
    setFromDateFilter("");
    setToDateFilter("");
    setCurrentPage(1);
    loadLeadDataOnly(1, perPage);
  };
const setFilters = (newFilters: {
    fromDate: string;
    toDate: string;
    applicationNo: string;
    status: string;
    search: string;
  }) => {
    setFromDateFilter(newFilters.fromDate);
    setToDateFilter(newFilters.toDate);
    setApplicationNoFilter(newFilters.applicationNo);
    setStatusFilter(newFilters.status);
    setSearch(newFilters.search);
  };

  const handleSendOtp = async () => {
    const mobile = (createForm.mobile || "").trim();
    if (!mobile || mobile.length !== 10) {
      setOtpMessage("Enter a valid 10-digit mobile number");
      return;
    }
    try {
      setSendingOtp(true);
      setOtpMessage(null);
      const res = await sendLeadOtp(mobile);
      if (res?.status === "success") {
        setOtpSent(true);
        setOtpReferenceId(res.data?.reference_id || "mock-ref-id");
        setOtpMessage(`OTP sent!`);
      } else {
        setOtpMessage(res?.message || "Failed to send OTP");
      }
    } catch (err: any) {
      setOtpMessage(err?.response?.data?.message || err?.message || "Failed to send OTP");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpReferenceId || !otpCode || otpCode.length !== 6) {
      setOtpMessage("Enter 6-digit OTP code");
      return;
    }
    try {
      setVerifyingOtp(true);
      setOtpMessage(null);
      const res = await verifyLeadOtp(otpReferenceId, otpCode);
      if (res?.status === "success") {
        setOtpVerified(true);
        setOtpMessage("✓ Mobile OTP Verified successfully.");
      } else {
        setOtpMessage(res?.message || "Invalid OTP entered");
      }
    } catch (err: any) {
      setOtpMessage(err?.response?.data?.message || err?.message || "OTP verification failed");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleVerifyPan = async () => {
    const pan = (createForm.pan_no || "").trim().toUpperCase();
    if (!pan || !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan)) {
      setPanMessage("Enter a valid 10-character PAN number (e.g., ABCDE1234F)");
      setPanVerified(false);
      setPanMeta(null);
      return;
    }

    const isIndividual = isIndividualConstitution(createForm.constitution);
    const fullName = isIndividual
      ? [createForm.first_name, createForm.middle_name, createForm.last_name]
          .map((s) => (s || "").trim())
          .filter(Boolean)
          .join(" ")
      : (createForm.entity_name || "").trim();

    if (!fullName) {
      setPanMessage(
        isIndividual
          ? "Please enter Applicant Name (First & Last Name) before verifying PAN."
          : "Please enter Entity Name before verifying PAN."
      );
      setPanVerified(false);
      setPanMeta(null);
      return;
    }

    const dob = ((isIndividual ? createForm.dob : createForm.doi) || "").trim();
    if (!dob) {
      setPanMessage(
        isIndividual
          ? "Please enter Date of Birth before verifying PAN."
          : "Please enter Date of Incorporation before verifying PAN."
      );
      setPanVerified(false);
      setPanMeta(null);
      return;
    }

    try {
      setVerifyingPan(true);
      setPanMessage(null);
      setPanMeta(null);

      const res = await verifyPanAdvance(pan, {
        name: fullName,
        dob,
        provider: "isolve_nsdl",
      });
      const detailsData = res?.data?.details?.data || res?.data?.details || res?.data || {};
      const panStatus = String(detailsData?.pan_status || "").toUpperCase().trim();
      const statusSuccess = Boolean(
        res?.success &&
        res?.data?.status === "SUCCESS" &&
        panStatus === "E"
      );

      setPanMeta(
        panStatus || detailsData?.name_match || detailsData?.dob_match
          ? {
              panStatus: panStatus || undefined,
              nameMatch: detailsData?.name_match || undefined,
              dobMatch: detailsData?.dob_match || undefined,
              seedingStatus: detailsData?.seeding_status || undefined,
            }
          : null
      );

      if (statusSuccess) {
        setPanVerified(true);
        setPanMessage("✓ PAN verified via iSolve-NSDL (Status: E — Existing and Valid).");
      } else {
        setPanVerified(false);
        setPanMessage(
          res?.message ||
            (panStatus
              ? `PAN rejected: NSDL returned status '${panStatus}'. Only status 'E' is accepted.`
              : "PAN verification rejected.")
        );
      }
    } catch (err: any) {
      setPanVerified(false);
      setPanMeta(null);
      setPanMessage(err?.response?.data?.message || err?.message || "PAN verification failed");
    } finally {
      setVerifyingPan(false);
    }
  };

  // Lazy load master dropdown data ONCE when Create, Edit, CBS Check, or Share modal opens
  useEffect(() => {
    if (isCreateModalOpen || isEditModalOpen || isCbsCheckModalOpen || isShareModalOpen) {
      loadStaticMasterData();
    }
  }, [isCreateModalOpen, isEditModalOpen, isCbsCheckModalOpen, isShareModalOpen]);

  // Ensure loan_purpose is loaded if empty when Create or Edit modal is opened
  useEffect(() => {
    if ((isCreateModalOpen || isEditModalOpen) && loanPurposes.length === 0) {
      getMasterValues({ group: "loan_purpose" })
        .then((res) => {
          const items = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
          if (items.length > 0) {
            setLoanPurposes(items);
          }
        })
        .catch(() => {});
    }
  }, [isCreateModalOpen, isEditModalOpen, loanPurposes.length]);

  // Load leads data on pagination, filter, or tab change
  useEffect(() => {
    loadLeadDataOnly(currentPage, perPage);
  }, [currentPage, perPage, activeTab]);

  // Dynamically load mapped occupation types whenever employment_type changes
  useEffect(() => {
    const empType = createForm.employment_type;
    if (!empType) {
      setActiveOccupationTypes([]);
      if (createForm.occupation_type) {
        setCreateForm((prev) => ({ ...prev, occupation_type: "" }));
      }
      return;
    }

    getMasterValues({ group: "occupation_type", employment_type: empType })
      .then((res) => {
        const rawList = Array.isArray(res?.data || res) ? (res?.data || res) : [];
        const filtered = rawList.filter((item: any) => {
          const val = (item.meta_value || item.name || "").trim();
          const letters = val.replace(/[^a-zA-Z]/g, "");
          return letters.length === 0 || letters !== letters.toUpperCase();
        });
        const list = filtered.length > 0 ? filtered : rawList;
        setActiveOccupationTypes(list);
        setCreateForm((prev) => {
          if (!prev.occupation_type) return prev;
          const match = list.some((item: any) => item.meta_key === prev.occupation_type || item.meta_value === prev.occupation_type);
          return match ? prev : { ...prev, occupation_type: "" };
        });
      })
      .catch((err) => {
        console.error("Failed to fetch mapped occupations:", err);
      });
  }, [createForm.employment_type]);

  // Synchronize calculated age whenever createForm.dob changes
  useEffect(() => {
    const computedAge = calculateAgeFromDob(createForm.dob);
    setCreateForm((prev) => {
      if (prev.age === computedAge) return prev;
      return { ...prev, age: computedAge };
    });
  }, [createForm.dob]);

  // Auto-populate DSACode for DSA portal users
  useEffect(() => {
    if (!isBankUser) {
      let storedDsaCode = "";
      try {
        const stored = localStorage.getItem("auth_dsa");
        if (stored) {
          const parsed = JSON.parse(stored);
          storedDsaCode = parsed?.code || parsed?.dsa_code || "";
        }
      } catch {}
      const matched = dsaList.find((d: any) =>
        (currentUser?.email && d.email && d.email.toLowerCase() === currentUser.email.toLowerCase()) ||
        (currentUser?.mobile && d.mobile && d.mobile === currentUser.mobile) ||
        (currentUser?.code && (d.dsa_code === currentUser.code || d.code === currentUser.code)) ||
        (currentUser?.ticket_no && (d.dsa_code === currentUser.ticket_no || d.code === currentUser.ticket_no || d.ticket_no === currentUser.ticket_no))
      );
      const resolved = currentUser?.code || (currentUser as any)?.dsa_code || storedDsaCode || matched?.dsa_code || matched?.code || (currentUser as any)?.ticket_no;
      if (resolved) {
        setCreateForm((prev) => {
          if ((prev as any).DSACode === resolved && (prev as any).dsa_code === resolved) return prev;
          return { ...prev, DSACode: resolved, dsa_code: resolved };
        });
      }
    }
  }, [currentUser, dsaList, isBankUser]);

  const handleProductChange = async (productId: number) => {
    const pid = productId ? Number(productId) : undefined;
    setCreateForm((prev) => ({ ...prev, loan_product_id: pid, loan_type_id: undefined, loan_purpose: "" }));
    if (!pid) {
      setLoanTypes([]);
      return;
    }
    if (loanPurposes.length === 0) {
      getMasterValues({ group: "loan_purpose" })
        .then((res) => {
          const items = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
          if (items.length > 0) setLoanPurposes(items);
        })
        .catch(() => {});
    }
    try {
      const res = await fetchLoanTypesByProduct(pid);
      const types = res?.data || res || [];
      setLoanTypes(Array.isArray(types) ? types : []);
    } catch (err) {
      console.error("Failed to fetch loan types", err);
    }
  };

  const handleCreateLead = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    // Resolve DSA Code for payload
    let storedDsaCode = "";
    try {
      const stored = localStorage.getItem("auth_dsa");
      if (stored) {
        const parsed = JSON.parse(stored);
        storedDsaCode = parsed?.code || parsed?.dsa_code || "";
      }
    } catch {}

    const matchedDsaFromList = dsaList.find((d: any) =>
      (currentUser?.email && d.email && d.email.toLowerCase() === currentUser.email.toLowerCase()) ||
      (currentUser?.mobile && d.mobile && d.mobile === currentUser.mobile) ||
      (currentUser?.code && (d.dsa_code === currentUser.code || d.code === currentUser.code)) ||
      (currentUser?.ticket_no && (d.dsa_code === currentUser.ticket_no || d.code === currentUser.ticket_no || d.ticket_no === currentUser.ticket_no))
    );

    const resolvedDsaCode =
      (createForm as any).DSACode ||
      (createForm as any).dsa_code ||
      currentUser?.code ||
      (currentUser as any)?.dsa_code ||
      storedDsaCode ||
      matchedDsaFromList?.dsa_code ||
      matchedDsaFromList?.code ||
      (currentUser as any)?.ticket_no ||
      "";

    if (isBankUser && !resolvedDsaCode) {
      toast({ title: "Validation Error", description: "Please select a DSA Partner / DSA Code", variant: "error" });
      return;
    }
    if (!createForm.constitution) {
      toast({ title: "Validation Error", description: "Please select constitution type", variant: "error" });
      return;
    }
    if (!createForm.Branch_id) {
      toast({ title: "Validation Error", description: "Please select a branch location", variant: "error" });
      return;
    }
    if (!createForm.state?.trim() || !createForm.city?.trim()) {
      toast({ title: "Validation Error", description: "Please select State and City", variant: "error" });
      return;
    }
    if (!/^\d{6}$/.test((createForm.pincode || "").trim())) {
      toast({ title: "Validation Error", description: "Please enter a valid 6-digit Pincode", variant: "error" });
      return;
    }
    if (!createForm.pan_no || (createForm.pan_no || "").length !== 10) {
      toast({ title: "Validation Error", description: "Please enter a valid 10-character PAN number", variant: "error" });
      return;
    }
    if (!panVerified) {
      toast({ title: "PAN Verification Required", description: "Please verify PAN before submitting the lead application.", variant: "error" });
      return;
    }
    if (!createForm.mobile || (createForm.mobile || "").length !== 10) {
      toast({ title: "Validation Error", description: "Please enter a valid 10-digit mobile number", variant: "error" });
      return;
    }
    const emailTrimmed = (createForm.email || "").trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      toast({ title: "Validation Error", description: "Please enter a valid email address", variant: "error" });
      return;
    }

    const isIndividual = isIndividualConstitution(createForm.constitution);
    if (isIndividual) {
      if (!createForm.title?.trim()) {
        toast({ title: "Validation Error", description: "Please choose applicant title", variant: "error" });
        return;
      }
      if (!createForm.first_name?.trim()) {
        toast({ title: "Validation Error", description: "Please enter applicant first name", variant: "error" });
        return;
      }
      if (!createForm.last_name?.trim()) {
        toast({ title: "Validation Error", description: "Please enter applicant last name", variant: "error" });
        return;
      }
      if (!createForm.gender?.trim()) {
        toast({ title: "Validation Error", description: "Please choose gender", variant: "error" });
        return;
      }
      if (!createForm.dob) {
        toast({ title: "Validation Error", description: "Please select date of birth", variant: "error" });
        return;
      }
      const computedAge = calculateAgeFromDob(createForm.dob);
      if (computedAge === undefined || computedAge < 18 || computedAge > 70) {
        toast({
          title: "Validation Error",
          description: `Applicant age must be between 18 and 70 years.${computedAge !== undefined ? ` Calculated age: ${computedAge}` : ""}`,
          variant: "error",
        });
        return;
      }
      if (!createForm.address?.trim()) {
        toast({ title: "Validation Error", description: "Please enter residential address", variant: "error" });
        return;
      }
      if (!createForm.employment_type) {
        toast({ title: "Validation Error", description: "Please select occupation type", variant: "error" });
        return;
      }
      if (!createForm.occupation_type) {
        toast({ title: "Validation Error", description: "Please select nature of business activities", variant: "error" });
        return;
      }
      if (!createForm.employer_business_name?.trim()) {
        toast({ title: "Validation Error", description: "Please enter employer / business entity name", variant: "error" });
        return;
      }
      if (createForm.avg_gross_monthly_income === undefined || createForm.avg_net_monthly_income === undefined) {
        toast({ title: "Validation Error", description: "Please enter Average Gross and Average Net monthly income", variant: "error" });
        return;
      }
      if (Number(createForm.avg_gross_monthly_income) <= Number(createForm.avg_net_monthly_income)) {
        toast({ title: "Validation Error", description: "Gross Income should be greater than Net Income.", variant: "error" });
        return;
      }
    } else {
      if (!createForm.entity_name?.trim()) {
        toast({ title: "Validation Error", description: "Please enter Entity Name", variant: "error" });
        return;
      }
      if (!createForm.doi) {
        toast({ title: "Validation Error", description: "Please select Date of Incorporation (DOI)", variant: "error" });
        return;
      }
      if (!createForm.business_address?.trim()) {
        toast({ title: "Validation Error", description: "Please enter Business Address", variant: "error" });
        return;
      }
      if (!createForm.proprietor_partner_director_name?.trim()) {
        toast({ title: "Validation Error", description: "Please enter Name of Proprietor / Partner / Director", variant: "error" });
        return;
      }
      if (createForm.avg_annual_gross_income === undefined || createForm.avg_annual_net_income === undefined) {
        toast({ title: "Validation Error", description: "Please enter Annual Gross and Net Total Income", variant: "error" });
        return;
      }
      if (Number(createForm.avg_annual_gross_income) <= Number(createForm.avg_annual_net_income)) {
        toast({ title: "Validation Error", description: "Annual Gross Income should be greater than Annual Net Income.", variant: "error" });
        return;
      }
      if (createForm.annual_gross_turnover_last_fy === undefined) {
        toast({ title: "Validation Error", description: "Please enter Annual Gross Sales Turnover (Last FY)", variant: "error" });
        return;
      }
    }

    if (createForm.existing_monthly_repayment_obligation === undefined) {
      toast({ title: "Validation Error", description: "Please enter existing monthly repayment obligation", variant: "error" });
      return;
    }
    if (!createForm.loan_product_id) {
      toast({ title: "Validation Error", description: "Please select Loan Product", variant: "error" });
      return;
    }
    if (loanTypes.length > 0 && !createForm.loan_type_id) {
      toast({ title: "Validation Error", description: "Please select Loan Type", variant: "error" });
      return;
    }
    if (!createForm.loan_purpose) {
      toast({ title: "Validation Error", description: "Please select loan purpose", variant: "error" });
      return;
    }
    if (!createForm.loan_amount_required || Number(createForm.loan_amount_required) < 1000) {
      toast({ title: "Validation Error", description: "Please enter valid loan amount (min ₹1,000)", variant: "error" });
      return;
    }
    if (Number(createForm.loan_amount_required) > 30000000) {
      toast({ title: "Validation Error", description: "The loan amount should not exceed ₹3 Crore.", variant: "error" });
      return;
    }

    try {
      setSubmittingLead(true);
      const payload: Record<string, any> = {
        ...createForm,
        email: emailTrimmed,
        pincode: (createForm.pincode || "").trim(),
        DSACode: resolvedDsaCode || (createForm as any).DSACode,
        dsa_code: resolvedDsaCode || (createForm as any).dsa_code,
      };
      if (isIndividual) {
        delete payload.entity_name;
        delete payload.doi;
        delete payload.business_address;
        delete payload.proprietor_partner_director_name;
        delete payload.avg_annual_gross_income;
        delete payload.avg_annual_net_income;
        delete payload.annual_gross_turnover_last_fy;
      } else {
        delete payload.title;
        delete payload.first_name;
        delete payload.middle_name;
        delete payload.last_name;
        delete payload.gender;
        delete payload.dob;
        delete payload.age;
        delete payload.address;
        delete payload.employment_type;
        delete payload.occupation_type;
        delete payload.employer_business_name;
        delete payload.avg_gross_monthly_income;
        delete payload.avg_net_monthly_income;
      }
      if (!payload.loan_type_id) delete payload.loan_type_id;

      const res = await createLead(payload as LeadData);
      if (res?.status === "success") {
        toast({ title: "Success", description: "Lead created successfully", variant: "success" });
        setPanVerified(false);
        setPanMeta(null);
        setPanMessage(null);
        setLoanTypes([]);
        setCreateForm({
          ...INITIAL_CREATE_FORM,
          DSACode: !isBankUser ? (resolvedDsaCode || "") : "",
          dsa_code: !isBankUser ? (resolvedDsaCode || "") : "",
        });
        setIsCreateModalOpen(false);
        loadLeadDataOnly();
      }
    } catch (err: any) {
      const serverData = err?.response?.data;
      let errorMsg = serverData?.message || err?.message || "Failed to submit lead.";
      if (serverData?.errors && typeof serverData.errors === 'object') {
        const fieldErrors = Object.values(serverData.errors).flat().join(" ");
        if (fieldErrors) {
          errorMsg = `${errorMsg} ${fieldErrors}`;
        }
      }
      toast({ title: "Error", description: errorMsg, variant: "error" });
    } finally {
      setSubmittingLead(false);
    }
  };

  const handleOpenShareModal = () => {
    setShareableUrl(null);
    setSelectedShareDsaCode("");
    setSelectedShareProductId(undefined);
    setIsShareModalOpen(true);
    loadStaticMasterData();
    if (isDsa) {
      handleGenerateLink();
    }
  };

  const handleGenerateLink = async (dsaCodeToUse?: string) => {
    let storedDsaCode = "";
    try {
      const stored = localStorage.getItem("auth_dsa");
      if (stored) {
        const parsed = JSON.parse(stored);
        storedDsaCode = parsed?.code || parsed?.dsa_code || "";
      }
    } catch {}
    const code = dsaCodeToUse || selectedShareDsaCode || (!isBankUser ? (currentUser?.code || (currentUser as any)?.dsa_code || storedDsaCode || (currentUser as any)?.ticket_no || "") : "");
    if (isBankUser && !code) {
      toast({ title: "Validation Error", description: "Please select a DSA Partner / DSA Code", variant: "error" });
      return;
    }

    try {
      setGeneratingLink(true);
      const params: any = {};
      if (code) params.dsa_code = code;
      if (selectedShareProductId) params.loan_product_id = selectedShareProductId;
      const res = await generateShareableToken(Object.keys(params).length > 0 ? params : undefined);
      if (res?.status === "success") {
        setShareableUrl(res.data.shareable_url);
        setIsShareModalOpen(true);
      } else {
        toast({ title: "Error", description: res?.message || "Failed to generate link", variant: "error" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.message || err?.message || "Failed to generate link", variant: "error" });
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleViewDetail = async (id: number | string) => {
    try {
      const res = await fetchLeadById(id);
      if (res?.status === "success") {
        setSelectedLead(res.data);
        setShowAllCbsHistory(false);
        setIsDetailModalOpen(true);
      }
    } catch (err: any) {
      toast({ title: "Error", description: "Failed to fetch lead details", variant: "error" });
    }
  };

  const executeForwardToChecker = async (leadId: number | string) => {
    try {
      const res = await forwardToChecker(leadId, "Maker verified details");
      if (res?.status === "success") {
        toast({ title: "Success", description: "Lead forwarded to Checker", variant: "success" });
        loadLeadDataOnly();
      }
    } catch (err: any) {
      toast({ title: "Error", description: "Failed to forward lead", variant: "error" });
    }
  };

  const handleForwardToChecker = (leadId: number | string) => {
    confirmAction(
      "Forward Lead to Checker",
      "Do you want to perform this action? Forward this lead to Bank Checker for approval?",
      () => executeForwardToChecker(leadId),
      "Yes, Forward Lead",
      "blue"
    );
  };

  const handleRaiseQuerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !queryText.trim()) return;
    if (queryText.trim().length > 255) {
      toast({ title: "Validation Error", description: "Query text cannot exceed 255 characters", variant: "error" });
      return;
    }
    confirmAction(
      "Raise Query on Lead",
      `Do you want to perform this action? Raise ${queryType} query on application ${selectedLead.application_id || selectedLead.lead_uuid}?`,
      async () => {
        try {
          const res = await raiseLeadQuery(selectedLead.id!, { query_text: queryText, query_type: queryType });
          if (res?.status === "success") {
            toast({ title: "Success", description: "Query raised successfully", variant: "success" });
            setIsQueryModalOpen(false);
            setQueryText("");
            handleViewDetail(selectedLead.id!);
          }
        } catch (err: any) {
          toast({ title: "Error", description: err?.message, variant: "error" });
        }
      },
      "Yes, Submit Query",
      "amber"
    );
  };

  const handleRespondQuerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQueryId || !responseText) return;
    try {
      const res = await respondLeadQuery(activeQueryId, responseText);
      if (res?.status === "success") {
        toast({ title: "Success", description: "Query response submitted", variant: "success" });
        setResponseText("");
        setActiveQueryId(null);
        if (selectedLead) handleViewDetail(selectedLead.id!);
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "error" });
    }
  };

  const executeRejectSubmit = async () => {
    if (!selectedLead || !rejectionReason) return;
    try {
      const res = await rejectLead(selectedLead.id!, rejectionReason);
      if (res?.status === "success") {
        toast({ title: "Success", description: "Lead rejected", variant: "success" });
        setIsRejectModalOpen(false);
        setRejectionReason("");
        handleViewDetail(selectedLead.id!);
        loadLeadDataOnly();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "error" });
    }
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !rejectionReason) return;
    confirmAction(
      "Reject Lead Application",
      `Do you want to perform this action? Reject lead ${selectedLead.application_id || selectedLead.lead_uuid}?`,
      executeRejectSubmit,
      "Yes, Reject Lead",
      "red"
    );
  };

  const loadDeviationOptions = useCallback(async (typeValue: string) => {
    if (!typeValue) {
      setDeviationOptions([]);
      return;
    }
    try {
      setLoadingDeviationOptions(true);
      const res = await getMasterValues({ group: "deviation_item", deviation_type: typeValue });
      const items = res?.data || res || [];
      setDeviationOptions(Array.isArray(items) ? items : []);
    } catch (err) {
      console.error("Failed to load deviation list:", err);
      setDeviationOptions([]);
    } finally {
      setLoadingDeviationOptions(false);
    }
  }, []);

  const filteredDeviationOptions = useMemo(() => {
    const q = deviationSearch.trim().toLowerCase();
    if (!q) return deviationOptions;
    return deviationOptions.filter((opt: any) =>
      String(opt.meta_value || opt.meta_key || "").toLowerCase().includes(q)
    );
  }, [deviationOptions, deviationSearch]);

  const toggleDeviationItem = (label: string) => {
    setSelectedDeviations((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const openCbsCheckModal = async (lead: LeadData) => {
    setSelectedLead(lead);
    const existingAcct =
      lead.facilities?.find((f) => Boolean(f.loan_account_no))?.loan_account_no || "";
    setCbsLoanAccountNo(existingAcct);
    setCbsLoanAccountError(null);
    setCbsExecutionDate(new Date().toISOString().split("T")[0]);
    setActiveCbsCheck(null);
    setCbsConfirmRemarks("");
    setHasDeviation("No");
    setDeviationType("");
    setDeviationOptions([]);
    setSelectedDeviations([]);
    setDeviationSearch("");
    if (!masterLoaded && !masterLoading) {
      loadStaticMasterData();
    }
    setIsCbsCheckModalOpen(true);

    if (getNormalizedStatus(lead.status) === "READY_TO_DISBURSE" && lead.id) {
      const preloadedCheck = (lead.cbs_status_checks || []).find(
        (c) => c.verification_status === "MATCHED_READY" && !c.is_applied
      ) || null;
      if (preloadedCheck) {
        setActiveCbsCheck(preloadedCheck);
        setCbsLoanAccountNo(preloadedCheck.loan_account_no || existingAcct);
        if (preloadedCheck.last_execution_date) {
          setCbsExecutionDate(String(preloadedCheck.last_execution_date).split("T")[0]);
        }
      } else {
        try {
          setLoadingCbsModalData(true);
          const res = await fetchLeadById(lead.id);
          if (res?.status === "success" && res.data) {
            const fullLead: LeadData = res.data;
            setSelectedLead(fullLead);
            const pendingCheck = (fullLead.cbs_status_checks || []).find(
              (c) => c.verification_status === "MATCHED_READY" && !c.is_applied
            ) || null;
            setActiveCbsCheck(pendingCheck);
            if (pendingCheck) {
              setCbsLoanAccountNo(pendingCheck.loan_account_no || existingAcct);
              if (pendingCheck.last_execution_date) {
                setCbsExecutionDate(String(pendingCheck.last_execution_date).split("T")[0]);
              }
            }
          }
        } catch (err) {
          toast({ title: "Error", description: "Failed to load synced CBS details.", variant: "error" });
        } finally {
          setLoadingCbsModalData(false);
        }
      }
    }
  };

  const handleCbsStatusQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead?.id) return;
    if (getNormalizedStatus(selectedLead.status) === "READY_TO_DISBURSE") return;

    const acct = cbsLoanAccountNo.trim();
    if (!acct) {
      setCbsLoanAccountError("Loan Account No. is required.");
      return;
    }
    if (!/^[A-Za-z0-9]{6,30}$/.test(acct)) {
      setCbsLoanAccountError("Loan Account No. must be 6 to 30 alphanumeric characters.");
      return;
    }
    setCbsLoanAccountError(null);

    try {
      setCheckingCbs(true);
      const res = await checkLeadCbsStatus(selectedLead.id, {
        loan_account_no: acct,
        last_execution_date: cbsExecutionDate,
      });
      const check: LeadCbsStatusCheck | null = res?.data?.check || null;
      setActiveCbsCheck(check);

      if (check?.verification_status === "MATCHED_READY") {
        toast({
          title: "CBS Details Verified",
          description: `PAN & DSA Code matched. Review CBS details${check.detected_outcome === "DISBURSED" ? " and select deviation" : ""} to confirm.`,
          variant: "success",
        });
      } else if (check?.verification_status === "MISMATCH") {
        toast({
          title: "PAN / DSA Code Mismatch",
          description: check.mismatch_reason || "CBS details do not match this lead.",
          variant: "warning",
        });
      } else {
        toast({
          title: check?.verification_status === "NO_RECORDS" ? "No Records Found in CBS" : "CBS Check Alert",
          description: check?.mismatch_reason || check?.cbs_message || "Unable to fetch matching CBS status.",
          variant: check?.verification_status === "NO_RECORDS" ? "warning" : "error",
        });
      }

      if (isDetailModalOpen) {
        handleViewDetail(selectedLead.id);
      }
    } catch (err: any) {
      toast({
        title: "CBS Check Failed",
        description: err?.data?.message || err?.message || "Failed to query CBS status.",
        variant: "error",
      });
    } finally {
      setCheckingCbs(false);
    }
  };

  const executeCbsConfirmSubmit = async () => {
    if (!selectedLead?.id || !activeCbsCheck?.id) return;
    const isDisbursedOutcome = activeCbsCheck.detected_outcome === "DISBURSED";
    const isDeviationYes = isDisbursedOutcome && hasDeviation === "Yes";

    try {
      setConfirmingCbs(true);
      const res = await confirmLeadCbsStatus(selectedLead.id, {
        cbs_check_id: activeCbsCheck.id,
        ...(isDisbursedOutcome
          ? {
              has_deviation: isDeviationYes,
              deviation_type: isDeviationYes ? deviationType : null,
              deviation_items: isDeviationYes ? selectedDeviations : [],
              deviation_count: isDeviationYes ? selectedDeviations.length : null,
            }
          : {}),
        remarks: cbsConfirmRemarks.trim() || undefined,
      });

      if (res?.status === "success") {
        const appliedStatus = res?.data?.check?.applied_status || activeCbsCheck.detected_outcome || "UPDATED";
        toast({
          title: "Lead Status Updated",
          description: `Lead marked as ${appliedStatus} from verified CBS details.`,
          variant: "success",
        });
        setIsCbsCheckModalOpen(false);
        setActiveCbsCheck(null);
        handleViewDetail(selectedLead.id);
        loadLeadDataOnly();
      }
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err?.data?.message || err?.message || "Failed to update lead from CBS response.",
        variant: "error",
      });
    } finally {
      setConfirmingCbs(false);
    }
  };

  const handleCbsConfirmSubmit = () => {
    if (!selectedLead || !activeCbsCheck) return;
    const isDisbursedOutcome = activeCbsCheck.detected_outcome === "DISBURSED";

    if (isDisbursedOutcome && hasDeviation === "Yes" && !deviationType) {
      toast({ title: "Validation Error", description: "Please select Deviation Type", variant: "error" });
      return;
    }

    if (isDisbursedOutcome && hasDeviation === "Yes" && selectedDeviations.length < 1) {
      toast({ title: "Validation Error", description: "Please select at least one deviation from Deviation List", variant: "error" });
      return;
    }

    const targetLabel = isDisbursedOutcome ? "DISBURSED" : "SANCTIONED";
    confirmAction(
      `Confirm Lead as ${targetLabel}`,
      `Apply verified CBS details (Loan Account No. ${activeCbsCheck.loan_account_no}) and mark lead ${selectedLead.application_id || selectedLead.lead_uuid} as ${targetLabel}?`,
      executeCbsConfirmSubmit,
      `Yes, Mark ${targetLabel}`,
      "emerald"
    );
  };

  const executeProcessLead = async (leadId: number) => {
    try {
      const res = await forwardToChecker(leadId, "Processed by Bank Maker");
      if (res?.status === "success") {
        toast({ title: "Lead Processed", description: "Lead transitioned to IN_PROCESS status.", variant: "success" });
        handleViewDetail(leadId);
        loadLeadDataOnly();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "error" });
    }
  };

  const handleProcessLead = (leadId: number) => {
    confirmAction(
      "Process Lead Application",
      "Do you want to perform this action? Transition lead status to IN_PROCESS?",
      () => executeProcessLead(leadId),
      "Yes, Process Lead",
      "blue"
    );
  };

  const executeCancelSubmit = async () => {
    if (!selectedLead || !cancellationReason) return;
    try {
      const res = await cancelLead(selectedLead.id!, cancellationReason);
      if (res?.status === "success") {
        toast({ title: "Lead Cancelled", description: "Lead status updated to CANCELLED.", variant: "success" });
        setIsCancelModalOpen(false);
        setCancellationReason("");
        handleViewDetail(selectedLead.id!);
        loadLeadDataOnly();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "error" });
    }
  };

  const handleCancelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !cancellationReason) return;
    confirmAction(
      "Cancel Lead Application",
      `Do you want to perform this action? Cancel lead ${selectedLead.application_id || selectedLead.lead_uuid}?`,
      executeCancelSubmit,
      "Yes, Cancel Lead",
      "red"
    );
  };

  const handleOpenEditModal = (lead: LeadData) => {
    setSelectedLead(lead);
    setEditForm({
      constitution: lead.constitution || "",
      first_name: lead.first_name || "",
      middle_name: lead.middle_name || "",
      last_name: lead.last_name || "",
      CustName: lead.CustName || "",
      mobile: lead.mobile || "",
      email: lead.email || "",
      gender: lead.gender || "",
      dob: parseDobToIso(lead.dob || (lead as any).date_of_birth),
      address: lead.address || "",
      city: lead.city || "",
      state: lead.state || "",
      pincode: lead.pincode || "",
      employment_type: lead.employment_type || "",
      occupation_type: lead.occupation_type || "",
      employer_business_name: lead.employer_business_name || "",
      avg_gross_monthly_income: lead.avg_gross_monthly_income,
      avg_net_monthly_income: lead.avg_net_monthly_income,
      existing_monthly_repayment_obligation: lead.existing_monthly_repayment_obligation,
      entity_name: lead.entity_name || "",
      doi: parseDobToIso(lead.doi || (lead as any).date_of_incorporation),
      business_address: lead.business_address || "",
      proprietor_partner_director_name: lead.proprietor_partner_director_name || "",
      annual_gross_turnover_last_fy: lead.annual_gross_turnover_last_fy,
      loan_product_id: lead.loan_product_id,
      loan_type_id: lead.loan_type_id || lead.loan_scheme_id,
      loan_purpose: lead.loan_purpose || "",
      loan_amount_required: lead.loan_amount_required,
      loan_period_months: lead.loan_period_months,
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;
    try {
      const res = await updateLead(selectedLead.id!, editForm);
      if (res?.status === "success") {
        toast({ title: "Lead Updated", description: "Lead information updated successfully.", variant: "success" });
        setIsEditModalOpen(false);
        handleViewDetail(selectedLead.id!);
        loadLeadDataOnly();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 tracking-tight">Lead Management</h1>
          <p className="text-sm text-slate-500 mt-1">Track, manage, and process loan lead applications</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleOpenShareModal} variant="outline" type="button" className="gap-2">
            <Share2 className="h-4 w-4 text-emerald-600" />
            <span>Customer Link</span>
          </Button>
          <Button
            onClick={() => {
              let storedDsaCode = "";
              try {
                const stored = localStorage.getItem("auth_dsa");
                if (stored) {
                  const parsed = JSON.parse(stored);
                  storedDsaCode = parsed?.code || parsed?.dsa_code || "";
                }
              } catch {}
              const resolved = currentUser?.code || (currentUser as any)?.dsa_code || storedDsaCode || (currentUser as any)?.ticket_no;
              setCreateForm({
                ...INITIAL_CREATE_FORM,
                DSACode: !isBankUser && resolved ? resolved : "",
                dsa_code: !isBankUser && resolved ? resolved : "",
              });
              setLoanTypes([]);
              setPanVerified(false);
              setPanMeta(null);
              setPanMessage(null);
              setIsCreateModalOpen(true);
            }}
            type="button"
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>New Lead</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      {reports && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Leads"
            value={reports.total_leads || 0}
            icon={<Layers className="h-5 w-5" />}
            iconBg="bg-blue-500/10 text-blue-500"
            trend={reports.total_leads > 0 ? "+12% vs last month" : null}
          />
          <KpiCard
            label={isBankUser ? queueLabel : "My Leads"}
            value={isBankUser ? queueItems.length : reports.total_leads || 0}
            icon={<FileCheck className="h-5 w-5" />}
            iconBg="bg-amber-500/10 text-amber-500"
            trend={isBankUser && queueItems.length > 0 ? `${queueItems.length} pending review` : null}
          />
          <KpiCard
            label="Sanctioned"
            value={leads.filter((l) => l.status === "SANCTIONED").length}
            icon={<Banknote className="h-5 w-5" />}
            iconBg="bg-emerald-500/10 text-emerald-500"
            trend="+8% vs last month"
          />
          <KpiCard
            label="Disbursed"
            value={leads.filter((l) => l.status === "DISBURSED").length}
            icon={<CheckCircle2 className="h-5 w-5" />}
            iconBg="bg-indigo-500/10 text-indigo-500"
            trend="+5% vs last month"
          />
        </div>
      )}

      {/* Tabs Bar (Only for Bank/Branch logins) */}
      {isBankUser && (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-2 rounded-xl border border-slate-200 shadow-sm gap-3">
          <Tabs
            onChange={(tab) => {
              setActiveTab(tab);
              setCurrentPage(1);
              loadLeadDataOnly(1, perPage);
            }}
            tabs={[
              { label: `All Leads`, value: "all-leads" },
              { label: queueLabel, value: queueTabKey, dot: queueItems.length > 0 },
            ]}
            value={activeTab}
          />
        </div>
      )}

      {/* Filter Bar - Enterprise Always-Visible Toolbar */}
      <FilterBar
        onReset={handleResetFilters}
        onApply={() => { setCurrentPage(1); loadLeadDataOnly(1, perPage); }}
        filters={{
          fromDate: fromDateFilter,
          toDate: toDateFilter,
          applicationNo: applicationNoFilter,
          status: statusFilter,
          search: search,
        }}
        onChange={setFilters}
        hasActiveFilters={!!(fromDateFilter || toDateFilter || applicationNoFilter || statusFilter !== "ALL" || search)}
      />

      {/* Table Content */}
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200/90 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4 sm:px-5">Applicant / Ref ID</th>
                <th className="py-3.5 px-4">Constitution</th>
                <th className="py-3.5 px-4">Product & Type</th>
                <th className="py-3.5 px-4">Required Amount</th>
                <th className="py-3.5 px-4">Channel / Creator</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 sm:px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                      <Loader2 className="h-7 w-7 text-blue-600 animate-spin mb-3" />
                      <p className="text-xs font-medium text-slate-500">Loading lead applications...</p>
                    </div>
                  </td>
                </tr>
              ) : (activeTab === "all-leads" ? leads : queueItems).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                      <div className="h-12 w-12 rounded-2xl bg-slate-100/80 border border-slate-200/60 flex items-center justify-center text-slate-400 mb-3 shadow-2xs">
                        <FileText className="h-6 w-6 stroke-[1.5]" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-800">No lead applications found</h3>
                      <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
                        {!!(fromDateFilter || toDateFilter || applicationNoFilter || statusFilter !== "ALL" || search)
                          ? "No leads match your active filters or search terms. Try clearing or adjusting them."
                          : "No lead applications have been created yet."}
                      </p>
                      {!!(fromDateFilter || toDateFilter || applicationNoFilter || statusFilter !== "ALL" || search) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleResetFilters}
                          className="mt-4 h-8 text-xs font-semibold rounded-lg border-slate-200 hover:bg-slate-50 text-slate-700 gap-1.5"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Reset Filters
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                (activeTab === "all-leads" ? leads : queueItems).map((lead) => {
                  const applicantName = lead.CustName || `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || lead.entity_name || "Applicant";
                  const refId = lead.application_id || lead.lead_uuid?.slice(0, 13) || "—";

                  const normStatus = getNormalizedStatus(lead.status);
                  const statusConfig: Record<string, { label: string; bg: string; text: string; border: string; dot: string }> = {
                    NEW: { label: lead.status || "NEW", bg: "bg-sky-50/80", text: "text-sky-700", border: "border-sky-200/80", dot: "bg-sky-500" },
                    IN_PROCESS: { label: lead.status || "IN PROCESS", bg: "bg-amber-50/80", text: "text-amber-700", border: "border-amber-200/80", dot: "bg-amber-500" },
                    QUERY: { label: lead.status || "QUERY", bg: "bg-purple-50/80", text: "text-purple-700", border: "border-purple-200/80", dot: "bg-purple-500" },
                    SANCTIONED: { label: lead.status || "SANCTIONED", bg: "bg-emerald-50/80", text: "text-emerald-700", border: "border-emerald-200/80", dot: "bg-emerald-500" },
                    READY_TO_DISBURSE: { label: "READY TO DISBURSE", bg: "bg-indigo-50/80", text: "text-indigo-700", border: "border-indigo-200/80", dot: "bg-indigo-500" },
                    DISBURSED: { label: lead.status || "DISBURSED", bg: "bg-teal-50/80", text: "text-teal-700", border: "border-teal-200/80", dot: "bg-teal-500" },
                    MANUAL_REVIEW: { label: "MANUAL REVIEW", bg: "bg-orange-50/80", text: "text-orange-700", border: "border-orange-200/80", dot: "bg-orange-500" },
                    REJECTED: { label: lead.status || "REJECTED", bg: "bg-rose-50/80", text: "text-rose-700", border: "border-rose-200/80", dot: "bg-rose-500" },
                    CANCELLED: { label: lead.status || "CANCELLED", bg: "bg-slate-100/80", text: "text-slate-600", border: "border-slate-200/80", dot: "bg-slate-400" },
                  };
                  const sc = statusConfig[normStatus] || { label: lead.status || "NEW", bg: "bg-slate-100/80", text: "text-slate-700", border: "border-slate-200/80", dot: "bg-slate-400" };

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors group">
                      {/* Applicant / Ref ID */}
                      <td className="py-3.5 px-4 sm:px-5">
                        <button
                          type="button"
                          onClick={() => handleViewDetail(lead.id!)}
                          className="font-bold text-slate-900 text-xs sm:text-sm hover:text-blue-600 transition-colors truncate block text-left leading-snug"
                        >
                          {applicantName}
                        </button>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] font-mono text-slate-400">#</span>
                          <span className="text-[11px] font-mono text-slate-500 font-medium tracking-tight">
                            {refId}
                          </span>
                        </div>
                      </td>

                      {/* Constitution */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase border",
                            lead.constitution?.toLowerCase() === "individual"
                              ? "bg-blue-50/70 border-blue-200/80 text-blue-700"
                              : "bg-purple-50/70 border-purple-200/80 text-purple-700"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              lead.constitution?.toLowerCase() === "individual" ? "bg-blue-500" : "bg-purple-500"
                            )}
                          />
                          {lead.constitution || "—"}
                        </span>
                      </td>

                      {/* Product & Type */}
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 text-xs leading-snug">
                          {lead.product?.name || "—"}
                        </p>
                        <p className="text-slate-500 text-[11px] mt-0.5 font-medium">
                          {lead.loan_type?.name || lead.loanType?.name || "—"}
                        </p>
                      </td>

                      {/* Required Amount */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
                          {formatCurrency(Number(lead.loan_amount_required || 0))}
                        </span>
                      </td>

                      {/* Channel / Creator */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100/80 text-slate-700 border border-slate-200/70">
                          {lead.created_by_type?.toLowerCase() === "dsa" ? (
                            <Building2 className="h-3 w-3 text-slate-500" />
                          ) : lead.created_by_type?.toLowerCase() === "branch" ? (
                            <Briefcase className="h-3 w-3 text-slate-500" />
                          ) : (
                            <User className="h-3 w-3 text-slate-500" />
                          )}
                          <span className="capitalize font-semibold">{lead.created_by_type || "DSA"}</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide border uppercase", sc.bg, sc.text, sc.border)}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", sc.dot)} />
                          {sc.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleViewDetail(lead.id!)}
                            className="h-8 px-3 text-xs font-semibold rounded-lg border-slate-200/90 text-slate-700 hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200 shadow-2xs gap-1.5 transition-all"
                          >
                            <Eye className="h-3.5 w-3.5 text-slate-500" />
                            <span>View</span>
                          </Button>
                          {isBankChecker && ["IN_PROCESS", "SANCTIONED", "MANUAL_REVIEW", "READY_TO_DISBURSE"].includes(normStatus) && (
                            <Button
                              size="sm"
                              className={cn(
                                "h-8 px-3 text-xs font-semibold rounded-lg text-white shadow-xs gap-1.5 transition-all",
                                normStatus === "READY_TO_DISBURSE"
                                  ? "bg-emerald-600 hover:bg-emerald-700"
                                  : "bg-indigo-600 hover:bg-indigo-700"
                              )}
                              onClick={() => openCbsCheckModal(lead)}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              <span>{normStatus === "READY_TO_DISBURSE" ? "Select Deviation & Disburse" : "Check CBS Status"}</span>
                            </Button>
                          )}
                          {isBankUser && lead.status === "NEW" && (
                            <Button
                              size="sm"
                              onClick={() => handleForwardToChecker(lead.id!)}
                              className="h-8 px-3 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs gap-1.5 transition-all"
                            >
                              <span>Forward</span>
                              <ChevronRight className="h-3.5 w-3.5" />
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

        {/* Pagination Controls (Default 10) */}
        <div className="flex flex-col sm:flex-row justify-between items-center px-4 sm:px-5 py-3.5 border-t border-slate-200/80 bg-slate-50/50 text-xs gap-3.5">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-slate-600">
            <span className="font-medium">
              Showing <strong className="font-bold text-slate-900">{totalLeadsCount === 0 ? 0 : (currentPage - 1) * perPage + 1}</strong> to{" "}
              <strong className="font-bold text-slate-900">{Math.min(currentPage * perPage, totalLeadsCount)}</strong> of{" "}
              <strong className="font-bold text-slate-900">{totalLeadsCount}</strong> leads
            </span>

            <span className="text-slate-300 hidden sm:inline">•</span>

            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Per page:</span>
              <Select
                value={String(perPage)}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="w-20"
                buttonClassName="h-8 text-xs font-bold px-2.5 rounded-lg"
              >
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || loading}
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              className="h-8 px-2.5 sm:px-3 text-xs font-semibold rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-white shadow-2xs gap-1 transition-all"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Previous</span>
            </Button>

            <div className="flex items-center px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs">
              <span className="text-slate-400 font-normal mr-1">Page</span>
              <span className="text-blue-600 font-bold">{currentPage}</span>
              <span className="text-slate-300 mx-1.5">/</span>
              <span className="text-slate-700 font-bold">{totalPages || 1}</span>
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages || loading}
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              className="h-8 px-2.5 sm:px-3 text-xs font-semibold rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 disabled:hover:bg-white shadow-2xs gap-1 transition-all"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Share Link Modal (With DSA Partner Selector for Branch Users) */}
      <Modal
        open={isShareModalOpen}
        onClose={() => {
          setIsShareModalOpen(false);
          setIsShareDropdownOpen(false);
        }}
        title="Customer Self-Fill Application Link"
        width="max-w-md"
        className="overflow-visible"
        bodyClassName={cn("overflow-visible transition-[padding] duration-200", isShareDropdownOpen ? "pb-52" : "pb-0")}
      >
        <div className="space-y-4 text-xs">
          {/* DSA Selector for Branch User */}
          {isBankUser && (
            <div className="space-y-1.5 bg-blue-50/50 p-3.5 rounded-2xl border border-blue-100">
              <label className="block text-slate-800 font-bold uppercase tracking-wider text-[11px]">
                Select DSA Partner / DSA Code *
              </label>
              <SearchableDsaSelect
                dsaList={dsaList}
                selectedCode={selectedShareDsaCode}
                onSelect={(code) => {
                  setSelectedShareDsaCode(code);
                  setShareableUrl(null);
                }}
                onOpenChange={setIsShareDropdownOpen}
              />
            </div>
          )}

          {/* Pre-select Loan Product */}
          <div className="space-y-1.5 bg-purple-50/50 p-3.5 rounded-2xl border border-purple-100">
            <label className="block text-purple-950 font-bold uppercase tracking-wider text-[11px]">
              Pre-select Loan Product (Optional)
            </label>
            <Select
              value={selectedShareProductId ? String(selectedShareProductId) : ""}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : undefined;
                setSelectedShareProductId(val);
                setShareableUrl(null);
              }}
              onOpenChange={setIsShareDropdownOpen}
              buttonClassName="border-purple-200 focus:border-purple-500 focus:ring-purple-500/20 rounded-xl"
            >
              <option value="">-- Any Loan Product (Customer Selects) --</option>
              {products.map((p) => (
                <option key={p.id} value={String(p.id)}>{p.name || p.product_name}</option>
              ))}
            </Select>
          </div>

          {!shareableUrl && (
            <Button
              type="button"
              disabled={generatingLink || (isBankUser && !selectedShareDsaCode)}
              onClick={() => handleGenerateLink(selectedShareDsaCode)}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl py-2.5 text-xs shadow-md shadow-blue-600/20 disabled:opacity-50"
            >
              {generatingLink ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Generating Link...
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 mr-1.5" /> Generate Shareable Link
                </>
              )}
            </Button>
          )}

          {shareableUrl && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                <span>✓ Shareable Link Ready</span>
                <span className="font-mono text-[10px] bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded">
                  DSA: {selectedShareDsaCode || "DSA_PARTNER"}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareableUrl || ""}
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 font-medium select-all focus:outline-none"
                />
                <Button
                  onClick={() => {
                    if (shareableUrl) {
                      navigator.clipboard.writeText(shareableUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-4 font-bold"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 mr-1 text-emerald-300" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1" /> Copy Link
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Create Lead Modal (Scrollable, Perfectly Aligned) */}
      <Modal
        open={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Lead Application"
        description=""
        width="max-w-4xl"
        bodyClassName={masterLoading ? "overflow-hidden" : ""}
      >
        {masterLoading ? (
          <div className="py-20 flex flex-col items-center justify-center text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center shadow-xs">
              <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">Setting Up Application Form</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Fetching branch locations, loan products, and system configurations...
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateLead} className="space-y-5">
            <div className="space-y-5">
              {/* 1. Branch Location & Constitution */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl flex items-center justify-center">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Branch Location
                      </h4>
                    </div>
                  </div>
                </div>

                  {isBankUser && (
                    <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-100">
                      <Label className="block text-blue-950 font-semibold text-xs mb-1.5 flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-blue-700" />
                        Select DSA Partner <span className="text-rose-500 font-bold">*</span>
                      </Label>
                      <SearchableDsaSelect
                        dsaList={dsaList}
                        selectedCode={(createForm as any).DSACode || (createForm as any).dsa_code || ""}
                        onSelect={(code) => setCreateForm({ ...createForm, DSACode: code, dsa_code: code } as any)}
                      />
                    </div>
                  )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <div className="flex flex-col">
                    <div className="h-5 flex items-center">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        Branch Location <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Select
                      searchable
                      searchPlaceholder="Search branch name or code..."
                      value={createForm.Branch_id || ""}
                      onChange={(e) => {
                        const branchCode = e.target.value;
                        const selectedBranch = branches.find(
                          (b) => (b.branch_code || b.id) == branchCode
                        );
                        const resolvedLoc = resolveLocationFromBranch(
                          selectedBranch,
                          states,
                          districts,
                          { city: createForm.city, state: createForm.state }
                        );
                        setCreateForm((prev: any) => ({
                          ...prev,
                          Branch_id: branchCode,
                          city: resolvedLoc.city,
                          state: resolvedLoc.state,
                        }));
                      }}
                      className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                    >
                      <option value="">-- Choose Branch Location --</option>
                      {branches.map((b) => (
                        <option key={b.branch_code || b.id} value={b.branch_code || b.id}>
                          {b.branch_name || b.name} ({b.branch_code || b.code})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-col">
                    <div className="h-5 flex items-center">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        Constitution <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Select
                      required
                      value={createForm.constitution || "Individual"}
                      onChange={(e) => {
                        const nextConst = e.target.value;
                        const nextInd = isIndividualConstitution(nextConst);
                        const prevInd = isIndividualConstitution(createForm.constitution);
                        const selectedProd = products.find((p) => Number(p.id) === Number(createForm.loan_product_id));
                        const prodName = (selectedProd?.name || selectedProd?.product_name || "").toLowerCase();
                        const clearProduct = !nextInd && (prodName.includes("home loan") || prodName.includes("education loan"));
                        if (clearProduct) setLoanTypes([]);
                        setCreateForm((prev) => ({
                          ...prev,
                          constitution: nextConst,
                          ...(nextInd !== prevInd
                            ? {
                                title: "",
                                first_name: "",
                                middle_name: "",
                                last_name: "",
                                gender: "",
                                dob: "",
                                age: undefined,
                                address: "",
                                employment_type: "",
                                occupation_type: "",
                                employer_business_name: "",
                                avg_gross_monthly_income: undefined,
                                avg_net_monthly_income: undefined,
                                entity_name: "",
                                doi: "",
                                business_address: "",
                                proprietor_partner_director_name: "",
                                avg_annual_gross_income: undefined,
                                avg_annual_net_income: undefined,
                                annual_gross_turnover_last_fy: undefined,
                              }
                            : {}),
                          ...(clearProduct
                            ? { loan_product_id: undefined, loan_type_id: undefined, loan_purpose: "" }
                            : {}),
                        }));
                        setPanVerified(false);
                        setPanMeta(null);
                        setPanMessage(null);
                      }}
                      className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                    >
                      {LEAD_CONSTITUTIONS.map((c) => (
                        <option key={c.key} value={c.key}>{c.label}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                  <div className="flex flex-col">
                    <div className="h-5 flex items-center">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        State <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Select
                      searchable
                      required
                      searchPlaceholder="Search state..."
                      value={createForm.state || ""}
                      onChange={(e) => {
                        const nextState = e.target.value;
                        const nextCities = buildCityDropdownOptions(nextState, states, districts, branches, "");
                        const keepCity = nextCities.find(
                          (c) => c.toLowerCase() === (createForm.city || "").trim().toLowerCase()
                        ) || "";
                        setCreateForm((prev) => ({ ...prev, state: nextState, city: keepCity }));
                      }}
                      className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                    >
                      <option value="">-- Choose State --</option>
                      {buildStateDropdownOptions(states, branches, createForm.state).map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-col">
                    <div className="h-5 flex items-center">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        City <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Select
                      searchable
                      required
                      searchPlaceholder="Search city..."
                      value={createForm.city || ""}
                      onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                      className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                    >
                      <option value="">-- Choose City --</option>
                      {buildCityDropdownOptions(createForm.state, states, districts, branches, createForm.city).map((ct) => (
                        <option key={ct} value={ct}>{ct}</option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-col">
                    <div className="h-5 flex items-center">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        Pincode <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="400001"
                      value={createForm.pincode || ""}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })
                      }
                      className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Applicant Profile Details (required before NSDL PAN verification) */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-xl flex items-center justify-center">
                      <User className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        {isIndividualConstitution(createForm.constitution)
                          ? "Applicant Demographics & Financials"
                          : "Entity Profile & Financials"}
                      </h4>
                    </div>
                  </div>
                </div>

                {isIndividualConstitution(createForm.constitution) ? (
                  <div className="space-y-5">
                    {/* Individual Demographics */}
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Applicant Demographics</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Title <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Select
                            required
                            value={createForm.title || ""}
                            onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                          >
                            <option value="">-- Choose Title --</option>
                            {titles.map((t: any) => (
                              <option key={t.meta_key || t.id} value={t.meta_key || t.meta_value}>{t.meta_value}</option>
                            ))}
                          </Select>
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              First Name <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="text"
                            required
                            placeholder="First Name"
                            value={createForm.first_name || ""}
                            onChange={(e) => {
                              setCreateForm({ ...createForm, first_name: e.target.value });
                              setPanVerified(false);
                              setPanMeta(null);
                              setPanMessage(null);
                            }}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Middle Name
                            </Label>
                          </div>
                          <Input
                            type="text"
                            placeholder="Middle Name"
                            value={createForm.middle_name || ""}
                            onChange={(e) => {
                              setCreateForm({ ...createForm, middle_name: e.target.value });
                              setPanVerified(false);
                              setPanMeta(null);
                              setPanMessage(null);
                            }}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Last Name <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="text"
                            required
                            placeholder="Last Name"
                            value={createForm.last_name || ""}
                            onChange={(e) => {
                              setCreateForm({ ...createForm, last_name: e.target.value });
                              setPanVerified(false);
                              setPanMeta(null);
                              setPanMessage(null);
                            }}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Gender <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Select
                            required
                            value={createForm.gender || ""}
                            onChange={(e) => setCreateForm({ ...createForm, gender: e.target.value })}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                          >
                            <option value="">-- Choose Gender --</option>
                            {genders.map((g: any) => (
                              <option key={g.meta_key || g.id} value={g.meta_key || g.meta_value}>{g.meta_value}</option>
                            ))}
                          </Select>
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Date of Birth <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <DatePicker
                            required
                            value={createForm.dob || ""}
                            max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
                            onChange={(e) => {
                              const dobVal = e.target.value;
                              const ageVal = calculateAgeFromDob(dobVal);
                              setCreateForm((prev) => ({ ...prev, dob: dobVal, age: ageVal }));
                              setPanVerified(false);
                              setPanMeta(null);
                              setPanMessage(null);
                            }}
                            className="mt-1.5"
                          />
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Age
                            </Label>
                          </div>
                          {(() => {
                            const displayedAge = createForm.age ?? calculateAgeFromDob(createForm.dob);
                            const outOfRange = displayedAge !== undefined && (displayedAge < 18 || displayedAge > 70);
                            return (
                              <>
                                <div className={cn(
                                  "mt-1.5 h-9 border rounded-lg px-3 bg-white font-mono flex items-center justify-between text-xs sm:text-sm",
                                  outOfRange ? "border-rose-300 text-rose-700" : "border-slate-200 text-slate-700"
                                )}>
                                  <span>{displayedAge !== undefined ? `${displayedAge} Years` : "--"}</span>
                                </div>
                                {outOfRange && (
                                  <p className="text-[11px] text-rose-600 font-semibold mt-1">
                                    Age must be between 18 and 70 years.
                                  </p>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label className="text-xs font-bold text-slate-700 leading-none">
                            Residential Address <span className="text-rose-500 font-bold">*</span>
                          </Label>
                        </div>
                        <Input
                          type="text"
                          required
                          placeholder="Complete residential flat/house, street address..."
                          value={createForm.address || ""}
                          onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                          className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                        />
                      </div>
                    </div>

                    {/* Employment & Financials */}
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Employment & Financial Profile</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Occupation Type <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Select
                            required
                            value={createForm.employment_type || ""}
                            onChange={(e) => {
                              setCreateForm((prev: any) => ({
                                ...prev,
                                employment_type: e.target.value,
                              }));
                            }}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                          >
                            <option value="">-- Choose Occupation Type --</option>
                            {employmentTypes.map((item: any) => (
                              <option key={item.meta_key || item.id} value={item.meta_key || item.meta_value}>{item.meta_value}</option>
                            ))}
                          </Select>
                        </div>

                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Nature of Business Activities <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Select
                            required
                            disabled={!createForm.employment_type}
                            value={createForm.occupation_type || ""}
                            onChange={(e) => setCreateForm({ ...createForm, occupation_type: e.target.value })}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white disabled:opacity-50"
                          >
                            <option value="">
                              {!createForm.employment_type ? "-- Choose Occupation Type First --" : "-- Choose Nature of Business Activities --"}
                            </option>
                            {activeOccupationTypes.map((item: any) => (
                              <option key={item.meta_key || item.id} value={item.meta_key || item.meta_value}>{item.meta_value}</option>
                            ))}
                          </Select>
                        </div>
                      </div>

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label className="text-xs font-bold text-slate-700 leading-none">
                            Employer / Business Entity Name <span className="text-rose-500 font-bold">*</span>
                          </Label>
                        </div>
                        <Input
                          type="text"
                          required
                          placeholder="Current company / organization name"
                          value={createForm.employer_business_name || ""}
                          onChange={(e) => setCreateForm({ ...createForm, employer_business_name: e.target.value })}
                          className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Average Gross Monthly Income (₹) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="number"
                            required
                            min={0}
                            placeholder="50000"
                            value={createForm.avg_gross_monthly_income ?? ""}
                            onChange={(e) =>
                              setCreateForm({
                                ...createForm,
                                avg_gross_monthly_income: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Average Net Monthly Income (₹) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="number"
                            required
                            min={0}
                            placeholder="42000"
                            value={createForm.avg_net_monthly_income ?? ""}
                            onChange={(e) =>
                              setCreateForm({
                                ...createForm,
                                avg_net_monthly_income: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Monthly Obligation (₹) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="number"
                            required
                            min={0}
                            placeholder="0"
                            value={createForm.existing_monthly_repayment_obligation ?? ""}
                            onChange={(e) => setCreateForm({
                              ...createForm,
                              existing_monthly_repayment_obligation: e.target.value === "" ? undefined : Number(e.target.value),
                            })}
                            className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                      </div>
                      {createForm.avg_gross_monthly_income !== undefined &&
                        createForm.avg_net_monthly_income !== undefined &&
                        Number(createForm.avg_gross_monthly_income) <= Number(createForm.avg_net_monthly_income) && (
                        <p className="text-xs text-rose-600 font-semibold mt-1">
                          ⚠️ Gross Income should be greater than Net Income.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Entity Demographics */}
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Entity Information</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Entity Name <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="text"
                            required
                            placeholder="Registered legal name of entity"
                            value={createForm.entity_name || ""}
                            onChange={(e) => {
                              setCreateForm({ ...createForm, entity_name: e.target.value });
                              setPanVerified(false);
                              setPanMeta(null);
                              setPanMessage(null);
                            }}
                            className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>

                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Date of Incorporation (DOI) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <DatePicker
                            required
                            value={createForm.doi || ""}
                            max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
                            onChange={(e) => {
                              setCreateForm({ ...createForm, doi: e.target.value });
                              setPanVerified(false);
                              setPanMeta(null);
                              setPanMessage(null);
                            }}
                            className="mt-1.5"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label className="text-xs font-bold text-slate-700 leading-none">
                            Name of Proprietor / Partner / Director <span className="text-rose-500 font-bold">*</span>
                          </Label>
                        </div>
                        <Input
                          type="text"
                          required
                          placeholder="Full name of key promoter / authorized signatory"
                          value={createForm.proprietor_partner_director_name || ""}
                          onChange={(e) => setCreateForm({ ...createForm, proprietor_partner_director_name: e.target.value })}
                          className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                        />
                      </div>

                      <div className="flex flex-col">
                        <div className="h-5 flex items-center">
                          <Label className="text-xs font-bold text-slate-700 leading-none">
                            Business Address <span className="text-rose-500 font-bold">*</span>
                          </Label>
                        </div>
                        <Textarea
                          rows={2}
                          required
                          placeholder="Complete registered office / business address..."
                          value={createForm.business_address || ""}
                          onChange={(e) => setCreateForm({ ...createForm, business_address: e.target.value })}
                          className="mt-1.5 text-xs sm:text-sm bg-white"
                        />
                      </div>
                    </div>

                    {/* Entity Financials */}
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Financial & Turnover Details</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Annual Gross Sales Turnover - Last F.Y. (₹) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="number"
                            required
                            min={0}
                            placeholder="25000000"
                            value={createForm.annual_gross_turnover_last_fy ?? ""}
                            onChange={(e) =>
                              setCreateForm({
                                ...createForm,
                                annual_gross_turnover_last_fy: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>

                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Existing Monthly Repayment Obligation (₹) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="number"
                            required
                            min={0}
                            placeholder="0"
                            value={createForm.existing_monthly_repayment_obligation ?? ""}
                            onChange={(e) =>
                              setCreateForm({
                                ...createForm,
                                existing_monthly_repayment_obligation: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Avg Annual Gross Total Income (₹) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="number"
                            required
                            min={0}
                            placeholder="12000000"
                            value={createForm.avg_annual_gross_income ?? ""}
                            onChange={(e) =>
                              setCreateForm({
                                ...createForm,
                                avg_annual_gross_income: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>

                        <div className="flex flex-col">
                          <div className="h-5 flex items-center">
                            <Label className="text-xs font-bold text-slate-700 leading-none">
                              Avg Annual Net Total Income (₹) <span className="text-rose-500 font-bold">*</span>
                            </Label>
                          </div>
                          <Input
                            type="number"
                            required
                            min={0}
                            placeholder="9000000"
                            value={createForm.avg_annual_net_income ?? ""}
                            onChange={(e) =>
                              setCreateForm({
                                ...createForm,
                                avg_annual_net_income: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                          />
                        </div>
                      </div>

                      {createForm.avg_annual_gross_income !== undefined &&
                        createForm.avg_annual_net_income !== undefined &&
                        Number(createForm.avg_annual_gross_income) <= Number(createForm.avg_annual_net_income) && (
                        <p className="text-xs text-rose-600 font-semibold mt-1">
                          ⚠️ Annual Gross Income should be greater than Annual Net Income.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Identity & Contact Verification */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-xl flex items-center justify-center">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Identity & Contact Verification
                      </h4>
                    </div>
                  </div>
                </div>

                {/* PAN Verification Widget */}
                <div className="rounded-xl border border-blue-100 bg-blue-50/30 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-blue-100/70 pb-3">
                    <span className="text-xs font-bold text-blue-950 uppercase tracking-wider">PAN Authentication (iSolve-NSDL)</span>
                    {panVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {formatStatusLabel("PAN Verified (E)")}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {isIndividualConstitution(createForm.constitution)
                      ? "Uses Applicant Name and Date of Birth entered above."
                      : "Uses Entity Name and Date of Incorporation entered above."}{" "}
                    Only NSDL PAN status <span className="font-bold">E</span> is accepted.
                  </p>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="flex-1 flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label className="text-xs font-bold text-slate-700 leading-none">
                          PAN Number <span className="text-rose-500 font-bold">*</span>
                        </Label>
                      </div>
                      <div className="relative mt-1.5">
                        <Input
                          type="text"
                          required
                          maxLength={10}
                          placeholder="ABCDE1234F"
                          value={createForm.pan_no || ""}
                          onChange={(e) => {
                            setCreateForm({ ...createForm, pan_no: e.target.value.toUpperCase() });
                            setPanVerified(false);
                            setPanMeta(null);
                            setPanMessage(null);
                          }}
                          className="font-mono uppercase tracking-wider text-xs sm:text-sm h-9 bg-white pr-8"
                        />
                        {panVerified && (
                          <CheckCircle2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
                        )}
                      </div>
                    </div>
                    <Button
                      type="button"
                      disabled={verifyingPan || (createForm.pan_no || "").length !== 10}
                      onClick={handleVerifyPan}
                      className={cn(
                        "h-9 px-4 text-xs font-semibold shrink-0 gap-1.5 shadow-xs transition-all",
                        panVerified
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      )}
                    >
                      {verifyingPan ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Verifying...
                        </>
                      ) : (
                        <>
                          <FileCheck className="h-3.5 w-3.5" /> {panVerified ? "Re-verify PAN" : "Verify PAN"}
                        </>
                      )}
                    </Button>
                  </div>
                  {panMessage && (
                    <div className={cn(
                      "text-xs p-2.5 rounded-lg border space-y-1.5",
                      panVerified ? "text-emerald-800 bg-emerald-50 border-emerald-200" : "text-rose-800 bg-rose-50 border-rose-200"
                    )}>
                      <div className="flex items-center gap-2">
                        {panVerified ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" /> : <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />}
                        <span>{panMessage}</span>
                      </div>
                      {panMeta && (
                        <div className="flex flex-wrap gap-2 pl-6 text-[11px]">
                          {panMeta.panStatus && (
                            <span className="px-2 py-0.5 rounded bg-white/80 border border-current/20 font-mono">
                              PAN Status: {panMeta.panStatus}
                            </span>
                          )}
                          {panMeta.nameMatch && (
                            <span className="px-2 py-0.5 rounded bg-white/80 border border-current/20 font-mono">
                              Name Match: {panMeta.nameMatch}
                            </span>
                          )}
                          {panMeta.dobMatch && (
                            <span className="px-2 py-0.5 rounded bg-white/80 border border-current/20 font-mono">
                              DOB Match: {panMeta.dobMatch}
                            </span>
                          )}
                          {panMeta.seedingStatus && (
                            <span className="px-2 py-0.5 rounded bg-white/80 border border-current/20 font-mono">
                              Aadhaar Seeded: {panMeta.seedingStatus}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Mobile & Contact Widget */}
                <div className="rounded-xl border border-blue-100 bg-blue-50/30 p-5 space-y-5">
                  <div className="flex items-center justify-between border-b border-blue-100/70 pb-3">
                    <span className="text-xs font-bold text-blue-950 uppercase tracking-wider">Contact Details</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 items-start">
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between">
                        <Label className="text-xs font-bold text-slate-700 leading-none">
                          Mobile Number <span className="text-rose-500 font-bold">*</span>
                        </Label>
                      </div>
                      <Input
                        type="text"
                        required
                        maxLength={10}
                        placeholder="10-digit mobile"
                        value={createForm.mobile || ""}
                        onChange={(e) => {
                          setCreateForm({ ...createForm, mobile: e.target.value.replace(/\D/g, "") });
                        }}
                        className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                      />
                    </div>
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center">
                        <Label className="text-xs font-bold text-slate-700 leading-none">
                          Email Address <span className="text-rose-500 font-bold">*</span>
                        </Label>
                      </div>
                      <Input
                        type="email"
                        required
                        placeholder="applicant@domain.com"
                        value={createForm.email || ""}
                        onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                        className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Loan Facility Requirements */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-amber-50 text-amber-600 border border-amber-200 rounded-xl flex items-center justify-center">
                      <Banknote className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Loan Facility & Requirements
                      </h4>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <div className="flex flex-col">
                    <div className="h-5 flex items-center">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        Loan Product <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Select
                      required
                      value={createForm.loan_product_id !== undefined && createForm.loan_product_id !== null ? String(createForm.loan_product_id) : ""}
                      onChange={(e) => handleProductChange(Number(e.target.value))}
                      className="mt-1.5 text-xs sm:text-sm h-9 bg-white"
                    >
                      <option value="">-- Choose Loan Product --</option>
                      {products
                        .filter((p) => {
                          if (!isIndividualConstitution(createForm.constitution)) {
                            const nameLower = (p.name || p.product_name || "").toLowerCase();
                            if (nameLower.includes("home loan") || nameLower.includes("education loan")) {
                              return false;
                            }
                          }
                          return true;
                        })
                        .map((p) => (
                          <option key={p.id} value={p.id}>{p.name || p.product_name}</option>
                        ))}
                    </Select>
                  </div>

                  <div className="flex flex-col">
                    <div className="h-5 flex items-center">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        Loan Type {loanTypes.length > 0 && <span className="text-rose-500 font-bold">*</span>}
                      </Label>
                    </div>
                    <Select
                      required={loanTypes.length > 0}
                      disabled={!createForm.loan_product_id || loanTypes.length === 0}
                      value={createForm.loan_type_id !== undefined && createForm.loan_type_id !== null ? String(createForm.loan_type_id) : ""}
                      onChange={(e) => setCreateForm({ ...createForm, loan_type_id: e.target.value ? Number(e.target.value) : undefined })}
                      className="mt-1.5 text-xs sm:text-sm h-9 bg-white disabled:opacity-50"
                    >
                      <option value="">
                        {createForm.loan_product_id && loanTypes.length === 0
                          ? "-- No Loan Type Applicable --"
                          : "-- Choose Loan Type --"}
                      </option>
                      {loanTypes.map((t) => (
                        <option key={t.id} value={t.id}>{t.name || t.type_name}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="flex flex-col">
                  <div className="h-5 flex items-center">
                    <Label className="text-xs font-bold text-slate-700 leading-none">
                      Loan Purpose <span className="text-rose-500 font-bold">*</span>
                    </Label>
                  </div>
                  <Select
                    required
                    disabled={!createForm.loan_product_id}
                    value={createForm.loan_purpose || ""}
                    onChange={(e) => setCreateForm({ ...createForm, loan_purpose: e.target.value })}
                    className="mt-1.5 text-xs sm:text-sm h-9 bg-white disabled:opacity-50"
                  >
                    <option value="">-- Choose Loan Purpose --</option>
                    {getLoanPurposeOptionsFromApi(
                      loanPurposes,
                      products.find((p) => Number(p.id) === Number(createForm.loan_product_id))?.name ||
                      products.find((p) => Number(p.id) === Number(createForm.loan_product_id))?.product_name,
                      loanTypes.find((t) => Number(t.id) === Number(createForm.loan_type_id))?.name ||
                      loanTypes.find((t) => Number(t.id) === Number(createForm.loan_type_id))?.type_name
                    ).map((purp, idx) => (
                      <option key={idx} value={purp}>{purp}</option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <div className="flex flex-col">
                    <div className="h-5 flex items-center justify-between">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        Required Amount (₹) <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Input
                      type="number"
                      required
                      min={1000}
                      max={30000000}
                      placeholder="100000"
                      value={createForm.loan_amount_required || ""}
                      onChange={(e) => setCreateForm({ ...createForm, loan_amount_required: Number(e.target.value) })}
                      className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                    />
                    {Number(createForm.loan_amount_required) > 0 && (
                      <p className="text-[11px] text-blue-700 font-mono mt-1 font-semibold">
                        Amount: {formatCurrency(Number(createForm.loan_amount_required))}
                      </p>
                    )}
                    {Number(createForm.loan_amount_required) > 30000000 && (
                      <p className="text-xs text-rose-600 font-semibold mt-1">
                        ⚠️ The loan amount should not exceed ₹3 Crore (₹3,00,00,000).
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col">
                    <div className="h-5 flex items-center justify-between">
                      <Label className="text-xs font-bold text-slate-700 leading-none">
                        Tenure (Months) <span className="text-rose-500 font-bold">*</span>
                      </Label>
                    </div>
                    <Input
                      type="number"
                      required
                      min={1}
                      max={360}
                      placeholder="12"
                      value={createForm.loan_period_months || ""}
                      onChange={(e) => setCreateForm({ ...createForm, loan_period_months: Number(e.target.value) })}
                      className="mt-1.5 font-mono text-xs sm:text-sm h-9 bg-white"
                    />
                  </div>
                </div>

                {/* Lead Summary Overview Card */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-xs font-semibold text-slate-900">Application Summary Preview</span>
                    <span className="text-[11px] font-medium text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                      {createForm.constitution || "Individual"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-500">Applicant</p>
                      <p className="font-semibold text-slate-800 truncate">
                        {isIndividualConstitution(createForm.constitution)
                          ? `${createForm.title || ""} ${createForm.first_name || ""} ${createForm.last_name || ""}`.trim() || "--"
                          : createForm.entity_name || "--"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Branch Location</p>
                      <p className="font-semibold text-slate-800 truncate">
                        {branches.find((b) => (b.branch_code || b.id) == createForm.Branch_id)?.branch_name ||
                          createForm.Branch_id ||
                          "--"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Requested Amount</p>
                      <p className="font-semibold text-blue-700 font-mono">
                        {formatCurrency(Number(createForm.loan_amount_required || 0))}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Loan Tenure</p>
                      <p className="font-semibold text-slate-800">
                        {createForm.loan_period_months || 0} Months
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 pt-1 border-t border-slate-200/60 text-[11px] text-slate-600">
                    <span className="flex items-center gap-1.5">
                      {panVerified ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <div className="h-2 w-2 rounded-full bg-slate-300" />}
                      PAN: <span className="font-mono font-medium">{createForm.pan_no || "Pending"}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      {(createForm.mobile || "").length === 10 ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <div className="h-2 w-2 rounded-full bg-slate-300" />}
                      Mobile: <span className="font-mono font-medium">{createForm.mobile || "Pending"}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions Footer */}
            <div className="flex items-center justify-between pt-4 mt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-xs font-medium rounded-lg px-4 py-2"
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={submittingLead || !panVerified}
                title={!panVerified ? "Please verify PAN before creating lead" : undefined}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg px-6 py-2 shadow-sm gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submittingLead ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Creating Lead...
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Create Lead Application
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Detail Modal */}
      {selectedLead && (
        <Modal
          open={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={`Lead Details: ${selectedLead.CustName || selectedLead.lead_uuid}`}
          description={``}
          width="max-w-4xl"
        >
          <div className="space-y-4 text-xs">
            {/* Quick Header Summary */}
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {selectedLead.CustName || `${selectedLead.first_name || ""} ${selectedLead.last_name || ""}`.trim() || selectedLead.lead_uuid}
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-purple-50 text-purple-700 border border-purple-200">
                    {selectedLead.constitution || "—"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                    REF: {selectedLead.application_id || selectedLead.lead_uuid}
                  </span>
                  <StatusBadge status={selectedLead.status || "NEW"} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-slate-50/80 border border-slate-200/60 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Required Amount</p>
                  <p className="font-mono font-bold text-slate-900 text-sm mt-0.5">
                    {formatCurrency(Number(selectedLead.loan_amount_required || 0))}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50/80 border border-slate-200/60 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Product & Type</p>
                  <p className="font-semibold text-slate-800 text-xs mt-0.5 truncate" title={`${selectedLead.product?.name || "—"} • ${selectedLead.loan_type?.name || selectedLead.loanType?.name || "—"}`}>
                    {selectedLead.product?.name || "—"} • {selectedLead.loan_type?.name || selectedLead.loanType?.name || "—"}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50/80 border border-slate-200/60 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Sourcing Partner</p>
                  <p className="font-semibold text-slate-800 text-xs mt-0.5 truncate" title={selectedLead.dsa?.entity_name || selectedLead.dsa?.name || selectedLead.DSACode || "—"}>
                    {selectedLead.dsa?.entity_name || selectedLead.dsa?.name || selectedLead.DSACode || "—"}
                    <span className="font-mono text-slate-500 text-[10px] ml-1">
                      ({selectedLead.DSACode || selectedLead.dsa_code || selectedLead.dsa?.dsa_code || selectedLead.dsa?.code || "—"})
                    </span>
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50/80 border border-slate-200/60 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Branch Location</p>
                  <p className="font-semibold text-slate-800 text-xs mt-0.5 truncate">
                    {selectedLead.branch?.branch_name || selectedLead.Branch_id || "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* SECTION 1: Sourcing & Branch Information */}
            <LeadSectionBlock icon={Building2} title="Sourcing & Branch Information">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <LeadDetailItem label="Branch Location" value={selectedLead.branch?.branch_name || selectedLead.Branch_id || "—"} />
                <LeadDetailItem label="DSA Partner Code" value={selectedLead.DSACode || (selectedLead as any).dsa_code || selectedLead.dsa?.dsa_code || "—"} />
                <LeadDetailItem label="City & State" value={`${selectedLead.city || "—"}, ${selectedLead.state || "—"}`} />
                <LeadDetailItem label="Pincode" value={selectedLead.pincode || "—"} />
              </div>
            </LeadSectionBlock>

            {/* SECTION 2: Identity & Contact Verification */}
            <LeadSectionBlock
              icon={CheckCircle2}
              iconColor="text-emerald-600"
              iconBg="bg-emerald-50 border-emerald-200/80"
              title="Identity & Contact Verification"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <LeadDetailItem
                  label="PAN Number"
                  value={<span className="font-mono uppercase font-bold tracking-wider">{selectedLead.pan_no || "N/A"}</span>}
                  subvalue={
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                      <Check className="h-2.5 w-2.5" /> {formatStatusLabel("PAN Verified")}
                    </span>
                  }
                />
                <LeadDetailItem
                  label="Mobile Number"
                  value={<span className="font-mono">{selectedLead.mobile || "N/A"}</span>}
                />
                <LeadDetailItem
                  label="Email Address"
                  value={<span className="truncate block" title={selectedLead.email}>{selectedLead.email || "N/A"}</span>}
                />
              </div>
            </LeadSectionBlock>

            {/* SECTION 3: Applicant Profile */}
            {selectedLead.constitution === "Individual" || !selectedLead.constitution ? (
              <LeadSectionBlock icon={User} title="Individual Applicant Profile">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <LeadDetailItem
                    label="Applicant Name"
                    value={selectedLead.CustName || `${selectedLead.title || ""} ${selectedLead.first_name || ""} ${selectedLead.middle_name || ""} ${selectedLead.last_name || ""}`.trim()}
                  />
                  <LeadDetailItem label="Gender" value={selectedLead.gender || "MALE"} />
                  <LeadDetailItem label="Date of Birth" value={selectedLead.dob ? formatDate(selectedLead.dob) : "N/A"} />
                  <LeadDetailItem label="Age" value={selectedLead.age !== undefined ? `${selectedLead.age} Years` : "N/A"} />
                  <LeadDetailItem className="sm:col-span-2" label="Residential Address" value={selectedLead.address || "N/A"} />
                  <LeadDetailItem label="Employer / Business Name" value={selectedLead.employer_business_name || "N/A"} />
                  <LeadDetailItem label="Occupation Type" value={selectedLead.employment_type || "Salaried"} />
                  {selectedLead.occupation_type && (
                    <LeadDetailItem label="Nature of Business Activities" value={selectedLead.occupation_type} />
                  )}
                  <LeadDetailItem
                    label="Average Gross Monthly Income"
                    value={<span className="font-mono font-bold text-emerald-600">{formatCurrency(Number(selectedLead.avg_gross_monthly_income || 0))}</span>}
                  />
                  <LeadDetailItem
                    label="Average Net Monthly Income"
                    value={<span className="font-mono font-bold text-emerald-600">{formatCurrency(Number(selectedLead.avg_net_monthly_income || 0))}</span>}
                  />
                  <LeadDetailItem
                    className="sm:col-span-2"
                    label="Monthly Obligation"
                    value={<span className="font-mono font-bold text-amber-600">{formatCurrency(Number(selectedLead.existing_monthly_repayment_obligation || 0))}</span>}
                  />
                </div>
              </LeadSectionBlock>
            ) : (
              <LeadSectionBlock
                icon={Building2}
                iconColor="text-purple-600"
                iconBg="bg-purple-50 border-purple-200/80"
                title="Business Entity Profile"
              >
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <LeadDetailItem label="Entity Name" value={selectedLead.entity_name || selectedLead.CustName || "N/A"} />
                  <LeadDetailItem label="Date of Incorporation" value={selectedLead.doi ? formatDate(selectedLead.doi) : "N/A"} />
                  <LeadDetailItem label="Promoter / Director" value={selectedLead.proprietor_partner_director_name || "N/A"} />
                  <LeadDetailItem label="Business Address" value={selectedLead.business_address || "N/A"} />
                  <LeadDetailItem
                    label="Annual Turnover (Last FY)"
                    value={<span className="font-mono font-bold text-indigo-600">{formatCurrency(Number(selectedLead.annual_gross_turnover_last_fy || 0))}</span>}
                  />
                  <LeadDetailItem
                    label="Avg Annual Gross Income"
                    value={<span className="font-mono font-bold text-emerald-600">{formatCurrency(Number(selectedLead.avg_annual_gross_income || 0))}</span>}
                  />
                  <LeadDetailItem
                    label="Avg Annual Net Income"
                    value={<span className="font-mono font-bold text-emerald-600">{formatCurrency(Number(selectedLead.avg_annual_net_income || 0))}</span>}
                  />
                  <LeadDetailItem
                    label="Monthly Obligation"
                    value={<span className="font-mono font-bold text-amber-600">{formatCurrency(Number(selectedLead.existing_monthly_repayment_obligation || 0))}</span>}
                  />
                </div>
              </LeadSectionBlock>
            )}

            {/* SECTION 4: Loan Requirements */}
            <LeadSectionBlock icon={CreditCard} title="Loan Requirements">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <LeadDetailItem label="Loan Product" value={selectedLead.product?.name || "Loan Product"} />
                <LeadDetailItem label="Loan Type" value={selectedLead.loan_type?.name || selectedLead.loanType?.name || "Standard"} />
                <LeadDetailItem
                  label="Required Amount"
                  value={<span className="font-mono font-bold text-slate-900">{formatCurrency(Number(selectedLead.loan_amount_required || 0))}</span>}
                />
                <LeadDetailItem
                  label="Tenure"
                  value={<span className="font-mono">{selectedLead.loan_period_months} Months</span>}
                />
                <LeadDetailItem className="sm:col-span-4" label="Loan Purpose" value={selectedLead.loan_purpose || "Not Specified"} />
              </div>

              {selectedLead.application_link && selectedLead.application_link !== "NA" && (
                <div className="rounded-lg bg-blue-50/60 border border-blue-100 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-900">Customer Self-Fill Portal Link</p>
                    <p className="font-mono text-xs text-blue-700 truncate mt-0.5 select-all">{selectedLead.application_link}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-white hover:bg-blue-50 text-blue-700 border-blue-200 text-xs shrink-0 font-medium"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedLead.application_link!);
                      toast({ title: "Copied!", description: "Portal link copied to clipboard.", variant: "success" });
                    }}
                  >
                    <Copy className="h-3.5 w-3.5 mr-1" />
                    Copy Link
                  </Button>
                </div>
              )}
            </LeadSectionBlock>

            {/* SECTION 5: Sanction & Disbursement Summary */}
            {(selectedLead.sanction_amount || selectedLead.disbursed_amount || (selectedLead.facilities && selectedLead.facilities.length > 0)) && (
              <LeadSectionBlock
                icon={FileCheck}
                iconColor="text-indigo-600"
                iconBg="bg-indigo-50 border-indigo-200/80"
                title="Sanction & Disbursement Summary"
              >
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <LeadDetailItem
                    label="Sanction Amount"
                    value={<span className="font-mono font-bold text-emerald-600">{formatCurrency(Number(selectedLead.sanction_amount || 0))}</span>}
                  />
                  <LeadDetailItem label="Sanction Status" value={<StatusBadge status={selectedLead.status || "SANCTIONED"} />} />
                  <LeadDetailItem label="Sanction Date" value={selectedLead.sanction_date ? formatDate(selectedLead.sanction_date) : "N/A"} />
                  {!isDsa && (
                    <LeadDetailItem label="Sanction Number" value={<span className="font-mono">{selectedLead.sanction_letter_no || "N/A"}</span>} />
                  )}
                  <LeadDetailItem
                    label="Total Disbursed"
                    value={<span className="font-mono font-bold text-indigo-700">{formatCurrency(Number(selectedLead.disbursed_amount || 0))}</span>}
                  />
                  <LeadDetailItem label="Disbursement Date" value={selectedLead.disbursement_date ? formatDate(selectedLead.disbursement_date) : "N/A"} />
                </div>

                {selectedLead.facilities && selectedLead.facilities.length > 0 && (
                  <div className="pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-2">Disbursed Facility Breakdown</p>
                    <div className="rounded-lg border border-slate-200 overflow-hidden">
                      <table className="w-full bg-white text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                          <tr>
                            <th className="p-2.5">Facility Type</th>
                            <th className="p-2.5">Sanctioned</th>
                            <th className="p-2.5">Disbursed</th>
                            <th className="p-2.5">Account No.</th>
                            <th className="p-2.5">Deviation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium">
                          {selectedLead.facilities.map((f, i) => (
                            <tr key={i} className="hover:bg-slate-50/50">
                              <td className="p-2.5 uppercase">{f.facility_type}</td>
                              <td className="p-2.5 font-mono">{formatCurrency(Number(f.sanctioned_amount || 0))}</td>
                              <td className="p-2.5 font-mono font-bold text-indigo-700">{formatCurrency(Number(f.disbursed_amount || 0))}</td>
                              <td className="p-2.5 font-mono text-slate-600">{f.loan_account_no || "N/A"}</td>
                              <td className="p-2.5">
                                {f.has_deviation ? (
                                  <div className="space-y-1">
                                    <span className="inline-block text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-bold text-[10px]">
                                      {f.deviation_type || "Yes"}{f.deviation_count ? ` (${f.deviation_count})` : ""}
                                    </span>
                                    {Array.isArray(f.deviation_items) && f.deviation_items.length > 0 && (
                                      <ul className="list-disc pl-3.5 text-[11px] text-slate-600 font-normal space-y-0.5">
                                        {f.deviation_items.map((item, idx) => (
                                          <li key={idx}>{item}</li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">None</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </LeadSectionBlock>
            )}

            {/* SECTION 6: Queries & Communication */}
            <LeadSectionBlock
              icon={HelpCircle}
              iconColor="text-amber-600"
              iconBg="bg-amber-50 border-amber-200/80"
              title="Queries & Communication"
              collapsible={true}
              defaultOpen={true}
            >
              <div id="query-thread-section">
                {selectedLead.queries && selectedLead.queries.length > 0 ? (
                  <CollapsibleQueryList
                    queries={selectedLead.queries}
                    responseText={responseText}
                    setResponseText={setResponseText}
                    setActiveQueryId={setActiveQueryId}
                    handleRespondQuerySubmit={handleRespondQuerySubmit}
                  />
                ) : (
                  <p className="text-xs text-slate-400 italic py-1">No queries raised on this lead.</p>
                )}
              </div>
            </LeadSectionBlock>

            {/* SECTION 7: Status Audit Trail */}
            <LeadSectionBlock icon={Clock} title="Status Audit Trail" collapsible={true} defaultOpen={true}>
              <CollapsibleAuditTrail histories={selectedLead.status_histories || []} />
            </LeadSectionBlock>

            {/* SECTION 8 (Checker Only): CBS Status & API Response History */}
            {isBankChecker && (
              <LeadSectionBlock
                icon={ShieldCheck}
                iconColor="text-indigo-600"
                iconBg="bg-indigo-50 border-indigo-200/80"
                title="CBS Status & API Response"
                collapsible={true}
                defaultOpen={Boolean(selectedLead.cbs_status_checks && selectedLead.cbs_status_checks.length > 0)}
              >
                {selectedLead.cbs_status_checks && selectedLead.cbs_status_checks.length > 0 ? (
                  <div className="space-y-3">
                    {(showAllCbsHistory
                      ? selectedLead.cbs_status_checks
                      : selectedLead.cbs_status_checks.slice(0, 1)
                    ).map((chk, idx) => {
                      const badgeMap: Record<string, { label: string; cls: string }> = {
                        MATCHED_READY: chk.is_applied
                          ? { label: `Verified & Applied (${chk.applied_status || chk.detected_outcome || "UPDATED"})`, cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
                          : { label: `Verified — Pending Confirmation (${chk.detected_outcome || "READY"})`, cls: "bg-sky-50 text-sky-700 border-sky-200" },
                        MISMATCH: { label: "PAN / DSA Code Mismatch", cls: "bg-rose-50 text-rose-700 border-rose-200" },
                        NO_RECORDS: { label: "No Records Found in CBS", cls: "bg-amber-50 text-amber-800 border-amber-200" },
                        API_FAILED: { label: "CBS API Failed", cls: "bg-rose-50 text-rose-700 border-rose-200" },
                      };
                      const badge = badgeMap[chk.verification_status] || {
                        label: chk.verification_status,
                        cls: "bg-slate-100 text-slate-700 border-slate-200",
                      };
                      const records = Array.isArray(chk.parsed_records) ? chk.parsed_records : [];
                      const checkerName = chk.checked_by_user?.name || chk.checkedBy?.name || "Checker";

                      return (
                        <div key={chk.id} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border", badge.cls)}>
                                {badge.label}
                              </span>
                              {idx === 0 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  LATEST
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 font-medium">
                              Checked by <strong className="text-slate-700">{checkerName}</strong> • {formatDate(chk.created_at)}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                            <LeadDetailItem label="Loan Account No. (Input)" value={<span className="font-mono font-bold">{chk.loan_account_no}</span>} />
                            <LeadDetailItem label="Last Execution Date" value={formatDate(chk.last_execution_date)} />
                            <LeadDetailItem label="CBS Status / Flag" value={`${chk.cbs_status || "UNKNOWN"}${chk.success_or_failure ? ` (${chk.success_or_failure})` : ""}`} />
                            <LeadDetailItem label="Request Ref UUID" value={<span className="font-mono text-[11px]">{chk.request_uuid || "—"}</span>} />
                          </div>

                          {chk.cbs_message && (
                            <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs text-slate-700">
                              <span className="font-bold text-slate-800">CBS Response Message: </span>
                              {chk.cbs_message}
                            </div>
                          )}

                          {chk.mismatch_reason && (
                            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 font-medium">
                              <span className="font-bold">Validation Reason: </span>
                              {chk.mismatch_reason}
                            </div>
                          )}

                          {records.length > 0 && (
                            <div className="rounded-lg border border-slate-200 overflow-x-auto">
                              <table className="w-full text-left text-[11px]">
                                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                                  <tr>
                                    <th className="p-2">Account No</th>
                                    <th className="p-2">Account Name</th>
                                    <th className="p-2">PAN</th>
                                    <th className="p-2">DSA Code</th>
                                    <th className="p-2">Branch / Scheme</th>
                                    <th className="p-2">Sanction</th>
                                    <th className="p-2">Disbursement</th>
                                    <th className="p-2">Clear Bal.</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {records.map((rec, rIdx) => (
                                    <tr key={rIdx} className="hover:bg-slate-50/50">
                                      <td className="p-2 font-mono font-semibold text-slate-900">
                                        {rec.foracid || "—"}
                                        {rec.cif_id && <div className="text-[10px] text-slate-500">CIF: {rec.cif_id}</div>}
                                      </td>
                                      <td className="p-2 text-slate-800 font-medium">{rec.acct_name || "—"}</td>
                                      <td className="p-2 font-mono font-semibold text-slate-800">{rec.pan || "—"}</td>
                                      <td className="p-2 font-mono text-slate-700">{rec.dsa_code || "—"}</td>
                                      <td className="p-2 text-slate-700">
                                        <div>{rec.br_name || rec.sol_id || "—"}</div>
                                        <div className="text-[10px] text-slate-500">{[rec.schm_type, rec.schm_code].filter(Boolean).join(" / ") || "—"}</div>
                                      </td>
                                      <td className="p-2 font-mono">
                                        <div className="font-bold text-emerald-700">{formatCurrency(Number(rec.sanct_amt || 0))}</div>
                                        <div className="text-[10px] text-slate-500">{rec.sanc_date ? formatDate(rec.sanc_date) : (rec.acct_opn_date ? formatDate(rec.acct_opn_date) : "—")}</div>
                                      </td>
                                      <td className="p-2 font-mono">
                                        <div className="font-bold text-indigo-700">{formatCurrency(Number(rec.disb_amt || 0))}</div>
                                        <div className="text-[10px] text-slate-500">{rec.disb_date ? formatDate(rec.disb_date) : "—"}</div>
                                      </td>
                                      <td className="p-2 font-mono text-slate-700">{formatCurrency(Number(rec.clr_bal_amt || 0))}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {selectedLead.cbs_status_checks.length > 1 && (
                      <div className="flex justify-center pt-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowAllCbsHistory(!showAllCbsHistory)}
                          className="h-7 text-[11px] text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 font-semibold gap-1.5"
                        >
                          <span>
                            {showAllCbsHistory
                              ? "Collapse older CBS checks"
                              : `Show ${selectedLead.cbs_status_checks.length - 1} older CBS check(s)`}
                          </span>
                          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", showAllCbsHistory && "rotate-180")} />
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic py-1">No CBS status checks performed on this lead yet.</p>
                )}
              </LeadSectionBlock>
            )}

            {/* Action Toolbar (Placed after audit trail) */}
            {(() => {
              const normStatus = getNormalizedStatus(selectedLead.status);
              return (
                <div className="pt-3 border-t border-slate-200/80">
                  <div className="flex flex-wrap items-center gap-2">
                    {(isBankMaker || isBankUser) && normStatus === "NEW" && (
                      <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs" onClick={() => handleProcessLead(selectedLead.id!)}>
                        <Check className="h-3.5 w-3.5 mr-1" />
                        Process Lead
                      </Button>
                    )}

                    {isBankUser && !["READY_TO_DISBURSE", "DISBURSED", "REJECTED", "CANCELLED"].includes(normStatus) && (
                      <Button size="sm" variant="outline" className="border-amber-300 text-amber-700 hover:bg-amber-50 text-xs font-semibold" onClick={() => setIsQueryModalOpen(true)}>
                        <HelpCircle className="h-3.5 w-3.5 mr-1 text-amber-600" />
                        Raise Query
                      </Button>
                    )}

                    {isBankChecker && ["IN_PROCESS", "SANCTIONED", "MANUAL_REVIEW", "READY_TO_DISBURSE"].includes(normStatus) && (
                      <Button
                        size="sm"
                        className={cn(
                          "text-white font-semibold text-xs shadow-xs",
                          normStatus === "READY_TO_DISBURSE"
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-indigo-600 hover:bg-indigo-700"
                        )}
                        onClick={() => openCbsCheckModal(selectedLead)}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                        {normStatus === "READY_TO_DISBURSE" ? "Select Deviation & Disburse" : "Check CBS Status"}
                      </Button>
                    )}

                    {isDsa && normStatus === "QUERY" && (
                      <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs" onClick={() => {
                        const el = document.getElementById("query-thread-section");
                        if (el) el.scrollIntoView({ behavior: "smooth" });
                      }}>
                        <HelpCircle className="h-3.5 w-3.5 mr-1" />
                        Respond to Query
                      </Button>
                    )}

                    {!["READY_TO_DISBURSE", "DISBURSED", "REJECTED", "CANCELLED"].includes(normStatus) && (
                      <Button size="sm" variant="outline" className="text-slate-700 border-slate-300 hover:bg-slate-100 text-xs font-medium" onClick={() => handleOpenEditModal(selectedLead)}>
                        <Edit3 className="h-3.5 w-3.5 mr-1 text-slate-500" />
                        Edit Lead
                      </Button>
                    )}

                    {(isBankChecker || isDsa) && !isBankMaker && !["DISBURSED", "REJECTED", "CANCELLED"].includes(normStatus) && (
                      <Button size="sm" variant="outline" className="border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium" onClick={() => setIsRejectModalOpen(true)}>
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Reject
                      </Button>
                    )}

                    {!["DISBURSED", "REJECTED", "CANCELLED"].includes(normStatus) && (
                      <Button size="sm" variant="outline" className="border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium" onClick={() => setIsCancelModalOpen(true)}>
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </Modal>
      )}

      {/* Query Modal */}
      <Modal open={isQueryModalOpen} onClose={() => setIsQueryModalOpen(false)} title="Raise Query on Lead">
        <form onSubmit={handleRaiseQuerySubmit} className="space-y-4 text-sm">
          <div className="flex items-center gap-3 p-3.5 rounded-xl border border-amber-200/80 bg-amber-50/70 text-amber-900">
            <div className="p-2 bg-amber-100 rounded-lg text-amber-700 shrink-0">
              <HelpCircle className="h-5 w-5" />
            </div>
            <p className="font-bold text-sm sm:text-base text-amber-950">Raise Application Query</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Query Type
            </label>
            <Select
              value={queryType}
              onChange={(e) => setQueryType(e.target.value)}
              buttonClassName="focus:border-amber-500 focus:ring-amber-500/20"
            >
              <option value="clarification">Clarification</option>
              <option value="document">Document Missing</option>
              <option value="deviation">Deviation Query</option>
            </Select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Query Text *
              </label>
              <span className={cn("text-[11px] font-medium", queryText.length >= 255 ? "text-rose-600 font-bold" : "text-slate-400")}>
                {queryText.length}/255
              </span>
            </div>
            <textarea
              required
              rows={3}
              maxLength={255}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value.slice(0, 255))}
              className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-sm text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all resize-none min-h-[96px]"
              placeholder="Enter detailed query description or missing document requirements (max 255 chars)..."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsQueryModalOpen(false)}
              className="h-10 px-4.5 text-sm font-semibold rounded-lg border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 px-5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs gap-2"
            >
              <Send className="h-4 w-4" />
              <span>Submit Query</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Check CBS Status & Confirm Modal (Checker Only) */}
      <Modal
        open={isCbsCheckModalOpen}
        onClose={() => {
          if (!checkingCbs && !confirmingCbs && !loadingCbsModalData) {
            setIsCbsCheckModalOpen(false);
          }
        }}
        title={getNormalizedStatus(selectedLead?.status) === "READY_TO_DISBURSE" ? "Select Deviation & Mark Disbursed" : "Check CBS Lead Status"}
        width="max-w-2xl"
      >
        <div className="space-y-4 text-sm">
          {/* Lead Context Header */}
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-100 rounded-lg text-indigo-700 shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="font-bold text-indigo-950">
                  {selectedLead?.CustName || selectedLead?.entity_name || "Lead Application"}
                </p>
                <p className="text-xs text-indigo-700 font-medium">
                  Ref: <span className="font-mono">{selectedLead?.application_id || selectedLead?.lead_uuid}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-1 rounded-md bg-white border border-indigo-200 text-indigo-900 font-mono font-semibold">
                PAN: {selectedLead?.pan_no || "N/A"}
              </span>
              <span className="px-2 py-1 rounded-md bg-white border border-indigo-200 text-indigo-900 font-mono font-semibold">
                DSA: {selectedLead?.dsa?.dsa_code || selectedLead?.DSACode || "N/A"}
              </span>
            </div>
          </div>

          {/* Step 1: Query CBS Form (disabled in READY_TO_DISBURSE) */}
          {getNormalizedStatus(selectedLead?.status) === "READY_TO_DISBURSE" ? (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 flex items-start gap-2.5 text-xs text-indigo-900">
              <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">CBS Disbursement Synced via Daily Cron</p>
                <p className="text-indigo-800 mt-0.5">
                  Re-calling CBS API is disabled for <strong>Ready to Disburse</strong> leads. Review the synced CBS details, select Deviations below, and click <strong>Confirm &amp; Mark Disbursed</strong>.
                </p>
                {loadingCbsModalData && (
                  <p className="mt-2 inline-flex items-center gap-1.5 font-semibold text-indigo-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading synced CBS details...
                  </p>
                )}
              </div>
            </div>
          ) : (
          <form onSubmit={handleCbsStatusQuery} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Loan Account No. (FORACID) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 08280127240"
                  value={cbsLoanAccountNo}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^A-Za-z0-9]/g, "");
                    setCbsLoanAccountNo(val);
                    if (val.length >= 6) {
                      setCbsLoanAccountError(null);
                    }
                  }}
                  className={cn(
                    "w-full h-10 rounded-lg border bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs transition-all",
                    cbsLoanAccountError
                      ? "border-rose-400 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                      : "border-slate-200 hover:border-slate-300 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  )}
                />
                {cbsLoanAccountError && <p className="text-rose-600 font-semibold text-xs mt-1">{cbsLoanAccountError}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Last Execution Date *
                </label>
                <input
                  type="date"
                  required
                  value={cbsExecutionDate}
                  onChange={(e) => setCbsExecutionDate(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  disabled={checkingCbs || confirmingCbs}
                  className="h-9 px-4 text-xs sm:text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs gap-2"
                >
                  {checkingCbs ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Checking CBS Status...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      <span>{activeCbsCheck ? "Re-check CBS Status" : "Fetch CBS Status"}</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* Step 2: Human-Readable Response & Deviation Selection */}
          {activeCbsCheck && (
            <div className="space-y-4">
              {activeCbsCheck.verification_status === "MATCHED_READY" ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>PAN & DSA Code Matched with Lead</span>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 uppercase">
                      Target Status: {activeCbsCheck.detected_outcome}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800">
                    {activeCbsCheck.cbs_message || "CBS returned valid account records."} Review details below and confirm to update the lead.
                  </p>
                </div>
              ) : (
                <div
                  className={cn(
                    "rounded-xl border p-3.5 space-y-1",
                    activeCbsCheck.verification_status === "NO_RECORDS"
                      ? "border-amber-200 bg-amber-50/70 text-amber-900"
                      : "border-rose-200 bg-rose-50/70 text-rose-900"
                  )}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>
                      {activeCbsCheck.verification_status === "MISMATCH"
                        ? "Verification Mismatch — Lead Not Updated"
                        : activeCbsCheck.verification_status === "NO_RECORDS"
                        ? "No Records Found in CBS"
                        : "CBS API Request Failed"}
                    </span>
                  </div>
                  <p className="text-xs font-medium">
                    {activeCbsCheck.mismatch_reason || activeCbsCheck.cbs_message || "Unable to verify CBS details."}
                  </p>
                </div>
              )}

              {/* Human-Readable Returned CBS Records */}
              {Array.isArray(activeCbsCheck.parsed_records) && activeCbsCheck.parsed_records.length > 0 && (
                <div className="rounded-xl border border-slate-200 overflow-x-auto bg-white">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 uppercase tracking-wider">CBS Account & Tranche Details</span>
                    <span className="font-mono text-[11px] text-slate-500">Ref: {activeCbsCheck.request_uuid || "—"}</span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/70 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Account / CIF</th>
                        <th className="p-2.5">Account Name</th>
                        <th className="p-2.5">PAN / DSA</th>
                        <th className="p-2.5">Scheme</th>
                        <th className="p-2.5">Sanction</th>
                        <th className="p-2.5">Disbursement</th>
                        <th className="p-2.5">Clear Bal.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeCbsCheck.parsed_records.map((rec, i) => (
                        <tr key={i}>
                          <td className="p-2.5 font-mono">
                            <div className="font-bold text-slate-900">{rec.foracid || "—"}</div>
                            <div className="text-[10px] text-slate-500">CIF: {rec.cif_id || "—"}</div>
                          </td>
                          <td className="p-2.5">
                            <div className="font-semibold text-slate-800">{rec.acct_name || "—"}</div>
                            <div className="text-[10px] text-slate-500">{rec.br_name || rec.sol_id || "—"}</div>
                          </td>
                          <td className="p-2.5 font-mono">
                            <div className="font-semibold text-slate-800">{rec.pan || "—"}</div>
                            <div className="text-[10px] text-slate-500">{rec.dsa_code || "—"}</div>
                          </td>
                          <td className="p-2.5 text-slate-700">
                            <div>{[rec.schm_type, rec.schm_code].filter(Boolean).join(" / ") || "—"}</div>
                            <div className="text-[10px] text-slate-500">Open: {rec.acct_opn_date ? formatDate(rec.acct_opn_date) : "—"}</div>
                          </td>
                          <td className="p-2.5 font-mono">
                            <div className="font-bold text-emerald-700">{formatCurrency(Number(rec.sanct_amt || 0))}</div>
                            <div className="text-[10px] text-slate-500">{rec.sanc_date ? formatDate(rec.sanc_date) : "—"}</div>
                          </td>
                          <td className="p-2.5 font-mono">
                            <div className="font-bold text-indigo-700">{formatCurrency(Number(rec.disb_amt || 0))}</div>
                            <div className="text-[10px] text-slate-500">{rec.disb_date ? formatDate(rec.disb_date) : "—"}</div>
                          </td>
                          <td className="p-2.5 font-mono text-slate-700">{formatCurrency(Number(rec.clr_bal_amt || 0))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Deviation Selection (when MATCHED_READY and target status is DISBURSED) */}
              {activeCbsCheck.verification_status === "MATCHED_READY" &&
                activeCbsCheck.detected_outcome === "DISBURSED" && (
                  <div className="space-y-3 bg-amber-50/60 p-4 rounded-xl border border-amber-200/80">
                    <div
                      className={cn(
                        "grid gap-3 items-start",
                        hasDeviation === "Yes" ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1"
                      )}
                    >
                      <div>
                        <label className="block text-[11px] font-bold text-amber-900 uppercase tracking-wider mb-2 whitespace-nowrap h-4 flex items-center">
                          Has Deviation? *
                        </label>
                        <Select
                          value={hasDeviation}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setHasDeviation(nextVal);
                            if (nextVal === "No") {
                              setDeviationType("");
                              setDeviationOptions([]);
                              setSelectedDeviations([]);
                              setDeviationSearch("");
                            }
                          }}
                          buttonClassName="border-amber-200 focus:border-amber-500 focus:ring-amber-500/20"
                        >
                          <option value="No">No</option>
                          <option value="Yes">Yes</option>
                        </Select>
                      </div>

                      {hasDeviation === "Yes" && (
                        <div>
                          <label className="block text-[11px] font-bold text-amber-900 uppercase tracking-wider mb-2 whitespace-nowrap h-4 flex items-center">
                            Deviation Type *
                          </label>
                          <Select
                            value={deviationType}
                            required={hasDeviation === "Yes"}
                            onChange={(e) => {
                              const nextType = e.target.value;
                              setDeviationType(nextType);
                              setSelectedDeviations([]);
                              setDeviationSearch("");
                              loadDeviationOptions(nextType);
                            }}
                            buttonClassName="border-amber-200 focus:border-amber-500 focus:ring-amber-500/20"
                          >
                            <option value="">-- Select Deviation Type --</option>
                            {(deviationTypes.length > 0
                              ? deviationTypes.map((dt: any) => dt.meta_value || dt.meta_key)
                              : ["Non-Financial", "Allowed Financial", "Not-allowed Financial"]
                            ).map((label: string) => (
                              <option key={label} value={label}>
                                {label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}

                      {hasDeviation === "Yes" && (
                        <div>
                          <label className="block text-[11px] font-bold text-amber-900 uppercase tracking-wider mb-2 whitespace-nowrap h-4 flex items-center">
                            Deviation Count *
                          </label>
                          <input
                            type="number"
                            readOnly
                            value={selectedDeviations.length}
                            className="w-full h-10 rounded-lg border border-amber-200 bg-amber-100/60 px-3 text-sm text-amber-950 shadow-2xs font-mono font-bold cursor-not-allowed"
                            title="Automatically calculated from selected deviations"
                          />
                        </div>
                      )}
                    </div>

                    {hasDeviation === "Yes" && deviationType && (
                      <div className="space-y-2 pt-2 border-t border-amber-200/70">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-amber-900 uppercase tracking-wider">
                            Deviation List *
                          </label>
                          <div className="flex items-center gap-2 text-xs">
                            {selectedDeviations.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedDeviations([])}
                                className="font-medium text-amber-800 hover:text-amber-950 hover:underline cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900">
                              {selectedDeviations.length} of {deviationOptions.length} selected
                            </span>
                          </div>
                        </div>

                        <div className="rounded-lg border border-amber-200 bg-white overflow-hidden">
                          {deviationOptions.length > 4 && (
                            <div className="p-2 border-b border-slate-100 bg-slate-50/60">
                              <div className="relative">
                                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={deviationSearch}
                                  onChange={(e) => setDeviationSearch(e.target.value)}
                                  placeholder="Search deviations..."
                                  className="h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-amber-500"
                                />
                                {deviationSearch && (
                                  <button
                                    type="button"
                                    onClick={() => setDeviationSearch("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {loadingDeviationOptions ? (
                            <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                              Loading deviations...
                            </div>
                          ) : filteredDeviationOptions.length === 0 ? (
                            <div className="p-4 text-center text-xs text-slate-400">
                              No deviations found for selected type.
                            </div>
                          ) : (
                            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                              {filteredDeviationOptions.map((opt: any) => {
                                const label = String(opt.meta_value || opt.meta_key);
                                const checked = selectedDeviations.includes(label);
                                return (
                                  <label
                                    key={opt.meta_key || label}
                                    className={cn(
                                      "flex items-start gap-2.5 px-3 py-2 text-xs cursor-pointer transition-colors",
                                      checked ? "bg-amber-50/80 text-amber-950 font-semibold" : "text-slate-700 hover:bg-slate-50"
                                    )}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleDeviationItem(label)}
                                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 shrink-0"
                                    />
                                    <span className="leading-snug">{label}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

              {activeCbsCheck.verification_status === "MATCHED_READY" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Checker Remarks (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={cbsConfirmRemarks}
                    onChange={(e) => setCbsConfirmRemarks(e.target.value)}
                    placeholder="Add optional remarks for audit trail..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all resize-none"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80">
            <Button
              type="button"
              variant="outline"
              disabled={checkingCbs || confirmingCbs}
              onClick={() => setIsCbsCheckModalOpen(false)}
              className="h-10 px-4.5 text-sm font-semibold rounded-lg border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs"
            >
              Close
            </Button>
            {activeCbsCheck?.verification_status === "MATCHED_READY" && !activeCbsCheck.is_applied && (
              <Button
                type="button"
                disabled={confirmingCbs}
                onClick={handleCbsConfirmSubmit}
                className="h-10 px-5 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs gap-2"
              >
                {confirmingCbs ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {activeCbsCheck.detected_outcome === "DISBURSED"
                        ? "Confirm & Mark Disbursed"
                        : "Confirm & Mark Sanctioned"}
                    </span>
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal open={isRejectModalOpen} onClose={() => setIsRejectModalOpen(false)} title="Reject Lead Application">
        <form onSubmit={handleRejectSubmit} className="space-y-4 text-sm">
          <div className="flex items-center gap-3 p-3.5 rounded-xl border border-rose-200/80 bg-rose-50/70 text-rose-900">
            <div className="p-2 bg-rose-100 rounded-lg text-rose-700 shrink-0">
              <XCircle className="h-5 w-5" />
            </div>
            <p className="font-bold text-sm sm:text-base text-rose-950">Reject Application</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Rejection Reason *
            </label>
            <textarea
              required
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter detailed reason for rejection (e.g. CIBIL score below policy cutoff, fraud flag, documentation mismatch)..."
              className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-sm text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all resize-none min-h-[96px]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsRejectModalOpen(false)}
              className="h-10 px-4.5 text-sm font-semibold rounded-lg border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 px-5 text-sm font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-xs gap-2"
            >
              <XCircle className="h-4 w-4" />
              <span>Reject Lead</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel Lead Modal */}
      <Modal open={isCancelModalOpen} onClose={() => setIsCancelModalOpen(false)} title="Cancel Lead Application">
        <form onSubmit={handleCancelSubmit} className="space-y-4 text-sm">
          <div className="flex items-center gap-3 p-3.5 rounded-xl border border-rose-200/80 bg-rose-50/70 text-rose-900">
            <div className="p-2 bg-rose-100 rounded-lg text-rose-700 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <p className="font-bold text-sm sm:text-base text-rose-950">Cancel Lead Application</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Cancellation Reason *
            </label>
            <textarea
              required
              rows={3}
              value={cancellationReason}
              onChange={(e) => setCancellationReason(e.target.value)}
              placeholder="Enter reason for cancelling this lead (e.g. Customer requested withdrawal, duplicate application)..."
              className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-sm text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all resize-none min-h-[96px]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCancelModalOpen(false)}
              className="h-10 px-4.5 text-sm font-semibold rounded-lg border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs"
            >
              Back
            </Button>
            <Button
              type="submit"
              className="h-10 px-5 text-sm font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-xs gap-2"
            >
              <AlertTriangle className="h-4 w-4" />
              <span>Confirm Cancellation</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Lead Information Modal */}
      <Modal
        open={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit Lead Information: ${selectedLead?.CustName || selectedLead?.lead_uuid}`}
        width="max-w-2xl"
        bodyClassName={masterLoading ? "overflow-hidden" : ""}
      >
        {masterLoading ? (
          <div className="py-16 flex flex-col items-center justify-center text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center shadow-xs">
              <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Loading Lead Configuration</h3>
              <p className="text-xs text-slate-500 mt-1">Please wait while configuration options are loaded...</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleEditSubmit} className="relative space-y-4 text-sm">
          {editForm.constitution === "Individual" ? (
            /* Individual Edit Fields */
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/70">
                <div className="p-2 rounded-lg bg-blue-50 border border-blue-200/80 text-blue-600 shrink-0">
                  <User className="h-4.5 w-4.5" />
                </div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-xs sm:text-sm">
                  Individual Applicant Details
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.first_name || ""}
                    onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Middle Name
                  </label>
                  <input
                    type="text"
                    value={editForm.middle_name || ""}
                    onChange={(e) => setEditForm({ ...editForm, middle_name: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.last_name || ""}
                    onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={editForm.mobile || ""}
                    onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={editForm.email || ""}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Date of Birth (DOB)
                  </label>
                  <DatePicker
                    value={editForm.dob ? parseDobToIso(editForm.dob) : ""}
                    max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
                    onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Residential Address
                </label>
                <textarea
                  rows={2}
                  value={editForm.address || ""}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  placeholder="Enter full street address, apartment/flat number..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all resize-none min-h-[64px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Occupation Type
                  </label>
                  <input
                    type="text"
                    value={editForm.employment_type || ""}
                    onChange={(e) => setEditForm({ ...editForm, employment_type: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    placeholder="SALARIED / SELF_EMPLOYED"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Average Gross Monthly Income (₹)
                  </label>
                  <input
                    type="number"
                    value={editForm.avg_gross_monthly_income || ""}
                    onChange={(e) => setEditForm({ ...editForm, avg_gross_monthly_income: Number(e.target.value) })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Average Net Monthly Income (₹)
                  </label>
                  <input
                    type="number"
                    value={editForm.avg_net_monthly_income || ""}
                    onChange={(e) => setEditForm({ ...editForm, avg_net_monthly_income: Number(e.target.value) })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Non-Individual Edit Fields */
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/70">
                <div className="p-2 rounded-lg bg-purple-50 border border-purple-200/80 text-purple-600 shrink-0">
                  <Building2 className="h-4.5 w-4.5" />
                </div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-xs sm:text-sm">
                  Non-Individual Entity Details
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Entity Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.entity_name || ""}
                    onChange={(e) => setEditForm({ ...editForm, entity_name: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Proprietor / Partner / Director
                  </label>
                  <input
                    type="text"
                    value={editForm.proprietor_partner_director_name || ""}
                    onChange={(e) => setEditForm({ ...editForm, proprietor_partner_director_name: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={editForm.mobile || ""}
                    onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={editForm.email || ""}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Date of Incorporation (DOI)
                  </label>
                  <DatePicker
                    value={editForm.doi ? parseDobToIso(editForm.doi) : ""}
                    max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}
                    onChange={(e) => setEditForm({ ...editForm, doi: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Registered Business Address
                </label>
                <textarea
                  rows={2}
                  value={editForm.business_address || ""}
                  onChange={(e) => setEditForm({ ...editForm, business_address: e.target.value })}
                  placeholder="Enter registered corporate office or operating business address..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all resize-none min-h-[64px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Annual Gross Turnover (₹)
                </label>
                <input
                  type="number"
                  value={editForm.annual_gross_turnover_last_fy || ""}
                  onChange={(e) => setEditForm({ ...editForm, annual_gross_turnover_last_fy: Number(e.target.value) })}
                  className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>
            </div>
          )}

          {/* Loan Requirement Edit Fields */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/70">
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-600 shrink-0">
                <Banknote className="h-4.5 w-4.5" />
              </div>
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-xs sm:text-sm">
                Loan Requirement Details
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Loan Amount Required (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={editForm.loan_amount_required || ""}
                  onChange={(e) => setEditForm({ ...editForm, loan_amount_required: Number(e.target.value) })}
                  className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Loan Period (Months) *
                </label>
                <input
                  type="number"
                  required
                  value={editForm.loan_period_months || ""}
                  onChange={(e) => setEditForm({ ...editForm, loan_period_months: Number(e.target.value) })}
                  className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold font-mono text-slate-900 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Loan Purpose
                </label>
                <Select
                  value={editForm.loan_purpose || ""}
                  onChange={(e) => setEditForm({ ...editForm, loan_purpose: e.target.value })}
                >
                  <option value="">-- Select Purpose --</option>
                  {getLoanPurposeOptionsFromApi(
                    loanPurposes,
                    selectedLead?.product?.name,
                    selectedLead?.loan_type?.name || selectedLead?.loanType?.name
                  ).map((purp, idx) => (
                    <option key={idx} value={purp}>{purp}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
              className="h-10 px-4.5 text-sm font-semibold rounded-lg border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 px-5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs gap-2"
            >
              <Check className="h-4 w-4" />
              <span>Save Lead Changes</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>

      {/* Confirmation Modal for Branch/Bank User Status Actions */}
      {confirmActionModal && (
        <Modal
          open={confirmActionModal.open}
          onClose={() => setConfirmActionModal(null)}
          title={confirmActionModal.title || "Confirm Action"}
        >
          <div className="space-y-4 text-slate-800 text-xs py-1">
            <div
              className={cn(
                "flex items-start gap-3.5 p-4 rounded-xl border transition-all",
                confirmActionModal.variant === "emerald"
                  ? "bg-emerald-50/70 border-emerald-200/90"
                  : confirmActionModal.variant === "red"
                  ? "bg-rose-50/70 border-rose-200/90"
                  : confirmActionModal.variant === "amber"
                  ? "bg-amber-50/70 border-amber-200/90"
                  : "bg-blue-50/70 border-blue-200/90"
              )}
            >
              <div
                className={cn(
                  "p-2 rounded-xl shrink-0 border shadow-2xs",
                  confirmActionModal.variant === "emerald"
                    ? "bg-emerald-100/80 text-emerald-700 border-emerald-200"
                    : confirmActionModal.variant === "red"
                    ? "bg-rose-100/80 text-rose-700 border-rose-200"
                    : confirmActionModal.variant === "amber"
                    ? "bg-amber-100/80 text-amber-700 border-amber-200"
                    : "bg-blue-100/80 text-blue-700 border-blue-200"
                )}
              >
                {confirmActionModal.variant === "emerald" ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : confirmActionModal.variant === "red" ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : confirmActionModal.variant === "amber" ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <h4
                  className={cn(
                    "font-bold text-sm",
                    confirmActionModal.variant === "emerald"
                      ? "text-emerald-950"
                      : confirmActionModal.variant === "red"
                      ? "text-rose-950"
                      : confirmActionModal.variant === "amber"
                      ? "text-amber-950"
                      : "text-blue-950"
                  )}
                >
                  {confirmActionModal.title || "Action Confirmation"}
                </h4>
                <p
                  className={cn(
                    "mt-1 text-xs font-medium leading-relaxed",
                    confirmActionModal.variant === "emerald"
                      ? "text-emerald-800"
                      : confirmActionModal.variant === "red"
                      ? "text-rose-800"
                      : confirmActionModal.variant === "amber"
                      ? "text-amber-800"
                      : "text-blue-800"
                  )}
                >
                  {confirmActionModal.message || "Do you want to perform this action?"}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmActionModal(null)}
                className="h-9 px-4 text-xs font-semibold rounded-lg border-slate-200 hover:bg-slate-50 text-slate-700 shadow-2xs"
              >
                No, Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const action = confirmActionModal.onConfirm;
                  setConfirmActionModal(null);
                  action();
                }}
                className={cn(
                  "h-9 px-4 text-xs font-semibold rounded-lg text-white shadow-xs transition-all gap-1.5",
                  confirmActionModal.variant === "emerald"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : confirmActionModal.variant === "red"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : confirmActionModal.variant === "amber"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-blue-600 hover:bg-blue-700"
                )}
              >
                <span>{confirmActionModal.confirmLabel || "Yes, Proceed"}</span>
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
// ============================================================================
// Helper Components
// ============================================================================

interface KpiCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  iconBg: string;
  trend?: string | null;
}

function KpiCard({ label, value, icon, iconBg, trend }: KpiCardProps) {
  return (
    <Card className="bg-white border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-slate-950 mt-1">{value}</p>
          {trend && <p className="text-xs text-emerald-600 font-medium mt-1">{trend}</p>}
        </div>
        <div className={`p-3 rounded-xl ${iconBg}`}>
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}
interface FilterBarFilters {
  fromDate: string;
  toDate: string;
  applicationNo: string;
  status: string;
  search: string;
}

interface FilterBarProps {
  onReset: () => void;
  onApply: () => void;
  filters: FilterBarFilters;
  onChange: (filters: FilterBarFilters) => void;
  hasActiveFilters: boolean;
}

function FilterBar({ onReset, onApply, filters, onChange, hasActiveFilters }: FilterBarProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs p-3.5 sm:p-4 space-y-3">
      {/* Filter Inputs Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        {/* Search */}
        <div className="lg:col-span-3">
          <Label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Search
          </Label>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <Input
              type="text"
              placeholder="Name, Mobile, PAN..."
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") onApply();
              }}
              className="w-full !pl-10 pr-8 h-9 text-xs sm:text-sm bg-slate-50/50 hover:bg-white focus:bg-white transition-colors"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, search: "" })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Application ID */}
        <div className="lg:col-span-2">
          <Label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Application ID
          </Label>
          <Input
            type="text"
            placeholder="APP / Ref No."
            value={filters.applicationNo}
            onChange={(e) => onChange({ ...filters, applicationNo: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") onApply();
            }}
            className="w-full h-9 font-mono text-xs sm:text-sm bg-slate-50/50 hover:bg-white focus:bg-white transition-colors"
          />
        </div>

        {/* Status */}
        <div className="lg:col-span-3">
          <Label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Filter Status
          </Label>
          <Select
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value })}
            className="w-full h-9 text-xs sm:text-sm bg-slate-50/50 hover:bg-white focus:bg-white transition-colors"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEW">New Lead / In Maker Queue</option>
            <option value="IN_PROCESS">In Process</option>
            <option value="QUERY">Query Raised</option>
            <option value="SANCTIONED">Sanctioned</option>
            <option value="READY_TO_DISBURSE">Ready to Disburse</option>
            <option value="DISBURSED">Disbursed</option>
            <option value="MANUAL_REVIEW">Manual Review</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>
        </div>

        {/* From Date */}
        <div className="lg:col-span-2">
          <Label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            From Date
          </Label>
          <Input
            type="date"
            value={filters.fromDate}
            onChange={(e) => onChange({ ...filters, fromDate: e.target.value })}
            className="w-full h-9 text-xs bg-slate-50/50 hover:bg-white focus:bg-white transition-colors"
          />
        </div>

        {/* To Date */}
        <div className="lg:col-span-2">
          <Label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            To Date
          </Label>
          <Input
            type="date"
            value={filters.toDate}
            onChange={(e) => onChange({ ...filters, toDate: e.target.value })}
            className="w-full h-9 text-xs bg-slate-50/50 hover:bg-white focus:bg-white transition-colors"
          />
        </div>
      </div>

      {/* Filter Bottom Bar: Active Indicators & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
        <div className="flex items-center gap-2">
          {hasActiveFilters ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse" />
              Active Filters Applied
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 font-medium">
              Filter leads by search, ID, status or date range
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onReset}
              className="h-8 text-xs px-3 border-slate-200 hover:bg-slate-50 text-slate-600 font-medium"
            >
              <RefreshCw className="h-3 w-3 mr-1.5" />
              Reset Filters
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={onApply}
            className="h-8 text-xs px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs"
          >
            <Search className="h-3 w-3 mr-1.5" />
            Apply Filters
          </Button>
        </div>
      </div>
    </div>
  );
}
interface LeadsTableProps {
  leads: any[];
  isLoading: boolean;
  onViewDetail: (id: number) => void;
  onEdit: (lead: any) => void;
  onForwardToChecker: (id: number) => void;
  onRaiseQuery: (lead: any) => void;
  onCheckCbs: (lead: any) => void;
  onReject: (lead: any) => void;
  onCancel: (lead: any) => void;
  currentUser: any;
  isBankUser: boolean;
}

function LeadsTable({ leads, isLoading, onViewDetail, onEdit, onForwardToChecker, onRaiseQuery, onCheckCbs, onReject, onCancel, currentUser, isBankUser }: LeadsTableProps) {
  const getStatusActions = (lead: any) => {
    const actions = [];
    if (isBankUser) {
      if (lead.status === "NEW") {
        actions.push(
          <Button key="forward" size="sm" variant="outline" onClick={() => onForwardToChecker(lead.id)}>
            <ArrowUpDown className="h-3.5 w-3.5 mr-1" />
            Forward
          </Button>
        );
      }
      if (lead.status === "IN_PROCESS" || lead.status === "QUERY") {
        actions.push(
          <Button key="query" size="sm" variant="outline" onClick={() => onRaiseQuery(lead)}>
            <HelpCircle className="h-3.5 w-3.5 mr-1" />
            Query
          </Button>
        );
      }
      if (["IN_PROCESS", "SANCTIONED", "MANUAL_REVIEW", "READY_TO_DISBURSE"].includes(lead.status) && (currentUser?.role || (currentUser as any)?.role_name || "").toLowerCase().includes("checker")) {
        actions.push(
          <Button key="check-cbs" size="sm" className={lead.status === "READY_TO_DISBURSE" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-indigo-600 hover:bg-indigo-700 text-white"} onClick={() => onCheckCbs(lead)}>
            <ShieldCheck className="h-3.5 w-3.5 mr-1" />
            {lead.status === "READY_TO_DISBURSE" ? "Select Deviation & Disburse" : "Check CBS Status"}
          </Button>
        );
      }
      if (["NEW", "IN_PROCESS", "QUERY"].includes(lead.status)) {
        actions.push(
          <Button key="reject" size="sm" variant="outline" className="text-rose-600 hover:bg-rose-50 border-rose-200" onClick={() => onReject(lead)}>
            <XCircle className="h-3.5 w-3.5 mr-1" />
            Reject
          </Button>
        );
      }
    } else {
      // DSA user actions
      if (lead.status === "NEW") {
        actions.push(
          <Button key="edit" size="sm" variant="outline" onClick={() => onEdit(lead)}>
            <Edit3 className="h-3.5 w-3.5 mr-1" />
            Edit
          </Button>
        );
      }
    }
    return actions;
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto mb-2" />
        <p className="text-slate-500">Loading leads...</p>
      </div>
    );
  }

  if (leads.length === 0) {
    return (
      <div className="p-8 text-center">
        <FileText className="h-12 w-12 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-500">No leads found matching your criteria.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-xs">
          <tr>
            <th className="py-3 px-4">Applicant</th>
            <th className="py-3 px-4">Ref ID</th>
            <th className="py-3 px-4">Constitution</th>
            <th className="py-3 px-4">Product / Type</th>
            <th className="py-3 px-4">Amount</th>
            <th className="py-3 px-4">Channel</th>
            <th className="py-3 px-4">Status</th>
            <th className="py-3 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {leads.map((lead) => (
            <tr key={lead.id} className="hover:bg-slate-50/50 transition-colors">
              <td className="py-3 px-4">
                <p className="font-medium text-slate-900">{lead.CustName || `${lead.first_name || ""} ${lead.last_name || ""}`.trim() || lead.entity_name}</p>
              </td>
              <td className="py-3 px-4">
                <p className="text-[11px] font-mono text-slate-500">{lead.application_id || lead.lead_uuid?.slice(0, 13)}</p>
              </td>
              <td className="py-3 px-4">
                <span className={cn(
                  "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                  lead.constitution === "Individual"
                    ? "bg-blue-50 text-blue-700"
                    : "bg-purple-50 text-purple-700"
                )}>
                  {lead.constitution}
                </span>
              </td>
              <td className="py-3 px-4">
                <p className="text-slate-800 truncate max-w-xs">{lead.product?.name || "Loan Product"}</p>
                <p className="text-slate-400 text-[11px] truncate max-w-xs">{lead.loan_type?.name || lead.loanType?.name || "Standard"}</p>
              </td>
              <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                {lead.loan_amount_required ? `₹${Number(lead.loan_amount_required).toLocaleString("en-IN")}` : "—"}
              </td>
              <td className="py-3 px-4 text-slate-600 capitalize">
                {lead.created_by_type || "dsa"}
              </td>
              <td className="py-3 px-4">
                <StatusBadge status={lead.status || "NEW"} />
              </td>
              <td className="py-3 px-4 text-right">
                <div className="flex items-center justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => onViewDetail(lead.id)} className="text-slate-500 hover:text-slate-700">
                    <Eye className="h-4 w-4" />
                  </Button>
                  {getStatusActions(lead)}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t border-slate-200 bg-slate-50/50 text-sm gap-3">
      <div className="flex items-center gap-4 text-slate-600">
        <span>Page <strong className="text-slate-900">{currentPage}</strong> of <strong className="text-slate-900">{totalPages}</strong></span>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronDown className="h-3.5 w-3.5 rotate-180" />
        </Button>
        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
          let pageNum;
          if (totalPages <= 5) {
            pageNum = i + 1;
          } else if (currentPage <= 3) {
            pageNum = i + 1;
          } else if (currentPage >= totalPages - 2) {
            pageNum = totalPages - 4 + i;
          } else {
            pageNum = currentPage - 2 + i;
          }
          return (
            <Button
              key={pageNum}
              variant={currentPage === pageNum ? "primary" : "outline"}
              size="sm"
              onClick={() => onPageChange(pageNum)}
              className="min-w-[36px]"
            >
              {pageNum}
            </Button>
          );
        })}
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

