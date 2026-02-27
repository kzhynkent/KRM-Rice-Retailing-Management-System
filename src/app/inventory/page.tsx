"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

interface InventoryItem {
    id: string;
    branchId: string;
    itemName: string;
    description: string | null;
    unit: string;
    price: number | string;
    quantity: number | string;
    lowStockThreshold: number | string;
    branch: { id: string; name: string };
}

interface Branch {
    id: string;
    name: string;
}

export default function InventoryPage() {
    const { user } = useAuth();
    const [inventory, setInventory] = useState<InventoryItem[]>([]);
    const [branches, setBranches] = useState<Branch[]>([]);
    const [loading, setLoading] = useState(true);
    const [branchFilter, setBranchFilter] = useState("");
    const [showAdd, setShowAdd] = useState(false);

    const [addForm, setAddForm] = useState({
        branchId: "",
        itemName: "",
        description: "",
        unit: "sack",
        price: "",
        quantity: "0",
        lowStockThreshold: "10",
    });

    // Transfer Modal State
    const [transferModal, setTransferModal] = useState<{ isOpen: boolean, item: InventoryItem | null }>({ isOpen: false, item: null });
    const [transferForm, setTransferForm] = useState({ targetBranchId: "", quantity: "" });

    const [error, setError] = useState("");

    const isOwner = user?.role === "owner";

    useEffect(() => {
        Promise.all([
            api<InventoryItem[]>("/api/inventory"),
            api<Branch[]>("/api/branches"),
        ])
            .then(([inv, br]) => {
                setInventory(inv);
                setBranches(br);
                // Only allow owners to add for any branch, staff can ideally only view
                if (br.length && !addForm.branchId && isOwner) {
                    setAddForm((f) => ({ ...f, branchId: br[0].id }));
                }
            })
            .catch((err) => console.error(err))
            .finally(() => setLoading(false));
    }, [addForm.branchId, isOwner]);

    const filteredInventory = branchFilter
        ? inventory.filter((s) => s.branch.id === branchFilter)
        : inventory;

    async function handleAdd(e: React.FormEvent) {
        e.preventDefault();
        if (!isOwner) return;

        setError("");
        try {
            await api("/api/inventory", {
                method: "POST",
                body: JSON.stringify({
                    branchId: addForm.branchId,
                    itemName: addForm.itemName,
                    description: addForm.description || undefined,
                    unit: addForm.unit,
                    price: parseFloat(addForm.price),
                    quantity: parseFloat(addForm.quantity),
                    lowStockThreshold: parseFloat(addForm.lowStockThreshold),
                }),
            });
            const list = await api<InventoryItem[]>("/api/inventory");
            setInventory(list);
            setShowAdd(false);
            setAddForm((f) => ({ ...f, itemName: "", description: "", price: "" }));
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed");
        }
    }

    function openTransferModal(item: InventoryItem) {
        // Pre-select the first available branch that IS NOT the source branch
        const otherBranches = branches.filter(b => b.id !== item.branchId);
        setTransferForm({
            targetBranchId: otherBranches.length > 0 ? otherBranches[0].id : "",
            quantity: ""
        });
        setTransferModal({ isOpen: true, item });
        setError("");
    }

    async function handleTransferSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!transferModal.item || !transferForm.targetBranchId) return;

        setError("");
        try {
            await api("/api/inventory/transfer", {
                method: "POST",
                body: JSON.stringify({
                    sourceInventoryId: transferModal.item.id,
                    targetBranchId: transferForm.targetBranchId,
                    quantity: parseFloat(transferForm.quantity)
                }),
            });
            const list = await api<InventoryItem[]>("/api/inventory");
            setInventory(list);
            setTransferModal({ isOpen: false, item: null });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to transfer stock");
        }
    }

    function formatCurrency(num: string | number) {
        return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(num));
    }

    return (
        <ProtectedRoute>
            <AppShell>
                <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Inventory Management</h1>
                        <div className="flex items-center gap-3">
                            <select
                                value={branchFilter}
                                onChange={(e) => setBranchFilter(e.target.value)}
                                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                            >
                                <option value="">All Assigned Branches</option>
                                {branches.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.name}
                                    </option>
                                ))}
                            </select>
                            {isOwner && (
                                <button
                                    onClick={() => setShowAdd(true)}
                                    className="inline-flex items-center justify-center rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2"
                                >
                                    Add New Item
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Add Item Modal Overlay */}
                    {showAdd && isOwner && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 sm:p-6 overflow-y-auto">
                            <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl relative my-8">
                                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                                    <h2 className="text-xl font-bold text-gray-900">Add Inventory Item</h2>
                                    <button
                                        onClick={() => setShowAdd(false)}
                                        className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                                    >
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>

                                <form onSubmit={handleAdd} className="p-6">
                                    {error && (
                                        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">{error}</div>
                                    )}
                                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-6">
                                        <div className="lg:col-span-3">
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">Branch</label>
                                            <select
                                                value={addForm.branchId}
                                                onChange={(e) => setAddForm((f) => ({ ...f, branchId: e.target.value }))}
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
                                        <div className="lg:col-span-3">
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">Item Name</label>
                                            <input
                                                type="text"
                                                required
                                                value={addForm.itemName}
                                                onChange={(e) => setAddForm((f) => ({ ...f, itemName: e.target.value }))}
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                                placeholder="e.g. Maharlika, Sinandomeng"
                                            />
                                        </div>
                                        <div className="lg:col-span-4">
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">Description / Class (Optional)</label>
                                            <input
                                                type="text"
                                                value={addForm.description}
                                                onChange={(e) => setAddForm((f) => ({ ...f, description: e.target.value }))}
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                                placeholder="e.g. Premium, Supplier A, Class B"
                                            />
                                        </div>
                                        <div className="lg:col-span-2">
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">Unit</label>
                                            <select
                                                value={addForm.unit}
                                                onChange={(e) => setAddForm((f) => ({ ...f, unit: e.target.value }))}
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                                required
                                            >
                                                <option value="sack">Sack</option>
                                                <option value="kilo">Kilo</option>
                                            </select>
                                        </div>
                                        <div className="lg:col-span-2">
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">Price (₱)</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                required
                                                value={addForm.price}
                                                onChange={(e) => setAddForm((f) => ({ ...f, price: e.target.value }))}
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                            />
                                        </div>
                                        <div className="lg:col-span-2">
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">Init. Qty</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={addForm.quantity}
                                                onChange={(e) => setAddForm((f) => ({ ...f, quantity: e.target.value }))}
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                            />
                                        </div>
                                        <div className="lg:col-span-2">
                                            <label className="mb-1.5 block text-sm font-medium text-gray-700">
                                                Alert Qty
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={addForm.lowStockThreshold}
                                                onChange={(e) =>
                                                    setAddForm((f) => ({ ...f, lowStockThreshold: e.target.value }))
                                                }
                                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-8 flex items-center justify-end gap-3 border-t border-gray-100 pt-5">
                                        <button
                                            type="button"
                                            onClick={() => setShowAdd(false)}
                                            className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition-colors hover:bg-gray-50"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="inline-flex items-center justify-center rounded-lg bg-green-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-800"
                                        >
                                            Save Item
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
                                            <th className="px-6 py-4 font-medium">Branch</th>
                                            <th className="px-6 py-4 font-medium">Item Name</th>
                                            <th className="px-6 py-4 font-medium">Description</th>
                                            <th className="px-6 py-4 font-medium">Price</th>
                                            <th className="px-6 py-4 font-medium">Available Quantity</th>
                                            <th className="px-6 py-4 font-medium text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {inventory.length === 0 ? (
                                            <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-500">No inventory found.</td></tr>
                                        ) : (
                                            filteredInventory.map((item) => {
                                                const qty = Number(item.quantity);
                                                const threshold = Number(item.lowStockThreshold);
                                                const isLow = qty <= threshold;
                                                return (
                                                    <tr
                                                        key={item.id}
                                                        className={`hover:bg-gray-50/50 transition-colors ${isLow ? "bg-red-50/30" : ""
                                                            }`}
                                                    >
                                                        <td className="px-6 py-4 font-medium text-gray-900">{item.branch?.name}</td>
                                                        <td className="px-6 py-4">
                                                            <div>
                                                                <span className="font-medium text-gray-900">{item.itemName}</span>
                                                                <span className="ml-1.5 text-gray-400 capitalize text-xs">({item.unit})</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            {item.description ? (
                                                                <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700 ring-1 ring-inset ring-purple-700/10 whitespace-nowrap">
                                                                    {item.description}
                                                                </span>
                                                            ) : (
                                                                <span className="text-gray-400 text-sm italic">-</span>
                                                            )}
                                                        </td>
                                                        <td className="px-6 py-4 font-medium">{formatCurrency(item.price)}</td>
                                                        <td className="px-6 py-4">
                                                            <span
                                                                className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-semibold ring-1 ring-inset ${isLow
                                                                    ? "bg-red-50 text-red-700 ring-red-600/10"
                                                                    : "bg-green-50 text-green-700 ring-green-600/20"
                                                                    }`}
                                                            >
                                                                {String(item.quantity)}
                                                            </span>
                                                            {isLow && (
                                                                <span className="ml-2 text-xs text-red-500">Low stock! (Min: {threshold})</span>
                                                            )}
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            {isOwner ? (
                                                                <div className="flex justify-end gap-3 items-center">
                                                                    <button
                                                                        onClick={() => openTransferModal(item)}
                                                                        className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors flex items-center gap-1"
                                                                    >
                                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                                                                        </svg>
                                                                        Transfer
                                                                    </button>
                                                                    <span className="text-gray-300">|</span>
                                                                    <button
                                                                        className="text-sm font-medium text-green-600 hover:text-green-800 transition-colors"
                                                                    >
                                                                        Edit
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-gray-400">View Only</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                {/* Transfer Modal Overlay */}
                {transferModal.isOpen && transferModal.item && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 sm:p-6">
                        <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
                            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                                <h2 className="text-xl font-bold text-gray-900">Transfer Stock</h2>
                                <button
                                    onClick={() => setTransferModal({ isOpen: false, item: null })}
                                    className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                                >
                                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>

                            <form onSubmit={handleTransferSubmit} className="p-6">
                                {error && (
                                    <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">
                                        {error}
                                    </div>
                                )}

                                <div className="space-y-4">
                                    <div className="rounded-lg bg-blue-50 p-4 border border-blue-100">
                                        <p className="text-sm text-blue-800 font-medium">Moving: {transferModal.item.itemName}</p>
                                        <p className="text-xs text-blue-600">From: {transferModal.item.branch.name}</p>
                                        <p className="text-xs text-blue-600 mt-1 font-semibold">Max Available: {String(transferModal.item.quantity)} {transferModal.item.unit}(s)</p>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-sm font-medium text-gray-700">Destination Branch</label>
                                        <select
                                            value={transferForm.targetBranchId}
                                            onChange={(e) => setTransferForm(f => ({ ...f, targetBranchId: e.target.value }))}
                                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                            required
                                        >
                                            {branches.filter(b => b.id !== transferModal.item?.branchId).map((b) => (
                                                <option key={b.id} value={b.id}>
                                                    {b.name}
                                                </option>
                                            ))}
                                            {branches.filter(b => b.id !== transferModal.item?.branchId).length === 0 && (
                                                <option value="" disabled>No other branches available</option>
                                            )}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-sm font-medium text-gray-700">Quantity to Transfer</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            max={Number(transferModal.item.quantity)}
                                            value={transferForm.quantity}
                                            onChange={(e) => setTransferForm(f => ({ ...f, quantity: e.target.value }))}
                                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                            placeholder={`0.00`}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="mt-6 flex gap-3">
                                    <button
                                        type="submit"
                                        disabled={!transferForm.targetBranchId}
                                        className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none disabled:bg-gray-300"
                                    >
                                        Confirm Transfer
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </AppShell>
        </ProtectedRoute>
    );
}
