"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { api } from "@/lib/api";

interface SaleItem {
  id: string;
  quantity: number | string;
  amount: number | string;
  inventory: { itemName: string; unit: string; description: string | null };
}

interface Transaction {
  id: string;
  totalAmount: number | string;
  createdAt: string;
  branch: { id: string; name: string };
  soldBy: { id: string; fullName: string };
  items: SaleItem[];
}

interface Branch {
  id: string;
  name: string;
}

interface InventoryItem {
  id: string;
  branchId: string;
  itemName: string;
  description: string | null;
  unit: string;
  price: number | string;
  quantity: number | string;
}

interface CartItem {
  inventoryId: string;
  itemName: string;
  description?: string | null;
  unit: string;
  price: number;
  sacks: number;
  kilos: number;
  calculatedQty: number;
  amount: number;
  sourceBranchName?: string;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(n);
}

function formatDate(s: string) {
  return new Date(s).toLocaleString("en-PH");
}

export default function SalesPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);   // standard inventory for view
  const [posInventory, setPosInventory] = useState<InventoryItem[]>([]); // cross-branch inventory for POS
  const [loading, setLoading] = useState(true);

  // POS Modal State
  const [isPosOpen, setIsPosOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [posBranchId, setPosBranchId] = useState("");

  // Current Item Form State
  const [currentItemId, setCurrentItemId] = useState("");
  const [sacksInput, setSacksInput] = useState("");
  const [kilosInput, setKilosInput] = useState("");
  const [pricePerSack, setPricePerSack] = useState("");
  const [pricePerKilo, setPricePerKilo] = useState("");

  const [error, setError] = useState("");
  const [branchFilter, setBranchFilter] = useState("");

  // Transaction Details Modal State
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);

  useEffect(() => {
    Promise.all([
      api<Transaction[]>("/api/sales"),
      api<Branch[]>("/api/branches"),
      api<InventoryItem[]>("/api/inventory"),
      api<InventoryItem[]>("/api/inventory?forPos=true"),
    ])
      .then(([txn, b, inv, pInv]) => {
        setTransactions(txn);
        setBranches(b);
        setInventory(inv);
        setPosInventory(pInv);
        if (b.length && !posBranchId) setPosBranchId(b[0].id);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filteredTransactions = branchFilter
    ? transactions.filter((t) => t.branch.id === branchFilter)
    : transactions;

  // POS Inventory can come from any branch now
  const selectedInventoryItem = currentItemId
    ? posInventory.find(i => i.id === currentItemId)
    : null;

  // Real-time calculation of total quantity and amount for the current item
  const sacksNum = parseFloat(sacksInput) || 0;
  const kilosNum = parseFloat(kilosInput) || 0;
  let computedQty = 0;
  if (selectedInventoryItem) {
    if (selectedInventoryItem.unit.toLowerCase() === 'sack' || selectedInventoryItem.unit.toLowerCase() === 'sacks') {
      computedQty = sacksNum + (kilosNum / 50);
    } else {
      computedQty = (sacksNum * 50) + kilosNum;
    }
  }

  const handleAddToCart = () => {
    if (!selectedInventoryItem || computedQty <= 0) return;

    const pricePerSackNum = parseFloat(pricePerSack) || 0;
    const pricePerKiloNum = parseFloat(pricePerKilo) || 0;

    // Validate that at least the inputted quantities have corresponding prices
    if (sacksNum > 0 && pricePerSackNum <= 0) return;
    if (kilosNum > 0 && pricePerKiloNum <= 0) return;

    const finalAmount = (sacksNum * pricePerSackNum) + (kilosNum * pricePerKiloNum);
    if (finalAmount <= 0) return;

    // Find the branch name this item belongs to
    const sourceBranch = branches.find(b => b.id === selectedInventoryItem.branchId);

    const newItem: CartItem & { sourceBranchName: string } = {
      inventoryId: selectedInventoryItem.id,
      itemName: selectedInventoryItem.itemName,
      description: selectedInventoryItem.description,
      unit: selectedInventoryItem.unit,
      price: 0, // dynamic based on two inputs now
      sacks: sacksNum,
      kilos: kilosNum,
      calculatedQty: computedQty,
      amount: finalAmount,
      sourceBranchName: sourceBranch?.name || "Unknown Branch"
    };

    setCart([...cart, newItem as any]);

    setCurrentItemId("");
    setSacksInput("");
    setKilosInput("");
    setPricePerSack("");
    setPricePerKilo("");
  };

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setError("");

    try {
      await api("/api/sales", {
        method: "POST",
        body: JSON.stringify({
          branchId: posBranchId,
          items: cart.map(c => ({
            inventoryId: c.inventoryId,
            quantity: c.calculatedQty,
            amount: c.amount
          }))
        }),
      });

      // Refresh Data
      const [list, updatedInv, updatedPosInv] = await Promise.all([
        api<Transaction[]>("/api/sales"),
        api<InventoryItem[]>("/api/inventory"),
        api<InventoryItem[]>("/api/inventory?forPos=true"),
      ]);
      setTransactions(list);
      setInventory(updatedInv);
      setPosInventory(updatedPosInv);

      // Reset Modal
      setCart([]);
      setIsPosOpen(false);
    } catch (err: any) {
      setError(err instanceof Error ? err.message : err?.error || "Failed to complete transaction");
    }
  };

  const cartTotalAmount = cart.reduce((sum, item) => sum + item.amount, 0);

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Sales History</h1>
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
              <button
                onClick={() => setIsPosOpen(true)}
                className="bg-green-700 text-white hover:bg-green-800 inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              >
                New POS Transaction
              </button>
            </div>
          </div>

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
                      <th className="px-6 py-4 font-medium">Date</th>
                      <th className="px-6 py-4 font-medium">Branch</th>
                      <th className="px-6 py-4 font-medium">Sold By</th>
                      <th className="px-6 py-4 font-medium text-center">Total Items</th>
                      <th className="px-6 py-4 font-medium text-right">Total Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredTransactions.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTransaction(t)}
                        className="hover:bg-gray-50/50 transition-colors cursor-pointer group"
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-gray-500">{formatDate(t.createdAt)}</td>
                        <td className="px-6 py-4 font-medium text-gray-900">{t.branch?.name}</td>
                        <td className="px-6 py-4 text-gray-500">{t.soldBy?.fullName}</td>
                        <td className="px-6 py-4 text-center">
                          <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-700/10">
                            {t.items?.length || 0} Items
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-gray-900 group-hover:text-green-600 transition-colors">
                          {formatCurrency(Number(t.totalAmount))}
                        </td>
                      </tr>
                    ))}
                    {filteredTransactions.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                          No transaction history found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* POS Modal Overlay */}
        {isPosOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 sm:p-6">
            <div className="flex h-full max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                <h2 className="text-xl font-bold text-gray-900">Point of Sale</h2>
                <button
                  onClick={() => setIsPosOpen(false)}
                  className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex flex-1 flex-col md:flex-row overflow-hidden">
                {/* Left Side: Entry Form */}
                <div className="w-full md:w-1/2 p-6 overflow-y-auto border-r border-gray-100 bg-gray-50/30">
                  {error && (
                    <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-inset ring-red-600/10">
                      {error}
                    </div>
                  )}

                  <div className="space-y-5">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">Select Branch</label>
                      <select
                        value={posBranchId}
                        onChange={(e) => {
                          setPosBranchId(e.target.value);
                          setCurrentItemId("");
                          setCart([]); // Clear cart if branch changes
                        }}
                        disabled={cart.length > 0}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500 disabled:bg-gray-100 disabled:text-gray-500"
                      >
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      {cart.length > 0 && <p className="mt-1 text-xs text-amber-600">Branch is locked while cart has items.</p>}
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">Select Inventory Item</label>
                      <select
                        value={currentItemId}
                        onChange={(e) => setCurrentItemId(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                      >
                        <option value="" disabled>Choose an item...</option>
                        {branches.map(branch => {
                          const branchItems = posInventory.filter(i => i.branchId === branch.id);
                          if (branchItems.length === 0) return null;
                          return (
                            <optgroup key={branch.id} label={`From: ${branch.name}`}>
                              {branchItems.map(item => (
                                <option key={item.id} value={item.id}>
                                  {item.itemName} {item.description ? `[${item.description}]` : ''} ({item.unit}) - ₱{String(item.price)} [Stock: {String(item.quantity)}]
                                </option>
                              ))}
                            </optgroup>
                          )
                        })}
                      </select>
                    </div>

                    {selectedInventoryItem && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Sacks</label>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={sacksInput}
                              onChange={(e) => setSacksInput(e.target.value)}
                              placeholder="0"
                              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Kilos</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={kilosInput}
                              onChange={(e) => setKilosInput(e.target.value)}
                              placeholder="0"
                              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                            />
                          </div>
                        </div>

                        <div className="pt-2 border-t border-blue-100">
                          <div className="flex justify-between items-center text-sm mb-2">
                            <span className="text-gray-600">Calculated Quantity:</span>
                            <span className="font-semibold text-gray-900">{computedQty.toFixed(2)} {selectedInventoryItem.unit}s</span>
                          </div>
                          <div className="flex flex-col gap-3">
                            <label className="text-sm font-medium text-gray-700 block border-b border-gray-200 pb-1">Selling Prices</label>
                            <div className="flex gap-4">
                              {sacksNum > 0 && (
                                <div className="flex-1">
                                  <label className="text-xs text-gray-500 mb-1 block">Price per Sack (₱)</label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={pricePerSack}
                                    onChange={(e) => setPricePerSack(e.target.value)}
                                    placeholder="0.00"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                    required
                                  />
                                </div>
                              )}
                              {kilosNum > 0 && (
                                <div className="flex-1">
                                  <label className="text-xs text-gray-500 mb-1 block">Price per Kilo (₱)</label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={pricePerKilo}
                                    onChange={(e) => setPricePerKilo(e.target.value)}
                                    placeholder="0.00"
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
                                    required
                                  />
                                </div>
                              )}
                            </div>

                            {(pricePerSack || pricePerKilo) && computedQty > 0 && (
                              <p className="text-sm font-semibold text-green-700 mt-2">
                                Line Total: {formatCurrency(
                                  (sacksNum * (parseFloat(pricePerSack) || 0)) +
                                  (kilosNum * (parseFloat(pricePerKilo) || 0))
                                )}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleAddToCart}
                          disabled={computedQty <= 0}
                          className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none disabled:bg-gray-300 disabled:cursor-not-allowed"
                        >
                          Add to Cart
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side: Cart Review */}
                <div className="w-full md:w-1/2 flex flex-col bg-white p-6 overflow-y-auto">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">Current Cart</h3>

                  {cart.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                      <svg className="w-16 h-16 mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                      <p>Your cart is empty.</p>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto pr-2 space-y-3">
                      {cart.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-start p-3 bg-gray-50 rounded-xl border border-gray-100">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-medium text-gray-900">{item.itemName}</p>
                              {item.description && (
                                <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-0.5 text-[10px] font-medium text-purple-700 ring-1 ring-inset ring-purple-700/10">
                                  {item.description}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded inline-block mb-1 border border-amber-200">
                              From: {item.sourceBranchName}
                            </p>
                            <p className="text-xs text-gray-500">
                              {item.sacks > 0 && `${item.sacks} Sack(s) `}
                              {item.sacks > 0 && item.kilos > 0 && `& `}
                              {item.kilos > 0 && `${item.kilos} Kilo(s)`}
                            </p>
                            <p className="text-xs text-blue-600 font-medium mt-1">
                              Equivalent: {item.calculatedQty.toFixed(2)} {item.unit}s
                            </p>
                          </div>
                          <div className="flex flex-col items-end">
                            <p className="font-semibold text-gray-900">{formatCurrency(item.amount)}</p>
                            <button
                              onClick={() => removeFromCart(idx)}
                              className="text-xs text-red-500 hover:text-red-700 mt-2 font-medium"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Cart Total and Checkout */}
                  <div className="pt-4 border-t border-gray-100 mt-4">
                    <div className="flex justify-between items-center mb-6">
                      <span className="text-gray-500 font-medium">Total Amount</span>
                      <span className="text-2xl font-bold text-gray-900">{formatCurrency(cartTotalAmount)}</span>
                    </div>

                    <button
                      onClick={handleCheckout}
                      disabled={cart.length === 0}
                      className="w-full flex items-center justify-center rounded-xl bg-green-600 px-6 py-3.5 text-base font-medium text-white shadow-sm transition-colors hover:bg-green-700 focus:outline-none disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
                    >
                      Complete Transaction
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Transaction Details Modal Overlay */}
        {selectedTransaction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4 sm:p-6">
            <div className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-6 py-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Transaction Details</h2>
                  <p className="text-sm text-gray-500 mt-0.5">{formatDate(selectedTransaction.createdAt)} - {selectedTransaction.branch?.name}</p>
                </div>
                <button
                  onClick={() => setSelectedTransaction(null)}
                  className="rounded-full p-2 text-gray-400 hover:bg-gray-200 hover:text-gray-700 transition-colors"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="p-6 overflow-y-auto max-h-[60vh]">
                <div className="space-y-4">
                  {selectedTransaction.items?.map((item, idx) => (
                    <div key={item.id || idx} className="flex justify-between items-start p-4 rounded-xl border border-gray-100 bg-white shadow-sm">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold text-gray-900">{item.inventory?.itemName}</p>
                          {item.inventory?.description && (
                            <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700 ring-1 ring-inset ring-purple-700/10">
                              {item.inventory.description}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">
                          {String(item.quantity)} {item.inventory?.unit}(s) @ {formatCurrency(Number(item.amount) / Number(item.quantity))} each
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-gray-900">{formatCurrency(Number(item.amount))}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex justify-between items-center border-t border-gray-100 pt-4">
                  <div>
                    <p className="text-sm text-gray-500">Cashier / Sold By</p>
                    <p className="font-medium text-gray-900">{selectedTransaction.soldBy?.fullName}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Total Amount</p>
                    <p className="text-xl font-bold text-green-700">{formatCurrency(Number(selectedTransaction.totalAmount))}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </AppShell>
    </ProtectedRoute>
  );
}
