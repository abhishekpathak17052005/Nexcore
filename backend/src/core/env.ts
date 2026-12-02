export const ENV = {
  get appId() {
    return process.env.APP_ID ?? process.env.MANUS_PROJECT_ID ?? "nexcore-app";
  },
  get cookieSecret() {
    return (
      process.env.SESSION_SECRET ??
      process.env.MANUS_JWT_SECRET ??
      (process.env.NODE_ENV !== "production"
        ? "nexcore-development-session-jwt-secret-min32chars"
        : "")
    );
  },
  get mongodbUri() {
    return process.env.MONGODB_URI ?? "";
  },
  get mongodbDbName() {
    return process.env.MONGODB_DB_NAME ?? "consultant_utilization_dashboard";
  },
  get ownerOpenId() {
    return process.env.OWNER_OPEN_ID ?? "";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
};
