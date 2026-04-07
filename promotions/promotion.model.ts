// src/app/features/promotions/promotion.model.ts

// ════════════════════════════════════════════
// Enums
// ════════════════════════════════════════════

export enum PromotionActionType {
  Promotion = 0,           // ترقية
  Transfer = 1,            // نقل
  Assignment = 2,          // تكليف
  TemporaryAssignment = 3, // ندب
  SalaryIncrease = 4       // زيادة راتب
}

export enum PromotionStatus {
  Active = 0,     // نشط
  Expired = 1,    // منتهي
  Cancelled = 2   // ملغي
}

// ════════════════════════════════════════════
// Options
// ════════════════════════════════════════════

export const ActionTypeOptions = [
  { value: PromotionActionType.Promotion, label: 'ترقية', color: 'success', icon: 'fa-arrow-up' },
  { value: PromotionActionType.Transfer, label: 'نقل', color: 'info', icon: 'fa-exchange-alt' },
  { value: PromotionActionType.Assignment, label: 'تكليف', color: 'primary', icon: 'fa-user-tie' },
  { value: PromotionActionType.TemporaryAssignment, label: 'ندب', color: 'warning', icon: 'fa-clock' },
  { value: PromotionActionType.SalaryIncrease, label: 'زيادة راتب', color: 'secondary', icon: 'fa-money-bill-wave' }
];

export const StatusOptions = [
  { value: PromotionStatus.Active, label: 'نشط', color: 'success' },
  { value: PromotionStatus.Expired, label: 'منتهي', color: 'secondary' },
  { value: PromotionStatus.Cancelled, label: 'ملغي', color: 'danger' }
];

// ════════════════════════════════════════════
// DTOs
// ════════════════════════════════════════════

export interface PromotionFilterDto {
  page: number;
  pageSize: number;
  searchTerm?: string;
  employeeId?: number;
  actionType?: PromotionActionType;
  status?: PromotionStatus;
  decisionDateFrom?: Date | string;
  decisionDateTo?: Date | string;
  effectiveDateFrom?: Date | string;
  effectiveDateTo?: Date | string;
  branchId?: number;
  organizationUnitId?: number;
  isApplied?: boolean;
}

export interface PromotionListDto {
  id: number;
  decisionNumber: string;
  employeeId: number;
  employeeName: string;
  employeeNumber: string;
  employeePhoto?: string;
  actionType: PromotionActionType;
  actionTypeText: string;
  decisionDate: Date;
  effectiveDate: Date;
  endDate?: Date;
  oldJobTitleName?: string;
  newJobTitleName?: string;
  oldSalary?: number;
  newSalary: number;
  salaryIncreasePercentage?: number;
  status: PromotionStatus;
  statusText: string;
  isApplied: boolean;
}

export interface PromotionDto {
  id: number;
  decisionNumber: string;
  employeeId: number;
  employeeName: string;
  employeeNumber: string;
  employeePhoto?: string;
  actionType: PromotionActionType;
  actionTypeText: string;
  decisionDate: Date;
  effectiveDate: Date;
  endDate?: Date;
  oldJobTitleId?: number;
  oldJobTitleName?: string;
  newJobTitleId?: number;
  newJobTitleName?: string;
  oldOrganizationUnitId?: number;
  oldOrganizationUnitName?: string;
  newOrganizationUnitId?: number;
  newOrganizationUnitName?: string;
  oldBranchId?: number;
  oldBranchName?: string;
  newBranchId?: number;
  newBranchName?: string;
  oldSalary?: number;
  newSalary: number;
  salaryIncreasePercentage?: number;
  reason?: string;
  notes?: string;
  status: PromotionStatus;
  statusText: string;
  isApplied: boolean;
  appliedAt?: Date;
  appliedBy?: string;
  cancelledAt?: Date;
  cancelledBy?: string;
  cancellationReason?: string;
  createdAt: Date;
  createdBy?: string;
}

export interface CreatePromotionDto {
  decisionNumber: string;
  employeeId: number;
  actionType: PromotionActionType;
  decisionDate: string | Date;
  effectiveDate: string | Date;
  endDate?: string | Date;
  newJobTitleId?: number;
  newOrganizationUnitId?: number;
  newBranchId?: number;
  newSalary: number;
  reason?: string;
  notes?: string;
  applyImmediately?: boolean;
}

export interface UpdatePromotionDto {
  decisionNumber: string;
  actionType: PromotionActionType;
  decisionDate: string | Date;
  effectiveDate: string | Date;
  endDate?: string | Date | null;
  newJobTitleId?: number | null;
  newOrganizationUnitId?: number | null;
  newBranchId?: number | null;
  newSalary: number;
  reason?: string;
  notes?: string;
}

export interface ApplyPromotionDto {
  notes?: string;
}

export interface CancelPromotionDto {
  reason: string;
}

export interface PromotionStatisticsDto {
  totalPromotions: number;
  activePromotions: number;
  expiredPromotions: number;
  cancelledPromotions: number;
  appliedPromotions: number;
  pendingApplication: number;
  totalSalaryIncrease: number;
  averageSalaryIncreasePercentage: number;
  promotionsByType: { [key: string]: number };
  promotionsByMonth: { [key: string]: number };
}

export interface EmployeePromotionHistoryDto {
  employeeId: number;
  employeeName: string;
  employeeNumber: string;
  currentJobTitle: string;
  currentSalary: number;
  totalPromotions: number;
  totalSalaryIncrease: number;
  promotions: PromotionListDto[];
}

// ════════════════════════════════════════════
// Helper Functions
// ════════════════════════════════════════════

export function calculateDaysRemaining(endDate: Date | string | undefined): number {
  if (!endDate) return 0;
  const end = new Date(endDate);
  const today = new Date();
  const diffTime = end.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

export function getActionTypeLabel(type: PromotionActionType): string {
  const option = ActionTypeOptions.find(o => o.value === type);
  return option?.label || '';
}

export function getStatusLabel(status: PromotionStatus): string {
  const option = StatusOptions.find(o => o.value === status);
  return option?.label || '';
}