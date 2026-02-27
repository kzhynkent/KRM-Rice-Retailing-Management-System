import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyRefreshToken, createAccessToken, createRefreshToken } from "@/lib/auth";
import crypto from "crypto";

const RefreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = RefreshSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const { refreshToken } = parsed.data;

    const payload = verifyRefreshToken(refreshToken);
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");

    const stored = await prisma.refreshToken.findFirst({
      where: {
        userId: payload.sub,
        tokenHash,
        expiresAt: { gt: new Date() },
      },
      include: { user: { include: { branch: true } } },
    });

    if (!stored) {
      return NextResponse.json({ error: "Invalid or expired refresh token" }, { status: 401 });
    }

    if (stored.user.status !== "active") {
      await prisma.refreshToken.delete({ where: { id: stored.id } });
      return NextResponse.json({ error: "Account no longer active" }, { status: 403 });
    }

    // Rotate refresh token
    await prisma.refreshToken.delete({ where: { id: stored.id } });
    const newRefreshToken = createRefreshToken({ sub: stored.userId });
    const newTokenHash = crypto.createHash("sha256").update(newRefreshToken).digest("hex");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    await prisma.refreshToken.create({
      data: {
        userId: stored.userId,
        tokenHash: newTokenHash,
        expiresAt,
      },
    });

    const accessToken = createAccessToken({
      sub: stored.user.id,
      role: stored.user.role,
      branchId: stored.user.branchId ?? undefined,
    });

    return NextResponse.json({
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn: 900,
    });
  } catch (e) {
    console.error("Refresh error:", e);
    return NextResponse.json({ error: "Invalid or expired refresh token" }, { status: 401 });
  }
}
