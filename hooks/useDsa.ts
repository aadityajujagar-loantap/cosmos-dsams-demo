import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/apis/admin";
import { authService } from "@/services/authService";
import { getUserBranchScope, type UserBranchScope } from "@/lib/branch-scope";
import type {
  Dsa,
  DsaDocument,
  DsaActivityHistory,
  DsaWorkBucket,
  StateOption,
  DistrictOption,
  BranchOption,
  SubRegionOption,
  RegionOption,
} from "@/types/dsa";
import { useToast } from "@/components/ui/toast";

function errorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object") {
    const errObj = error as any;
    const data = errObj.response?.data || errObj.data;
    if (data) {
      const details = Array.isArray(data?.error)
        ? data.error.map(String).join(" ")
        : String(data?.error ?? "");
      if (
        details.includes("Table 'cosmos_dsa.dsas' doesn't exist") ||
        details.includes("Base table or view not found")
      ) {
        return "DSA list API is unavailable because the backend database table `dsas` is missing. Run the backend migrations and seed data before retrying.";
      }
      if (typeof data.message === "string" && data.message.trim()) return data.message;
      if (details.trim()) return details;
    }
    if (typeof errObj.message === "string" && errObj.message.trim()) return errObj.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export function normalizeDsaData(dsa: any): any {
  if (!dsa || typeof dsa !== "object") return dsa;

  // 1. Determine GST applicability
  const proofsStr = String(
    dsa.registered_business_proof ||
    dsa.business_license_type ||
    (Array.isArray(dsa.selected_licenses) ? dsa.selected_licenses.join(",") : "") ||
    ""
  ).toUpperCase();

  const hasGstInProof = proofsStr.includes("GST");
  const hasGstNumber = Boolean(dsa.gst && String(dsa.gst).trim().length > 0);
  const isGstApplicable =
    dsa.gst_applicable !== undefined && dsa.gst_applicable !== null
      ? Boolean(dsa.gst_applicable)
      : Boolean(hasGstInProof || hasGstNumber);

  // 2. Age calculation from date_of_birth if age is missing or 0
  let calculatedAge = dsa.age;
  if (
    (calculatedAge === null || calculatedAge === undefined || calculatedAge === 0 || calculatedAge === "") &&
    dsa.date_of_birth
  ) {
    const dob = new Date(dsa.date_of_birth);
    if (!isNaN(dob.getTime())) {
      const today = new Date();
      let ageYears = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
        ageYears--;
      }
      if (ageYears > 0 && ageYears < 120) {
        calculatedAge = ageYears;
      }
    }
  }

  // 3. Education qualification fallback
  const education = dsa.education_qualification || "";

  // 4. Constitution fallback
  const constitution = dsa.constitution || "";

  // 5. Nature of business fallback
  const natureOfBusiness = dsa.nature_of_business || "";

  // 6. Registered Business Proof & Selected Licenses
  let registeredBusinessProof = dsa.registered_business_proof;
  let selectedLicenses = dsa.selected_licenses;
  if (!registeredBusinessProof && Array.isArray(selectedLicenses) && selectedLicenses.length > 0) {
    registeredBusinessProof = selectedLicenses.join(",");
  } else if (registeredBusinessProof && (!selectedLicenses || selectedLicenses.length === 0)) {
    selectedLicenses = registeredBusinessProof.split(",").map((s: string) => s.trim()).filter(Boolean);
  }

  // 7. Business license type & number fallback
  const businessLicenseType =
    dsa.business_license_type ||
    (registeredBusinessProof
      ? registeredBusinessProof.split(",").map((s: string) => s.trim()).join(", ")
      : "");

  const cleanLicense = (val: any) => {
    if (!val || typeof val !== "string") return null;
    const parts = val
      .split(",")
      .map((p) => p.replace(/^(shop\s*act|udyam)\s*:\s*/i, "").trim())
      .filter((p) => Boolean(p) && p !== "Standard Regulatory Compliance");
    return parts.length > 0 ? parts.join(", ") : null;
  };

  const rawUdyam = cleanLicense(dsa.udyam_no);
  const rawShopAct = cleanLicense(dsa.shop_act_no);
  const rawBizLicense = cleanLicense(dsa.business_license_no);

  const isUdyamFormat = (val: string | null) => Boolean(val && /UDYAM-[A-Z]{2}-\d{2}-\d{7}/i.test(val));

  const udyamNo =
    rawUdyam ||
    (proofsStr.includes("UDYAM") && isUdyamFormat(rawBizLicense) ? rawBizLicense : null);
  const shopActNo =
    rawShopAct ||
    (proofsStr.includes("SHOP") && rawBizLicense && !isUdyamFormat(rawBizLicense) ? rawBizLicense : null);

  const businessLicenseNo =
    rawBizLicense ||
    [udyamNo, shopActNo].filter(Boolean).join(", ") ||
    (registeredBusinessProof
      ? `Registered Proofs on File (${registeredBusinessProof.split(",").join(", ")})`
      : "");

  // 8. Contact person & name
  const dsaTypeUpper = String(dsa.dsa_type || dsa.entity_type || (dsa as any).business_type || "").toUpperCase();
  const isEntity = dsaTypeUpper === "ENTITY" || dsaTypeUpper === "NON_INDIVIDUAL";

  const entityName = isEntity ? ((dsa as any).entity_name || (dsa as any).company_name || "") : "";

  const individualName =
    [dsa.first_name, dsa.middle_name, dsa.last_name].filter(Boolean).length > 0
      ? [dsa.applicant_title, dsa.first_name, dsa.middle_name, dsa.last_name].filter(Boolean).join(" ")
      : "";

  const cleanName = dsa.name && dsa.name !== dsa.applicant_title ? dsa.name : "";

  const fullName = isEntity
    ? (entityName || cleanName || dsa.contact_person || "")
    : (individualName || cleanName || entityName || dsa.contact_person || "");

  const contactPerson = dsa.contact_person || (!isEntity ? fullName : "") || "";

  // 9. Branch name
  const branchName =
    dsa.branch_name ||
    dsa.branch?.branch_name ||
    "";
  const branchCode = dsa.branch_code || dsa.branch?.branch_code || "";

  // 10. Business premises ownership
  const businessPremisesOwnership = dsa.business_premises_ownership || "";

  // 11. Prior experience
  const applicantPriorExperience =
    dsa.applicant_prior_experience ||
    (dsa.experience_years
      ? `${dsa.experience_years} years in financial products distribution`
      : "");

  const experienceYears =
    dsa.experience_years !== undefined && dsa.experience_years !== null
      ? String(dsa.experience_years)
      : null;

  const rawDsaCode = dsa.dsa_code;
  const normalizedDsaCode =
    typeof rawDsaCode === "object" && rawDsaCode !== null
      ? (rawDsaCode.code || "")
      : rawDsaCode;

  let normalizedOtherBanksExp = dsa.other_banks_experience;
  if (typeof normalizedOtherBanksExp === "string") {
    try {
      normalizedOtherBanksExp = JSON.parse(normalizedOtherBanksExp);
    } catch {
      normalizedOtherBanksExp = [];
    }
  }
  if (!Array.isArray(normalizedOtherBanksExp) || normalizedOtherBanksExp.length === 0) {
    if (dsa.bank_or_institution_name) {
      normalizedOtherBanksExp = [
        {
          bank_or_institution_name: dsa.bank_or_institution_name,
          empanelment_since_year: dsa.empanelment_since_year,
          empanelled_loan_products: dsa.empanelled_loan_products,
          products_mobilized_last_3_years: dsa.products_mobilized_last_3_years,
          avg_ticket_size_lakhs: dsa.avg_ticket_size_lakhs,
          commission_rate_percent: dsa.commission_rate_percent,
          avg_disbursed_proposals_per_month: dsa.avg_disbursed_proposals_per_month,
        },
      ];
    } else {
      normalizedOtherBanksExp = [];
    }
  }

  const rawCode = dsa.code;
  const normalizedCode =
    typeof rawCode === "object" && rawCode !== null
      ? (rawCode.code || "")
      : rawCode;

  return {
    ...dsa,
    dsa_code: normalizedDsaCode,
    code: normalizedCode,
    entity_name: isEntity ? (dsa.entity_name ?? null) : null,
    name: fullName,
    contact_person: contactPerson,
    gst_applicable: isGstApplicable,
    age: calculatedAge,
    education_qualification: education,
    constitution,
    nature_of_business: natureOfBusiness,
    registered_business_proof: registeredBusinessProof,
    selected_licenses: selectedLicenses,
    business_license_type: businessLicenseType,
    business_license_no: businessLicenseNo,
    udyam_no: udyamNo,
    shop_act_no: shopActNo,
    branch_name: branchName,
    branch_code: branchCode,
    business_premises_ownership: businessPremisesOwnership,
    applicant_prior_experience: applicantPriorExperience,
    experience_years: experienceYears,
    other_banks_experience: normalizedOtherBanksExp,
    last_financial_year: dsa.last_financial_year || null,
    last_fy_net_sales: dsa.last_fy_net_sales !== undefined ? dsa.last_fy_net_sales : null,
    last_fy_net_profit_after_tax: dsa.last_fy_net_profit_after_tax !== undefined ? dsa.last_fy_net_profit_after_tax : null,
  };
}

export function useDsa() {
  const [dsas, setDsas] = useState<Dsa[]>([]);
  const [currentDsa, setCurrentDsa] = useState<Dsa | null>(null);
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [dsaListError, setDsaListError] = useState("");
  const [userBranchScope, setUserBranchScope] = useState<UserBranchScope | null>(null);
  const [pagination, setPagination] = useState({
    total: 0,
    count: 0,
    perPage: 20,
    currentPage: 1,
    totalPages: 1,
  });

  // Dropdowns state
  const [states, setStates] = useState<StateOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [subRegions, setSubRegions] = useState<SubRegionOption[]>([]);
  const [regions, setRegions] = useState<RegionOption[]>([]);

  const { toast } = useToast();

  const fetchDsas = useCallback(
    async (params?: {
      search?: string;
      onboarding_status?: string;
      operational_status?: string;
      tier?: string;
      city?: string;
      state?: string;
      business_type?: string;
      /** Task 22 â€” role-scoped work bucket, filtered server-side. */
      bucket?: DsaWorkBucket;
      per_page?: number;
      page?: number;
      sort_by?: string;
      sort_order?: string;
    }) => {
      setListLoading(true);
      try {
        const user = authService.getUser();
        const demoUser = user ? { id: String(user.id), name: user.name, email: user.email, mobile: user.phone ?? "", code: user.branch_code ?? undefined, role: "" as any } : null;
        const scope = await getUserBranchScope(demoUser);
        setUserBranchScope(scope);

        const effectiveBranchIds =
          scope.isBranchRestricted && scope.activeBranchIds && scope.activeBranchIds.length > 0
            ? scope.activeBranchIds
            : (scope.isBranchRestricted && scope.branchIds.length > 0 ? scope.branchIds : undefined);

        const fetchQuery = effectiveBranchIds
          ? { ...params, branch_ids: effectiveBranchIds }
          : params;

        const response = await adminApi.getDsas(fetchQuery);
        setDsaListError("");

        const items = (response.data.items || []).map(normalizeDsaData);
        setDsas(items);
        setPagination({
          total: response.data.pagination.total,
          count: response.data.pagination.count,
          perPage: response.data.pagination.per_page,
          currentPage: response.data.pagination.current_page,
          totalPages: response.data.pagination.total_pages,
        });
        return items;
      } catch (error: unknown) {
        if (error && typeof error === "object" && "status" in error && (error as { status?: unknown }).status === 401) {
          return [];
        }
        const message = errorMessage(error, "Failed to load DSA list.");
        setDsaListError(message);
        setDsas([]);
        setPagination({
          total: 0,
          count: 0,
          perPage: params?.per_page ?? 20,
          currentPage: params?.page ?? 1,
          totalPages: 1,
        });
        toast({
          title: "Error listing partners",
          description: message,
          variant: "warning",
        });
        return [];
      } finally {
        setListLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onBranchOrUserChange = () => {
      fetchDsas();
    };
    window.addEventListener("branch:change", onBranchOrUserChange);
    window.addEventListener("user:refreshed", onBranchOrUserChange);
    return () => {
      window.removeEventListener("branch:change", onBranchOrUserChange);
      window.removeEventListener("user:refreshed", onBranchOrUserChange);
    };
  }, [fetchDsas]);

  const fetchDsaDetail = useCallback(
    async (idOrCode: number | string) => {
      setLoading(true);
      try {
        const user = authService.getUser();
        const demoUser = user ? { id: String(user.id), name: user.name, email: user.email, mobile: user.phone ?? "", code: user.branch_code ?? undefined, role: "" as any } : null;
        const [scope, response] = await Promise.all([
          getUserBranchScope(demoUser).catch(() => null),
          adminApi.getDsaDetail(idOrCode),
        ]);
        if (scope) setUserBranchScope(scope);
        const normalized = normalizeDsaData(response.data);
        setCurrentDsa(normalized);
        return normalized;
      } catch (error: unknown) {
        toast({
          title: "Error loading partner details",
          description: errorMessage(error, "Failed to fetch DSA profile details."),
          variant: "warning",
        });
        return null;
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  const createDsa = useCallback(
    async (payload: Partial<Dsa>) => {
      setActionLoading(true);
      try {
        const response = await adminApi.createDsa(payload);
        toast({
          title: "Onboarding initiated",
          description: "DSA partner onboarding request registered successfully.",
          variant: "success",
        });
        return normalizeDsaData(response.data);
      } catch (error: unknown) {
        toast({
          title: "Registration failed",
          description: errorMessage(error, "Failed to submit DSA onboarding request."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const updateDsaProfile = useCallback(
    async (idOrCode: number | string, payload: Partial<Dsa> & { action?: string; remarks?: string; query?: string }) => {
      setActionLoading(true);
      try {
        const response = await adminApi.updateDsaProfile(idOrCode, payload);
        const normalized = normalizeDsaData(response.data);
        setCurrentDsa(normalized);
        toast({
          title: "Profile updated",
          description: "DSA profile updated successfully.",
          variant: "success",
        });
        return normalized;
      } catch (error: unknown) {
        toast({
          title: "Profile update failed",
          description: errorMessage(error, "Failed to save profile changes."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const updateDsaEntityDetails = useCallback(
    async (
      idOrCode: number | string,
      payload: {
        establishment_year?: number | null;
        key_person_details?: string | null;
        associate_concerns?: Array<{
          associate_name?: string;
          associate_address?: string;
          associate_constitution?: string;
          associate_nature_of_business?: string;
        }>;
      }
    ) => {
      setActionLoading(true);
      try {
        const response = await adminApi.updateDsaEntityDetails(idOrCode, payload);
        const normalized = normalizeDsaData(response.data);
        setCurrentDsa(normalized);
        toast({
          title: "Details updated",
          description: "Associate concerns & entity details updated successfully.",
          variant: "success",
        });
        return normalized;
      } catch (error: unknown) {
        toast({
          title: "Update failed",
          description: errorMessage(error, "Failed to save associate concerns & entity details."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const submitMakerApplication = useCallback(
    async (idOrCode: number | string, remarks?: string) => {
      setActionLoading(true);
      try {
        const response = await adminApi.submitMakerApplication(idOrCode, { remarks });
        toast({
          title: "Submitted to Checker",
          description: "Application successfully submitted to Checker.",
          variant: "success",
        });
        if (response.data?.dsa) {
          setCurrentDsa(normalizeDsaData(response.data.dsa));
        }
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Submission failed",
          description: errorMessage(error, "Failed to submit application to Checker."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const submitCheckerApplication = useCallback(
    async (idOrCode: number | string, payload?: { remarks?: string; dd_note?: any }) => {
      setActionLoading(true);
      try {
        const response = await adminApi.submitCheckerApplication(idOrCode, payload);
        toast({
          title: "Application Recommended",
          description: "Application successfully submitted to Sub-Region Head.",
          variant: "success",
        });
        if (response.data?.dsa) {
          setCurrentDsa(normalizeDsaData(response.data.dsa));
        }
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Submission failed",
          description: errorMessage(error, "Failed to submit application to Sub-Region Head."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const updateWorkflowAction = useCallback(
    async (
      idOrCode: number | string,
      payload: {
        action: "RECOMMEND" | "APPROVE" | "REJECT" | "REVERT" | "CALL_BACK" | "RE_ALLOCATE" | "FORWARD" | "QUERY" | "RESUBMIT";
        remarks?: string;
        query?: string;
        target_user_id?: number;
        confirmed?: boolean;
      }
    ) => {
      setActionLoading(true);
      try {
        const response = await adminApi.updateWorkflowAction(idOrCode, payload);
        const isConfirmReq =
          (response as any)?.status === "confirmation_required" ||
          (response as any)?.requires_confirmation === true;

        if (isConfirmReq) {
          return response;
        }

        toast({
          title: `Action [${payload.action}] processed`,
          description: response.message || "Workflow updated successfully.",
          variant: "success",
        });
        if (response.data) {
          setCurrentDsa(normalizeDsaData(response.data));
        }
        return response.data || response;
      } catch (error: unknown) {
        toast({
          title: `Action failed`,
          description: errorMessage(error, "Failed to process workflow action."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const raiseDsaQuery = useCallback(
    async (
      idOrCode: number | string,
      payload: { remarks: string; query?: string }
    ) => {
      setActionLoading(true);
      try {
        const response = await adminApi.raiseDsaQuery(idOrCode, payload);
        toast({
          title: "Query raised to Maker",
          description:
            response.message ||
            "Case returned to the Level 1 Maker for resolution.",
          variant: "success",
        });
        if (response.data) {
          setCurrentDsa(normalizeDsaData(response.data));
        }
        return response.data || response;
      } catch (error: unknown) {
        toast({
          title: "Query failed",
          description: errorMessage(error, "Failed to raise query to Maker."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const fetchDeviationReport = useCallback(
    async (idOrCode: number | string) => {
      try {
        const response = await adminApi.getDdReviewReport(idOrCode);
        return response.data;
      } catch {
        try {
          const fallback = await adminApi.getCheckerDdReviewReport(idOrCode);
          return fallback.data;
        } catch {
          return null;
        }
      }
    },
    []
  );

  const triggerCheckerVerification = useCallback(
    async (idOrCode: number | string, code: string, context?: Record<string, any>) => {
      setActionLoading(true);
      try {
        const response = await adminApi.triggerCheckerVerification(idOrCode, code, context);
        toast({
          title: `Verification [${code}] executed`,
          description: response.message || "Verification completed successfully.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        const msg = errorMessage(error, `Failed to execute verification [${code}].`);
        const isUnauthorized =
          msg.toLowerCase().includes("unauthorized") ||
          msg.toLowerCase().includes("only checker") ||
          (error as any)?.response?.status === 400 ||
          (error as any)?.response?.status === 401 ||
          (error as any)?.response?.status === 403;

        if (!isUnauthorized) {
          toast({
            title: `Verification [${code}] failed`,
            description: msg,
            variant: "destructive",
          });
        }
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const fetchCheckerDdNote = useCallback(
    async (idOrCode: number | string) => {
      try {
        const response = await adminApi.getCheckerDdNote(idOrCode);
        return response.data;
      } catch {
        return null;
      }
    },
    []
  );

  const saveCheckerDdNote = useCallback(
    async (idOrCode: number | string, payload: any) => {
      setActionLoading(true);
      try {
        const response = await adminApi.saveCheckerDdNote(idOrCode, payload);
        toast({
          title: "Due Diligence Note Saved",
          description: "DD Note draft updated successfully.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Failed to save DD Note",
          description: errorMessage(error, "Could not save Due Diligence Note."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const generateCheckerDdReviewReport = useCallback(
    async (
      idOrCode: number | string,
      payload?: {
        observations?: string;
        remarks?: string;
        exception_remarks?: string;
        recommendation?: string;
        structured_data?: any;
      }
    ) => {
      setActionLoading(true);
      try {
        const response = await adminApi.generateCheckerDdReviewReport(idOrCode, payload);
        toast({
          title: "Due Diligence Report Generated",
          description: response.message || "Due Diligence and Deviation Report generated successfully.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Report Generation Notice",
          description: errorMessage(error, "Failed to generate Due Diligence Review Report."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const fetchCheckerReviewReport = useCallback(
    async (idOrCode: number | string, evaluationId?: string) => {
      try {
        const response = await adminApi.getCheckerDdReviewReport(idOrCode, evaluationId);
        return response.data;
      } catch {
        return null;
      }
    },
    []
  );

  const fetchMakerBucket = useCallback(
    async (params?: { page?: number; per_page?: number; search?: string; status?: string; dsa_type?: string }) => {
      try {
        const response = await adminApi.getMakerBucket(params);
        if (response.data && Array.isArray(response.data.items)) {
          response.data.items = response.data.items.map(normalizeDsaData);
        }
        return response.data;
      } catch {
        return null;
      }
    },
    []
  );

  const fetchCheckerBucket = useCallback(
    async (params?: { page?: number; per_page?: number }) => {
      try {
        const response = await adminApi.getCheckerBucket(params);
        if (response.data && Array.isArray(response.data.items)) {
          response.data.items = response.data.items.map(normalizeDsaData);
        }
        return response.data;
      } catch {
        return null;
      }
    },
    []
  );

  const updateDsaStatus = useCallback(
    async (
      idOrCode: number | string,
      payload: { onboarding_status?: string; operational_status?: string; reason: string }
    ) => {
      setActionLoading(true);
      try {
        const response = await adminApi.updateDsaStatus(idOrCode, payload);
        const normalized = normalizeDsaData(response.data);
        setCurrentDsa(normalized);
        toast({
          title: "Status updated",
          description: "DSA lifecycle status has been updated.",
          variant: "success",
        });
        return normalized;
      } catch (error: unknown) {
        toast({
          title: "Status update failed",
          description: errorMessage(error, "Failed to change lifecycle status."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const generateAgreement = useCallback(
    async (idOrCode: number | string) => {
      setActionLoading(true);
      try {
        const response = await adminApi.generateDsaAgreement(idOrCode);
        toast({
          title: "Agreement generated",
          description: "DSA Master Service Agreement PDF created.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Agreement generation failed",
          description: errorMessage(error, "Failed to generate PDF agreement."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const downloadAgreement = useCallback(
    async (idOrCode: number | string) => {
      try {
        const response = await adminApi.downloadDsaAgreement(idOrCode);
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Download failed",
          description: errorMessage(error, "Could not fetch agreement details."),
          variant: "warning",
        });
        return null;
      }
    },
    [toast]
  );

  const uploadSignedAgreement = useCallback(
    async (idOrCode: number | string, file: File) => {
      setActionLoading(true);
      try {
        const response = await adminApi.uploadSignedAgreement(idOrCode, file);
        toast({
          title: "Agreement uploaded",
          description: "Signed agreement successfully uploaded. DSA activated.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Upload failed",
          description: errorMessage(error, "Failed to upload signed agreement file."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const fetchDsaAgreement = useCallback(
    async (idOrCode: number | string) => {
      try {
        const response = await adminApi.getDsaAgreement(idOrCode);
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Agreement fetch failed",
          description: errorMessage(error, "Could not fetch Master Agreement details."),
          variant: "warning",
        });
        return null;
      }
    },
    [toast]
  );

  const fetchSignedAgreementReview = useCallback(
    async (idOrCode: number | string) => {
      try {
        const response = await adminApi.getSignedAgreementReview(idOrCode);
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Review fetch failed",
          description: errorMessage(error, "Could not fetch signed agreement review details."),
          variant: "warning",
        });
        return null;
      }
    },
    [toast]
  );

  const verifySignedAgreement = useCallback(
    async (
      idOrCode: number | string,
      payload: { action: "APPROVE" | "REJECT" | "approve" | "reject"; remarks?: string }
    ) => {
      setActionLoading(true);
      try {
        const response = await adminApi.verifySignedAgreement(idOrCode, payload);
        const isApprove = payload.action.toUpperCase() === "APPROVE";
        toast({
          title: isApprove ? "Agreement Verified & DSA Activated" : "Agreement Rejected",
          description: response.message || (isApprove ? "DSA partner activated successfully." : "Re-upload link sent to partner."),
          variant: isApprove ? "success" : "info",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Verification failed",
          description: errorMessage(error, "Failed to submit signed agreement decision."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const approveSignedAgreement = useCallback(
    async (idOrCode: number | string, remarks?: string) => {
      setActionLoading(true);
      try {
        const response = await adminApi.approveSignedAgreement(idOrCode, remarks);
        toast({
          title: "Agreement Approved & DSA Activated",
          description: response.message || "Signed agreement verified. DSA partner is now ACTIVE.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Approval failed",
          description: errorMessage(error, "Failed to approve signed agreement."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const uploadDsaDocument = useCallback(
    async (idOrCode: number | string, payload: { file: File; document_type: string; document_title?: string; owner_name?: string; remarks?: string; financial_year?: string; replace_document_id?: number }) => {
      setActionLoading(true);
      try {
        const response = await adminApi.uploadDsaDocument(idOrCode, payload);
        toast({
          title: "Document uploaded",
          description: "File uploaded successfully.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Upload failed",
          description: errorMessage(error, "Failed to upload document file."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const updateDsaDocumentStatus = useCallback(
    async (idOrCode: number | string, payload: { document_id: number; status: string; remarks?: string }) => {
      setActionLoading(true);
      try {
        const response = await adminApi.updateDsaDocumentStatus(idOrCode, payload);
        setCurrentDsa((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            documents: (prev.documents || []).map((doc: any) =>
              String(doc.id) === String(payload.document_id)
                ? {
                    ...doc,
                    status: response.data?.current_status ?? payload.status,
                    document_title: response.data?.document_title ?? doc.document_title ?? null,
                    remarks: response.data?.remarks ?? doc.remarks ?? payload.remarks,
                  }
                : doc
            ),
          };
        });
        toast({
          title: "Document verified",
          description: "Document verification status updated.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Verification failed",
          description: errorMessage(error, "Failed to update verification status."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  const deleteDsaDocument = useCallback(
    async (idOrCode: number | string, payload: { document_id: number }) => {
      setActionLoading(true);
      try {
        const response = await adminApi.deleteDsaDocument(idOrCode, payload);
        setCurrentDsa((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            documents: (prev.documents || []).filter(
              (doc: any) => String(doc.id) !== String(payload.document_id)
            ),
          };
        });
        toast({
          title: "Document deleted",
          description: "Document removed successfully.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Deletion failed",
          description: errorMessage(error, "Failed to remove document record."),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  // â”€â”€ Task 22: Case Assignment, User-Level Locking & Activity History â”€â”€â”€â”€â”€â”€â”€â”€

  const fetchApprovalHistory = useCallback(
    async (idOrCode: number | string): Promise<DsaActivityHistory | null> => {
      try {
        const response = await adminApi.getApprovalHistory(idOrCode);
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Activity history unavailable",
          description: errorMessage(
            error,
            "Could not load the case activity history.",
          ),
          variant: "warning",
        });
        return null;
      }
    },
    [toast]
  );

  const acquireCase = useCallback(
    async (idOrCode: number | string, remarks?: string) => {
      setActionLoading(true);
      try {
        const response = await adminApi.acquireCase(
          idOrCode,
          remarks ? { remarks } : {},
        );
        if (typeof window !== "undefined") {
          localStorage.setItem("active_locked_dsa_case_id", String(idOrCode));
        }
        toast({
          title: "Case acquired",
          description:
            response.message ||
            "You now hold an exclusive lock on this case.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Case already locked",
          description: errorMessage(
            error,
            "This case is currently being processed by another user.",
          ),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  // â”€â”€ Task 20C: CALL_BACK & RE-allocate candidate picker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Deliberately surfaces the backend's own validation message (e.g. "Only
  // Levels L3, L4, and L5 are allowed") instead of swallowing it, so the UI can
  // explain why the list is unavailable instead of showing an empty picker.

  const fetchEligibleUsers = useCallback(
    async (
      idOrCode: number | string,
      action: "RE_ALLOCATE" | "FORWARD" = "RE_ALLOCATE"
    ) => {
      try {
        const response = await adminApi.getEligibleUsers(idOrCode, action);
        return response.data ?? null;
      } catch (error: unknown) {
        toast({
          title: "Eligible users unavailable",
          description: errorMessage(
            error,
            "Could not load the list of eligible users for this action."
          ),
          variant: "warning",
        });
        return null;
      }
    },
    [toast]
  );

  const releaseCase = useCallback(
    async (idOrCode: number | string, remarks?: string) => {
      setActionLoading(true);
      try {
        const response = await adminApi.releaseCase(
          idOrCode,
          remarks ? { remarks } : {},
        );
        if (typeof window !== "undefined") {
          localStorage.removeItem("active_locked_dsa_case_id");
        }
        toast({
          title: "Case released (un-acquired)",
          description:
            response.message ||
            "You no longer hold this case. It is back in the eligible queue for your stage.",
          variant: "success",
        });
        return response.data;
      } catch (error: unknown) {
        toast({
          title: "Release failed",
          description: errorMessage(
            error,
            "Failed to release the case lock.",
          ),
          variant: "warning",
        });
        return null;
      } finally {
        setActionLoading(false);
      }
    },
    [toast]
  );

  // â”€â”€ Location Dropdowns â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  const fetchStatesDropdown = useCallback(async () => {
    try {
      const response = await adminApi.getStatesDropdown();
      setStates(response.data);
      return response.data;
    } catch {
      return [];
    }
  }, []);

  const fetchDistrictsDropdown = useCallback(async (stateCode: string) => {
    try {
      const response = await adminApi.getDistrictsDropdown(stateCode);
      setDistricts(response.data);
      return response.data;
    } catch {
      return [];
    }
  }, []);

  const fetchBranchesDropdown = useCallback(async (districtCode: string) => {
    try {
      const response = await adminApi.getBranchesDropdown(districtCode);
      setBranches(response.data);
      return response.data;
    } catch {
      return [];
    }
  }, []);

  const fetchSubRegionsDropdown = useCallback(async () => {
    try {
      const response = await adminApi.getSubRegionsDropdown();
      setSubRegions(response.data);
      return response.data;
    } catch {
      return [];
    }
  }, []);

  const fetchRegionsDropdown = useCallback(async () => {
    try {
      const response = await adminApi.getRegionsDropdown();
      setRegions(response.data);
      return response.data;
    } catch {
      return [];
    }
  }, []);

  return {
    dsas,
    currentDsa,
    loading,
    listLoading,
    actionLoading,
    dsaListError,
    userBranchScope,
    pagination,
    states,
    districts,
    branches,
    subRegions,
    regions,
    fetchDsas,
    fetchDsaDetail,
    createDsa,
    updateDsaProfile,
    updateDsaEntityDetails,
    submitMakerApplication,
    submitCheckerApplication,
    updateWorkflowAction,
    raiseDsaQuery,
    fetchDeviationReport,
    generateCheckerDdReviewReport,
    triggerCheckerVerification,
    fetchCheckerDdNote,
    saveCheckerDdNote,
    fetchCheckerReviewReport,
    fetchMakerBucket,
    fetchCheckerBucket,
    updateDsaStatus,
    generateAgreement,
    downloadAgreement,
    uploadSignedAgreement,
    fetchDsaAgreement,
    fetchSignedAgreementReview,
    verifySignedAgreement,
    approveSignedAgreement,
    uploadDsaDocument,
    updateDsaDocumentStatus,
    deleteDsaDocument,
    fetchApprovalHistory,
    fetchEligibleUsers,
    acquireCase,
    releaseCase,
    fetchStatesDropdown,
    fetchDistrictsDropdown,
    fetchBranchesDropdown,
    fetchSubRegionsDropdown,
    fetchRegionsDropdown,
    setCurrentDsa,
    setDistricts,
    setBranches,
  };
}
