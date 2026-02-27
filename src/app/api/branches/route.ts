import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, requireRole, getAllowedBranchIds } from "@/lib/middleware";
import { prisma } from "@/lib/prisma";

const CreateBranchSchema = z.object({
  name: z.string().min(1),
  address: z.string().optional(),
  contact: z.string().optional(),
});

export async function GET(request: NextRequest) {
  return requireAuth(request, async (_, user) => {
    const branches = await prisma.branch.findMany({ orderBy: { name: "asc" } });
    const allowed = getAllowedBranchIds(user, branches);
    const filtered =
      user.role === "owner" ? branches : branches.filter((b: { id: string }) => allowed.includes(b.id));
    return NextResponse.json(filtered);
  });
}

export async function POST(request: NextRequest) {
  return requireRole(["owner"], async (req) => {
    const body = await request.json();
    const parsed = CreateBranchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const branch = await prisma.branch.create({ data: parsed.data });
    return NextResponse.json(branch);
  })(request);
}
