"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { api } from "@/lib/api";
import Link from "next/link";

interface DashboardData {
  salesToday: { amount: number; count: number };
  salesWeek: { amount: number; count: number };
  lowStock: Array<{
    id: string;
    quantity: unknown;
    lowStockThreshold: unknown;
    branch: { name: string };
    product: { name: string; unit: string };
  }>;
  pendingDebts: { count: number; totalAmount: number };
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(n);
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<DashboardData>("/api/dashboard")
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Dashboard
            </h1>
            <div className="flex gap-3">
              <Link
                href="/sales"
                className="inline-flex items-center justify-center rounded-lg bg-green-700 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
              >
                Record Sale
              </Link>
              <Link
                href="/debts"
                className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-200 focus-visible:ring-offset-2"
              >
                Manage Debts
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="animate-pulse flex space-y-4 text-sm text-gray-500">
              Loading dashboard overview...
            </div>
          ) : data ? (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                  <h3 className="text-sm font-medium text-gray-500">Sales Today</h3>
                  <p className="mt-2 text-3xl font-bold text-gray-900 tracking-tight">
                    {formatCurrency(data.salesToday.amount)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">{data.salesToday.count} transactions</p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                  <h3 className="text-sm font-medium text-gray-500">Sales This Week</h3>
                  <p className="mt-2 text-3xl font-bold text-gray-900 tracking-tight">
                    {formatCurrency(data.salesWeek.amount)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">{data.salesWeek.count} transactions</p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                  <h3 className="text-sm font-medium text-gray-500">Pending Debts (Utang)</h3>
                  <p className="mt-2 text-3xl font-bold text-gray-900 tracking-tight">
                    {formatCurrency(data.pendingDebts.totalAmount)}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">{data.pendingDebts.count} customers</p>
                </div>
                <div className="rounded-xl border border-red-100 bg-red-50/30 p-6 shadow-sm transition-shadow hover:shadow-md">
                  <h3 className="text-sm font-medium text-red-600">Low Stock Items</h3>
                  <p className="mt-2 text-3xl font-bold text-red-700 tracking-tight">
                    {data.lowStock.length}
                  </p>
                  <p className="mt-1 text-sm text-red-500">Need restocking</p>
                </div>
              </div>

              {data.lowStock.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                  <div className="border-b border-gray-200 bg-white px-6 py-5">
                    <h2 className="text-base font-semibold text-gray-900">
                      Low Stock Alerts
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                      <thead className="bg-gray-50/50 text-xs uppercase text-gray-500">
                        <tr>
                          <th className="px-6 py-4 font-medium">Branch</th>
                          <th className="px-6 py-4 font-medium">Product</th>
                          <th className="px-6 py-4 font-medium">Current Stock</th>
                          <th className="px-6 py-4 font-medium">Threshold</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {data.lowStock.map((s) => (
                          <tr key={s.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="px-6 py-4 font-medium text-gray-900">{s.branch.name}</td>
                            <td className="px-6 py-4">{s.product.name}</td>
                            <td className="px-6 py-4">
                              <span className="inline-flex items-center rounded-md bg-red-50 text-red-700 px-2 py-1 text-xs font-semibold ring-1 ring-inset ring-red-600/10">
                                {String(s.quantity)} {s.product.unit}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-gray-500">{String(s.lowStockThreshold)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="border-t border-gray-200 bg-gray-50/50 px-6 py-4">
                    <Link
                      href="/inventory"
                      className="text-sm font-medium text-green-700 hover:text-green-800 transition-colors"
                    >
                      Manage Inventory &rarr;
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <p className="text-sm text-gray-500">Failed to load dashboard data. Please try again later.</p>
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
