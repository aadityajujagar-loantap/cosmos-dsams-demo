"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Edit,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";

import { adminApi, type MakerCheckerActionResponse, type UserPayload } from "@/apis/admin";
import { PageHeader } from "@/components/module";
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
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type { Permission, Role, User, BranchRole } from "@/types/auth";
import type { BranchOption, RegionOption, SubRegionOption } from "@/types/dsa";

interface AdminUserRow {
  branchCode: string;
  branchCodes: string[];
  subregionId: string;
  zoneCode?: string;
  email: string;
  id: string;
  lastUpdated: string;
  name: string;
  phone: string;
  roles: string[];
  status: "Active" | "Deactivated";
  ticketNo: string;
  userId: number;
}

interface UserFormState {
  branch_code: string;
  branch_codes: string[];
  sub_region_code: string;
  sub_region_codes: string[];
  region_code: string;
  email: string;
  name: string;
  password: string;
  phone: string;
  status: "active" | "deactivated";
  ticket_no: string;
}

function emptyUserForm(): UserFormState {
  return {
    branch_code: "",
    branch_codes: [],
    sub_region_code: "",
    sub_region_codes: [],
    region_code: "",
    email: "",
    name: "",
    password: "",
    phone: "",
    status: "active",
    ticket_no: "",
  };
}

function userToRow(user: User): AdminUserRow {
  const mappedCodes = Array.isArray(user.branch_mappings)
    ? user.branch_mappings.map((m) => m.branch_code).filter(Boolean)
    : (user.branch_codes ?? []);
  const allCodes = mappedCodes.length > 0
    ? Array.from(new Set(mappedCodes))
    : (user.branch_code ? [user.branch_code] : []);

  return {
    branchCode: user.branch_code ?? (allCodes[0] || ""),
    branchCodes: allCodes,
    subregionId: user.subregion_id ?? "",
    zoneCode: user.zone_code ?? "",
    email: user.email,
    id: String(user.id),
    lastUpdated: user.updated_at ?? user.created_at ?? "",
    name: user.name,
    phone: user.phone ?? "",
    roles: user.roles?.map((role) => role.name) ?? [],
    status: user.deactivated_at ? "Deactivated" : "Active",
    ticketNo: user.ticket_no ?? "",
    userId: user.id,
  };
}

function rowToForm(row: AdminUserRow, branches: BranchOption[], subRegions: SubRegionOption[]): UserFormState {
  let branch_code = row.branchCode;
  let sub_region_code = row.subregionId || "";
  let sub_region_codes = sub_region_code
    ? sub_region_code.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  let region_code = row.zoneCode || "";

  // Sanitize: verify branch_code actually exists in loaded branches
  if (branch_code && branches.length > 0 && !branches.some((b) => b.branch_code === branch_code)) {
    branch_code = "";
  }

  const validBranchCodes = (row.branchCodes || []).filter((bCode) =>
    branches.length === 0 || branches.some((b) => b.branch_code === bCode)
  );

  if (branch_code) {
    const br = branches.find((b) => b.branch_code === branch_code);
    if (br) {
      if (br.sub_region_code && !sub_region_code) {
        sub_region_code = br.sub_region_code;
        sub_region_codes = [br.sub_region_code];
      }
      if (br.region_code) {
        region_code = br.region_code;
      }
    }
  }

  if ((!sub_region_code || !region_code) && validBranchCodes.length) {
    for (const bCode of validBranchCodes) {
      const br = branches.find((b) => b.branch_code === bCode);
      if (br) {
        if (br.sub_region_code && !sub_region_code) {
          sub_region_code = br.sub_region_code;
          if (!sub_region_codes.length) sub_region_codes = [br.sub_region_code];
        }
        if (br.region_code && !region_code) {
          region_code = br.region_code;
        }
      }
      if (sub_region_code && region_code) break;
    }
  }

  if (sub_region_codes.length > 0 && !region_code) {
    const firstCode = sub_region_codes[0].toUpperCase();
    const sr = subRegions.find((s) => s.sub_region_code.toUpperCase() === firstCode);
    if (sr?.region_code) {
      region_code = sr.region_code;
    }
  } else if (sub_region_code && !region_code) {
    const sr = subRegions.find((s) => s.sub_region_code === sub_region_code);
    if (sr?.region_code) {
      region_code = sr.region_code;
    }
  }

  return {
    branch_code,
    branch_codes: validBranchCodes.length ? validBranchCodes : (branch_code ? [branch_code] : []),
    sub_region_code,
    sub_region_codes,
    region_code,
    email: row.email,
    name: row.name,
    password: "",
    phone: row.phone,
    status: row.status === "Active" ? "active" : "deactivated",
    ticket_no: row.ticketNo,
  };
}

function compactUserPayload(form: UserFormState, includePassword: boolean, isMultiBranchRole: boolean, isMultiSubRegionRole: boolean = false): UserPayload {
  let branchCodes: string[] | undefined = undefined;
  let primaryBranch: string | undefined = undefined;

  if (isMultiBranchRole) {
    const validCodes = (form.branch_codes || []).filter(Boolean);
    branchCodes = validCodes;
    primaryBranch = validCodes[0] || form.branch_code?.trim() || undefined;
  } else {
    // Roles with single branch or none (DGM, Sub-Region Head, Region Head, HO):
    const bCode = form.branch_code?.trim();
    primaryBranch = bCode || undefined;
    // Pass empty array to clear any stale/invalid branch mappings
    branchCodes = bCode ? [bCode] : [];
  }

  let subregionId: string | undefined = undefined;
  if (isMultiSubRegionRole && form.sub_region_codes && form.sub_region_codes.length > 0) {
    subregionId = form.sub_region_codes.join(",");
  } else if (form.sub_region_code && form.sub_region_code.trim()) {
    subregionId = form.sub_region_code.trim();
  }

  return {
    branch_code: primaryBranch,
    branch_codes: branchCodes,
    subregion_id: subregionId,
    zone_code: form.region_code || undefined,
    email: form.email.trim(),
    name: form.name.trim(),
    password: includePassword && form.password ? form.password : undefined,
    phone: form.phone.trim() || undefined,
    status: form.status,
    ticket_no: form.ticket_no.trim() || undefined,
  };
}

function formatRoleDisplay(role: Role): string {
  const formattedName = role.name
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
  if (role.description && role.description.trim()) {
    return `${formattedName} (${role.description})`;
  }
  return formattedName;
}

function isMakerResponse(value: unknown): value is MakerCheckerActionResponse {
  return Boolean(value && typeof value === "object" && (value as { status?: unknown }).status === "pending");
}

function permissionModule(permissionName: string) {
  return permissionName.split(".")[0] || "general";
}

function displayModule(module: string) {
  return module
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function roleDescription(role: Role) {
  return role.description || "No description";
}

export function UsersPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [regions, setRegions] = useState<RegionOption[]>([]);
  const [subRegions, setSubRegions] = useState<SubRegionOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "deactivated">("");
  const [branchFilter, setBranchFilter] = useState<string>("");
  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<UserFormState>(() => emptyUserForm());
  const [selectedRole, setSelectedRole] = useState<string>("");
  const [branchSearchQuery, setBranchSearchQuery] = useState<string>("");

  const roleOptions = useMemo(() => {
    return [...roles].sort((a, b) => a.name.localeCompare(b.name));
  }, [roles]);

  const filteredRows = useMemo(() => {
    if (!branchFilter) return rows;
    return rows.filter((r) => r.branchCode === branchFilter);
  }, [rows, branchFilter]);

  async function loadUsers() {
    setLoading(true);
    try {
      const [usersList, roleList, branchRes, regionRes, subRegionRes] = await Promise.all([
        adminApi.getAllUsers({ status: statusFilter || undefined }),
        adminApi.getRoles(),
        adminApi.getBranchesDropdown().catch(() => adminApi.getAdminBranchesDropdown()).catch(() => ({ data: [] })),
        adminApi.getAdminRegionsDropdown().catch(() => adminApi.getRegionsDropdown()).catch(() => ({ data: [] })),
        adminApi.getAdminSubRegionsDropdown().catch(() => adminApi.getSubRegionsDropdown()).catch(() => ({ data: [] })),
      ]);
      setRows(usersList.map(userToRow));
      setRoles(roleList);
      if (branchRes && Array.isArray((branchRes as any).data)) {
        setBranches((branchRes as any).data);
      }
      if (regionRes && Array.isArray((regionRes as any).data)) {
        setRegions((regionRes as any).data);
      }
      if (subRegionRes && Array.isArray((subRegionRes as any).data)) {
        setSubRegions((subRegionRes as any).data);
      }
    } catch (error: any) {
      toast({
        title: "User API failed",
        description: error.message || "Could not fetch backend users.",
        variant: "warning",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, [statusFilter]);

  function openCreate() {
    setForm(emptyUserForm());
    setSelectedRole("");
    setBranchSearchQuery("");
    setCreating(true);
  }

  function openEdit(row: AdminUserRow) {
    setEditing(row);
    setForm(rowToForm(row, branches, subRegions));
    const makerCheckerRole = row.roles.find((r) => /checker|maker/i.test(r));
    setSelectedRole(makerCheckerRole || row.roles[0] || "");
    setBranchSearchQuery("");
  }

  function closeForm() {
    setCreating(false);
    setEditing(null);
    setSaving(false);
    setBranchSearchQuery("");
  }

  function updateForm(name: keyof UserFormState, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleRegionChange(newRegionCode: string) {
    setForm((current) => ({
      ...current,
      region_code: newRegionCode,
      sub_region_code: "",
      sub_region_codes: [],
      branch_code: "",
      branch_codes: [],
    }));

    if (newRegionCode) {
      try {
        const res = await adminApi
          .getAdminSubRegionsDropdown(newRegionCode)
          .catch(() => adminApi.getSubRegionsDropdown(newRegionCode));
        if (res && Array.isArray((res as any).data) && (res as any).data.length > 0) {
          setSubRegions((prev) => {
            const fresh = (res as any).data as SubRegionOption[];
            const map = new Map(prev.map((s) => [s.sub_region_code, s]));
            fresh.forEach((s) => map.set(s.sub_region_code, s));
            return Array.from(map.values());
          });
        }
      } catch {}
    }
  }

  async function handleSubRegionChange(newSubRegionCode: string) {
    let subRegionBranches: BranchOption[] = [];
    const isMultiBranchRole = /checker|maker/i.test(selectedRole);

    if (newSubRegionCode) {
      const srCode = newSubRegionCode.trim().toUpperCase();
      subRegionBranches = branches.filter(
        (b) => (b.sub_region_code || "").trim().toUpperCase() === srCode
      );

      try {
        const res = await adminApi.getBranchesDropdown({ sub_region_code: newSubRegionCode });
        if (res && Array.isArray((res as any).data) && (res as any).data.length > 0) {
          const fresh = (res as any).data as BranchOption[];
          subRegionBranches = fresh;
          setBranches((prev) => {
            const map = new Map(prev.map((b) => [b.branch_code, b]));
            fresh.forEach((b) => map.set(b.branch_code, b));
            return Array.from(map.values());
          });
        }
      } catch {}
    }

    const defaultBranchCodes = isMultiBranchRole && newSubRegionCode
      ? subRegionBranches.map((b) => b.branch_code).filter(Boolean)
      : [];

    setForm((current) => ({
      ...current,
      sub_region_code: newSubRegionCode,
      branch_code: defaultBranchCodes[0] || "",
      branch_codes: defaultBranchCodes,
    }));
    setBranchSearchQuery("");
  }

  function handleBranchChange(newBranchCode: string) {
    setForm((current) => ({
      ...current,
      branch_code: newBranchCode,
    }));
  }

  const availableSubRegions = useMemo(() => {
    if (!form.region_code) return [];
    const rCode = form.region_code.trim().toUpperCase();
    return subRegions.filter(
      (sr) => (sr.region_code || "").trim().toUpperCase() === rCode
    );
  }, [subRegions, form.region_code]);

  const availableBranches = useMemo(() => {
    if (!form.sub_region_code && (!form.sub_region_codes || form.sub_region_codes.length === 0)) return [];
    const srCodes = form.sub_region_codes?.length
      ? form.sub_region_codes.map((s) => s.trim().toUpperCase())
      : [form.sub_region_code.trim().toUpperCase()];
    return branches.filter((b) =>
      srCodes.includes((b.sub_region_code || "").trim().toUpperCase())
    );
  }, [branches, form.sub_region_code, form.sub_region_codes]);

  const filteredBranches = useMemo(() => {
    if (!branchSearchQuery.trim()) return availableBranches;
    const q = branchSearchQuery.trim().toLowerCase();
    return availableBranches.filter(
      (b) =>
        b.branch_code.toLowerCase().includes(q) ||
        (b.branch_name && b.branch_name.toLowerCase().includes(q))
    );
  }, [availableBranches, branchSearchQuery]);

  async function syncRoles(userId: number, previousNames: string[], nextNames: string[]) {
    const roleByName = new Map(roles.map((role) => [role.name, role]));
    const additions = nextNames.filter((name) => !previousNames.includes(name));
    const removals = previousNames.filter((name) => !nextNames.includes(name));

    if (additions.length) {
      await adminApi.assignUserRoles(userId, additions);
    }

    await Promise.all(
      removals.map((name) => {
        const role = roleByName.get(name);
        return role ? adminApi.revokeUserRole(userId, role.id) : Promise.resolve();
      }),
    );
  }

  async function saveUser() {
    setSaving(true);
    try {
      const isMultiBranchRole =
        /checker|maker/i.test(selectedRole) ||
        (editing?.roles.some((r) => /checker|maker/i.test(r)) ?? false);
      const isMultiSubRegionRole = /dgm|region.*head|regional.*head/i.test(selectedRole);
      const targetRoles = selectedRole ? [selectedRole] : [];

      if (editing) {
        const response = await adminApi.updateUser(
          editing.userId,
          compactUserPayload(form, Boolean(form.password), isMultiBranchRole, isMultiSubRegionRole),
        );

        if (isMakerResponse(response)) {
          toast({
            title: "User change submitted",
            description: `Pending checker approval: ${response.reference}`,
            variant: "success",
          });
          closeForm();
          await loadUsers();
          return;
        }

        await syncRoles(editing.userId, editing.roles, targetRoles);

        if (editing.status === "Active" && form.status === "deactivated") {
          await adminApi.deactivateUser(editing.userId);
        } else if (editing.status === "Deactivated" && form.status === "active") {
          await adminApi.reactivateUser(editing.userId);
        }

        toast({ title: "User saved", description: `${form.name} was updated.`, variant: "success" });
      } else {
        const response = await adminApi.createUser(compactUserPayload(form, Boolean(form.password), isMultiBranchRole, isMultiSubRegionRole));

        if (isMakerResponse(response)) {
          toast({
            title: "User creation submitted",
            description: `Pending checker approval: ${response.reference}`,
            variant: "success",
          });
          closeForm();
          await loadUsers();
          return;
        }

        await syncRoles(response.id, [], targetRoles);
        if (form.status === "deactivated") await adminApi.deactivateUser(response.id);
        toast({ title: "User created", description: `${form.name} was added.`, variant: "success" });
      }

      closeForm();
      await loadUsers();
    } catch (error: any) {
      toast({
        title: "User save failed",
        description: error.message || "The user API rejected this change.",
        variant: "warning",
      });
      setSaving(false);
    }
  }

  async function changeUserStatus(row: AdminUserRow) {
    try {
      const response =
        row.status === "Active"
          ? await adminApi.deactivateUser(row.userId)
          : await adminApi.reactivateUser(row.userId);

      if (isMakerResponse(response)) {
        toast({
          title: "Status change submitted",
          description: `Pending checker approval: ${response.reference}`,
          variant: "success",
        });
      } else {
        toast({
          title: row.status === "Active" ? "User deactivated" : "User reactivated",
          description: row.name,
          variant: "success",
        });
      }
      await loadUsers();
    } catch (error: any) {
      toast({
        title: "Status change failed",
        description: error.message || "Could not update user status.",
        variant: "warning",
      });
    }
  }

  async function deleteUser(row: AdminUserRow) {
    if (!window.confirm(`Delete ${row.name}?`)) return;

    try {
      const response = await adminApi.deleteUser(row.userId);
      if (isMakerResponse(response)) {
        toast({
          title: "Delete submitted",
          description: `Pending checker approval: ${response.reference}`,
          variant: "success",
        });
      } else {
        toast({ title: "User deleted", description: row.name, variant: "success" });
      }
      await loadUsers();
    } catch (error: any) {
      toast({
        title: "Delete failed",
        description: error.message || "Could not delete user.",
        variant: "warning",
      });
    }
  }

  const columns: Column<AdminUserRow>[] = [
    {
      cell: (item) => (
        <div>
          <p className="font-semibold text-slate-950">{item.name}</p>
          <p className="text-xs text-slate-500">{item.ticketNo || "-"}</p>
        </div>
      ),
      header: "User",
      key: "name",
      sortable: true,
      sortValue: (item) => item.name,
    },
    { cell: (item) => item.email, header: "Email", key: "email" },
    { cell: (item) => item.phone || "-", header: "Phone", key: "phone" },
    {
      cell: (item) => (
        <div className="flex flex-wrap gap-1">
          {item.roles.length ? item.roles.map((role) => <Badge key={role}>{role}</Badge>) : <span>-</span>}
        </div>
      ),
      exportValue: (item) => item.roles.join("; "),
      header: "Roles",
      key: "roles",
    },
    {
      cell: (item) => {
        if (item.branchCodes && item.branchCodes.length > 1) {
          return (
            <div className="flex flex-wrap items-center gap-1">
              <Badge tone="slate">{item.branchCodes[0]}</Badge>
              <span className="text-xs font-semibold text-sky-600 bg-sky-50 px-1.5 py-0.5 rounded">
                +{item.branchCodes.length - 1} more
              </span>
            </div>
          );
        }
        return item.branchCode || "-";
      },
      header: "Branch",
      key: "branchCode",
    },
    { cell: (item) => <StatusBadge status={item.status} />, header: "Status", key: "status" },
  ];

  const formOpen = creating || Boolean(editing);

  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={loadUsers} type="button" variant="outline">
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={openCreate} type="button">
              <UserPlus className="h-4 w-4" />
              New user
            </Button>
          </div>
        }
        description="Manage backend users, role assignments, branch metadata, and active/deactivated access."
        eyebrow="Administration"
        title="User Management"
      />

      <Card>
        <CardContent>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-48">
              <Label>Status</Label>
              <Select onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} value={statusFilter}>
                <option value="">All users</option>
                <option value="active">Active</option>
                <option value="deactivated">Deactivated</option>
              </Select>
            </div>
            <div className="w-full sm:w-64">
              <Label>Branch</Label>
              <Select onChange={(event) => setBranchFilter(event.target.value)} value={branchFilter}>
                <option value="">All branches</option>
                {branches.map((b) => (
                  <option key={b.branch_code} value={b.branch_code}>
                    {b.branch_name ? `${b.branch_name} (${b.branch_code})` : b.branch_code}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {loading ? (
            <EmptyState title="Loading users" description="Fetching users from the Laravel API." />
          ) : (
            <DataTable
              actions={(item) => (
                <div className="flex justify-end gap-1">
                  <Button aria-label="Edit user" onClick={() => openEdit(item)} size="icon" type="button" variant="ghost">
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    aria-label={item.status === "Active" ? "Deactivate user" : "Reactivate user"}
                    onClick={() => changeUserStatus(item)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    {item.status === "Active" ? <Power className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                  </Button>
                  <Button aria-label="Delete user" onClick={() => deleteUser(item)} size="icon" type="button" variant="ghost">
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              )}
              columns={columns}
              emptyDescription="Create the first backend user or adjust your filters."
              emptyTitle="No backend users found"
              items={filteredRows}
              pageSize={100}
              pageSizeOptions={[10, 25, 50, 100, 200, 400]}
              searchKeys={["name", "email", "phone", "ticketNo", "branchCode", "status"]}
            />
          )}
        </CardContent>
      </Card>

      <Modal
        description={editing ? "Update backend user fields and role assignments." : "Create a backend user and assign roles."}
        onClose={closeForm}
        open={formOpen}
        title={editing ? "Edit user" : "Create user"}
        width="max-w-xl"
      >
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            saveUser();
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field className="sm:col-span-2">
              <Label>Name</Label>
              <Input onChange={(event) => updateForm("name", event.target.value)} required value={form.name} />
            </Field>
            <Field className="sm:col-span-2">
              <Label>Email</Label>
              <Input onChange={(event) => updateForm("email", event.target.value)} required type="email" value={form.email} />
            </Field>
            <Field className="sm:col-span-1">
              <Label>Phone</Label>
              <Input onChange={(event) => updateForm("phone", event.target.value)} value={form.phone} />
            </Field>
            <Field className="sm:col-span-1">
              <Label>Ticket number</Label>
              <Input onChange={(event) => updateForm("ticket_no", event.target.value)} value={form.ticket_no} />
            </Field>

            <Field className="sm:col-span-2">
              <Label>Role</Label>
              <Select
                onChange={(event) => setSelectedRole(event.target.value)}
                value={selectedRole}
              >
                <option value="">Select Role (Single selection)</option>
                {roleOptions.map((role) => (
                  <option key={role.id} value={role.name}>
                    {formatRoleDisplay(role)}
                  </option>
                ))}
                {selectedRole && !roleOptions.some((r) => r.name === selectedRole) && (
                  <option value={selectedRole}>{selectedRole} (Current)</option>
                )}
              </Select>
            </Field>

            {selectedRole && (
              <div className="sm:col-span-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-600">
                <span className="font-semibold text-slate-900">Role Scope: </span>
                {/maker|checker|branch/i.test(selectedRole) ? (
                  <span>Branch User — Please ensure an assigned Branch is selected.</span>
                ) : /sub_region|sub-region/i.test(selectedRole) ? (
                  <span>Sub-Region Authority — Scope covers all branches in selected Sub-Region.</span>
                ) : /dgm/i.test(selectedRole) ? (
                  <span>DGM Authority — Scope covers all branches across all selected Sub-Regions.</span>
                ) : /region/i.test(selectedRole) ? (
                  <span>Regional Authority — Scope covers all branches across all selected Sub-Regions in Region.</span>
                ) : (
                  <span>Head Office / Administrative — Global scope across all regions and branches.</span>
                )}
              </div>
            )}

            <Field className="sm:col-span-1">
              <Label>Region</Label>
              <Select
                onChange={(event) => handleRegionChange(event.target.value)}
                value={form.region_code}
              >
                <option value="">Select Region (or None)</option>
                {regions.map((r) => (
                  <option key={r.region_code} value={r.region_code}>
                    {r.region_name} ({r.region_code})
                  </option>
                ))}
                {form.region_code && !regions.some((r) => r.region_code === form.region_code) && (
                  <option value={form.region_code}>{form.region_code} (Current)</option>
                )}
              </Select>
            </Field>

            {/dgm|region.*head|regional.*head/i.test(selectedRole) ? (
              <Field className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <Label>
                    Assigned Sub-Regions (Multiple selection for {/dgm/i.test(selectedRole) ? "DGM" : "Region Head"})
                  </Label>
                  {form.region_code && availableSubRegions.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="text-xs text-sky-600 hover:text-sky-700 underline font-medium"
                        onClick={() => {
                          const allCodes = availableSubRegions.map((sr) => sr.sub_region_code).filter(Boolean);
                          setForm((prev) => ({
                            ...prev,
                            sub_region_codes: allCodes,
                            sub_region_code: allCodes.join(","),
                          }));
                        }}
                      >
                        Select all
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        className="text-xs text-slate-500 hover:text-slate-700 underline"
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            sub_region_codes: [],
                            sub_region_code: "",
                          }));
                        }}
                      >
                        Clear
                      </button>
                      <span className="text-xs text-slate-500 font-medium ml-1">
                        ({form.sub_region_codes.length} selected)
                      </span>
                    </div>
                  )}
                </div>
                {!form.region_code ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
                    <p className="text-xs text-slate-500">Please select a Region first to view and select Sub-Regions.</p>
                  </div>
                ) : availableSubRegions.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
                    <p className="text-xs text-slate-500">No sub-regions found under this Region.</p>
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5">
                    {availableSubRegions.map((sr) => {
                      const isChecked = form.sub_region_codes.includes(sr.sub_region_code);
                      return (
                        <label
                          key={sr.sub_region_code}
                          className="flex items-center gap-2.5 px-2 py-1.5 rounded hover:bg-slate-50 cursor-pointer text-xs text-slate-800"
                        >
                          <input
                            type="checkbox"
                            className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 h-4 w-4"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setForm((prev) => {
                                const next = checked
                                  ? [...prev.sub_region_codes, sr.sub_region_code]
                                  : prev.sub_region_codes.filter((c) => c !== sr.sub_region_code);
                                return {
                                  ...prev,
                                  sub_region_codes: next,
                                  sub_region_code: next.join(","),
                                };
                              });
                            }}
                          />
                          <span className="font-mono font-medium text-slate-900">{sr.sub_region_code}</span>
                          <span className="text-slate-500 truncate">{sr.sub_region_name || "—"}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
                {form.sub_region_codes.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {form.sub_region_codes.map((code) => (
                      <span
                        key={code}
                        className="inline-flex items-center gap-1 rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-xs text-sky-700 font-mono"
                      >
                        {code}
                        <button
                          type="button"
                          className="text-sky-400 hover:text-sky-600 ml-0.5 font-bold"
                          onClick={() => {
                            setForm((prev) => {
                              const next = prev.sub_region_codes.filter((c) => c !== code);
                              return {
                                ...prev,
                                sub_region_codes: next,
                                sub_region_code: next.join(","),
                              };
                            });
                          }}
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </Field>
            ) : (
              <Field className="sm:col-span-1">
                <Label>Sub-Region</Label>
                <Select
                  disabled={!form.region_code}
                  onChange={(event) => handleSubRegionChange(event.target.value)}
                  value={form.sub_region_code}
                >
                  <option value="">
                    {form.region_code ? "Select Sub-Region (or None)" : "Select Region first"}
                  </option>
                  {availableSubRegions.map((sr) => (
                    <option key={sr.sub_region_code} value={sr.sub_region_code}>
                      {sr.sub_region_name} ({sr.sub_region_code})
                    </option>
                  ))}
                  {form.sub_region_code && !availableSubRegions.some((sr) => sr.sub_region_code === form.sub_region_code) && (
                    <option value={form.sub_region_code}>{form.sub_region_code} (Current)</option>
                  )}
                </Select>
              </Field>
            )}

            {/* Branch Selection: Multi-select for Checker & Maker, Single select otherwise */}
            {/checker|maker/i.test(selectedRole) || (editing?.roles.some((r) => /checker|maker/i.test(r)) ?? false) ? (
              <div className="sm:col-span-2 space-y-2">
                {/* Header row: Label + Role badge + Quick actions */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 pb-1 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      Assigned Branches
                    </span>
                    <span className="inline-flex items-center rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-600/20">
                      {/checker/i.test(selectedRole) ? "Checker" : "Maker"} • Multi-Select
                    </span>
                  </div>
                  {form.sub_region_code && availableBranches.length > 0 && (
                    <div className="flex items-center gap-2 self-start sm:self-auto text-xs shrink-0">
                      <button
                        type="button"
                        className="font-semibold text-sky-600 hover:text-sky-700 hover:underline cursor-pointer transition-colors"
                        onClick={() => {
                          const allCodes = availableBranches.map((b) => b.branch_code).filter(Boolean);
                          setForm((prev) => ({
                            ...prev,
                            branch_codes: allCodes,
                            branch_code: allCodes[0] || "",
                          }));
                        }}
                      >
                        Select all
                      </button>
                      <span className="text-slate-300">•</span>
                      <button
                        type="button"
                        className="font-medium text-slate-500 hover:text-slate-700 hover:underline cursor-pointer transition-colors"
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            branch_codes: [],
                            branch_code: "",
                          }));
                        }}
                      >
                        Clear
                      </button>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 whitespace-nowrap">
                        {form.branch_codes.length} of {availableBranches.length} selected
                      </span>
                    </div>
                  )}
                </div>

                {!form.region_code ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
                    <Building2 className="mx-auto h-5 w-5 text-slate-400 mb-1" />
                    <p className="text-xs font-medium text-slate-600">No Region Selected</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Please select a Region and Sub-Region first to view and assign branches.</p>
                  </div>
                ) : !form.sub_region_code ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
                    <Building2 className="mx-auto h-5 w-5 text-slate-400 mb-1" />
                    <p className="text-xs font-medium text-slate-600">No Sub-Region Selected</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Please select a Sub-Region to view and assign branches.</p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
                    {/* Search filter when multiple branches exist */}
                    {availableBranches.length > 4 && (
                      <div className="p-2 border-b border-slate-100 bg-slate-50/50">
                        <div className="relative">
                          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                          <input
                            type="text"
                            placeholder="Filter branches by code or name..."
                            value={branchSearchQuery}
                            onChange={(e) => setBranchSearchQuery(e.target.value)}
                            className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                          />
                          {branchSearchQuery && (
                            <button
                              type="button"
                              onClick={() => setBranchSearchQuery("")}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs px-1"
                              title="Clear search"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Scrollable Branch Checkbox List */}
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 p-1">
                      {availableBranches.length === 0 ? (
                        <div className="py-6 text-center">
                          <p className="text-xs text-slate-400">No branches found under sub-region {form.sub_region_code}.</p>
                        </div>
                      ) : filteredBranches.length === 0 ? (
                        <div className="py-6 text-center">
                          <p className="text-xs text-slate-500">No branches match &quot;{branchSearchQuery}&quot;</p>
                          <button
                            type="button"
                            onClick={() => setBranchSearchQuery("")}
                            className="mt-1 text-xs text-sky-600 hover:underline font-medium cursor-pointer"
                          >
                            Clear search filter
                          </button>
                        </div>
                      ) : (
                        filteredBranches.map((b) => {
                          const isChecked = form.branch_codes.includes(b.branch_code);
                          const isPrimary = form.branch_code === b.branch_code;
                          return (
                            <label
                              key={b.branch_code}
                              className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-md cursor-pointer transition-colors text-xs ${
                                isChecked
                                  ? "bg-sky-50/70 text-sky-950 font-medium"
                                  : "hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 h-4 w-4 shrink-0 cursor-pointer"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setForm((prev) => {
                                      const next = checked
                                        ? [...prev.branch_codes, b.branch_code]
                                        : prev.branch_codes.filter((c) => c !== b.branch_code);
                                      return {
                                        ...prev,
                                        branch_codes: next,
                                        branch_code: next[0] || "",
                                      };
                                    });
                                  }}
                                />
                                <span
                                  className={`font-mono text-xs font-semibold px-1.5 py-0.5 rounded border shrink-0 ${
                                    isChecked
                                      ? "bg-sky-100/80 border-sky-300 text-sky-900"
                                      : "bg-slate-100 border-slate-200 text-slate-700"
                                  }`}
                                >
                                  {b.branch_code}
                                </span>
                                <span className="truncate text-slate-700">{b.branch_name || "—"}</span>
                              </div>
                              {isChecked && isPrimary && (
                                <span className="shrink-0 text-[10px] font-semibold tracking-wide uppercase px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 border border-sky-200">
                                  Primary
                                </span>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Selected Branches Chips */}
                {form.branch_codes.length > 0 && (
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Selected Branches ({form.branch_codes.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            branch_codes: [],
                            branch_code: "",
                          }));
                        }}
                        className="text-[11px] text-slate-400 hover:text-rose-600 transition-colors font-medium cursor-pointer"
                      >
                        Clear all
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {form.branch_codes.map((code, idx) => {
                        const branchInfo = branches.find((b) => b.branch_code === code);
                        const isPrimary = idx === 0;
                        return (
                          <span
                            key={code}
                            className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200 px-2 py-0.5 text-xs text-slate-800 font-mono shadow-2xs group"
                            title={branchInfo?.branch_name ? `${branchInfo.branch_name} (${code})` : code}
                          >
                            <span className="font-semibold text-slate-900">{code}</span>
                            {isPrimary && (
                              <span className="text-[10px] font-sans text-sky-600 font-semibold" title="Primary branch">
                                ★
                              </span>
                            )}
                            <button
                              type="button"
                              className="text-slate-400 hover:text-rose-600 ml-0.5 p-0.5 rounded transition-colors cursor-pointer"
                              onClick={() => {
                                setForm((prev) => {
                                  const next = prev.branch_codes.filter((c) => c !== code);
                                  return {
                                    ...prev,
                                    branch_codes: next,
                                    branch_code: next[0] || "",
                                  };
                                });
                              }}
                              title="Remove branch"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Field className="sm:col-span-1">
                <Label>{/dgm|region.*head|regional.*head/i.test(selectedRole) ? "Home Branch (Optional)" : "Branch"}</Label>
                <Select
                  disabled={!form.sub_region_code && (!form.sub_region_codes || form.sub_region_codes.length === 0)}
                  onChange={(event) => handleBranchChange(event.target.value)}
                  value={form.branch_code}
                >
                  <option value="">
                    {form.sub_region_code || (form.sub_region_codes && form.sub_region_codes.length > 0) ? "Select Branch (or None)" : "Select Sub-Region first"}
                  </option>
                  {availableBranches.map((b) => (
                    <option key={b.branch_code} value={b.branch_code}>
                      {b.branch_name ? `${b.branch_name} (${b.branch_code})` : b.branch_code}
                    </option>
                  ))}
                  {form.branch_code && !availableBranches.some((b) => b.branch_code === form.branch_code) && (
                    <option value={form.branch_code}>{form.branch_code} (Current)</option>
                  )}
                </Select>
              </Field>
            )}

            <Field className="sm:col-span-1">
              <Label>Status</Label>
              <Select onChange={(event) => updateForm("status", event.target.value as "active" | "deactivated")} value={form.status}>
                <option value="active">Active</option>
                <option value="deactivated">Deactivated</option>
              </Select>
            </Field>

            <Field className="sm:col-span-2">
              <Label>{editing ? "New password" : "Password"}</Label>
              <Input
                onChange={(event) => updateForm("password", event.target.value)}
                placeholder={editing ? "Leave blank to keep unchanged" : "Optional if LDAP owns login"}
                type="password"
                value={form.password}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button onClick={closeForm} type="button" variant="secondary">
              Cancel
            </Button>
            <Button disabled={saving} type="submit">
              {saving ? "Saving..." : "Save user"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function RolesPage() {
  const { toast } = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleDescriptionValue, setRoleDescriptionValue] = useState("");
  const [permissionName, setPermissionName] = useState("");
  const [permissionDescription, setPermissionDescription] = useState("");

  async function loadAccessMatrix() {
    setLoading(true);
    try {
      const [roleList, permissionList] = await Promise.all([
        adminApi.getRoles(),
        adminApi.getPermissions(),
      ]);
      setRoles(roleList);
      setPermissions(permissionList);
      setSelectedRoleId((current) => current ?? roleList[0]?.id ?? null);
    } catch (error: any) {
      toast({
        title: "Access API failed",
        description: error.message || "Could not fetch roles and permissions.",
        variant: "warning",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccessMatrix();
  }, []);

  const selectedRole = roles.find((role) => role.id === selectedRoleId) ?? null;
  const selectedPermissionNames = useMemo(
    () => new Set(selectedRole?.permissions?.map((permission) => permission.name) ?? []),
    [selectedRole],
  );
  const modules = useMemo(
    () => Array.from(new Set(permissions.map((permission) => permissionModule(permission.name)))).sort(),
    [permissions],
  );

  function openCreateRole() {
    setEditingRole(null);
    setRoleName("");
    setRoleDescriptionValue("");
    setRoleModalOpen(true);
  }

  function openEditRole(role: Role) {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDescriptionValue(role.description ?? "");
    setRoleModalOpen(true);
  }

  async function saveRole() {
    try {
      const payload = { description: roleDescriptionValue.trim() || undefined, name: roleName.trim() };
      const saved = editingRole
        ? await adminApi.updateRole(editingRole.id, payload)
        : await adminApi.createRole(payload);
      setRoleModalOpen(false);
      toast({ title: editingRole ? "Role updated" : "Role created", description: saved.name, variant: "success" });
      await loadAccessMatrix();
      setSelectedRoleId(saved.id);
    } catch (error: any) {
      toast({
        title: "Role save failed",
        description: error.message || "The role API rejected this change.",
        variant: "warning",
      });
    }
  }

  async function deleteRole(role: Role) {
    if (!window.confirm(`Delete role ${role.name}?`)) return;
    try {
      await adminApi.deleteRole(role.id);
      toast({ title: "Role deleted", description: role.name, variant: "success" });
      setSelectedRoleId(null);
      await loadAccessMatrix();
    } catch (error: any) {
      toast({
        title: "Role delete failed",
        description: error.message || "Could not delete this role.",
        variant: "warning",
      });
    }
  }

  async function savePermission() {
    try {
      const saved = await adminApi.createPermission({
        description: permissionDescription.trim() || undefined,
        name: permissionName.trim(),
      });
      setPermissionModalOpen(false);
      setPermissionName("");
      setPermissionDescription("");
      toast({ title: "Permission created", description: saved.name, variant: "success" });
      await loadAccessMatrix();
    } catch (error: any) {
      toast({
        title: "Permission save failed",
        description: error.message || "The permission API rejected this change.",
        variant: "warning",
      });
    }
  }

  async function togglePermission(permission: Permission) {
    if (!selectedRole) return;
    const hasPerm = selectedPermissionNames.has(permission.name);

    try {
      if (hasPerm) {
        await adminApi.revokeRolePermission(selectedRole.id, permission.id);
        const updatedPermissions = (selectedRole.permissions || []).filter((p) => p.id !== permission.id);
        const updated = { ...selectedRole, permissions: updatedPermissions };
        setRoles((items) => items.map((role) => (role.id === updated.id ? updated : role)));
        toast({ title: "Permission revoked", description: `${permission.name} removed from ${selectedRole.name}`, variant: "success" });
      } else {
        await adminApi.grantRolePermission(selectedRole.id, permission.id);
        const updatedPermissions = [...(selectedRole.permissions || []), permission];
        const updated = { ...selectedRole, permissions: updatedPermissions };
        setRoles((items) => items.map((role) => (role.id === updated.id ? updated : role)));
        toast({ title: "Permission granted", description: `${permission.name} added to ${selectedRole.name}`, variant: "success" });
      }
    } catch (error: any) {
      toast({
        title: "Permission update failed",
        description: error.message || "Could not update role permission.",
        variant: "warning",
      });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={loadAccessMatrix} type="button" variant="outline">
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={() => setPermissionModalOpen(true)} type="button" variant="outline">
              <Plus className="h-4 w-4" />
              Permission
            </Button>
            <Button onClick={openCreateRole} type="button">
              <Plus className="h-4 w-4" />
              Role
            </Button>
          </div>
        }
        description="Manage backend roles, permissions, and the role-permission assignment matrix."
        eyebrow="Administration"
        title="Role & Permission Management"
      />

      {loading ? (
        <EmptyState title="Loading access matrix" description="Fetching roles and permissions from the Laravel API." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <Card className="lg:sticky lg:top-20 self-start">
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-950">Roles</p>
                <Badge>{roles.length}</Badge>
              </div>
              <div className="space-y-2">
                {roles.map((role) => (
                  <button
                    className={`w-full rounded-md border p-3 text-left transition ${
                      selectedRole?.id === role.id
                        ? "border-blue-200 bg-blue-50"
                        : "border-slate-100 bg-white hover:bg-slate-50"
                    }`}
                    key={role.id}
                    onClick={() => setSelectedRoleId(role.id)}
                    type="button"
                  >
                    <span className="block text-sm font-semibold text-slate-950">{role.name}</span>
                    <span className="mt-1 block truncate text-xs text-slate-500">{roleDescription(role)}</span>
                    <span className="mt-2 block text-xs font-medium text-blue-700">
                      {role.permissions?.length ?? 0} permissions
                    </span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              {selectedRole ? (
                <>
                  <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-lg font-semibold text-slate-950">{selectedRole.name}</p>
                      <p className="text-sm text-slate-500">{roleDescription(selectedRole)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={() => openEditRole(selectedRole)} type="button" variant="outline">
                        <Edit className="h-4 w-4" />
                        Edit
                      </Button>
                      <Button onClick={() => deleteRole(selectedRole)} type="button" variant="danger">
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-5">
                    {modules.map((module) => {
                      const modulePermissions = permissions.filter((permission) => permissionModule(permission.name) === module);
                      return (
                        <div className="rounded-lg border border-slate-100" key={module}>
                          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2">
                            <p className="text-sm font-semibold text-slate-950">{displayModule(module)}</p>
                            <Badge>{modulePermissions.length}</Badge>
                          </div>
                          <div className="grid gap-2 p-3 md:grid-cols-2 xl:grid-cols-3">
                            {modulePermissions.map((permission) => (
                              <label
                                className="flex min-h-12 items-start gap-2 rounded-md border border-slate-100 bg-white p-2 text-sm"
                                key={permission.id}
                              >
                                <input
                                  checked={selectedPermissionNames.has(permission.name)}
                                  className="mt-0.5 h-4 w-4 accent-blue-600"
                                  onChange={() => togglePermission(permission)}
                                  type="checkbox"
                                />
                                <span className="min-w-0">
                                  <span className="block break-words font-medium text-slate-900">{permission.name}</span>
                                  {permission.description ? (
                                    <span className="block text-xs text-slate-500">{permission.description}</span>
                                  ) : null}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <EmptyState title="No role selected" description="Select or create a role to manage permissions." />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Modal
        description={editingRole ? "Rename a backend role or update its description." : "Create a backend role."}
        onClose={() => setRoleModalOpen(false)}
        open={roleModalOpen}
        title={editingRole ? "Edit role" : "Create role"}
        width="max-w-md"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            saveRole();
          }}
        >
          <Field>
            <Label>Role name</Label>
            <Input onChange={(event) => setRoleName(event.target.value)} required value={roleName} />
          </Field>
          <Field>
            <Label>Description</Label>
            <Textarea onChange={(event) => setRoleDescriptionValue(event.target.value)} value={roleDescriptionValue} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button onClick={() => setRoleModalOpen(false)} type="button" variant="secondary">
              Cancel
            </Button>
            <Button type="submit">Save role</Button>
          </div>
        </form>
      </Modal>

      <Modal
        description="Create a permission using the module.action convention, such as users.view."
        onClose={() => setPermissionModalOpen(false)}
        open={permissionModalOpen}
        title="Create permission"
        width="max-w-md"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            savePermission();
          }}
        >
          <Field>
            <Label>Permission name</Label>
            <Input onChange={(event) => setPermissionName(event.target.value)} required value={permissionName} />
          </Field>
          <Field>
            <Label>Description</Label>
            <Textarea onChange={(event) => setPermissionDescription(event.target.value)} value={permissionDescription} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button onClick={() => setPermissionModalOpen(false)} type="button" variant="secondary">
              Cancel
            </Button>
            <Button type="submit">Save permission</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BranchRolesPage() {
  const { toast } = useToast();
  const [branchRoles, setBranchRoles] = useState<BranchRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<BranchRole | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ branch_role_id: "", rolename: "" });

  async function loadBranchRoles() {
    setLoading(true);
    try {
      const response = await adminApi.getBranchRoles({ per_page: 100 });
      setBranchRoles(response.data || []);
    } catch (error: any) {
      toast({
        title: "API Error",
        description: error.message || "Failed to load branch roles.",
        variant: "warning",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBranchRoles();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({ branch_role_id: "", rolename: "" });
    setCreating(true);
  }

  function openEdit(item: BranchRole) {
    setEditing(item);
    setForm({ branch_role_id: item.branch_role_id, rolename: item.rolename });
  }

  function closeForm() {
    setCreating(false);
    setEditing(null);
    setForm({ branch_role_id: "", rolename: "" });
  }

  function updateForm(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveBranchRole() {
    setSaving(true);
    try {
      const payload = {
        branch_role_id: form.branch_role_id.trim(),
        rolename: form.rolename.trim(),
      };
      
      const response = editing
        ? await adminApi.updateBranchRole(editing.branch_role_id, payload)
        : await adminApi.createBranchRole(payload);

      if (isMakerResponse(response)) {
        toast({
          title: "Branch Role change submitted",
          description: `Pending checker approval: ${response.reference}`,
          variant: "success",
        });
      } else {
        toast({
          title: editing ? "Branch Role updated" : "Branch Role created",
          description: `Successfully saved role ${payload.rolename}`,
          variant: "success",
        });
      }
      
      closeForm();
      await loadBranchRoles();
    } catch (error: any) {
      toast({
        title: "Save failed",
        description: error.message || "Could not save branch role.",
        variant: "warning",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: BranchRole) {
    if (!confirm(`Are you sure you want to delete branch role "${item.rolename}"?`)) return;
    try {
      const response = await adminApi.deleteBranchRole(item.branch_role_id);
      if (isMakerResponse(response)) {
        toast({
          title: "Delete request submitted",
          description: `Pending checker approval: ${response.reference}`,
          variant: "success",
        });
      } else {
        toast({
          title: "Branch Role deleted",
          description: `Successfully deleted role ${item.rolename}`,
          variant: "success",
        });
      }
      await loadBranchRoles();
    } catch (error: any) {
      toast({
        title: "Delete failed",
        description: error.message || "Could not delete branch role.",
        variant: "warning",
      });
    }
  }

  const tableData = useMemo(() => {
    return branchRoles.map((item) => ({
      ...item,
      id: String(item.id),
    }));
  }, [branchRoles]);

  const columns: Column<Omit<BranchRole, "id"> & { id: string }>[] = [
    { 
      cell: (item) => <span className="font-mono font-semibold text-slate-800">{item.branch_role_id}</span>, 
      header: "Branch Role ID", 
      key: "branch_role_id", 
      sortable: true, 
      sortValue: (item) => item.branch_role_id 
    },
    { 
      cell: (item) => <span className="font-semibold text-slate-900">{item.rolename}</span>, 
      header: "Role Name", 
      key: "rolename", 
      sortable: true, 
      sortValue: (item) => item.rolename 
    },
    { 
      cell: (item) => item.created_at ? new Date(item.created_at).toLocaleString() : "-", 
      header: "Created At", 
      key: "created_at" 
    },
  ];

  const formOpen = creating || Boolean(editing);

  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={loadBranchRoles} variant="secondary">
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Create Branch Role
            </Button>
          </div>
        }
        description="Configure and manage corporate bank branch roles for the Maker-Checker workflow."
        eyebrow="Administration"
        title="Branch Roles"
      />

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <EmptyState title="Loading branch roles" description="Fetching branch roles from the Laravel API." />
          ) : (
            <DataTable
              actions={(item) => (
                <div className="flex justify-end gap-1">
                  <Button aria-label="Edit branch role" onClick={() => openEdit({ ...item, id: Number(item.id) })} size="icon" type="button" variant="ghost">
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button aria-label="Delete branch role" onClick={() => handleDelete({ ...item, id: Number(item.id) })} size="icon" type="button" variant="ghost">
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              )}
              columns={columns}
              emptyDescription="Create the first branch role to begin assigning users."
              emptyTitle="No branch roles found"
              items={tableData}
              searchKeys={["branch_role_id", "rolename"]}
            />
          )}
        </CardContent>
      </Card>

      <Modal
        description={editing ? "Update the name or configuration of the selected branch role." : "Create a new branch role with a unique string ID."}
        onClose={closeForm}
        open={formOpen}
        title={editing ? "Edit Branch Role" : "Create Branch Role"}
        width="max-w-md"
      >
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            saveBranchRole();
          }}
        >
          <div className="space-y-4">
            <Field>
              <Label>Branch Role ID</Label>
              <Input 
                onChange={(event) => updateForm("branch_role_id", event.target.value)} 
                required 
                disabled={Boolean(editing)}
                placeholder="e.g. BR-MGR"
                maxLength={20}
                value={form.branch_role_id} 
              />
              <p className="text-xs text-slate-500 mt-1">A unique string code (max 20 chars). Cannot be changed after creation.</p>
            </Field>
            <Field>
              <Label>Role Name</Label>
              <Input 
                onChange={(event) => updateForm("rolename", event.target.value)} 
                required 
                placeholder="e.g. Branch Manager"
                maxLength={255}
                value={form.rolename} 
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button onClick={closeForm} type="button" variant="secondary">
              Cancel
            </Button>
            <Button disabled={saving} type="submit">
              {saving ? "Saving..." : editing ? "Update Role" : "Save Role"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────────────────
// UserBranchMappingsPage
// ─────────────────────────────────────────────────────────────────────────────

import type {
  UserBranchMapping,
  BulkAssignResult,
  CsvUploadResult,
} from "@/types/auth";

type UbmRow = Omit<UserBranchMapping, "id"> & { id: string };

function toUbmRow(m: UserBranchMapping): UbmRow {
  return { ...m, id: String(m.id) };
}

export function UserBranchMappingsPage() {
  const { toast } = useToast();

  // ── data ──────────────────────────────────────────────────────────────────
  const [mappings, setMappings] = useState<UserBranchMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");

  // ── modals ────────────────────────────────────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

  // ── create single form ────────────────────────────────────────────────────
  const [createForm, setCreateForm] = useState({ user_id: "", branch_code: "" });
  const [creating, setCreating] = useState(false);
  const [branches, setBranches] = useState<BranchOption[]>([]);

  useEffect(() => {
    adminApi.getBranchesDropdown()
      .catch(() => adminApi.getAdminBranchesDropdown())
      .then((res: any) => {
        if (res && Array.isArray(res.data)) {
          setBranches(res.data);
        }
      })
      .catch(() => {});
  }, []);

  // ── bulk assign form ──────────────────────────────────────────────────────
  const [bulkForm, setBulkForm] = useState({ user_id: "", branch_codes: "" });
  const [bulking, setBulking] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkAssignResult | null>(null);

  // ── csv upload ────────────────────────────────────────────────────────────
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvResult, setCsvResult] = useState<CsvUploadResult | null>(null);
  const [csvDragging, setCsvDragging] = useState(false);

  // ── user branches side panel ──────────────────────────────────────────────
  const [panelUser, setPanelUser] = useState<{ id: number; name: string } | null>(null);
  const [panelMappings, setPanelMappings] = useState<UserBranchMapping[]>([]);
  const [panelLoading, setPanelLoading] = useState(false);

  // ── load ──────────────────────────────────────────────────────────────────
  const loadMappings = useCallback(
    async (page = 1, search = "") => {
      setLoading(true);
      try {
        const result = await adminApi.getUserBranchMappings({
          page,
          per_page: 20,
          ...(search.trim() ? { search: search.trim() } : {}),
        });
        setMappings(result.data);
        setTotalPages(result.last_page ?? 1);
        setCurrentPage(result.current_page ?? 1);
      } catch (err: any) {
        toast({
          title: "Failed to load mappings",
          description: err.message ?? "Network error",
          variant: "warning",
        });
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadMappings(1, searchQuery);
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadMappings(1, searchQuery);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── delete ────────────────────────────────────────────────────────────────
  async function handleDelete(mapping: UbmRow) {
    if (
      !confirm(
        `Remove mapping of user "${mapping.user?.name ?? mapping.user_id}" from branch "${mapping.branch?.branch_name ?? mapping.branch_code}"?`
      )
    )
      return;
    try {
      await adminApi.deleteUserBranchMapping(Number(mapping.id));
      toast({ title: "Mapping deleted", variant: "success" });
      await loadMappings(currentPage, searchQuery);
    } catch (err: any) {
      toast({ title: "Delete failed", description: err.message, variant: "warning" });
    }
  }

  // ── create single ─────────────────────────────────────────────────────────
  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!createForm.user_id || !createForm.branch_code.trim()) return;
    setCreating(true);
    try {
      await adminApi.createUserBranchMapping({
        user_id: Number(createForm.user_id),
        branch_code: createForm.branch_code.trim(),
      });
      toast({ title: "Mapping created successfully", variant: "success" });
      setCreateOpen(false);
      setCreateForm({ user_id: "", branch_code: "" });
      await loadMappings(1, searchQuery);
    } catch (err: any) {
      toast({ title: "Failed to create mapping", description: err.message, variant: "warning" });
    } finally {
      setCreating(false);
    }
  }

  // ── bulk assign ───────────────────────────────────────────────────────────
  async function handleBulk(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkForm.user_id || !bulkForm.branch_codes.trim()) return;
    setBulking(true);
    setBulkResult(null);
    try {
      const result = await adminApi.bulkAssignBranches({
        user_id: Number(bulkForm.user_id),
        branch_codes: bulkForm.branch_codes.trim(),
      });
      setBulkResult(result);
      toast({
        title: "Bulk assignment completed",
        description: `${result.summary.created_count} created, ${result.summary.skipped_count} skipped, ${result.summary.error_count} errors`,
        variant: "success",
      });
      await loadMappings(1, searchQuery);
    } catch (err: any) {
      toast({ title: "Bulk assignment failed", description: err.message, variant: "warning" });
    } finally {
      setBulking(false);
    }
  }

  // ── csv upload ────────────────────────────────────────────────────────────
  async function handleCsvUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!csvFile) return;
    setCsvUploading(true);
    setCsvResult(null);
    try {
      const result = await adminApi.uploadBranchMappingCsv(csvFile);
      setCsvResult(result);
      toast({
        title: "CSV upload completed",
        description: `${result.summary.created_count} created, ${result.summary.skipped_count} skipped, ${result.summary.error_count} errors`,
        variant: "success",
      });
      await loadMappings(1, searchQuery);
    } catch (err: any) {
      toast({ title: "CSV upload failed", description: err.message, variant: "warning" });
    } finally {
      setCsvUploading(false);
    }
  }

  // ── user branches panel ───────────────────────────────────────────────────
  async function openUserPanel(mapping: UbmRow) {
    const userId = mapping.user_id;
    const userName = mapping.user?.name ?? `User #${userId}`;
    setPanelUser({ id: userId, name: userName });
    setPanelMappings([]);
    setPanelLoading(true);
    try {
      const data = await adminApi.getUserBranches(userId);
      setPanelMappings(data);
    } catch (err: any) {
      toast({ title: "Failed to load user branches", description: err.message, variant: "warning" });
    } finally {
      setPanelLoading(false);
    }
  }

  // ── table columns ─────────────────────────────────────────────────────────
  const tableData: UbmRow[] = useMemo(() => mappings.map(toUbmRow), [mappings]);

  const columns: Column<UbmRow>[] = [
    {
      key: "user",
      header: "User",
      sortable: true,
      sortValue: (r) => r.user?.name ?? String(r.user_id),
      cell: (r) => (
        <div>
          <button
            className="text-sm font-semibold text-blue-700 hover:underline text-left"
            onClick={() => openUserPanel(r)}
            type="button"
          >
            {r.user?.name ?? `User #${r.user_id}`}
          </button>
          <p className="text-xs text-slate-500">{r.user?.email ?? ""}</p>
        </div>
      ),
      exportValue: (r) => r.user?.name ?? String(r.user_id),
    },
    {
      key: "branch_code",
      header: "Branch Code",
      sortable: true,
      sortValue: (r) => r.branch_code,
      cell: (r) => (
        <span className="font-mono font-semibold text-slate-800">{r.branch_code}</span>
      ),
    },
    {
      key: "branch",
      header: "Branch Name",
      sortable: true,
      sortValue: (r) => r.branch?.branch_name ?? "",
      cell: (r) => (
        <span className="text-slate-700">{r.branch?.branch_name ?? "—"}</span>
      ),
      exportValue: (r) => r.branch?.branch_name ?? "",
    },
    {
      key: "created_by",
      header: "Created By",
      cell: (r) => <span className="text-slate-500 text-xs">{r.created_by ?? "—"}</span>,
    },
    {
      key: "created_at",
      header: "Created At",
      cell: (r) =>
        r.created_at ? (
          <span className="text-slate-500 text-xs">
            {formatDate(r.created_at)}
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="User Branch Mappings"
        description="Assign users to branches. A user can be mapped to multiple branches."
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { setCsvFile(null); setCsvResult(null); setCsvOpen(true); }} variant="outline" type="button">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              Upload CSV
            </Button>
            <Button onClick={() => { setBulkResult(null); setBulkForm({ user_id: "", branch_codes: "" }); setBulkOpen(true); }} variant="outline" type="button">
              <Plus className="h-4 w-4" />
              Bulk Assign
            </Button>
            <Button onClick={() => { setCreateForm({ user_id: "", branch_code: "" }); setCreateOpen(true); }} type="button">
              <Plus className="h-4 w-4" />
              Add Mapping
            </Button>
          </div>
        }
      />

      {/* Stats bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Mappings", value: mappings.length > 0 ? `${mappings.length}+` : "0" },
          { label: "Page", value: `${currentPage} / ${totalPages}` },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="py-3">
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
              <p className="text-xs text-slate-500">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search bar */}
      <div className="flex gap-2">
        <div className="relative flex-1 max-w-md">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 111 11a6 6 0 0116 0z" />
          </svg>
          <Input
            className="pl-9"
            placeholder="Search by user name, email or branch code…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button
          onClick={() => loadMappings(currentPage, searchQuery)}
          variant="outline"
          type="button"
          size="sm"
        >
          <RotateCcw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-500 text-sm">
              Loading mappings…
            </div>
          ) : (
            <>
              <DataTable
                columns={columns}
                items={tableData}
                searchKeys={["branch_code"]}
                emptyTitle="No mappings found"
                emptyDescription="Create a mapping to assign a user to a branch."
                emptyAction={
                  <Button onClick={() => setCreateOpen(true)} type="button">
                    <Plus className="h-4 w-4" />
                    Add Mapping
                  </Button>
                }
                actions={(row) => (
                  <Button
                    onClick={() => handleDelete(row)}
                    size="sm"
                    type="button"
                    variant="danger"
                    title="Remove mapping"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              />

              {/* Backend pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 mt-3">
                  <Button
                    disabled={currentPage <= 1}
                    onClick={() => { const p = currentPage - 1; setCurrentPage(p); loadMappings(p, searchQuery); }}
                    size="sm"
                    variant="outline"
                    type="button"
                  >
                    ← Prev
                  </Button>
                  <span className="text-sm text-slate-500 min-w-20 text-center">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    disabled={currentPage >= totalPages}
                    onClick={() => { const p = currentPage + 1; setCurrentPage(p); loadMappings(p, searchQuery); }}
                    size="sm"
                    variant="outline"
                    type="button"
                  >
                    Next →
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Create Single Mapping Modal ────────────────────────────────────── */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add User Branch Mapping"
        description="Assign a single user to a single branch."
        width="max-w-md"
      >
        <form className="space-y-5" onSubmit={handleCreate}>
          <Field>
            <Label>User ID</Label>
            <Input
              type="number"
              min={1}
              required
              placeholder="e.g. 5"
              value={createForm.user_id}
              onChange={(e) => setCreateForm((f) => ({ ...f, user_id: e.target.value }))}
            />
            <p className="text-xs text-slate-500 mt-1">Enter the numeric user ID to assign.</p>
          </Field>
          <Field>
            <Label>Branch *</Label>
            <Select
              required
              value={createForm.branch_code}
              onChange={(e) => setCreateForm((f) => ({ ...f, branch_code: e.target.value }))}
            >
              <option value="">Select a branch…</option>
              {branches.map((b) => (
                <option key={b.branch_code} value={b.branch_code}>
                  {b.branch_name ? `${b.branch_name} (${b.branch_code})` : b.branch_code}
                </option>
              ))}
            </Select>
            <p className="text-xs text-slate-500 mt-1">Select from active branches.</p>
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button onClick={() => setCreateOpen(false)} type="button" variant="secondary">
              Cancel
            </Button>
            <Button disabled={creating} type="submit">
              {creating ? "Saving…" : "Save Mapping"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Bulk Assign Modal ──────────────────────────────────────────────── */}
      <Modal
        open={bulkOpen}
        onClose={() => { setBulkOpen(false); setBulkResult(null); }}
        title="Bulk Assign Branches"
        description="Assign multiple branches to a single user at once."
        width="max-w-lg"
      >
        <form className="space-y-5" onSubmit={handleBulk}>
          <Field>
            <Label>User ID</Label>
            <Input
              type="number"
              min={1}
              required
              placeholder="e.g. 5"
              value={bulkForm.user_id}
              onChange={(e) => setBulkForm((f) => ({ ...f, user_id: e.target.value }))}
            />
          </Field>
          <Field>
            <Label>Quick Add Branch</Label>
            <Select
              value=""
              onChange={(e) => {
                const code = e.target.value;
                if (!code) return;
                setBulkForm((f) => {
                  const existing = f.branch_codes.split(",").map((s) => s.trim()).filter(Boolean);
                  if (existing.includes(code)) return f;
                  return { ...f, branch_codes: [...existing, code].join(",") };
                });
              }}
            >
              <option value="">Select branch to add to list…</option>
              {branches.map((b) => (
                <option key={b.branch_code} value={b.branch_code}>
                  {b.branch_name ? `${b.branch_name} (${b.branch_code})` : b.branch_code}
                </option>
              ))}
            </Select>
          </Field>
          <Field>
            <Label>Branch Codes (comma-separated)</Label>
            <Textarea
              required
              placeholder="BR001,BR002,BR003"
              rows={3}
              value={bulkForm.branch_codes}
              onChange={(e) => setBulkForm((f) => ({ ...f, branch_codes: e.target.value }))}
            />
            <p className="text-xs text-slate-500 mt-1">Separate branch codes with commas or select from dropdown above. Duplicates are automatically skipped.</p>
          </Field>

          {bulkResult && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-sm font-semibold text-slate-800">Result Summary</p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md bg-emerald-50 border border-emerald-100 p-2">
                  <p className="text-xl font-bold text-emerald-700">{bulkResult.summary.created_count}</p>
                  <p className="text-emerald-600">Created</p>
                </div>
                <div className="rounded-md bg-amber-50 border border-amber-100 p-2">
                  <p className="text-xl font-bold text-amber-700">{bulkResult.summary.skipped_count}</p>
                  <p className="text-amber-600">Skipped</p>
                </div>
                <div className="rounded-md bg-rose-50 border border-rose-100 p-2">
                  <p className="text-xl font-bold text-rose-700">{bulkResult.summary.error_count}</p>
                  <p className="text-rose-600">Errors</p>
                </div>
              </div>
              {bulkResult.errors.length > 0 && (
                <div className="rounded border border-rose-200 bg-rose-50 p-2">
                  <p className="text-xs font-semibold text-rose-700 mb-1">Errors:</p>
                  <ul className="text-xs text-rose-600 space-y-0.5 list-disc pl-4">
                    {bulkResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              )}
              {bulkResult.skipped.length > 0 && (
                <div className="rounded border border-amber-200 bg-amber-50 p-2">
                  <p className="text-xs font-semibold text-amber-700 mb-1">Skipped (already mapped):</p>
                  <p className="text-xs text-amber-600">{bulkResult.skipped.join(", ")}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button onClick={() => { setBulkOpen(false); setBulkResult(null); }} type="button" variant="secondary">
              Close
            </Button>
            <Button disabled={bulking} type="submit">
              {bulking ? "Assigning…" : "Assign Branches"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── CSV Upload Modal ───────────────────────────────────────────────── */}
      <Modal
        open={csvOpen}
        onClose={() => { setCsvOpen(false); setCsvResult(null); setCsvFile(null); }}
        title="Upload CSV Mapping"
        description="Import user-branch mappings in bulk via CSV file."
        width="max-w-lg"
      >
        <form className="space-y-5" onSubmit={handleCsvUpload}>
          {/* Drop zone */}
          <div
            className={`relative rounded-xl border-2 border-dashed p-8 text-center transition ${
              csvDragging ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-slate-50 hover:border-slate-300"
            }`}
            onDragOver={(e) => { e.preventDefault(); setCsvDragging(true); }}
            onDragLeave={() => setCsvDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setCsvDragging(false);
              const f = e.dataTransfer.files[0];
              if (f) setCsvFile(f);
            }}
          >
            <svg className="mx-auto h-10 w-10 text-slate-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            {csvFile ? (
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-800">{csvFile.name}</p>
                <p className="text-xs text-slate-500">{(csvFile.size / 1024).toFixed(1)} KB</p>
                <button
                  type="button"
                  className="text-xs text-rose-500 hover:underline"
                  onClick={() => setCsvFile(null)}
                >
                  Remove
                </button>
              </div>
            ) : (
              <div>
                <p className="text-sm text-slate-600 mb-1">Drag & drop your CSV here or</p>
                <label className="cursor-pointer text-sm font-medium text-blue-600 hover:underline">
                  browse to upload
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        if (f.size > 2 * 1024 * 1024) {
                          toast({ title: "File too large", description: "Maximum allowed file size is 2MB.", variant: "warning" });
                          e.target.value = "";
                          return;
                        }
                        setCsvFile(f);
                      }
                    }}
                  />
                </label>
                <p className="text-xs text-slate-400 mt-2">CSV or TXT • max 2 MB</p>
              </div>
            )}
          </div>

          {/* Format hint */}
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold text-slate-700 mb-1">Expected CSV format:</p>
            <pre className="text-xs text-slate-500 font-mono">user_id,branch_code{"\n"}5,BR001{"\n"}5,BR002{"\n"}6,BR001</pre>
          </div>

          {/* Result */}
          {csvResult && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-sm font-semibold text-slate-800">Upload Result</p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md bg-emerald-50 border border-emerald-100 p-2">
                  <p className="text-xl font-bold text-emerald-700">{csvResult.summary.created_count}</p>
                  <p className="text-emerald-600">Created</p>
                </div>
                <div className="rounded-md bg-amber-50 border border-amber-100 p-2">
                  <p className="text-xl font-bold text-amber-700">{csvResult.summary.skipped_count}</p>
                  <p className="text-amber-600">Skipped</p>
                </div>
                <div className="rounded-md bg-rose-50 border border-rose-100 p-2">
                  <p className="text-xl font-bold text-rose-700">{csvResult.summary.error_count}</p>
                  <p className="text-rose-600">Errors</p>
                </div>
              </div>
              {csvResult.errors.length > 0 && (
                <div className="rounded border border-rose-200 bg-rose-50 p-2 max-h-32 overflow-y-auto">
                  <p className="text-xs font-semibold text-rose-700 mb-1">Errors:</p>
                  <ul className="text-xs text-rose-600 space-y-0.5 list-disc pl-4">
                    {csvResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              )}
              {csvResult.skipped.length > 0 && (
                <div className="rounded border border-amber-200 bg-amber-50 p-2 max-h-20 overflow-y-auto">
                  <p className="text-xs font-semibold text-amber-700 mb-1">Skipped:</p>
                  <ul className="text-xs text-amber-600 space-y-0.5 list-disc pl-4">
                    {csvResult.skipped.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              onClick={() => { setCsvOpen(false); setCsvResult(null); setCsvFile(null); }}
              type="button"
              variant="secondary"
            >
              Close
            </Button>
            <Button disabled={!csvFile || csvUploading} type="submit">
              {csvUploading ? "Uploading…" : "Upload & Import"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── User Branches Panel ────────────────────────────────────────────── */}
      <Modal
        open={Boolean(panelUser)}
        onClose={() => { setPanelUser(null); setPanelMappings([]); }}
        title={panelUser ? `Branches for: ${panelUser.name}` : "User Branches"}
        description="All branch assignments for this user."
        width="max-w-lg"
      >
        {panelLoading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 text-sm">
            Loading branches…
          </div>
        ) : panelMappings.length === 0 ? (
          <EmptyState title="No branches assigned" description="This user has no branch mappings." />
        ) : (
          <div className="space-y-2">
            {panelMappings.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 font-mono">{m.branch_code}</p>
                  <p className="text-xs text-slate-500">{m.branch?.branch_name ?? "—"}</p>
                </div>
                <Button
                  onClick={async () => {
                    await handleDelete(toUbmRow(m));
                    if (panelUser) {
                      const data = await adminApi.getUserBranches(panelUser.id);
                      setPanelMappings(data);
                    }
                  }}
                  size="sm"
                  type="button"
                  variant="danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end pt-4 border-t border-slate-100 mt-4">
          <Button onClick={() => { setPanelUser(null); setPanelMappings([]); }} type="button" variant="secondary">
            Close
          </Button>
        </div>
      </Modal>
    </div>
  );
}
