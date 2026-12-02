import { useState } from "react";
import { Link, Route, Switch } from "wouter";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/views/NotFound";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./views/Home";
import Consultants from "./views/Consultants";
import TimeTracking from "./views/TimeTracking";
import Utilization from "./views/Utilization";
import RevenueAnalytics from "./views/RevenueAnalytics";
import ClientsProjects from "./views/ClientsProjects";
import Alerts from "./views/Alerts";
import Retainers from "./views/Retainers";
import Invoices from "./views/Invoices";
import Expenses from "./views/Expenses";
import Reports from "./views/Reports";
import Settings from "./views/Settings";
import Superadmin from "./views/Superadmin";
import LandingPage from "./views/LandingPage";
import { OnboardingPage } from "./views/OnboardingPage";
import { PendingApprovalView } from "./views/PendingApprovalView";
import PublicInfoPage from "./views/PublicInfoPage";
import { trpc } from "@/lib/trpc";
import { useScopedOrganizationId } from "@/lib/orgScope";
import type { BackendStatus } from "@/lib/backendService";
import {
  AuthProvider,
  roleHasPermission,
  useAuth,
  type ClientPermission,
  type ClientRole,
} from "@/contexts/AuthContext";
import { Loader2, Lock, ShieldAlert } from "lucide-react";
import type {
  ReportingPeriod,
  Consultant,
  ConsultantFormValues,
  TimeEntry,
  TimeEntryFormValues,
  TimeEntryStatus,
  Client,
  Project,
  CurrencyCode,
  Retainer,
  RetainerFormValues,
} from "@/types";

interface RouterProps {
  period: ReportingPeriod;
  onPeriodChange: (period: ReportingPeriod) => void;
  consultants: Consultant[];
  timeEntries: TimeEntry[];
  clients: Client[];
  projects: Project[];
  retainers: Retainer[];
  backendStatus: BackendStatus;
  onCreateConsultant: (values: ConsultantFormValues) => Promise<void>;
  onUpdateConsultant: (
    id: string,
    values: ConsultantFormValues
  ) => Promise<void>;
  onDeactivateConsultant: (id: string) => Promise<void>;
  onCreateClient: (data: {
    clientCode: string;
    name: string;
    status: "Active" | "Inactive";
    defaultCurrency: CurrencyCode;
  }) => Promise<void>;
  onUpdateClient: (
    id: string,
    data: {
      clientCode: string;
      name: string;
      status: "Active" | "Inactive";
      defaultCurrency: CurrencyCode;
    }
  ) => Promise<void>;
  onCreateProject: (data: {
    clientId: string;
    name: string;
    status: "Active" | "On hold" | "Closed";
    billingCurrency: CurrencyCode;
    startDate?: string | null;
    endDate?: string | null;
  }) => Promise<void>;
  onUpdateProject: (
    id: string,
    data: {
      clientId: string;
      name: string;
      status: "Active" | "On hold" | "Closed";
      billingCurrency: CurrencyCode;
      startDate?: string | null;
      endDate?: string | null;
    }
  ) => Promise<void>;
  onTimeEntryCreate: (values: TimeEntryFormValues) => Promise<TimeEntry>;
  onTimeEntryUpdate: (
    id: string,
    values: TimeEntryFormValues
  ) => Promise<TimeEntry>;
  onTimeEntryTransition: (
    id: string,
    nextStatus: TimeEntryStatus,
    rejectionReason?: string
  ) => Promise<string | null>;
  onCreateRetainer: (values: RetainerFormValues) => Promise<void>;
  onUpdateRetainer: (id: string, values: RetainerFormValues) => Promise<void>;
  onActivateRetainer: (id: string) => Promise<void>;
  onTerminateRetainer: (id: string) => Promise<void>;
  onRetry: () => void;
}

function ProtectedView({
  permission,
  disallowRoles,
  children,
}: {
  permission?: ClientPermission;
  disallowRoles?: ClientRole[];
  children: React.ReactNode;
}) {
  const { user, loading, can, isActive } = useAuth();

  if (loading) {
    return (
      <div
        className="landing-container"
        style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            color: "#38BDF8",
          }}
        >
          <Loader2 size={24} className="spin" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div
        className="landing-container"
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "20px",
        }}
      >
        <div
          className="auth-modal-card"
          style={{ textAlign: "center", maxWidth: "460px" }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              background: "rgba(14, 165, 233, 0.15)",
              color: "#38BDF8",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 16px",
            }}
          >
            <Lock size={24} />
          </div>
          <h3
            style={{
              fontSize: "20px",
              fontWeight: 800,
              color: "#fff",
              marginBottom: "8px",
            }}
          >
            Authentication Required
          </h3>
          <p
            style={{
              color: "#94A3B8",
              fontSize: "14px",
              lineHeight: "1.5",
              marginBottom: "24px",
            }}
          >
            This section contains restricted operations. Please sign in to
            verify your credentials.
          </p>
          <Link
            href="/?auth=login"
            className="btn-auth-submit"
            style={{
              display: "inline-flex",
              width: "100%",
              justifyContent: "center",
            }}
          >
            Log In to View Billable Hours
          </Link>
        </div>
      </div>
    );
  }

  if (
    user.role !== "superadmin" &&
    (user.membershipStatus === "pending" ||
      user.membershipStatus === "rejected")
  ) {
    return <PendingApprovalView />;
  }

  if (user.role !== "superadmin" && user.membershipStatus === "unassigned") {
    return <OnboardingPage />;
  }

  if (!isActive) {
    return (
      <div
        style={{
          padding: "60px 24px",
          textAlign: "center",
          maxWidth: "560px",
          margin: "40px auto",
        }}
      >
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "14px",
            background: "rgba(239, 68, 68, 0.12)",
            color: "#EF4444",
            display: "grid",
            placeItems: "center",
            margin: "0 auto 16px",
          }}
        >
          <ShieldAlert size={28} />
        </div>
        <h2
          style={{
            fontSize: "22px",
            fontWeight: 800,
            color: "#0F172A",
            marginBottom: "8px",
          }}
        >
          Account Disabled
        </h2>
        <p style={{ color: "#64748B", fontSize: "14px", lineHeight: "1.5" }}>
          Your account is disabled. Contact your organization administrator to
          restore access.
        </p>
      </div>
    );
  }

  if (
    (permission && !can(permission)) ||
    (disallowRoles && disallowRoles.includes(user.role))
  ) {
    return (
      <div
        style={{
          padding: "60px 24px",
          textAlign: "center",
          maxWidth: "560px",
          margin: "40px auto",
        }}
      >
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "14px",
            background: "rgba(239, 68, 68, 0.12)",
            color: "#EF4444",
            display: "grid",
            placeItems: "center",
            margin: "0 auto 16px",
          }}
        >
          <ShieldAlert size={28} />
        </div>
        <h2
          style={{
            fontSize: "22px",
            fontWeight: 800,
            color: "#0F172A",
            marginBottom: "8px",
          }}
        >
          Access Restricted
        </h2>
        <p
          style={{
            color: "#64748B",
            fontSize: "14px",
            lineHeight: "1.5",
            marginBottom: "24px",
          }}
        >
          Your assigned role (<strong>{user.role}</strong>) does not have
          permission to view or manage this section.
        </p>
        <Link
          href="/"
          className="btn-auth-submit"
          style={{ display: "inline-flex", padding: "10px 24px" }}
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}

function Router({
  period,
  onPeriodChange,
  consultants,
  timeEntries,
  clients,
  projects,
  retainers,
  backendStatus,
  onCreateConsultant,
  onUpdateConsultant,
  onDeactivateConsultant,
  onCreateClient,
  onUpdateClient,
  onCreateProject,
  onUpdateProject,
  onTimeEntryCreate,
  onTimeEntryUpdate,
  onTimeEntryTransition,
  onCreateRetainer,
  onUpdateRetainer,
  onActivateRetainer,
  onTerminateRetainer,
  onRetry,
}: RouterProps) {
  const { user, loading } = useAuth();
  const [scopedOrgId] = useScopedOrganizationId();
  const timeTrackingProps = {
    period,
    onPeriodChange,
    records: timeEntries,
    consultants,
    clients,
    projects,
    backendStatus,
    onCreate: onTimeEntryCreate,
    onUpdate: onTimeEntryUpdate,
    onTransition: onTimeEntryTransition,
    onRetry,
  };
  const clientsProjectsProps = {
    period,
    onPeriodChange,
    clients,
    projects,
    backendStatus,
    onCreateClient,
    onUpdateClient,
    onCreateProject,
    onUpdateProject,
    onRetry,
  };

  return (
    <Switch>
      <Route path="/landing">{() => <LandingPage />}</Route>
      <Route path="/welcome">{() => <LandingPage />}</Route>
      <Route path="/onboarding">{() => <OnboardingPage />}</Route>
      <Route path="/pending">{() => <PendingApprovalView />}</Route>
      <Route path="/services/:slug?">
        {params => (
          <PublicInfoPage category="services" defaultSlug={params.slug} />
        )}
      </Route>
      <Route path="/resources/:slug?">
        {params => (
          <PublicInfoPage category="resources" defaultSlug={params.slug} />
        )}
      </Route>
      <Route path="/">
        {() => {
          if (loading) {
            return (
              <div
                className="landing-container"
                style={{
                  minHeight: "100vh",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    color: "#38BDF8",
                  }}
                >
                  <Loader2 size={24} className="spin" />
                  <span>Loading workspace...</span>
                </div>
              </div>
            );
          }
          if (!user) {
            return <LandingPage />;
          }
          if (
            user.role !== "superadmin" &&
            (user.membershipStatus === "pending" ||
              user.membershipStatus === "rejected")
          ) {
            return <PendingApprovalView />;
          }
          if (
            user.role !== "superadmin" &&
            user.membershipStatus === "unassigned"
          ) {
            return <OnboardingPage />;
          }
          if (user.role === "superadmin" && !scopedOrgId) {
            return (
              <ProtectedView permission="platform.manage">
                <Superadmin period={period} onPeriodChange={onPeriodChange} />
              </ProtectedView>
            );
          }
          return (
            <ProtectedView>
              <Home
                period={period}
                onPeriodChange={onPeriodChange}
                consultants={consultants}
                backendStatus={backendStatus}
                onRetry={onRetry}
              />
            </ProtectedView>
          );
        }}
      </Route>
      <Route path="/consultants">
        {() => (
          <ProtectedView
            permission="consultants.read"
            disallowRoles={["consultant"]}
          >
            <Consultants
              period={period}
              onPeriodChange={onPeriodChange}
              records={consultants}
              clients={clients}
              projects={projects}
              backendStatus={backendStatus}
              onCreate={onCreateConsultant}
              onUpdate={onUpdateConsultant}
              onDeactivate={onDeactivateConsultant}
              onRetry={onRetry}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/time-tracking">
        {() => (
          <ProtectedView permission="time.read">
            <TimeTracking {...timeTrackingProps} />
          </ProtectedView>
        )}
      </Route>
      <Route path="/approvals">
        {() => (
          <ProtectedView permission="billing.approve">
            <TimeTracking
              key="approvals"
              {...timeTrackingProps}
              view="approvals"
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/utilization">
        {() => (
          <ProtectedView permission="metrics.utilization">
            <Utilization
              period={period}
              onPeriodChange={onPeriodChange}
              consultants={consultants}
              timeEntries={timeEntries}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/revenue">
        {() => (
          <ProtectedView permission="metrics.financial">
            <RevenueAnalytics
              period={period}
              onPeriodChange={onPeriodChange}
              consultants={consultants}
              clients={clients}
              projects={projects}
              timeEntries={timeEntries}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/clients-projects">
        {() => (
          <ProtectedView permission="clients.read">
            <ClientsProjects {...clientsProjectsProps} />
          </ProtectedView>
        )}
      </Route>
      <Route path="/clients">
        {() => (
          <ProtectedView permission="clients.read">
            <ClientsProjects {...clientsProjectsProps} initialTab="clients" />
          </ProtectedView>
        )}
      </Route>
      <Route path="/projects">
        {() => (
          <ProtectedView permission="projects.read">
            <ClientsProjects {...clientsProjectsProps} initialTab="projects" />
          </ProtectedView>
        )}
      </Route>
      <Route path="/alerts">
        {() => (
          <ProtectedView permission="clients.read">
            <Alerts period={period} onPeriodChange={onPeriodChange} />
          </ProtectedView>
        )}
      </Route>
      <Route path="/retainers">
        {() => (
          <ProtectedView permission="clients.read">
            <Retainers
              period={period}
              onPeriodChange={onPeriodChange}
              retainers={retainers}
              clients={clients}
              projects={projects}
              backendStatus={backendStatus}
              onCreate={onCreateRetainer}
              onUpdate={onUpdateRetainer}
              onActivate={onActivateRetainer}
              onTerminate={onTerminateRetainer}
              onRetry={onRetry}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/invoices">
        {() => (
          <ProtectedView permission="clients.read">
            <Invoices
              period={period}
              onPeriodChange={onPeriodChange}
              clients={clients}
              projects={projects}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/expenses">
        {() => (
          <ProtectedView permission="time.read">
            <Expenses
              period={period}
              onPeriodChange={onPeriodChange}
              consultants={consultants}
              clients={clients}
              projects={projects}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/reports">
        {() => (
          <ProtectedView permission="time.read" disallowRoles={["consultant"]}>
            <Reports
              period={period}
              onPeriodChange={onPeriodChange}
              consultants={consultants}
              clients={clients}
              projects={projects}
              backendStatus={backendStatus}
              onRetry={onRetry}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/superadmin">
        {() => (
          <ProtectedView permission="platform.manage">
            <Superadmin period={period} onPeriodChange={onPeriodChange} />
          </ProtectedView>
        )}
      </Route>
      <Route path="/settings">
        {() => (
          <ProtectedView>
            <Settings
              period={period}
              onPeriodChange={onPeriodChange}
              consultants={consultants}
            />
          </ProtectedView>
        )}
      </Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [period, setPeriod] = useState<ReportingPeriod>("this-month");
  const authQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const logoutMutation = trpc.auth.logout.useMutation();

  const role = authQuery.data?.role;
  const isActiveMember = Boolean(
    authQuery.data &&
      authQuery.data.status !== "disabled" &&
      (!authQuery.data.membershipStatus ||
        authQuery.data.membershipStatus === "active")
  );
  const isConsultant = role === "consultant";
  const canViewFinancials =
    isActiveMember && roleHasPermission(role, "metrics.financial");
  const canReadConsultants =
    isActiveMember && roleHasPermission(role, "consultants.read");
  const canReadClients =
    isActiveMember && roleHasPermission(role, "clients.read");
  const canReadProjects =
    isActiveMember && roleHasPermission(role, "projects.read");
  const canReadTimeEntries =
    isActiveMember && roleHasPermission(role, "time.read");
  const canReadRetainers = canReadClients && !isConsultant;

  const consultantQuery = trpc.consultants.list.useQuery(undefined, {
    enabled: canReadConsultants,
    retry: false,
  });
  const clientQuery = trpc.clients.list.useQuery(undefined, {
    enabled: canReadClients && !isConsultant,
    retry: false,
  });
  const projectQuery = trpc.projects.list.useQuery(undefined, {
    enabled: canReadProjects && !isConsultant,
    retry: false,
  });
  const workOptionsQuery = trpc.timeEntries.workOptions.useQuery(undefined, {
    enabled: canReadTimeEntries && isConsultant,
    retry: false,
  });
  const timeEntryQuery = trpc.timeEntries.list.useQuery(
    { page: 1, pageSize: 100 },
    { enabled: canReadTimeEntries, retry: false }
  );
  const additionalTimeEntryPages = trpc.useQueries(queries => {
    const pageCount = Math.ceil((timeEntryQuery.data?.total ?? 0) / 100);
    return Array.from(
      { length: isConsultant ? Math.max(0, pageCount - 1) : 0 },
      (_, index) =>
        queries.timeEntries.list(
          { page: index + 2, pageSize: 100 },
          {
            enabled: canReadTimeEntries && isConsultant,
            retry: false,
          }
        )
    );
  });
  const retainerQuery = trpc.retainers.list.useQuery(undefined, {
    enabled: canReadRetainers,
    retry: false,
  });

  // Retainer usage queries - fetch for all retainers
  // Mutations
  const consultantCreate = trpc.consultants.create.useMutation();
  const consultantUpdate = trpc.consultants.update.useMutation();
  const consultantDeactivate = trpc.consultants.deactivate.useMutation();
  const clientCreate = trpc.clients.create.useMutation();
  const clientUpdate = trpc.clients.update.useMutation();
  const projectCreate = trpc.projects.create.useMutation();
  const projectUpdate = trpc.projects.update.useMutation();
  const timeEntryCreate = trpc.timeEntries.create.useMutation();
  const timeEntryUpdate = trpc.timeEntries.update.useMutation();
  const timeEntrySubmit = trpc.timeEntries.submit.useMutation();
  const timeEntryApprove = trpc.timeEntries.approve.useMutation();
  const timeEntryReject = trpc.timeEntries.reject.useMutation();
  const timeEntryReturn = trpc.timeEntries.returnToDraft.useMutation();
  const retainerCreate = trpc.retainers.create.useMutation();
  const retainerUpdate = trpc.retainers.update.useMutation();
  const retainerActivate = trpc.retainers.activate.useMutation();
  const retainerTerminate = trpc.retainers.terminate.useMutation();

  const refetchBackend = async () => {
    const refetches: Promise<unknown>[] = [];
    if (canReadConsultants) refetches.push(consultantQuery.refetch());
    if (canReadClients && !isConsultant) refetches.push(clientQuery.refetch());
    if (canReadProjects && !isConsultant)
      refetches.push(projectQuery.refetch());
    if (canReadTimeEntries) refetches.push(timeEntryQuery.refetch());
    if (canReadTimeEntries && isConsultant)
      refetches.push(workOptionsQuery.refetch());
    if (canReadRetainers) refetches.push(retainerQuery.refetch());
    await Promise.all(refetches);
  };

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // Silently continue
    } finally {
      try {
        sessionStorage.removeItem("manus-cookie");
      } catch {}
      await authQuery.refetch();
    }
  };

  const backendStatus: BackendStatus = {
    enabled: true,
    loading:
      isActiveMember &&
      ((canReadConsultants && consultantQuery.isLoading) ||
        (canReadClients && !isConsultant && clientQuery.isLoading) ||
        (canReadProjects && !isConsultant && projectQuery.isLoading) ||
        (canReadTimeEntries && isConsultant && workOptionsQuery.isLoading) ||
        (canReadTimeEntries && timeEntryQuery.isLoading) ||
        (canReadRetainers && retainerQuery.isLoading)),
    error:
      (canReadConsultants ? consultantQuery.error : null) ??
      (canReadClients && !isConsultant ? clientQuery.error : null) ??
      (canReadProjects && !isConsultant ? projectQuery.error : null) ??
      (canReadTimeEntries && isConsultant ? workOptionsQuery.error : null) ??
      (canReadRetainers ? retainerQuery.error : null) ??
      (canReadTimeEntries ? timeEntryQuery.error : null),
    ready:
      isActiveMember &&
      (!canReadConsultants || consultantQuery.isSuccess) &&
      (!canReadClients || isConsultant || clientQuery.isSuccess) &&
      (!canReadProjects || isConsultant || projectQuery.isSuccess) &&
      (!canReadTimeEntries || !isConsultant || workOptionsQuery.isSuccess) &&
      (!canReadTimeEntries || timeEntryQuery.isSuccess) &&
      (!canReadRetainers || retainerQuery.isSuccess),
  };

  const consultants = backendStatus.ready ? (consultantQuery.data ?? []) : [];
  const clients = backendStatus.ready
    ? isConsultant
      ? (workOptionsQuery.data?.clients ?? [])
      : (clientQuery.data ?? [])
    : [];
  const projects = backendStatus.ready
    ? isConsultant
      ? (workOptionsQuery.data?.projects ?? [])
      : (projectQuery.data ?? [])
    : [];
  const timeEntries = backendStatus.ready
    ? [
        ...(timeEntryQuery.data?.items ?? []),
        ...additionalTimeEntryPages.flatMap(page => page.data?.items ?? []),
      ]
    : [];
  const retainers = backendStatus.ready ? (retainerQuery.data ?? []) : [];

  const handleCreateConsultant = async (values: ConsultantFormValues) => {
    await consultantCreate.mutateAsync(values);
    await consultantQuery.refetch();
  };

  const handleUpdateConsultant = async (
    id: string,
    values: ConsultantFormValues
  ) => {
    await consultantUpdate.mutateAsync({ id, data: values });
    await consultantQuery.refetch();
  };

  const handleDeactivateConsultant = async (id: string) => {
    await consultantDeactivate.mutateAsync({ id });
    await consultantQuery.refetch();
  };

  const handleCreateClient = async (data: {
    clientCode: string;
    name: string;
    status: "Active" | "Inactive";
    defaultCurrency: CurrencyCode;
  }) => {
    await clientCreate.mutateAsync(data);
    await clientQuery.refetch();
  };

  const handleUpdateClient = async (
    id: string,
    data: {
      clientCode: string;
      name: string;
      status: "Active" | "Inactive";
      defaultCurrency: CurrencyCode;
    }
  ) => {
    await clientUpdate.mutateAsync({ id, data });
    await clientQuery.refetch();
  };

  const handleCreateProject = async (data: {
    clientId: string;
    name: string;
    status: "Active" | "On hold" | "Closed";
    billingCurrency: CurrencyCode;
    startDate?: string | null;
    endDate?: string | null;
    budgetCapHours?: number | null;
    budgetCapAmount?: number | null;
  }) => {
    await projectCreate.mutateAsync(data);
    await projectQuery.refetch();
  };

  const handleUpdateProject = async (
    id: string,
    data: {
      clientId: string;
      name: string;
      status: "Active" | "On hold" | "Closed";
      billingCurrency: CurrencyCode;
      startDate?: string | null;
      endDate?: string | null;
      budgetCapHours?: number | null;
      budgetCapAmount?: number | null;
    }
  ) => {
    await projectUpdate.mutateAsync({ id, data });
    await projectQuery.refetch();
  };

  const toApiTimeEntry = (values: TimeEntryFormValues) => ({
    consultantId: values.consultantId,
    clientId: values.clientId,
    projectId: values.projectId,
    workDate: values.workDate,
    description: values.description,
    hours: Number(values.hours),
    ...(canViewFinancials
      ? {
          billingRate:
            values.billingClassification === "Billable"
              ? Number(values.billingRate)
              : null,
        }
      : {}),
    billingClassification: values.billingClassification,
    currency:
      values.billingClassification === "Billable" ? values.currency : null,
  });

  const handleCreateTimeEntry = async (values: TimeEntryFormValues) => {
    const created = await timeEntryCreate.mutateAsync(toApiTimeEntry(values));
    await timeEntryQuery.refetch();
    return created;
  };

  const handleUpdateTimeEntry = async (
    id: string,
    values: TimeEntryFormValues
  ) => {
    const updated = await timeEntryUpdate.mutateAsync({
      id,
      data: toApiTimeEntry(values),
    });
    await timeEntryQuery.refetch();
    return updated;
  };

  const handleTransitionTimeEntry = async (
    id: string,
    nextStatus: TimeEntryStatus,
    rejectionReason?: string
  ) => {
    try {
      if (nextStatus === "Submitted") {
        await timeEntrySubmit.mutateAsync({ id });
      } else if (nextStatus === "Approved") {
        await timeEntryApprove.mutateAsync({ id });
      } else if (nextStatus === "Rejected") {
        await timeEntryReject.mutateAsync({
          id,
          reason: rejectionReason ?? "",
        });
      } else {
        await timeEntryReturn.mutateAsync({ id });
      }
      await timeEntryQuery.refetch();
      return null;
    } catch (error) {
      return error instanceof Error
        ? error.message
        : "The time-entry operation failed.";
    }
  };

  const toApiRetainer = (values: RetainerFormValues) => ({
    ...values,
    contractedHours:
      values.type === "HOURS" ? Number(values.contractedHours) : null,
    contractedAmount:
      values.type === "AMOUNT" ? Number(values.contractedAmount) : null,
    alertThresholdPercent: Number(values.alertThresholdPercent),
    projectId: values.projectId || null,
  });

  const handleCreateRetainer = async (values: RetainerFormValues) => {
    await retainerCreate.mutateAsync(toApiRetainer(values));
    await retainerQuery.refetch();
  };

  const handleUpdateRetainer = async (
    id: string,
    values: RetainerFormValues
  ) => {
    await retainerUpdate.mutateAsync({ id, data: toApiRetainer(values) });
    await retainerQuery.refetch();
  };

  const handleActivateRetainer = async (id: string) => {
    await retainerActivate.mutateAsync({ id });
    await retainerQuery.refetch();
  };

  const handleTerminateRetainer = async (id: string) => {
    await retainerTerminate.mutateAsync({ id });
    await retainerQuery.refetch();
  };

  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <AuthProvider
            value={{
              user: authQuery.data ?? null,
              loading: authQuery.isLoading,
              refresh: async () => (await authQuery.refetch()).data ?? null,
              logout: handleLogout,
            }}
          >
            <Router
              period={period}
              onPeriodChange={setPeriod}
              consultants={consultants}
              timeEntries={timeEntries}
              clients={clients}
              projects={projects}
              retainers={retainers}
              backendStatus={backendStatus}
              onCreateConsultant={handleCreateConsultant}
              onUpdateConsultant={handleUpdateConsultant}
              onDeactivateConsultant={handleDeactivateConsultant}
              onCreateClient={handleCreateClient}
              onUpdateClient={handleUpdateClient}
              onCreateProject={handleCreateProject}
              onUpdateProject={handleUpdateProject}
              onTimeEntryCreate={handleCreateTimeEntry}
              onTimeEntryUpdate={handleUpdateTimeEntry}
              onTimeEntryTransition={handleTransitionTimeEntry}
              onCreateRetainer={handleCreateRetainer}
              onUpdateRetainer={handleUpdateRetainer}
              onActivateRetainer={handleActivateRetainer}
              onTerminateRetainer={handleTerminateRetainer}
              onRetry={refetchBackend}
            />
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
