import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireRole, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const CreateDebtSchema = z.object({
  customerId: z.string(),
  branchId: z.string(),
  totalAmount: z.number().positive(),
  description: z.string().optional(),
});

const QuerySchema = z.object({
  branchId: z.string().optional(),
  customerId: z.string().optional(),
  status: z.enum(["pending", "paid"]).optional(),
});

export async function GET(request: NextRequest) {
  return requireAuth(request, async (req, user) => {
    const { searchParams } = new URL(req.url);
    const parsed = QuerySchema.safeParse({
      branchId: searchParams.get("branchId") || undefined,
      customerId: searchParams.get("customerId") || undefined,
      status: searchParams.get("status") || undefined,
    });
    const filters = parsed.success ? parsed.data : {};

    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    const where: Record<string, unknown> = { branchId: { in: allowed } };
    if (filters.branchId && allowed.includes(filters.branchId)) {
      where.branchId = filters.branchId;
    }
    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.status) where.status = filters.status;

    const debts = await prisma.debt.findMany({
      where,
      include: {
        customer: true,
        branch: { select: { id: true, name: true } },
        payments: {
          orderBy: { paidAt: "desc" },
          include: { createdBy: { select: { fullName: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(debts);
  });
}

export async function POST(request: NextRequest) {
  return requireRole(["owner"], async (req, user) => {
    const body = await request.json();
    const parsed = CreateDebtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { customerId, branchId } = parsed.data;

    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    if (!allowed.includes(branchId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const customer = await prisma.customer.findFirst({
      where: { id: customerId, branchId },
    });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found in this branch" }, { status: 404 });
    }

    const debt = await prisma.debt.create({
      data: {
        ...parsed.data,
        totalAmount: parsed.data.totalAmount,
      },
      include: {
        customer: true,
        branch: { select: { name: true } },
      },
    });
    return NextResponse.json(debt);
  })(request);
}
