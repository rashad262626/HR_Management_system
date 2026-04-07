// src/app/features/promotions/promotions.component.ts

import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { PromotionService } from '../../services/promotion/promotion.service';
import { EmployeeService } from '../../services/employee/employee.service';
import { BranchService } from '../../services/branch/branch.service';
import {
  PromotionListDto,
  PromotionDto,
  PromotionFilterDto,
  PromotionStatisticsDto,
  PromotionActionType,
  PromotionStatus,
  ActionTypeOptions,
  StatusOptions,
  CreatePromotionDto,
  UpdatePromotionDto,
  EmployeePromotionHistoryDto,
  calculateDaysRemaining
} from './promotion.model';

@Component({
  selector: 'app-promotions',
  templateUrl: './promotions.component.html',
  styleUrls: ['./promotions.component.scss'],
  standalone: false,
})
export class PromotionsComponent implements OnInit, OnDestroy {
  
  private destroy$ = new Subject<void>();

  // ════════════════════════════════════════════
  // Data Properties
  // ════════════════════════════════════════════
  promotions: PromotionListDto[] = [];
  selectedPromotion: PromotionDto | null = null;
  statistics: PromotionStatisticsDto | null = null;
  pendingPromotions: PromotionListDto[] = [];
  expiringPromotions: PromotionListDto[] = [];

  // Dropdowns Data
  employees: any[] = [];
  branches: any[] = [];
  organizationUnits: any[] = [];
  jobTitles: any[] = [];

  // Options & Enums (للاستخدام في Template)
  actionTypeOptions = ActionTypeOptions;
  statusOptions = StatusOptions;
  PromotionActionType = PromotionActionType;
  PromotionStatus = PromotionStatus;

  // ════════════════════════════════════════════
  // Pagination & Filter
  // ════════════════════════════════════════════
  filter: PromotionFilterDto = {
    page: 1,
    pageSize: 10,
    searchTerm: ''
  };
  totalCount = 0;
  totalPages = 0;
  pages: number[] = [];

  // ════════════════════════════════════════════
  // UI State
  // ════════════════════════════════════════════
  loading = false;
  saving = false;
  processing = false;
  isEditMode = false;
  showFilters = false;
  activeTab: 'all' | 'pending' | 'expiring' | 'statistics' = 'all';
  activeFiltersCount = 0;
  currentStep = 1;

  // ════════════════════════════════════════════
  // Modal States
  // ════════════════════════════════════════════
  showPromotionModal = false;
  showViewModal = false;
  showApplyModal = false;
  showCancelModal = false;
  showDeleteModal = false;
  showHistoryModal = false;

  // ════════════════════════════════════════════
  // Forms
  // ════════════════════════════════════════════
  promotionForm!: FormGroup;
  cancelForm!: FormGroup;
  applyForm!: FormGroup;

  // ════════════════════════════════════════════
  // Modal Data
  // ════════════════════════════════════════════
  promotionToDelete: number | null = null;
  promotionToCancel: number | null = null;
  promotionToApply: number | null = null;
  employeeHistory: EmployeePromotionHistoryDto | null = null;

  // ════════════════════════════════════════════
  // Toast Notifications
  // ════════════════════════════════════════════
  toasts: Array<{ id: number; type: string; message: string }> = [];

  // ════════════════════════════════════════════
  // Constructor
  // ════════════════════════════════════════════
  constructor(
    private fb: FormBuilder,
    private promotionService: PromotionService,
    private employeeService: EmployeeService,
    private branchService: BranchService
  ) {
    this.initForms();
  }

  // ════════════════════════════════════════════
  // Lifecycle Hooks
  // ════════════════════════════════════════════
  ngOnInit(): void {
    this.loadInitialData();
    this.setupFormListeners();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ════════════════════════════════════════════
  // Initialization
  // ════════════════════════════════════════════

  private initForms(): void {
    // Form الإجراء الرئيسي
    this.promotionForm = this.fb.group({
      decisionNumber: ['', [Validators.required, Validators.maxLength(50)]],
      employeeId: [null, Validators.required],
      actionType: [PromotionActionType.Promotion, Validators.required],
      decisionDate: ['', Validators.required],
      effectiveDate: ['', Validators.required],
      endDate: [''],
      newJobTitleId: [null],
      newOrganizationUnitId: [null],
      newBranchId: [null],
      newSalary: [0, [Validators.required, Validators.min(0)]],
      reason: [''],
      notes: [''],
      applyImmediately: [false]
    });

    // Form الإلغاء
    this.cancelForm = this.fb.group({
      reason: ['', [Validators.required, Validators.minLength(10)]]
    });

    // Form التطبيق
    this.applyForm = this.fb.group({
      notes: ['']
    });
  }

  private setupFormListeners(): void {
    // الاستماع لتغيير نوع الإجراء
    this.promotionForm.get('actionType')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(type => this.onActionTypeChange(type));
  }

  private loadInitialData(): void {
    this.loadPromotions();
    this.loadStatistics();
    this.loadDropdowns();
    this.loadPendingPromotions();
    this.loadExpiringPromotions();
  }

  // ════════════════════════════════════════════
  // Data Loading
  // ════════════════════════════════════════════

  loadPromotions(): void {
    this.loading = true;
    this.promotionService.getAll(this.filter)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.promotions = response.data.items || [];
            this.totalCount = response.data.totalCount || 0;
            this.totalPages = Math.ceil(this.totalCount / this.filter.pageSize);
            this.calculatePages();
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading promotions:', error);
          this.loading = false;
          this.showToast('error', 'خطأ في تحميل البيانات');
        }
      });
  }

  loadStatistics(): void {
    this.promotionService.getStatistics()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.statistics = response.data;
          }
        },
        error: (error) => console.error('Error loading statistics:', error)
      });
  }

  loadPendingPromotions(): void {
    this.promotionService.getPendingApplication()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.pendingPromotions = response.data;
          }
        },
        error: (error) => console.error('Error loading pending:', error)
      });
  }

  loadExpiringPromotions(): void {
    this.promotionService.getExpiring(30)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.expiringPromotions = response.data;
          }
        },
        error: (error) => console.error('Error loading expiring:', error)
      });
  }

  loadDropdowns(): void {
    // تحميل الموظفين
    this.employeeService.getAll({ page: 1, pageSize: 1000, searchTerm: '' })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.employees = response.data.items || [];
          }
        },
        error: (error) => console.error('Error loading employees:', error)
      });

    // تحميل الفروع
    this.branchService.getAll({ page: 1, pageSize: 100, searchTerm: '' })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.branches = response.data.items || [];
          }
        },
        error: (error) => console.error('Error loading branches:', error)
      });

    // TODO: تحميل المسميات الوظيفية
    // TODO: تحميل الوحدات التنظيمية
  }

  // ════════════════════════════════════════════
  // Promotion Modal (Add/Edit)
  // ════════════════════════════════════════════

  openAddModal(): void {
    this.isEditMode = false;
    this.selectedPromotion = null;
    this.currentStep = 1;
    
    // إعادة تعيين النموذج
    this.promotionForm.reset({
      actionType: PromotionActionType.Promotion,
      newSalary: 0,
      applyImmediately: false,
      employeeId: null,
      newJobTitleId: null,
      newOrganizationUnitId: null,
      newBranchId: null,
      decisionNumber: '',
      decisionDate: '',
      effectiveDate: '',
      endDate: '',
      reason: '',
      notes: ''
    });
    
    // تفعيل حقل الموظف
    this.promotionForm.get('employeeId')?.enable();
    
    this.showPromotionModal = true;
  }

  openEditModal(promotion: PromotionListDto): void {
    this.isEditMode = true;
    this.loading = true;
    this.currentStep = 1;

    this.promotionService.getById(promotion.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.selectedPromotion = response.data;
            
            this.promotionForm.patchValue({
              decisionNumber: response.data.decisionNumber,
              employeeId: response.data.employeeId,
              actionType: response.data.actionType,
              decisionDate: this.formatDateForInput(response.data.decisionDate),
              effectiveDate: this.formatDateForInput(response.data.effectiveDate),
              endDate: response.data.endDate ? this.formatDateForInput(response.data.endDate) : '',
              newJobTitleId: response.data.newJobTitleId,
              newOrganizationUnitId: response.data.newOrganizationUnitId,
              newBranchId: response.data.newBranchId,
              newSalary: response.data.newSalary,
              reason: response.data.reason || '',
              notes: response.data.notes || ''
            });
            
            // تعطيل حقل الموظف في وضع التعديل
            this.promotionForm.get('employeeId')?.disable();
            
            this.showPromotionModal = true;
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading promotion:', error);
          this.loading = false;
          this.showToast('error', 'خطأ في تحميل بيانات الإجراء');
        }
      });
  }

  closePromotionModal(): void {
    this.showPromotionModal = false;
    this.selectedPromotion = null;
    this.isEditMode = false;
    this.currentStep = 1;
    this.promotionForm.reset();
    this.promotionForm.get('employeeId')?.enable();
  }

  savePromotion(): void {
    // التحقق من صحة النموذج
    if (this.promotionForm.invalid) {
      this.markFormGroupTouched();
      const errors = this.getFormValidationErrors();
      console.log('Validation Errors:', errors);
      this.showToast('warning', 'يرجى ملء جميع الحقول المطلوبة');
      return;
    }

    this.saving = true;
    const formValue = this.promotionForm.getRawValue();
    
    console.log('Form Value:', formValue);

    if (this.isEditMode && this.selectedPromotion) {
      this.updatePromotion(formValue);
    } else {
      this.createPromotion(formValue);
    }
  }

  private createPromotion(formValue: any): void {
    const createDto: CreatePromotionDto = {
      decisionNumber: formValue.decisionNumber?.trim(),
      employeeId: Number(formValue.employeeId),
      actionType: Number(formValue.actionType),
      decisionDate: formValue.decisionDate,
      effectiveDate: formValue.effectiveDate,
      newSalary: Number(formValue.newSalary) || 0,
      applyImmediately: Boolean(formValue.applyImmediately)
    };

    // إضافة الحقول الاختيارية
    if (formValue.endDate) {
      createDto.endDate = formValue.endDate;
    }
    if (formValue.newJobTitleId) {
      createDto.newJobTitleId = Number(formValue.newJobTitleId);
    }
    if (formValue.newOrganizationUnitId) {
      createDto.newOrganizationUnitId = Number(formValue.newOrganizationUnitId);
    }
    if (formValue.newBranchId) {
      createDto.newBranchId = Number(formValue.newBranchId);
    }
    if (formValue.reason?.trim()) {
      createDto.reason = formValue.reason.trim();
    }
    if (formValue.notes?.trim()) {
      createDto.notes = formValue.notes.trim();
    }

    console.log('Create DTO:', createDto);

    this.promotionService.create(createDto)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          console.log('Create Response:', response);
          if (response.success) {
            this.showToast('success', 'تم إنشاء الإجراء بنجاح');
            this.closePromotionModal();
            this.refreshData();
          } else {
            this.showToast('error', response.message || 'خطأ في إنشاء الإجراء');
          }
          this.saving = false;
        },
        error: (error) => {
          this.handleSaveError(error, 'خطأ في إنشاء الإجراء');
        }
      });
  }

  private updatePromotion(formValue: any): void {
    if (!this.selectedPromotion) return;

    const updateDto: UpdatePromotionDto = {
      decisionNumber: formValue.decisionNumber?.trim(),
      actionType: Number(formValue.actionType),
      decisionDate: formValue.decisionDate,
      effectiveDate: formValue.effectiveDate,
      endDate: formValue.endDate || null,
      newJobTitleId: formValue.newJobTitleId ? Number(formValue.newJobTitleId) : null,
      newOrganizationUnitId: formValue.newOrganizationUnitId ? Number(formValue.newOrganizationUnitId) : null,
      newBranchId: formValue.newBranchId ? Number(formValue.newBranchId) : null,
      newSalary: Number(formValue.newSalary) || 0,
      reason: formValue.reason?.trim() || '',
      notes: formValue.notes?.trim() || ''
    };

    console.log('Update DTO:', updateDto);

    this.promotionService.update(this.selectedPromotion.id, updateDto)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          console.log('Update Response:', response);
          if (response.success) {
            this.showToast('success', 'تم تعديل الإجراء بنجاح');
            this.closePromotionModal();
            this.refreshData();
          } else {
            this.showToast('error', response.message || 'خطأ في تعديل الإجراء');
          }
          this.saving = false;
        },
        error: (error) => {
          this.handleSaveError(error, 'خطأ في تعديل الإجراء');
        }
      });
  }

  private handleSaveError(error: any, defaultMessage: string): void {
    console.error('Save Error:', error);
    console.error('Error Body:', error.error);
    
    this.saving = false;
    
    let errorMessage = defaultMessage;
    
    if (error.error) {
      if (typeof error.error === 'string') {
        errorMessage = error.error;
      } else if (error.error.message) {
        errorMessage = error.error.message;
      } else if (error.error.errors) {
        // ASP.NET Validation Errors
        const validationErrors = error.error.errors;
        const errorMessages: string[] = [];
        
        for (const field in validationErrors) {
          if (validationErrors.hasOwnProperty(field)) {
            errorMessages.push(...validationErrors[field]);
          }
        }
        
        errorMessage = errorMessages.join(' | ') || defaultMessage;
      } else if (error.error.title) {
        errorMessage = error.error.title;
      }
    }
    
    this.showToast('error', errorMessage);
  }

  // ════════════════════════════════════════════
  // View Modal
  // ════════════════════════════════════════════

  viewPromotion(promotion: PromotionListDto): void {
    this.loading = true;
    
    this.promotionService.getById(promotion.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.selectedPromotion = response.data;
            this.showViewModal = true;
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading promotion:', error);
          this.loading = false;
          this.showToast('error', 'خطأ في تحميل بيانات الإجراء');
        }
      });
  }

  closeViewModal(): void {
    this.showViewModal = false;
    this.selectedPromotion = null;
  }

  // ════════════════════════════════════════════
  // Apply Modal
  // ════════════════════════════════════════════

  openApplyModal(promotion: PromotionListDto): void {
    this.promotionToApply = promotion.id;
    this.applyForm.reset();
    this.showApplyModal = true;
  }

  closeApplyModal(): void {
    this.showApplyModal = false;
    this.promotionToApply = null;
    this.applyForm.reset();
  }

  confirmApply(): void {
    if (!this.promotionToApply) return;

    this.saving = true;
    
    this.promotionService.apply(this.promotionToApply, this.applyForm.value)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.showToast('success', 'تم تطبيق الإجراء على بيانات الموظف بنجاح');
            this.closeApplyModal();
            this.refreshData();
          } else {
            this.showToast('error', response.message || 'خطأ في تطبيق الإجراء');
          }
          this.saving = false;
        },
        error: (error) => {
          console.error('Error applying promotion:', error);
          this.saving = false;
          this.showToast('error', error.error?.message || 'خطأ في تطبيق الإجراء');
        }
      });
  }

  // ════════════════════════════════════════════
  // Cancel Modal
  // ════════════════════════════════════════════

  openCancelModal(promotion: PromotionListDto): void {
    this.promotionToCancel = promotion.id;
    this.cancelForm.reset();
    this.showCancelModal = true;
  }

  closeCancelModal(): void {
    this.showCancelModal = false;
    this.promotionToCancel = null;
    this.cancelForm.reset();
  }

  confirmCancel(): void {
    if (!this.promotionToCancel || this.cancelForm.invalid) {
      this.cancelForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    
    this.promotionService.cancel(this.promotionToCancel, this.cancelForm.value)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.showToast('success', 'تم إلغاء الإجراء بنجاح');
            this.closeCancelModal();
            this.refreshData();
          } else {
            this.showToast('error', response.message || 'خطأ في إلغاء الإجراء');
          }
          this.saving = false;
        },
        error: (error) => {
          console.error('Error cancelling promotion:', error);
          this.saving = false;
          this.showToast('error', error.error?.message || 'خطأ في إلغاء الإجراء');
        }
      });
  }

  // ════════════════════════════════════════════
  // Delete Modal
  // ════════════════════════════════════════════

  confirmDelete(promotion: PromotionListDto): void {
    this.promotionToDelete = promotion.id;
    this.showDeleteModal = true;
  }

  closeDeleteModal(): void {
    this.showDeleteModal = false;
    this.promotionToDelete = null;
  }

  deletePromotion(): void {
    if (!this.promotionToDelete) return;

    this.saving = true;
    
    this.promotionService.delete(this.promotionToDelete)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.showToast('success', 'تم حذف الإجراء بنجاح');
            this.closeDeleteModal();
            this.refreshData();
          } else {
            this.showToast('error', response.message || 'خطأ في حذف الإجراء');
          }
          this.saving = false;
        },
        error: (error) => {
          console.error('Error deleting promotion:', error);
          this.saving = false;
          this.showToast('error', error.error?.message || 'خطأ في حذف الإجراء');
        }
      });
  }

  // ════════════════════════════════════════════
  // History Modal
  // ════════════════════════════════════════════

  viewEmployeeHistory(employeeId: number): void {
    this.loading = true;
    
    this.promotionService.getEmployeeHistory(employeeId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.employeeHistory = response.data;
            this.showHistoryModal = true;
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading history:', error);
          this.loading = false;
          this.showToast('error', 'خطأ في تحميل السجل');
        }
      });
  }

  closeHistoryModal(): void {
    this.showHistoryModal = false;
    this.employeeHistory = null;
  }

  // ════════════════════════════════════════════
  // Filter & Search
  // ════════════════════════════════════════════

  search(): void {
    this.filter.page = 1;
    this.loadPromotions();
  }

  applyFilters(): void {
    this.filter.page = 1;
    this.calculateActiveFilters();
    this.loadPromotions();
  }

  resetFilters(): void {
    this.filter = {
      page: 1,
      pageSize: 10,
      searchTerm: ''
    };
    this.activeFiltersCount = 0;
    this.showFilters = false;
    this.loadPromotions();
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  private calculateActiveFilters(): void {
    let count = 0;
    if (this.filter.actionType !== undefined && this.filter.actionType !== null) count++;
    if (this.filter.status !== undefined && this.filter.status !== null) count++;
    if (this.filter.isApplied !== undefined && this.filter.isApplied !== null) count++;
    if (this.filter.decisionDateFrom) count++;
    if (this.filter.decisionDateTo) count++;
    if (this.filter.effectiveDateFrom) count++;
    if (this.filter.effectiveDateTo) count++;
    this.activeFiltersCount = count;
  }

  // ════════════════════════════════════════════
  // Pagination
  // ════════════════════════════════════════════

  calculatePages(): void {
    this.pages = [];
    const startPage = Math.max(1, this.filter.page - 2);
    const endPage = Math.min(this.totalPages, startPage + 4);
    
    for (let i = startPage; i <= endPage; i++) {
      this.pages.push(i);
    }
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages && page !== this.filter.page) {
      this.filter.page = page;
      this.loadPromotions();
    }
  }

  // ════════════════════════════════════════════
  // Tab Management
  // ════════════════════════════════════════════

  setActiveTab(tab: 'all' | 'pending' | 'expiring' | 'statistics'): void {
    this.activeTab = tab;
  }

  // ════════════════════════════════════════════
  // Process Expired
  // ════════════════════════════════════════════

  processExpired(): void {
    this.processing = true;
    
    this.promotionService.processExpired()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data !== null) {
            this.showToast('success', `تم تحديث ${response.data} إجراء منتهي`);
            this.refreshData();
          }
          this.processing = false;
        },
        error: (error) => {
          console.error('Error processing expired:', error);
          this.showToast('error', 'خطأ في معالجة الإجراءات المنتهية');
          this.processing = false;
        }
      });
  }

  // ════════════════════════════════════════════
  // Helper Methods
  // ════════════════════════════════════════════

  private refreshData(): void {
    this.loadPromotions();
    this.loadStatistics();
    this.loadPendingPromotions();
    this.loadExpiringPromotions();
  }

  private onActionTypeChange(type: PromotionActionType): void {
    const endDateControl = this.promotionForm.get('endDate');
    
    if (type === PromotionActionType.TemporaryAssignment) {
      endDateControl?.setValidators(Validators.required);
    } else {
      endDateControl?.clearValidators();
    }
    endDateControl?.updateValueAndValidity();
  }

  formatDateForInput(date: Date | string): string {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  formatDate(date: string | Date | undefined | null): string {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  formatCurrency(amount: number | undefined | null): string {
    if (amount === undefined || amount === null) return '-';
    return new Intl.NumberFormat('ar-SA', {
      style: 'currency',
      currency: 'SAR'
    }).format(amount);
  }

  calculateDaysRemaining(endDate: Date | string | undefined): number {
    return calculateDaysRemaining(endDate);
  }

  markFormGroupTouched(): void {
    Object.keys(this.promotionForm.controls).forEach(key => {
      const control = this.promotionForm.get(key);
      control?.markAsTouched();
      control?.markAsDirty();
    });
  }

  getFormValidationErrors(): { [key: string]: any } {
    const errors: { [key: string]: any } = {};
    
    Object.keys(this.promotionForm.controls).forEach(key => {
      const control = this.promotionForm.get(key);
      if (control && control.errors) {
        errors[key] = control.errors;
      }
    });
    
    return errors;
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = 'assets/images/default-avatar.png';
  }

  // ════════════════════════════════════════════
  // Action Type Helpers
  // ════════════════════════════════════════════

  getActionTypeClass(type: PromotionActionType): string {
    const option = this.actionTypeOptions.find(o => o.value === type);
    return option?.color || 'secondary';
  }

  getActionTypeIcon(type: PromotionActionType): string {
    const option = this.actionTypeOptions.find(o => o.value === type);
    return option?.icon || 'fa-file-alt';
  }

  getStatusClass(status: PromotionStatus): string {
    const option = this.statusOptions.find(o => o.value === status);
    return option?.color || 'secondary';
  }

  selectActionType(type: PromotionActionType): void {
    this.promotionForm.get('actionType')?.setValue(type);
  }

  // ════════════════════════════════════════════
  // Step Wizard (for multi-step form)
  // ════════════════════════════════════════════

  nextStep(): void {
    if (this.isStepValid(this.currentStep)) {
      this.currentStep++;
    } else {
      this.markCurrentStepTouched();
    }
  }

  prevStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  isStepValid(step: number): boolean {
    switch (step) {
      case 1:
        return !!(
          this.promotionForm.get('decisionNumber')?.valid &&
          this.promotionForm.get('employeeId')?.valid
        );
      case 2:
        return !!(
          this.promotionForm.get('actionType')?.valid &&
          this.promotionForm.get('decisionDate')?.valid &&
          this.promotionForm.get('effectiveDate')?.valid &&
          this.promotionForm.get('newSalary')?.valid
        );
      default:
        return true;
    }
  }

  private markCurrentStepTouched(): void {
    const step1Fields = ['decisionNumber', 'employeeId'];
    const step2Fields = ['actionType', 'decisionDate', 'effectiveDate', 'newSalary'];
    
    const fields = this.currentStep === 1 ? step1Fields : step2Fields;
    
    fields.forEach(field => {
      this.promotionForm.get(field)?.markAsTouched();
    });
  }

  // ════════════════════════════════════════════
  // Toast Notifications
  // ════════════════════════════════════════════

  showToast(type: 'success' | 'error' | 'warning' | 'info', message: string): void {
    const toast = {
      id: Date.now(),
      type,
      message
    };
    this.toasts.push(toast);

    // إزالة تلقائية بعد 5 ثوانٍ
    setTimeout(() => {
      this.removeToast(toast);
    }, 5000);
  }

  removeToast(toast: any): void {
    const index = this.toasts.findIndex(t => t.id === toast.id);
    if (index > -1) {
      this.toasts.splice(index, 1);
    }
  }

  getToastIcon(type: string): string {
    switch (type) {
      case 'success': return 'fas fa-check-circle';
      case 'error': return 'fas fa-times-circle';
      case 'warning': return 'fas fa-exclamation-triangle';
      case 'info': return 'fas fa-info-circle';
      default: return 'fas fa-bell';
    }
  }

  // ════════════════════════════════════════════
  // Additional Methods
  // ════════════════════════════════════════════

  sort(column: string): void {
    console.log('Sorting by:', column);
    // TODO: Implement sorting
  }

  applyAllPending(): void {
    if (this.pendingPromotions.length === 0) {
      this.showToast('info', 'لا توجد إجراءات معلقة للتطبيق');
      return;
    }
    this.showToast('info', 'هذه الميزة قيد التطوير');
  }

  extendPromotion(promotion: PromotionListDto): void {
    this.showToast('info', 'هذه الميزة قيد التطوير');
  }

  closeModal(event: Event): void {
    // Generic close handler
  }
}