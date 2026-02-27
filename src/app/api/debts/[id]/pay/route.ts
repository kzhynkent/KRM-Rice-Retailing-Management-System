import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const PayDebtSchema = z.object({
  amount: z.number().positive(),
  notes: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return requireRole(["owner"], async (req, user) => {
    const { id } = await params;
    const body = await request.json();
    const parsed = PayDebtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { amount, notes } = parsed.data;

    const debt = await prisma.debt.findUnique({
      where: { id },
      include: { customer: true, payments: true },
    });
    if (!debt) {
      return NextResponse.json({ error: "Debt not found" }, { status: 404 });
    }
    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    if (!allowed.includes(debt.branchId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (debt.status === "paid") {
      return NextResponse.json({ error: "Debt is already fully paid" }, { status: 400 });
    }

    const totalPaid = debt.payments.reduce((sum: number, p: { amount: unknown }) => sum + Number(p.amount), 0);
    const remaining = Number(debt.totalAmount) - totalPaid;
    if (amount > remaining) {
      return NextResponse.json(
        { error: `Payment exceeds remaining balance (₱${remaining.toFixed(2)})` },
        { status: 400 }
      );
    }

    const newTotalPaid = totalPaid + amount;
    const isFullyPaid = Math.abs(newTotalPaid - Number(debt.totalAmount)) < 0.01;

    const [debtPayment, updatedDebt] = await prisma.$transaction([
      prisma.debtPayment.create({
        data: {
          debtId: id,
          amount,
          createdById: user.sub,
          notes,
        },
        include: { createdBy: { select: { fullName: true } } },
      }),
      prisma.debt.update({
        where: { id },
        data: { status: isFullyPaid ? "paid" : "pending" },
        include: {
          customer: true,
          branch: { select: { name: true } },
          payments: {
            orderBy: { paidAt: "desc" },
            include: { createdBy: { select: { fullName: true } } },
          },
        },
      }),
    ]);

    return NextResponse.json({
      payment: debtPayment,
      debt: updatedDebt,
      message: isFullyPaid ? "Debt fully paid" : "Payment recorded",
    });
  })(request);
}
