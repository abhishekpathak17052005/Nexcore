import type { CookieOptions, Request } from "express";

export function getSessionCookieOptions(_req?: Request): CookieOptions {
  const isProduction = process.env.NODE_ENV === "production";
  const envSameSite = process.env.COOKIE_SAME_SITE?.toLowerCase();
  const sameSite: "lax" | "strict" | "none" =
    envSameSite === "strict"
      ? "strict"
      : envSameSite === "none"
        ? "none"
        : envSameSite === "lax"
          ? "lax"
          : isProduction
            ? "lax"
            : "none";

  const secure =
    sameSite === "none"
      ? true
      : isProduction || process.env.COOKIE_SECURE === "true";

  return {
    httpOnly: true,
    path: "/",
    sameSite,
    secure,
  };
}
