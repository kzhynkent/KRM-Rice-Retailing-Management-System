import { NextRequest, NextResponse } from "next/server";
import { requireAuth, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  return requireAuth(request, async (_, user) => {
    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const [salesToday, salesWeek, lowStock, pendingDebts] = await Promise.all([
      prisma.transaction.aggregate({
        where: {
          branchId: { in: allowed },
          createdAt: { gte: today },
        },
        _sum: { totalAmount: true },
        _count: true,
      }),
      prisma.transaction.aggregate({
        where: {
          branchId: { in: allowed },
          createdAt: { gte: weekAgo },
        },
        _sum: { totalAmount: true },
        _count: true,
      }),
      prisma.inventory.findMany({
        where: { branchId: { in: allowed } },
        include: {
          branch: { select: { name: true } },
        },
      }),
      prisma.debt.findMany({
        where: {
          branchId: { in: allowed },
          status: "pending",
        },
        include: {
          payments: true,
        },
      }),
    ]);

    let totalPendingAmount = 0;
    for (const d of pendingDebts) {
      const paid = d.payments.reduce((s: number, p: { amount: unknown }) => s + Number(p.amount), 0);
      totalPendingAmount += Number(d.totalAmount) - paid;
    }

    const lowStockFiltered = lowStock.filter(
      (s: any) =>
        Number(s.quantity) <= Number(s.lowStockThreshold)
    ).map((s: any) => ({
      ...s,
      product: { name: s.itemName, unit: s.unit }
    }));

    return NextResponse.json({
      salesToday: {
        amount: Number(salesToday._sum.totalAmount ?? 0),
        count: salesToday._count,
      },
      salesWeek: {
        amount: Number(salesWeek._sum.totalAmount ?? 0),
        count: salesWeek._count,
      },
      lowStock: lowStockFiltered,
      pendingDebts: {
        count: pendingDebts.length,
        totalAmount: totalPendingAmount,
      },
    });
  });
}
