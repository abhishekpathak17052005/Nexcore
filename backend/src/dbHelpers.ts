import { TRPCError } from "@trpc/server";
import type { Filter, ObjectId } from "mongodb";
import { objectId } from "./mongo";
import type { User } from "./types";

export function idToString(value: ObjectId): string {
  return value.toHexString();
}

export function parseRecordId(value: string): ObjectId {
  try {
    return objectId(value);
  } catch {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "A valid record identifier is required.",
    });
  }
}

export function orgScopeFilter(actor?: User): Filter<any> {
  if (actor?.organizationId) {
    return { organizationId: parseRecordId(actor.organizationId) };
  }
  return {};
}
