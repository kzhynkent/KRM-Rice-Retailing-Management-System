import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  return requireAuth(request, async (_, user) => {
    const u = await prisma.user.findUnique({
      where: { id: user.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        branchId: true,
        status: true,
        branch: { select: { name: true, id: true } },
      },
    });
    if (!u) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      branchId: u.branchId,
      branchName: u.branch?.name,
      status: u.status,
    });
  });
}
