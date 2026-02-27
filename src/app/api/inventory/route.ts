import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireRole, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const InventoryQuerySchema = z.object({
    branchId: z.string().optional(),
});

const CreateInventorySchema = z.object({
    branchId: z.string(),
    itemName: z.string().min(1),
    description: z.string().optional(),
    unit: z.string().min(1),
    price: z.number().positive(),
    quantity: z.number().min(0),
    lowStockThreshold: z.number().min(0).default(10),
});

const UpdateInventorySchema = z.object({
    description: z.string().optional(),
    price: z.number().positive().optional(),
    quantity: z.number().min(0).optional(),
    lowStockThreshold: z.number().min(0).optional(),
});

export async function GET(request: NextRequest) {
    return requireAuth(request, async (req, user) => {
        const { searchParams } = new URL(req.url);
        const parsed = InventoryQuerySchema.safeParse({ branchId: searchParams.get("branchId") || undefined });
        const branchId = parsed.success ? parsed.data.branchId : undefined;
        const forPos = searchParams.get("forPos") === "true";

        const branches = await prisma.branch.findMany();
        const allowed = getAllowedBranchIds(user, branches);

        // If it's a POS request, staff can see stock from all branches to sell from them.
        // Otherwise, restrict to their assigned branch(es).
        const effectiveBranchIds = forPos
            ? branches.map(b => b.id)
            : (branchId && allowed.includes(branchId) ? [branchId] : allowed);

        const inventory = await prisma.inventory.findMany({
            where: { branchId: { in: effectiveBranchIds } },
            include: {
                branch: { select: { id: true, name: true } },
            },
            orderBy: { itemName: "asc" }
        });
        return NextResponse.json(inventory);
    });
}

export async function POST(request: NextRequest) {
    return requireRole(["owner"], async (req) => {
        const body = await request.json();
        const parsed = CreateInventorySchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", details: parsed.error.flatten() },
                { status: 400 }
            );
        }

        try {
            const inventory = await prisma.inventory.create({
                data: parsed.data,
            });
            return NextResponse.json(inventory);
        } catch (e: any) {
            if (e.code === 'P2002') {
                return NextResponse.json(
                    { error: "Item with this name and unit already exists in the selected branch" },
                    { status: 409 }
                );
            }
            throw e;
        }
    })(request);
}

export async function PATCH(request: NextRequest) {
    return requireRole(["owner"], async (req) => {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) {
            return NextResponse.json({ error: "Missing inventory ID" }, { status: 400 });
        }

        const body = await request.json();
        const parsed = UpdateInventorySchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", details: parsed.error.flatten() },
                { status: 400 }
            );
        }

        try {
            const inventory = await prisma.inventory.update({
                where: { id },
                data: parsed.data,
            });
            return NextResponse.json(inventory);
        } catch (e: any) {
            return NextResponse.json(
                { error: "Failed to update inventory item" },
                { status: 500 }
            );
        }
    })(request);
}
