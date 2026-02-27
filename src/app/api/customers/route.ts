import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireRole, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const CreateCustomerSchema = z.object({
  branchId: z.string(),
  name: z.string().min(1),
  contact: z.string().optional(),
  address: z.string().optional(),
});

const QuerySchema = z.object({
  branchId: z.string().optional(),
});

export async function GET(request: NextRequest) {
  return requireAuth(request, async (req, user) => {
    const { searchParams } = new URL(req.url);
    const parsed = QuerySchema.safeParse({
      branchId: searchParams.get("branchId") || undefined,
    });
    const branchId = parsed.success ? parsed.data.branchId : undefined;

    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    const effectiveBranchIds = branchId
      ? (allowed.includes(branchId) ? [branchId] : allowed)
      : allowed;

    const customers = await prisma.customer.findMany({
      where: { branchId: { in: effectiveBranchIds } },
      include: {
        branch: { select: { id: true, name: true } },
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(customers);
  });
}

export async function POST(request: NextRequest) {
  return requireRole(["owner", "branch_manager", "staff"], async (req, user) => {
    const body = await request.json();
    const parsed = CreateCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { branchId } = parsed.data;

    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    if (!allowed.includes(branchId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const customer = await prisma.customer.create({
      data: parsed.data,
      include: { branch: { select: { name: true } } },
    });
    return NextResponse.json(customer);
  })(request);
}
