import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken, type AccessPayload } from "@/lib/auth";

export type AuthUser = AccessPayload;

export function getAuthFromRequest(request: NextRequest): AuthUser | null {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return null;
  try {
    return verifyAccessToken(token) as AuthUser;
  } catch {
    return null;
  }
}

export function requireAuth(
  request: NextRequest,
  handler: (req: NextRequest, user: AuthUser) => Promise<NextResponse>
) {
  const user = getAuthFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return handler(request, user);
}

export function requireRole(
  allowedRoles: string[],
  handler: (req: NextRequest, user: AuthUser) => Promise<NextResponse>
) {
  return (request: NextRequest) => {
    const user = getAuthFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return handler(request, user);
  };
}

/** Returns branch IDs the user is allowed to access. Owner: all, others: their branch only */
export function getAllowedBranchIds(
  user: AuthUser,
  branches: Array<{ id: string }> | string[]
): string[] {
  const ids = branches.length > 0 && typeof branches[0] === "object"
    ? (branches as Array<{ id: string }>).map((b) => b.id)
    : (branches as string[]);
  if (user.role === "owner") return ids;
  if (user.branchId && ids.includes(user.branchId)) return [user.branchId];
  return [];
}
