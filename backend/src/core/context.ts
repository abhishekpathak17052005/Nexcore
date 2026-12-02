import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { ObjectId } from "mongodb";
import type { User } from "../types";
import { session } from "./session";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    user = await session.authenticateRequest(opts.req);
    if (user?.role === "superadmin") {
      const scopedOrgHeader = opts.req.headers["x-nexcore-org-id"];
      const scopedOrgId =
        typeof scopedOrgHeader === "string" ? scopedOrgHeader.trim() : "";
      if (scopedOrgId && ObjectId.isValid(scopedOrgId)) {
        user = { ...user, organizationId: scopedOrgId };
      }
    }
  } catch {
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
