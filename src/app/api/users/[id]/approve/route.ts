import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const ApproveSchema = z.object({
  role: z.enum(["branch_manager", "staff"]),
  branchId: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return requireRole(["owner"], async (req, user) => {
    const { id } = await params;
    const body = await request.json();
    const parsed = ApproveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const { role, branchId } = parsed.data;

    const target = await prisma.user.findUnique({
      where: { id },
      include: { branch: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (target.status !== "pending") {
      return NextResponse.json({ error: "User is not pending approval" }, { status: 400 });
    }

    if (!branchId) {
      return NextResponse.json(
        { error: "Branch is required for branch_manager and staff" },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        status: "active",
        role,
        branchId: branchId ?? null,
        approvedAt: new Date(),
        approvedById: user.sub,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        branchId: true,
        branch: { select: { name: true } },
      },
    });
    return NextResponse.json(updated);
  })(request);
}
