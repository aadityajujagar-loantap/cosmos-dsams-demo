"use client";

import React, { useEffect, useState } from "react";
import { Tabs } from "@/components/ui/primitives";
import { isAgentPortal, DSA_PORTAL_ROLES } from "@/lib/portal";
import { authService } from "@/services/authService";
import { CommissionPeriodsView } from "@/components/finance/CommissionPeriodsView";
import { CommissionRunView } from "@/components/finance/CommissionRunView";
import { CommissionBatchesView } from "@/components/finance/CommissionBatchesView";
import { CommissionMakerBucketView } from "@/components/finance/CommissionMakerBucketView";
import { CommissionCheckerBucketView } from "@/components/finance/CommissionCheckerBucketView";
import { InvoicesView } from "@/components/finance/InvoicesView";
import { CbsReconciliationView } from "@/components/finance/CbsReconciliationView";
import { LowerTdsCertificatesView } from "@/components/finance/LowerTdsCertificatesView";
import { QuarterlyTdsCertificatesView } from "@/components/finance/QuarterlyTdsCertificatesView";
import type { CommissionPeriod } from "@/types/finance";

const MAKER_TAB_ROLES = [
  "finance maker", "finance_maker",
  "admin", "super_admin", "super admin",
  "ho_credit_officer", "ho credit officer", "ho_credit_head", "ho credit head",
];

const CHECKER_TAB_ROLES = [
  "finance checker", "finance_checker",
  "admin", "super_admin", "super admin",
  "ho_credit_officer", "ho credit officer", "ho_credit_head", "ho credit head",
];

export function FinanceDashboard({
  initialTab = "invoices",
}: {
  initialTab?:
    | "periods"
    | "run"
    | "batches"
    | "maker-bucket"
    | "checker-bucket"
    | "invoices"
    | "cbs"
    | "tds-certificates"
    | "quarterly-form16a";
}) {
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [selectedPeriodForRun, setSelectedPeriodForRun] = useState<CommissionPeriod | null>(null);
  const [isDsa, setIsDsa] = useState(isAgentPortal);
  const [canSeeMakerTab, setCanSeeMakerTab] = useState(false);
  const [canSeeCheckerTab, setCanSeeCheckerTab] = useState(false);

  useEffect(() => {
    const roles = authService.getRoles();
    const normalizedRoles = roles.map((r) => r.trim().toLowerCase());
    const hasDsaRole = roles.some((r) => (DSA_PORTAL_ROLES as readonly string[]).includes(r));
    const nextIsDsa = isAgentPortal || hasDsaRole;
    setIsDsa(nextIsDsa);

    const hasAdmin =
      normalizedRoles.includes("admin") ||
      normalizedRoles.includes("super_admin") ||
      normalizedRoles.includes("super admin");
    const hasHoCredit =
      normalizedRoles.includes("ho_credit_officer") ||
      normalizedRoles.includes("ho credit officer") ||
      normalizedRoles.includes("ho_credit_head") ||
      normalizedRoles.includes("ho credit head");
    const hasFinanceMaker =
      normalizedRoles.includes("finance maker") || normalizedRoles.includes("finance_maker");
    const hasFinanceChecker =
      normalizedRoles.includes("finance checker") || normalizedRoles.includes("finance_checker");
    const isBlockedDual = !hasAdmin && !hasHoCredit && hasFinanceMaker && hasFinanceChecker;

    const hasMakerTab =
      !nextIsDsa && !isBlockedDual && normalizedRoles.some((r) => MAKER_TAB_ROLES.includes(r));
    const hasCheckerTab =
      !nextIsDsa && !isBlockedDual && normalizedRoles.some((r) => CHECKER_TAB_ROLES.includes(r));
    setCanSeeMakerTab(hasMakerTab);
    setCanSeeCheckerTab(hasCheckerTab);

    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      const allowedTabs = nextIsDsa
        ? ["invoices", "batches", "tds-certificates", "quarterly-form16a"]
        : [
            "invoices",
            ...(hasMakerTab ? ["maker-bucket"] : []),
            ...(hasCheckerTab ? ["checker-bucket"] : []),
            "periods",
            "run",
            "batches",
            "cbs",
            "tds-certificates",
            "quarterly-form16a",
          ];
      if (tabParam && allowedTabs.includes(tabParam)) {
        setActiveTab(tabParam);
      } else if (!allowedTabs.includes(initialTab)) {
        setActiveTab(hasCheckerTab && !hasMakerTab ? "checker-bucket" : "invoices");
      }
    }
  }, [initialTab]);

  const tabs = isDsa
    ? [
        { label: "My Invoices", value: "invoices" },
        { label: "Commission Batches", value: "batches" },
        { label: "Lower TDS Certificates", value: "tds-certificates" },
        { label: "Quarterly Form 16A", value: "quarterly-form16a" },
      ]
    : [
        { label: "Invoices & Payouts", value: "invoices" },
        ...(canSeeMakerTab ? [{ label: "Maker Bucket", value: "maker-bucket" }] : []),
        ...(canSeeCheckerTab ? [{ label: "Checker Bucket", value: "checker-bucket" }] : []),
        { label: "Billing Periods", value: "periods" },
        { label: "Run Commission", value: "run" },
        { label: "Finalized Batches", value: "batches" },
        { label: "CBS Reconciliation", value: "cbs" },
        { label: "Lower TDS Certificates", value: "tds-certificates" },
        { label: "Quarterly Form 16A", value: "quarterly-form16a" },
      ];

  const handleSelectPeriodForRun = (period: CommissionPeriod) => {
    setSelectedPeriodForRun(period);
    setActiveTab("run");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isDsa ? "Commission & Invoicing Portal" : "Commission, Invoicing & CBS Reconciliation"}
          </h1>
        </div>
      </div>

      <div className="w-full">
        <Tabs tabs={tabs} value={activeTab} onChange={(val) => setActiveTab(val)} />
      </div>

      <div className="mt-4">
        {activeTab === "invoices" && <InvoicesView isDsaUser={isDsa} />}
        {activeTab === "periods" && !isDsa && (
          <CommissionPeriodsView onSelectPeriodForRun={handleSelectPeriodForRun} />
        )}
        {activeTab === "run" && !isDsa && (
          <CommissionRunView
            defaultPeriod={selectedPeriodForRun}
            onFinalized={() => setActiveTab("batches")}
          />
        )}
        {activeTab === "batches" && <CommissionBatchesView />}
        {activeTab === "maker-bucket" && !isDsa && canSeeMakerTab && <CommissionMakerBucketView />}
        {activeTab === "checker-bucket" && !isDsa && canSeeCheckerTab && <CommissionCheckerBucketView />}
        {activeTab === "cbs" && !isDsa && <CbsReconciliationView />}
        {activeTab === "tds-certificates" && <LowerTdsCertificatesView isDsaUser={isDsa} />}
        {activeTab === "quarterly-form16a" && <QuarterlyTdsCertificatesView isDsaUser={isDsa} />}
      </div>
    </div>
  );
}
