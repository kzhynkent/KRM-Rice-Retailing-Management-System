import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireRole, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const CreateSaleSchema = z.object({
  branchId: z.string(),
  items: z.array(z.object({
    inventoryId: z.string(),
    quantity: z.number().positive(),
    amount: z.number().positive(),
  })).min(1),
});

const SaleQuerySchema = z.object({
  branchId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

export async function GET(request: NextRequest) {
  return requireAuth(request, async (req, user) => {
    const { searchParams } = new URL(req.url);
    const parsed = SaleQuerySchema.safeParse({
      branchId: searchParams.get("branchId") || undefined,
      from: searchParams.get("from") || undefined,
      to: searchParams.get("to") || undefined,
    });
    const filters = parsed.success ? parsed.data : {};

    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    const where: Record<string, unknown> = { branchId: { in: allowed } };
    if (filters.branchId && allowed.includes(filters.branchId)) {
      where.branchId = filters.branchId;
    }
    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from) (where.createdAt as Record<string, Date>).gte = new Date(filters.from);
      if (filters.to) (where.createdAt as Record<string, Date>).lte = new Date(filters.to);
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        soldBy: { select: { id: true, fullName: true } },
        items: {
          include: {
            inventory: true
          }
        }
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(transactions);
  });
}

export async function POST(request: NextRequest) {
  return requireRole(["owner", "branch_manager", "staff"], async (req, user) => {
    const body = await request.json();
    const parsed = CreateSaleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { branchId, items } = parsed.data;

    const branches = await prisma.branch.findMany();
    const allowed = getAllowedBranchIds(user, branches);
    if (!allowed.includes(branchId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const inventoryIds = items.map((i) => i.inventoryId);
    const inventoryRecords = await prisma.inventory.findMany({
      where: { id: { in: inventoryIds } }, // removed branchId constraint to allow cross-branch
    });

    if (inventoryRecords.length !== new Set(inventoryIds).size) {
      return NextResponse.json({ error: "One or more inventory items not found" }, { status: 404 });
    }

    for (const item of items) {
      const record = inventoryRecords.find((r) => r.id === item.inventoryId);
      if (!record || Number(record.quantity) < item.quantity) {
        return NextResponse.json({ error: `Insufficient stock for item ID ${item.inventoryId}` }, { status: 400 });
      }
    }

    const operations = [];

    const totalAmount = items.reduce((sum: number, item: any) => sum + item.amount, 0);

    operations.push(
      prisma.transaction.create({
        data: {
          branchId,
          soldById: user.sub,
          totalAmount,
          items: {
            create: items.map((item: any) => ({
              inventoryId: item.inventoryId,
              quantity: item.quantity,
              amount: item.amount,
            }))
          }
        },
        include: {
          branch: { select: { name: true } },
          soldBy: { select: { fullName: true } },
          items: { include: { inventory: true } }
        }
      })
    );

    for (const item of items) {
      operations.push(
        prisma.inventory.update({
          where: { id: item.inventoryId },
          data: { quantity: { decrement: item.quantity } },
        })
      );
    }

    const results = await prisma.$transaction(operations);
    // The first query in the array is the created Transaction
    return NextResponse.json([results[0]]);
  })(request);
}
