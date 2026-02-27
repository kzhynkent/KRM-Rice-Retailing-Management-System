"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { api } from "@/lib/api";

interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  branchId: string | null;
  branch: { name: string } | null;
  createdAt: string;
}

interface Branch {
  id: string;
  name: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState<string | null>(null);
  const [approveForm, setApproveForm] = useState<{
    userId: string;
    role: string;
    branchId: string;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api<User[]>("/api/users"),
      api<Branch[]>("/api/branches"),
    ])
      .then(([u, b]) => {
        setUsers(u);
        setBranches(b);
        if (b.length && approveForm && !approveForm.branchId)
          setApproveForm((f) => (f ? { ...f, branchId: b[0].id } : null));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [approveForm?.branchId]);

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    if (!approveForm) return;
    setError("");
    setApproving(approveForm.userId);
    try {
      await api(`/api/users/${approveForm.userId}/approve`, {
        method: "POST",
        body: JSON.stringify({
          role: approveForm.role,
          branchId: approveForm.branchId || undefined,
        }),
      });
      const list = await api<User[]>("/api/users");
      setUsers(list);
      setApproveForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setApproving(null);
    }
  }

  const pending = users.filter((u) => u.status === "pending");

  return (
    <ProtectedRoute roles={["owner"]}>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Users</h1>
          </div>

          {approveForm && (
            <form
              onSubmit={handleApprove}
              className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
            >
              <h2 className="mb-4 text-base font-semibold text-gray-900">Approve User</h2>
              {error && (
                <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">{error}</div>
              )}
              <p className="mb-6 text-sm text-gray-600">
                Approving access for <strong className="font-medium text-gray-900">{users.find((u) => u.id === approveForm.userId)?.fullName}</strong> (
                {users.find((u) => u.id === approveForm.userId)?.email})
              </p>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Assign Role</label>
                  <select
                    value={approveForm.role}
                    onChange={(e) =>
                      setApproveForm((f) => (f ? { ...f, role: e.target.value } : null))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                  >
                    <option value="staff">Staff</option>
                    <option value="branch_manager">Branch Manager</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Assign Branch</label>
                  <select
                    value={approveForm.branchId}
                    onChange={(e) =>
                      setApproveForm((f) => (f ? { ...f, branchId: e.target.value } : null))
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                    required
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  type="submit"
                  disabled={!!approving}
                  className="inline-flex items-center justify-center rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
                >
                  {approving ? "Approving..." : "Confirm Approval"}
                </button>
                <button
                  type="button"
                  onClick={() => setApproveForm(null)}
                  className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-5 py-2 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-200 focus-visible:ring-offset-2"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {pending.length > 0 && !approveForm && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-6 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold text-amber-900">
                Pending Approvals ({pending.length})
              </h2>
              <ul className="divide-y divide-amber-200/50">
                {pending.map((u) => (
                  <li key={u.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-amber-900">{u.fullName}</span>
                      <span className="text-sm text-amber-700/80">{u.email}</span>
                    </div>
                    <button
                      onClick={() =>
                        setApproveForm({
                          userId: u.id,
                          role: "staff",
                          branchId: branches[0]?.id || "",
                        })
                      }
                      className="inline-flex items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 focus-visible:ring-offset-amber-50"
                    >
                      Review & Approve
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {loading ? (
            <div className="animate-pulse space-y-4 rounded-xl border border-gray-200 bg-white p-6">
              <div className="h-4 w-1/4 rounded bg-gray-200"></div>
              <div className="h-4 w-full rounded bg-gray-100"></div>
              <div className="h-4 w-full rounded bg-gray-100"></div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-600">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-6 py-4 font-medium">User Name</th>
                      <th className="px-6 py-4 font-medium">Email</th>
                      <th className="px-6 py-4 font-medium">Role</th>
                      <th className="px-6 py-4 font-medium">Assigned Branch</th>
                      <th className="px-6 py-4 font-medium text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900">{u.fullName}</td>
                        <td className="px-6 py-4 text-gray-500">{u.email}</td>
                        <td className="px-6 py-4 capitalize">{u.role.replace('_', ' ')}</td>
                        <td className="px-6 py-4 text-gray-500">{u.branch?.name ?? "—"}</td>
                        <td className="px-6 py-4 text-center">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-semibold ring-1 ring-inset ${u.status === "active"
                                ? "bg-green-50 text-green-700 ring-green-600/20"
                                : u.status === "pending"
                                  ? "bg-amber-50 text-amber-700 ring-amber-600/20"
                                  : "bg-gray-50 text-gray-600 ring-gray-500/10"
                              }`}
                          >
                            {u.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {users.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                          No users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
