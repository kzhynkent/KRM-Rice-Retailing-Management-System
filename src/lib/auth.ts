import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const JWT_SECRET = process.env.JWT_SECRET || "krm-rice-dev-secret-change-in-production";
const ACCESS_TOKEN_EXP = "15m";
const REFRESH_TOKEN_EXP = "7d";
const BCRYPT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface AccessPayload {
  sub: string;
  role: string;
  branchId?: string;
  type: "access";
}

interface RefreshPayload {
  sub: string;
  type: "refresh";
}

export function createAccessToken(payload: {
  sub: string;
  role: string;
  branchId?: string;
}): string {
  return jwt.sign(
    { ...payload, type: "access" } as AccessPayload,
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXP }
  );
}

export function createRefreshToken(payload: { sub: string }): string {
  return jwt.sign(
    { ...payload, type: "refresh" } as RefreshPayload,
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXP }
  );
}

export function verifyAccessToken(token: string): AccessPayload {
  const payload = jwt.verify(token, JWT_SECRET) as AccessPayload;
  if (payload.type !== "access") throw new Error("Invalid token type");
  return payload;
}

export function verifyRefreshToken(token: string): RefreshPayload {
  const payload = jwt.verify(token, JWT_SECRET) as RefreshPayload;
  if (payload.type !== "refresh") throw new Error("Invalid token type");
  return payload;
}
