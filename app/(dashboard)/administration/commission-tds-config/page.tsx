"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useSyncExternalStore } from "react";

import { CommissionTdsConfigPage } from "@/components/screens/commission-tds-config-page";
import { Button } from "@/components/ui/primitives";
import { authService } from "@/services/authService";

const subscribe = () => () => {};

export default function Page() {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  const roles = isClient ? authService.getRoles().map((r) => r.toLowerCase()) : [];
  const allowed = roles.includes("super_admin") || roles.includes("admin");

  if (!isClient) {
    return null;
  }

  if (!allowed) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6 bg-white rounded-2xl border border-slate-100 shadow-sm max-w-xl mx-auto my-12">
        <div className="h-12 w-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Access Denied</h2>
        <p className="text-sm text-slate-500 mt-2 max-w-md">
          Commission &amp; TDS Configuration is restricted strictly to Admin and Super Admin users.
        </p>
        <Link href="/dashboard" className="mt-6">
          <Button type="button">Return to Dashboard</Button>
        </Link>
      </div>
    );
  }

  return <CommissionTdsConfigPage />;
}
