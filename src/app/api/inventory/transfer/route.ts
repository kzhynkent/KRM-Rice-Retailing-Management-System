import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const TransferStockSchema = z.object({
    sourceInventoryId: z.string(),
    targetBranchId: z.string(),
    quantity: z.number().positive(),
});

export async function POST(request: NextRequest) {
    return requireRole(["owner"], async (req) => {
        const body = await request.json();
        const parsed = TransferStockSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", details: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const { sourceInventoryId, targetBranchId, quantity } = parsed.data;

        try {
            // 1. Get source item
            const sourceItem = await prisma.inventory.findUnique({
                where: { id: sourceInventoryId },
            });

            if (!sourceItem) {
                return NextResponse.json({ error: "Source inventory item not found" }, { status: 404 });
            }

            if (sourceItem.branchId === targetBranchId) {
                return NextResponse.json({ error: "Cannot transfer to the same branch" }, { status: 400 });
            }

            if (Number(sourceItem.quantity) < quantity) {
                return NextResponse.json({ error: "Insufficient stock for transfer" }, { status: 400 });
            }

            // 2. Check if Target Branch has the exact same item (by Name, Unit, and Description)
            const targetItem = await prisma.inventory.findFirst({
                where: {
                    branchId: targetBranchId,
                    itemName: sourceItem.itemName,
                    unit: sourceItem.unit,
                    description: sourceItem.description,
                }
            });

            // 3. Execute Transaction
            // If target item exists, increment it. If not, create it with the transferred qty.
            const operations = [];

            // Decrement source
            operations.push(
                prisma.inventory.update({
                    where: { id: sourceItem.id },
                    data: { quantity: { decrement: quantity } }
                })
            );

            if (targetItem) {
                // Increment target
                operations.push(
                    prisma.inventory.update({
                        where: { id: targetItem.id },
                        data: { quantity: { increment: quantity } }
                    })
                );
            } else {
                // Create target
                operations.push(
                    prisma.inventory.create({
                        data: {
                            branchId: targetBranchId,
                            itemName: sourceItem.itemName,
                            description: sourceItem.description,
                            unit: sourceItem.unit,
                            price: sourceItem.price,
                            quantity: quantity,
                            lowStockThreshold: sourceItem.lowStockThreshold
                        }
                    })
                );
            }

            await prisma.$transaction(operations);

            return NextResponse.json({ success: true, message: `Transferred ${quantity} ${sourceItem.unit}(s) of ${sourceItem.itemName}` });

        } catch (e: any) {
            return NextResponse.json(
                { error: "Failed to transfer stock" },
                { status: 500 }
            );
        }
    })(request);
}
