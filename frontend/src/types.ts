export type ReportingPeriod =
  | "this-week"
  | "this-month"
  | "last-month"
  | "this-quarter"
  | "custom";

export type CurrencyCode = "USD" | "EUR" | "GBP" | "INR";
export type ConsultantStatus = "On track" | "Watch" | "Over capacity";
export type EmploymentStatus = "Active" | "On leave" | "Inactive";
export type BillingClassification = "Billable" | "Non-billable";
export type TimeEntryStatus = "Draft" | "Submitted" | "Approved" | "Rejected";
export type RetainerType = "HOURS" | "AMOUNT";
export type RetainerStatus = "DRAFT" | "ACTIVE" | "EXPIRED" | "TERMINATED";
export type BillingFrequency = "MONTHLY" | "QUARTERLY" | "ANNUALLY";
export type AlertSeverity = "Info" | "Attention" | "Critical";
export type AlertStatus = "Open" | "In review" | "Resolved";

export interface Consultant {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  name: string;
  initials: string;
  role: string;
  department: string;
  employmentStatus: EmploymentStatus;
  weeklyCapacityHours: number;
  billingRate: number | null;
  currency: CurrencyCode;
  startDate: string;
  assignedProjects?: string[];
  createdAt: string;
  updatedAt: string;
  availableHours?: number;
  billableHours?: number;
  nonBillableHours?: number;
  utilization?: number;
  revenue?: number | null;
  status?: ConsultantStatus;
  color: string;
}

export type ConsultantSortKey =
  | "name"
  | "employeeCode"
  | "role"
  | "department"
  | "weeklyCapacityHours";

export interface ConsultantFormValues {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  department: string;
  employmentStatus: EmploymentStatus;
  weeklyCapacityHours: string;
  billingRate: string;
  currency: CurrencyCode;
  startDate: string;
  assignedProjects: string;
}

export interface UtilizationPoint {
  label: string;
  utilization: number;
  target: number;
  billableHours: number;
}

export interface RevenuePoint {
  label: string;
  estimated: number;
  invoiced: number;
}

export interface Retainer {
  id: string;
  organizationId: string | null;
  clientId: string;
  projectId: string | null;
  name: string;
  type: RetainerType;
  contractedHours: number | null;
  contractedAmount: number | null;
  currency: CurrencyCode;
  billingFrequency: BillingFrequency;
  startDate: string;
  endDate: string;
  rolloverAllowed: boolean;
  alertThresholdPercent: number;
  status: RetainerStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RetainerFormValues {
  clientId: string;
  projectId: string;
  name: string;
  type: RetainerType;
  contractedHours: string;
  contractedAmount: string;
  currency: CurrencyCode;
  billingFrequency: BillingFrequency;
  startDate: string;
  endDate: string;
  rolloverAllowed: boolean;
  alertThresholdPercent: string;
}

export interface RetainerUsage {
  retainerId: string;
  approvedHours: number;
  approvedAmount: number;
  remainingHours: number | null;
  remainingAmount: number | null;
  utilizationPercent: number;
  exceedsContract: boolean;
}

export interface OperationalAlert {
  id: string;
  type: string;
  severity: AlertSeverity;
  related: string;
  description: string;
  time: string;
  status: AlertStatus;
  actionLabel: string;
}

export interface DashboardMetrics {
  activeConsultants: number;
  consultantDelta: number;
  averageUtilization: number;
  utilizationTarget: number;
  billableHours: number;
  billableHoursDelta: number;
  estimatedRevenue: number;
  revenueDelta: number;
  activeRetainers: number;
  retainersAtRisk: number;
}

export type UserRole =
  | "superadmin"
  | "admin"
  | "manager"
  | "finance"
  | "consultant"
  | "user";

export interface Client {
  id: string;
  clientCode?: string;
  name: string;
  status: "Active" | "Inactive";
  defaultCurrency: CurrencyCode;
}

export interface Project {
  id: string;
  clientId: string;
  name: string;
  status: "Active" | "On hold" | "Closed";
  billingCurrency: CurrencyCode;
  budgetCapHours?: number | null;
  budgetCapAmount?: number | null;
  startDate?: string | null;
  endDate?: string | null;
}

export interface TimeEntry {
  id: string;
  consultantId: string;
  clientId: string;
  projectId: string;
  createdByCurrentUser?: boolean;
  workDate: string;
  description: string;
  hours: number;
  billingClassification: BillingClassification;
  status: TimeEntryStatus;
  billingRateSnapshot: number | null;
  currency: CurrencyCode | null;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  rejectionReason?: string | null;
  clientReference?: Pick<
    Client,
    "id" | "name" | "status" | "defaultCurrency"
  > | null;
  projectReference?: Pick<
    Project,
    "id" | "clientId" | "name" | "status" | "billingCurrency"
  > | null;
}

export interface TimeEntryFormValues {
  consultantId: string;
  clientId: string;
  projectId: string;
  workDate: string;
  description: string;
  hours: string;
  billingClassification: BillingClassification;
  billingRate: string;
  currency: CurrencyCode;
}

export type TimeEntrySortKey =
  | "workDate"
  | "consultant"
  | "client"
  | "project"
  | "hours"
  | "billingClassification"
  | "status"
  | "estimatedRevenue";

export interface TimeEntryDateRange {
  from: string;
  to: string;
}

export type InvoiceStatus = "Draft" | "Sent" | "Paid" | "Overdue" | "Cancelled";

export interface InvoiceItem {
  id: string;
  description: string;
  hours?: number | null;
  rate?: number | null;
  amount: number;
  timeEntryIds?: string[];
}

export interface Invoice {
  id: string;
  organizationId: string | null;
  invoiceNumber: string;
  clientId: string;
  clientName?: string;
  clientCode?: string;
  projectId: string | null;
  projectName?: string | null;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  currency: CurrencyCode;
  items: InvoiceItem[];
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
  notes: string | null;
  paymentTerms: string | null;
  paidAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseCategory =
  | "Travel"
  | "Meals"
  | "Software"
  | "Equipment"
  | "Lodging"
  | "Other";
export type ExpenseStatus = "Draft" | "Submitted" | "Approved" | "Rejected";

export interface Expense {
  id: string;
  consultantId: string;
  clientId: string;
  projectId: string;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  currency: CurrencyCode;
  isBillable: boolean;
  isReimbursable: boolean;
  status: ExpenseStatus;
  receiptUrl: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseFormValues {
  consultantId?: string;
  clientId: string;
  projectId: string;
  expenseDate: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  currency: CurrencyCode;
  isBillable: boolean;
  isReimbursable: boolean;
  receiptUrl?: string;
}
