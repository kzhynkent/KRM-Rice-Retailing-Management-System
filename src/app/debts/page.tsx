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
  customerName: string;
  branch: { id: string; name: string };
  payments: DebtPayment[];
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
  const customerNameParam = searchParams.get("customerName") || "";
  const [debts, setDebts] = useState<Debt[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showPay, setShowPay] = useState<Debt | null>(null);
  const [form, setForm] = useState({
    branchId: "",
    customerName: "",
    totalAmount: "",
    description: "",
  });
  const [payAmount, setPayAmount] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [viewHistory, setViewHistory] = useState<Debt | null>(null);
  const [error, setError] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [customerFilter, setCustomerFilter] = useState(customerNameParam);

  useEffect(() => {
    setCustomerFilter(customerNameParam);
  }, [customerNameParam]);

  useEffect(() => {
    Promise.all([
      api<Debt[]>("/api/debts"),
      api<Branch[]>("/api/branches"),
    ])
      .then(([d, b]) => {
        setDebts(d);
        setBranches(b);
        if (b.length && !form.branchId) setForm((f) => ({ ...f, branchId: b[0].id }));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [form.branchId]);

  const uniqueCustomerNames = Array.from(new Set(debts.map(d => d.customerName))).sort();

  const filtered = debts.filter((d) => {
    if (branchFilter && d.branch.id !== branchFilter) return false;
    if (statusFilter && d.status !== statusFilter) return false;
    if (customerFilter && d.customerName !== customerFilter) return false;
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
          customerName: form.customerName,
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
                {uniqueCustomerNames.map((name, idx) => (
                  <option key={idx} value={name}>
                    {name}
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

          {/* Add Debt Modal */}
          {showForm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 sm:p-6">
              <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-6 py-4">
                  <h2 className="text-xl font-bold text-gray-900">Record New Debt</h2>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="rounded-full p-2 text-gray-400 hover:bg-gray-200 hover:text-gray-700 transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <form onSubmit={handleCreate} className="p-6">
                  {error && (
                    <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">{error}</div>
                  )}
                  <div className="space-y-4">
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
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">Customer Name</label>
                      <input
                        type="text"
                        value={form.customerName}
                        onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                        placeholder="e.g. John Doe"
                        required
                      />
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
                  <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => setShowForm(false)}
                      className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
                    >
                      Save Debt
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Record Payment Modal */}
          {showPay && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 sm:p-6">
              <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-6 py-4">
                  <h2 className="text-xl font-bold text-gray-900">Record Payment</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPay(null);
                      setPayAmount("");
                      setPayNotes("");
                      setError("");
                    }}
                    className="rounded-full p-2 text-gray-400 hover:bg-gray-200 hover:text-gray-700 transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <form onSubmit={handlePay} className="p-6">
                  {error && (
                    <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">{error}</div>
                  )}
                  <div className="mb-6 rounded-lg bg-gray-50 p-4 border border-gray-100">
                    <p className="text-sm text-gray-600">
                      Payment for <strong className="font-medium text-gray-900">{showPay.customerName}</strong>
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      Remaining Balance: <strong className="font-medium text-red-600">{formatCurrency(remaining(showPay))}</strong>
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">Payment Amount (₱)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="e.g. 500"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">Notes (optional)</label>
                      <input
                        type="text"
                        value={payNotes}
                        onChange={(e) => setPayNotes(e.target.value)}
                        placeholder="e.g. partial payment"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                      />
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPay(null);
                        setPayAmount("");
                        setPayNotes("");
                        setError("");
                      }}
                      className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center rounded-lg bg-green-700 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800"
                    >
                      Confirm Payment
                    </button>
                  </div>
                </form>
              </div>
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
                        <tr
                          key={d.id}
                          className="hover:bg-gray-50/50 transition-colors cursor-pointer"
                          onClick={() => setViewHistory(d)}
                        >
                          <td className="px-6 py-4 font-medium text-gray-900">{d.customerName}</td>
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
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShowPay(d);
                                }}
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

          {/* Payment History Modal */}
          {viewHistory && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 sm:p-6 overflow-y-auto">
              <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl relative my-8">
                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Payment History</h2>
                    <p className="text-sm text-gray-500 mt-1">For {viewHistory.customerName} &bull; Total Debt: {formatCurrency(Number(viewHistory.totalAmount))}</p>
                  </div>
                  <button
                    onClick={() => setViewHistory(null)}
                    className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="p-6">
                  {viewHistory.payments.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      No payments have been recorded for this debt yet.
                    </div>
                  ) : (
                    <div className="flow-root">
                      <ul role="list" className="-mb-8">
                        {viewHistory.payments.map((payment, paymentIdx) => (
                          <li key={payment.id}>
                            <div className="relative pb-8">
                              {paymentIdx !== viewHistory.payments.length - 1 ? (
                                <span className="absolute left-4 top-4 -ml-px h-full w-0.5 bg-gray-200" aria-hidden="true" />
                              ) : null}
                              <div className="relative flex space-x-3">
                                <div>
                                  <span className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center ring-8 ring-white">
                                    <svg className="h-4 w-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                  </span>
                                </div>
                                <div className="flex min-w-0 flex-1 justify-between space-x-4 pt-1.5">
                                  <div>
                                    <p className="text-sm font-medium text-gray-900">
                                      {formatCurrency(Number(payment.amount))}
                                    </p>
                                    <p className="mt-0.5 text-xs text-gray-500">
                                      Collected by <span className="font-medium text-gray-900">{payment.createdBy?.fullName || "Unknown"}</span>
                                    </p>
                                    {payment.notes && (
                                      <p className="mt-1 text-sm text-gray-600 bg-gray-50 p-2 rounded-md border border-gray-100">
                                        Note: {payment.notes}
                                      </p>
                                    )}
                                  </div>
                                  <div className="whitespace-nowrap text-right text-xs text-gray-500">
                                    {formatDate(payment.paidAt)}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-100 px-6 py-4 flex justify-between items-center bg-gray-50 rounded-b-2xl">
                  <span className="text-sm font-medium text-gray-500">Remaining Balance:</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(remaining(viewHistory))}</span>
                </div>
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
