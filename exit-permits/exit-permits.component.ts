// src/app/features/exit-permits/exit-permits.component.ts

import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { EmployeeLookupDto } from '../../models/employees.model'; // ← من employees.model وليس employee.model
import { ExitPermitListDto, ExitPermitDto, ExitPermitStatisticsDto, ExitPermitFilterDto, ExitPermitType, ExitPermitStatus, ExitPermitTypeLabels, ExitPermitStatusLabels, UpdateExitPermitDto, CreateExitPermitDto, CloseExitPermitDto, ExitPermitStatusColors } from '../../models/exit-permit.model';
import { ExitPermitService } from '../../services/exit-permit.service/exit-permit.service.service';


@Component({
  selector: 'app-exit-permits',
  templateUrl: './exit-permits.component.html',
  styleUrls: ['./exit-permits.component.scss'],
  standalone:false,
})
export class ExitPermitsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // ════════════════════════════════════════════
  // Data
  // ════════════════════════════════════════════
  permits: ExitPermitListDto[] = [];
  selectedPermit: ExitPermitDto | null = null;
  employees: EmployeeLookupDto[] = [];  // ← تم الإصلاح: النوع الصحيح
  statistics: ExitPermitStatisticsDto | null = null;

  // ════════════════════════════════════════════
  // Pagination
  // ════════════════════════════════════════════
  currentPage = 1;
  pageSize = 10;
  totalCount = 0;
  totalPages = 0;

  // ════════════════════════════════════════════
  // Filter
  // ════════════════════════════════════════════
  filter: ExitPermitFilterDto = {
    page: 1,
    pageSize: 10
  };
  searchTerm = '';

  // ════════════════════════════════════════════
  // UI States
  // ════════════════════════════════════════════
  isLoading = false;
  isSubmitting = false;
  showModal = false;
  showDetailsModal = false;
  showApprovalModal = false;
  showCloseModal = false;
  showDeleteConfirm = false;
  isEditMode = false;
  activeTab: 'all' | 'pending' | 'open' | 'today' = 'all';

  // ════════════════════════════════════════════
  // Forms
  // ════════════════════════════════════════════
  permitForm!: FormGroup;
  approvalForm!: FormGroup;
  closeForm!: FormGroup;

  // ════════════════════════════════════════════
  // Enums & Labels
  // ════════════════════════════════════════════
  ExitPermitType = ExitPermitType;
  ExitPermitStatus = ExitPermitStatus;
  permitTypes = Object.keys(ExitPermitType)
    .filter(key => !isNaN(Number(key)))
    .map(key => ({
      value: Number(key),
      label: ExitPermitTypeLabels[Number(key) as ExitPermitType]
    }));

  statuses = Object.keys(ExitPermitStatus)
    .filter(key => !isNaN(Number(key)))
    .map(key => ({
      value: Number(key),
      label: ExitPermitStatusLabels[Number(key) as ExitPermitStatus]
    }));

  // ════════════════════════════════════════════
  // Approval
  // ════════════════════════════════════════════
  approvalAction: 'approve' | 'reject' = 'approve';
  permitToDelete: number | null = null;

  constructor(
    private exitPermitService: ExitPermitService,
    private fb: FormBuilder
  ) {
    this.initForms();
  }

  ngOnInit(): void {
    this.loadPermits();
    this.loadEmployees();
    this.loadStatistics();
    this.setupSearch();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ════════════════════════════════════════════
  // Initialization
  // ════════════════════════════════════════════

  private initForms(): void {
    // نموذج الإذن
    this.permitForm = this.fb.group({
      employeeId: [null, Validators.required],
      date: [this.getTodayDate(), Validators.required],
      exitTime: ['', Validators.required],
      expectedReturnTime: [''],
      permitType: [ExitPermitType.Personal, Validators.required],
      reason: ['', [Validators.required, Validators.minLength(5)]],
      attachmentPath: [''],
      notes: ['']
    });

    // نموذج الموافقة/الرفض
    this.approvalForm = this.fb.group({
      notes: [''],
      rejectionReason: ['']
    });

    // نموذج الإغلاق
    this.closeForm = this.fb.group({
      actualReturnTime: ['', Validators.required],
      notes: ['']
    });
  }

  private setupSearch(): void {
    // يمكن استخدام Subject للبحث مع debounce
  }

  // ════════════════════════════════════════════
  // Data Loading
  // ════════════════════════════════════════════

  loadPermits(): void {
    this.isLoading = true;
    this.filter.page = this.currentPage;
    this.filter.pageSize = this.pageSize;

    this.exitPermitService.getAll(this.filter)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.permits = response.data.items;
            this.totalCount = response.data.totalCount;
            this.totalPages = Math.ceil(this.totalCount / this.pageSize);
          }
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading permits:', error);
          this.isLoading = false;
          this.showToast('error', 'خطأ في تحميل البيانات');
        }
      });
  }

  loadPendingPermits(): void {
    this.isLoading = true;
    this.exitPermitService.getPending()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.permits = response.data;
            this.totalCount = response.data.length;
          }
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading pending permits:', error);
          this.isLoading = false;
          this.showToast('error', 'خطأ في تحميل البيانات');
        }
      });
  }

  loadOpenPermits(): void {
    this.isLoading = true;
    this.exitPermitService.getOpen()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.permits = response.data;
            this.totalCount = response.data.length;
          }
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading open permits:', error);
          this.isLoading = false;
          this.showToast('error', 'خطأ في تحميل البيانات');
        }
      });
  }

  loadTodayPermits(): void {
    this.isLoading = true;
    this.exitPermitService.getToday()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.permits = response.data;
            this.totalCount = response.data.length;
          }
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading today permits:', error);
          this.isLoading = false;
          this.showToast('error', 'خطأ في تحميل البيانات');
        }
      });
  }

  /**
   * تحميل قائمة الموظفين للـ Dropdown
   */
  loadEmployees(): void {
    this.exitPermitService.getEmployeesLookup(true)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.employees = response.data;
            console.log(`✅ تم تحميل ${this.employees.length} موظف`);
          } else {
            console.warn('⚠️ لم يتم إرجاع بيانات الموظفين');
            this.employees = [];
          }
        },
        error: (error) => {
          console.error('❌ Error loading employees:', error);
          this.employees = [];
          this.showToast('error', 'خطأ في تحميل قائمة الموظفين');
        }
      });
  }

  loadStatistics(): void {
    this.exitPermitService.getStatistics()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.statistics = response.data;
          }
        },
        error: (error) => {
          console.error('Error loading statistics:', error);
        }
      });
  }

  loadPermitDetails(id: number): void {
    this.isLoading = true;
    this.exitPermitService.getById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.selectedPermit = response.data;
            this.showDetailsModal = true;
          }
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading permit details:', error);
          this.isLoading = false;
          this.showToast('error', 'خطأ في تحميل التفاصيل');
        }
      });
  }

  // ════════════════════════════════════════════
  // Tab Navigation
  // ════════════════════════════════════════════

  switchTab(tab: 'all' | 'pending' | 'open' | 'today'): void {
    this.activeTab = tab;
    this.currentPage = 1;

    switch (tab) {
      case 'all':
        this.loadPermits();
        break;
      case 'pending':
        this.loadPendingPermits();
        break;
      case 'open':
        this.loadOpenPermits();
        break;
      case 'today':
        this.loadTodayPermits();
        break;
    }
  }

  // ════════════════════════════════════════════
  // CRUD Operations
  // ════════════════════════════════════════════

  openCreateModal(): void {
    this.isEditMode = false;
    this.permitForm.reset({
      date: this.getTodayDate(),
      permitType: ExitPermitType.Personal
    });
    this.showModal = true;
  }

  openEditModal(permit: ExitPermitListDto): void {
    this.isEditMode = true;
    this.selectedPermit = permit as ExitPermitDto;

    this.permitForm.patchValue({
      employeeId: permit.employeeId,
      date: this.formatDateForInput(permit.date),
      exitTime: permit.exitTime,
      expectedReturnTime: permit.expectedReturnTime || '',
      permitType: permit.permitType,
      reason: '',
      notes: ''
    });

    // Load full details
    this.exitPermitService.getById(permit.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.selectedPermit = response.data;
            this.permitForm.patchValue({
              reason: response.data.reason,
              notes: response.data.notes || ''
            });
          }
        },
        error: (error) => {
          console.error('Error loading full permit details:', error);
          this.showToast('error', 'خطأ في تحميل تفاصيل الإذن');
        }
      });

    this.showModal = true;
  }

  submitForm(): void {
    if (this.permitForm.invalid) {
      this.markFormGroupTouched(this.permitForm);
      return;
    }

    this.isSubmitting = true;
    const formValue = this.permitForm.value;

    if (this.isEditMode && this.selectedPermit) {
      const updateDto: UpdateExitPermitDto = {
        date: formValue.date,
        exitTime: formValue.exitTime,
        expectedReturnTime: formValue.expectedReturnTime || undefined,
        permitType: formValue.permitType,
        reason: formValue.reason,
        attachmentPath: formValue.attachmentPath || undefined,
        notes: formValue.notes || undefined
      };

      this.exitPermitService.update(this.selectedPermit.id, updateDto)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.showToast('success', 'تم تعديل الإذن بنجاح');
              this.closeModal();
              this.refreshData();
            } else {
              this.showToast('error', response.message);
            }
            this.isSubmitting = false;
          },
          error: (error) => {
            this.showToast('error', error.error?.message || 'حدث خطأ أثناء التعديل');
            this.isSubmitting = false;
          }
        });
    } else {
      const createDto: CreateExitPermitDto = {
        employeeId: formValue.employeeId,
        date: formValue.date,
        exitTime: formValue.exitTime,
        expectedReturnTime: formValue.expectedReturnTime || undefined,
        permitType: formValue.permitType,
        reason: formValue.reason,
        attachmentPath: formValue.attachmentPath || undefined,
        notes: formValue.notes || undefined
      };

      this.exitPermitService.create(createDto)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.showToast('success', 'تم إنشاء الإذن بنجاح');
              this.closeModal();
              this.refreshData();
            } else {
              this.showToast('error', response.message);
            }
            this.isSubmitting = false;
          },
          error: (error) => {
            this.showToast('error', error.error?.message || 'حدث خطأ أثناء الإنشاء');
            this.isSubmitting = false;
          }
        });
    }
  }

  confirmDelete(id: number): void {
    this.permitToDelete = id;
    this.showDeleteConfirm = true;
  }

  deletePermit(): void {
    if (!this.permitToDelete) return;

    this.isSubmitting = true;
    this.exitPermitService.delete(this.permitToDelete)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.showToast('success', 'تم حذف الإذن بنجاح');
            this.refreshData();
          } else {
            this.showToast('error', response.message);
          }
          this.isSubmitting = false;
          this.showDeleteConfirm = false;
          this.permitToDelete = null;
        },
        error: (error) => {
          this.showToast('error', error.error?.message || 'حدث خطأ أثناء الحذف');
          this.isSubmitting = false;
        }
      });
  }

  // ════════════════════════════════════════════
  // Approval Operations
  // ════════════════════════════════════════════

  openApprovalModal(permit: ExitPermitListDto, action: 'approve' | 'reject'): void {
    this.selectedPermit = permit as ExitPermitDto;
    this.approvalAction = action;
    this.approvalForm.reset();
    this.showApprovalModal = true;
  }

  submitApproval(): void {
    if (!this.selectedPermit) return;

    if (this.approvalAction === 'reject' && !this.approvalForm.value.rejectionReason?.trim()) {
      this.showToast('error', 'يجب تحديد سبب الرفض');
      return;
    }

    this.isSubmitting = true;

    if (this.approvalAction === 'approve') {
      this.exitPermitService.approve(this.selectedPermit.id, {
        notes: this.approvalForm.value.notes
      })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.showToast('success', 'تمت الموافقة على الإذن');
              this.closeApprovalModal();
              this.refreshData();
            } else {
              this.showToast('error', response.message);
            }
            this.isSubmitting = false;
          },
          error: (error) => {
            this.showToast('error', error.error?.message || 'حدث خطأ');
            this.isSubmitting = false;
          }
        });
    } else {
      this.exitPermitService.reject(this.selectedPermit.id, {
        rejectionReason: this.approvalForm.value.rejectionReason
      })
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.showToast('success', 'تم رفض الإذن');
              this.closeApprovalModal();
              this.refreshData();
            } else {
              this.showToast('error', response.message);
            }
            this.isSubmitting = false;
          },
          error: (error) => {
            this.showToast('error', error.error?.message || 'حدث خطأ');
            this.isSubmitting = false;
          }
        });
    }
  }

  // ════════════════════════════════════════════
  // Close Permit (Return)
  // ════════════════════════════════════════════

  openCloseModal(permit: ExitPermitListDto): void {
    this.selectedPermit = permit as ExitPermitDto;
    this.closeForm.reset({
      actualReturnTime: this.getCurrentTime()
    });
    this.showCloseModal = true;
  }

  submitClose(): void {
    if (this.closeForm.invalid || !this.selectedPermit) {
      this.markFormGroupTouched(this.closeForm);
      return;
    }

    this.isSubmitting = true;
    const dto: CloseExitPermitDto = {
      actualReturnTime: this.closeForm.value.actualReturnTime,
      notes: this.closeForm.value.notes
    };

    this.exitPermitService.close(this.selectedPermit.id, dto)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.showToast('success', response.message || 'تم إغلاق الإذن بنجاح');
            this.closeCloseModal();
            this.refreshData();
          } else {
            this.showToast('error', response.message);
          }
          this.isSubmitting = false;
        },
        error: (error) => {
          this.showToast('error', error.error?.message || 'حدث خطأ');
          this.isSubmitting = false;
        }
      });
  }

  // ════════════════════════════════════════════
  // Filter & Search
  // ════════════════════════════════════════════

  onSearch(): void {
    this.filter.searchTerm = this.searchTerm;
    this.currentPage = 1;
    this.loadPermits();
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadPermits();
  }

  clearFilters(): void {
    this.filter = {
      page: 1,
      pageSize: 10
    };
    this.searchTerm = '';
    this.loadPermits();
  }

  // ════════════════════════════════════════════
  // Pagination
  // ════════════════════════════════════════════

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadPermits();
  }

  // ════════════════════════════════════════════
  // Modal Control
  // ════════════════════════════════════════════

  closeModal(): void {
    this.showModal = false;
    this.selectedPermit = null;
    this.isEditMode = false;
    this.permitForm.reset();
  }

  closeDetailsModal(): void {
    this.showDetailsModal = false;
    this.selectedPermit = null;
  }

  closeApprovalModal(): void {
    this.showApprovalModal = false;
    this.approvalForm.reset();
  }

  closeCloseModal(): void {
    this.showCloseModal = false;
    this.closeForm.reset();
  }

  closeDeleteConfirm(): void {
    this.showDeleteConfirm = false;
    this.permitToDelete = null;
  }

  // ════════════════════════════════════════════
  // Helper Methods
  // ════════════════════════════════════════════

  refreshData(): void {
    this.switchTab(this.activeTab);
    this.loadStatistics();
  }

  getStatusClass(status: ExitPermitStatus): string {
    return ExitPermitStatusColors[status] || 'secondary';
  }

  getStatusLabel(status: ExitPermitStatus): string {
    return ExitPermitStatusLabels[status] || 'غير معروف';
  }

  getTypeLabel(type: ExitPermitType): string {
    return ExitPermitTypeLabels[type] || 'غير معروف';
  }

  canEdit(permit: ExitPermitListDto): boolean {
    return permit.status === ExitPermitStatus.Pending;
  }

  canDelete(permit: ExitPermitListDto): boolean {
    return permit.status === ExitPermitStatus.Pending;
  }

  canApprove(permit: ExitPermitListDto): boolean {
    return permit.status === ExitPermitStatus.Pending;
  }

  canClose(permit: ExitPermitListDto): boolean {
    return permit.status === ExitPermitStatus.Open || permit.status === ExitPermitStatus.Approved;
  }

  private getTodayDate(): string {
    return new Date().toISOString().split('T')[0];
  }

  private getCurrentTime(): string {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  private formatDateForInput(date: Date | string): string {
    if (!date) return '';
    if (typeof date === 'string') {
      return date.split('T')[0];
    }
    return date.toISOString().split('T')[0];
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();
      if ((control as FormGroup).controls) {
        this.markFormGroupTouched(control as FormGroup);
      }
    });
  }

  // Toast notification (يمكن استبداله بـ service)
  toastMessage = '';
  toastType: 'success' | 'error' | 'warning' | 'info' = 'info';
  showToastFlag = false;

  private showToast(type: 'success' | 'error' | 'warning' | 'info', message: string): void {
    this.toastType = type;
    this.toastMessage = message;
    this.showToastFlag = true;
    setTimeout(() => {
      this.showToastFlag = false;
    }, 3000);
  }

  // Track by function
  trackById(index: number, item: ExitPermitListDto): number {
    return item.id;
  }
}