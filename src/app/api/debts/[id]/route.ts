import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireRole, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const UpdateDebtSchema = z.object({
  totalAmount: z.number().positive().optional(),
  description: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return requireAuth(request, async (_, user) => {
    const { id } = await params;
    const debt = await prisma.debt.findUnique({
      where: { id },
      include: {
        customer: true,
        branch: { select: { id: true, name: true } },
        payments: {
          orderBy: { paidAt: "desc" },
          include: { createdBy: { select: { fullName: true } } },
        },
      },
    });
    if (!debt) {
      return NextResponse.json({ error: "Debt not found" }, { status: 404 });
    }
    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    if (!allowed.includes(debt.branchId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json(debt);
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return requireRole(["owner", "branch_manager", "staff"], async (req, user) => {
    const { id } = await params;
    const body = await request.json();
    const parsed = UpdateDebtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const debt = await prisma.debt.findUnique({ where: { id } });
    if (!debt) {
      return NextResponse.json({ error: "Debt not found" }, { status: 404 });
    }
    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    if (!allowed.includes(debt.branchId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (debt.status === "paid") {
      return NextResponse.json({ error: "Cannot update paid debt" }, { status: 400 });
    }

    const updated = await prisma.debt.update({
      where: { id },
      data: parsed.data,
      include: {
        customer: true,
        branch: { select: { name: true } },
        payments: true,
      },
    });
    return NextResponse.json(updated);
  })(request);
}
