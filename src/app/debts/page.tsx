"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { api } from "@/lib/api";

interface DebtPayment {
  id: string;
  amount: number | string;
  paidAt: string;
  notes: string | null;
  createdBy: { fullName: string };
}

interface Debt {
  id: string;
  totalAmount: number | string;
  description: string | null;
  status: string;
  createdAt: string;
  customer: { id: string; name: string; contact: string | null };
  branch: { id: string; name: string };
  payments: DebtPayment[];
}

interface Customer {
  id: string;
  name: string;
}

interface Branch {
  id: string;
  name: string;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(n);
}

function formatDate(s: string) {
  return new Date(s).toLocaleString("en-PH");
}

function DebtsContent() {
  const searchParams = useSearchParams();
  const customerIdParam = searchParams.get("customerId") || "";
  const [debts, setDebts] = useState<Debt[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showPay, setShowPay] = useState<Debt | null>(null);
  const [form, setForm] = useState({
    branchId: "",
    customerId: "",
    totalAmount: "",
    description: "",
  });
  const [payAmount, setPayAmount] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [error, setError] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [customerFilter, setCustomerFilter] = useState(customerIdParam);

  useEffect(() => {
    setCustomerFilter(customerIdParam);
  }, [customerIdParam]);

  useEffect(() => {
    Promise.all([
      api<Debt[]>("/api/debts"),
      api<{ id: string; name: string }[]>("/api/customers"),
      api<Branch[]>("/api/branches"),
    ])
      .then(([d, c, b]) => {
        setDebts(d);
        setCustomers(c);
        setBranches(b);
        if (b.length && !form.branchId) setForm((f) => ({ ...f, branchId: b[0].id }));
        if (c.length && !form.customerId) setForm((f) => ({ ...f, customerId: c[0].id }));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [form.branchId, form.customerId]);

  const filtered = debts.filter((d) => {
    if (branchFilter && d.branch.id !== branchFilter) return false;
    if (statusFilter && d.status !== statusFilter) return false;
    if (customerFilter && d.customer.id !== customerFilter) return false;
    return true;
  });

  function remaining(debt: Debt) {
    const paid = debt.payments.reduce((s: number, p: { amount: number | string }) => s + Number(p.amount), 0);
    return Number(debt.totalAmount) - paid;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const amt = parseFloat(form.totalAmount);
    if (isNaN(amt) || amt <= 0) return;
    try {
      await api("/api/debts", {
        method: "POST",
        body: JSON.stringify({
          branchId: form.branchId,
          customerId: form.customerId,
          totalAmount: amt,
          description: form.description || undefined,
        }),
      });
      const list = await api<Debt[]>("/api/debts");
      setDebts(list);
      setForm((f) => ({ ...f, totalAmount: "", description: "" }));
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!showPay) return;
    setError("");
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) return;
    try {
      const res = await api<{ debt: Debt }>(`/api/debts/${showPay.id}/pay`, {
        method: "POST",
        body: JSON.stringify({ amount: amt, notes: payNotes || undefined }),
      });
      setDebts((prev) => prev.map((d) => (d.id === showPay.id ? res.debt : d)));
      setShowPay(null);
      setPayAmount("");
      setPayNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  return (
    <ProtectedRoute roles={["owner"]}>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Debts (Utang)</h1>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
              >
                <option value="">All Status</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
              </select>
              <select
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
              >
                <option value="">All Customers</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setShowForm(!showForm)}
                className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${showForm
                  ? "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 focus-visible:ring-gray-200"
                  : "bg-green-700 text-white hover:bg-green-800 focus-visible:ring-green-600"
                  }`}
              >
                {showForm ? "Cancel" : "Add Debt"}
              </button>
            </div>
          </div>

          {showForm && (
            <form
              onSubmit={handleCreate}
              className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
            >
              <h2 className="mb-4 text-base font-semibold text-gray-900">Record New Debt</h2>
              {error && (
                <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">{error}</div>
              )}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Branch</label>
                  <select
                    value={form.branchId}
                    onChange={(e) => setForm((f) => ({ ...f, branchId: e.target.value }))}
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
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Customer</label>
                  <select
                    value={form.customerId}
                    onChange={(e) => setForm((f) => ({ ...f, customerId: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                    required
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Total Amount (₱)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.totalAmount}
                    onChange={(e) => setForm((f) => ({ ...f, totalAmount: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Description (optional)
                  </label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                    placeholder="e.g. 2 sacks rice"
                  />
                </div>
              </div>
              <div className="mt-6">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
                >
                  Save Debt
                </button>
              </div>
            </form>
          )}

          {showPay && (
            <form
              onSubmit={handlePay}
              className="mb-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
            >
              <h2 className="mb-4 text-base font-semibold text-gray-900">Record Payment</h2>
              {error && (
                <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">{error}</div>
              )}
              <p className="mb-4 text-sm text-gray-600">
                Payment for <strong className="font-medium text-gray-900">{showPay.customer.name}</strong> <br />
                <span className="text-gray-500">Remaining Balance: <span className="font-medium text-red-600">{formatCurrency(remaining(showPay))}</span></span>
              </p>
              <div className="flex flex-col sm:flex-row gap-3 items-center">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Payment Amount (₱)"
                  className="w-full sm:w-48 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                  required
                />
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  className="w-full sm:flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                />
                <div className="flex w-full sm:w-auto gap-2">
                  <button
                    type="submit"
                    className="inline-flex flex-1 sm:flex-none justify-center items-center rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800"
                  >
                    Confirm Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPay(null);
                      setPayAmount("");
                      setPayNotes("");
                      setError("");
                    }}
                    className="inline-flex flex-1 sm:flex-none justify-center items-center rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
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
                      <th className="px-6 py-4 font-medium">Customer</th>
                      <th className="px-6 py-4 font-medium">Branch</th>
                      <th className="px-6 py-4 font-medium">Total</th>
                      <th className="px-6 py-4 font-medium text-right">Remaining</th>
                      <th className="px-6 py-4 font-medium text-center">Status</th>
                      <th className="px-6 py-4 font-medium">Date</th>
                      <th className="px-6 py-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filtered.map((d) => {
                      const rem = remaining(d);
                      const isPending = d.status === "pending";
                      return (
                        <tr key={d.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-6 py-4 font-medium text-gray-900">{d.customer.name}</td>
                          <td className="px-6 py-4">{d.branch.name}</td>
                          <td className="px-6 py-4">{formatCurrency(Number(d.totalAmount))}</td>
                          <td className={`px-6 py-4 text-right font-medium ${isPending ? 'text-red-600' : 'text-gray-900'}`}>
                            {formatCurrency(rem)}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-semibold ring-1 ring-inset ${d.status === "paid"
                                ? "bg-green-50 text-green-700 ring-green-600/20"
                                : "bg-amber-50 text-amber-700 ring-amber-600/20"
                                }`}
                            >
                              {d.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-gray-500 whitespace-nowrap">{formatDate(d.createdAt)}</td>
                          <td className="px-6 py-4 text-right">
                            {d.status === "pending" && (
                              <button
                                onClick={() => setShowPay(d)}
                                className="text-sm font-medium text-green-600 hover:text-green-800 transition-colors"
                              >
                                Record Payment
                              </button>
                            )}
                            {d.payments.length > 0 && (
                              <span className="ml-2 text-xs text-gray-500">
                                ({d.payments.length} payment{d.payments.length > 1 ? "s" : ""})
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                          No debts found matching the filters.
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

export default function DebtsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <DebtsContent />
    </Suspense>
  );
}
