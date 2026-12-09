"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Info } from "lucide-react";
import { financeApi } from "@/apis/finance";
import type { BranchOption, CommissionPeriod, EligibleDisbursement } from "@/types/finance";
import { Button, Card, CardContent, CardHeader, Select, Label } from "@/components/ui/primitives";
import { EligibleDisbursementsTable } from "@/components/finance/EligibleDisbursementsTable";
import { formatDate } from "@/lib/utils";

export function CommissionRunView({
  defaultPeriod,
  onFinalized,
}: {
  defaultPeriod?: CommissionPeriod | null;
  onFinalized?: () => void;
}) {
  const [periods, setPeriods] = useState<CommissionPeriod[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(defaultPeriod?.id ? String(defaultPeriod.id) : "");
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>("");
  const [disbursements, setDisbursements] = useState<EligibleDisbursement[]>([]);
  const [loadingEligible, setLoadingEligible] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    financeApi.getCommissionPeriods({ status: "COMPLETED", per_page: 50 }).then((res) => {
      setPeriods(res.data.items || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedPeriodId) {
      setBranches([]);
      setSelectedBranch("");
      return;
    }
    financeApi.getCommissionPeriodBranches(Number(selectedPeriodId)).then((res) => {
      setBranches(res.data || []);
      if (res.data?.length > 0) setSelectedBranch(res.data[0].branch_code);
    }).catch(() => {});
  }, [selectedPeriodId]);

  useEffect(() => {
    if (!selectedPeriodId || !selectedBranch) {
      setDisbursements([]);
      return;
    }
    setLoadingEligible(true);
    setError(null);
    financeApi.getEligibleDisbursements(Number(selectedPeriodId), selectedBranch).then((res) => {
      setDisbursements(res.data?.items || []);
    }).catch((err) => {
      setError(err instanceof Error ? err.message : "Failed to load eligible disbursements");
    }).finally(() => {
      setLoadingEligible(false);
    });
  }, [selectedPeriodId, selectedBranch]);

  return (
    <div className="space-y-4">
      <div className="p-3 bg-sky-50 text-sky-900 text-xs rounded-lg border border-sky-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-sky-600" />
          <span>
            Manual branch computation is retired. Monthly DSA commissions are calculated automatically by the Monthly CRON job (<code>commission:calculate-monthly</code>) and appear under Finalized Batches.
          </span>
        </div>
        {onFinalized && (
          <Button type="button" variant="outline" size="sm" onClick={onFinalized}>
            View Finalized Batches
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div>
            <h3 className="text-base font-semibold text-slate-900">Eligible Loan Disbursements (Read-Only Review)</h3>
            <p className="text-xs text-slate-500">
              Select a completed billing period and branch to inspect eligible loan disbursements awaiting monthly CRON batching.
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b">
            <div>
              <Label>Completed Billing Period</Label>
              <Select
                value={selectedPeriodId}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
              >
                <option value="">-- Select Completed Period --</option>
                {periods.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.period_name} ({formatDate(p.start_date)} - {formatDate(p.end_date)})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Branch</Label>
              <Select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                disabled={!selectedPeriodId || branches.length === 0}
              >
                <option value="">
                  {branches.length === 0 ? "-- No Branches Found --" : "-- Select Branch --"}
                </option>
                {branches.map((b) => (
                  <option key={b.branch_code} value={b.branch_code}>
                    {b.branch_code} - {b.branch_name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {error && (
            <div className="my-3 p-3 bg-rose-50 text-rose-700 text-xs rounded border border-rose-200 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <EligibleDisbursementsTable disbursements={disbursements} loading={loadingEligible} />
        </CardContent>
      </Card>
    </div>
  );
}
