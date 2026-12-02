import { useEffect, useState } from "react";

const STORAGE_KEY = "nexcore.superadmin.orgScope";
const SCOPE_EVENT = "nexcore-org-scope-changed";

export function getScopedOrganizationId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY)?.trim();
    return value || null;
  } catch {
    return null;
  }
}

export function setScopedOrganizationId(organizationId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (organizationId?.trim()) {
      window.sessionStorage.setItem(STORAGE_KEY, organizationId.trim());
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in private contexts.
  }
  window.dispatchEvent(new CustomEvent(SCOPE_EVENT));
}

export function useScopedOrganizationId(): [
  string | null,
  (organizationId: string | null) => void,
] {
  const [orgId, setOrgId] = useState<string | null>(() =>
    getScopedOrganizationId()
  );

  useEffect(() => {
    const sync = () => setOrgId(getScopedOrganizationId());
    window.addEventListener(SCOPE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SCOPE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return [orgId, setScopedOrganizationId];
}
