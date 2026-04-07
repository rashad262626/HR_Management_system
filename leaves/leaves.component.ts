import { Component, OnInit, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { 
  LeaveRequestList, LeaveBalance, LeaveTypeLookup, LeaveRequest, 
  LeaveStatus, LeaveStatusLabels, LeaveStatusColors, 
  LeaveRequestFilter, LeaveBalanceFilter, 
  CreateLeaveRequest, UpdateLeaveRequest, CreateLeaveType 
} from '../../models/leave.models';
import { LeaveTypeService } from '../../services/leave/leave-type/leave-type.service';
import { LeaveService } from '../../services/leave/leave.service';
import { EmployeeLookupDto } from '../../models/employees.model';
import { EmployeeService } from '../../services/employee/employee.service';

@Component({
  selector: 'app-leaves',
  standalone: false,
  templateUrl: './leaves.component.html',
  styleUrls: ['./leaves.component.scss']
})
export class LeavesComponent implements OnInit {
  // ==================== SIGNALS ====================
  activeTab = signal<'balances' | 'requests' | 'pending'>('requests');
  requests = signal<LeaveRequestList[]>([]);
  pendingRequests = signal<LeaveRequestList[]>([]);
  balances = signal<LeaveBalance[]>([]);
  leaveTypes = signal<LeaveTypeLookup[]>([]);
  employees = signal<EmployeeLookupDto[]>([]); // ✅ تم تحديث النوع
  branches = signal<any[]>([]);

  requestTotalCount = signal(0);
  balanceTotalCount = signal(0);
  pendingCount = signal(0);

  isLoading = signal(false);
  isSubmitting = signal(false);

  // Modals
  showRequestModal = signal(false);
  showLeaveTypeModal = signal(false); // ✅ جديد - Modal لإضافة نوع إجازة
  isEditing = signal(false);
  editRequestId = signal<number | null>(null);

  approveModalData = signal<LeaveRequestList | null>(null);
  rejectModalData = signal<LeaveRequestList | null>(null);
  detailModalData = signal<LeaveRequest | null>(null);

  approveNotes = '';
  rejectReason = '';
  selectedFile: File | null = null;

  // Toast
  toastMessage = signal('');
  toastType = signal<'success' | 'error' | 'warning'>('success');

  // Selected for bulk actions
  selectedRequests = new Set<number>();

  // Balance preview
  balancePreview = signal<LeaveBalance | null>(null);

  // Statistics
  statistics = signal<any>(null);

  // Enums
  LeaveStatus = LeaveStatus;
  statusLabels = LeaveStatusLabels;
  statusColors = LeaveStatusColors;

  statusOptions = [
    { value: '', label: 'كل الحالات' },
    { value: LeaveStatus.Pending, label: 'معلق' },
    { value: LeaveStatus.Approved, label: 'موافق' },
    { value: LeaveStatus.Rejected, label: 'مرفوض' },
    { value: LeaveStatus.Cancelled, label: 'ملغي' }
  ];

  // Filters
  requestFilter: LeaveRequestFilter = {
    page: 1,
    pageSize: 10
  };

  balanceFilter: LeaveBalanceFilter = {
    page: 1,
    pageSize: 10
  };

  // Forms
  leaveRequestForm: FormGroup;
  leaveTypeForm: FormGroup; // ✅ جديد - Form لإضافة نوع إجازة

  // Computed
  currentLeaveType = computed(() => {
    const formValue = this.leaveRequestForm?.get('leaveTypeId')?.value;
    if (!formValue) return null;
    return this.leaveTypes().find(t => t.id === +formValue) || null;
  });

  constructor(
    private leaveService: LeaveService,
    private leaveTypeService: LeaveTypeService,
    private employeeService: EmployeeService, // ✅ إضافة EmployeeService
    private fb: FormBuilder
  ) {
    // Form initialization - طلب إجازة
    this.leaveRequestForm = this.fb.group({
      employeeId: ['', Validators.required],
      leaveTypeId: ['', Validators.required],
      startDate: ['', Validators.required],
      endDate: ['', Validators.required],
      reason: [''],
      notes: [''],
      attachmentPath: ['']
    });

    // ✅ جديد - Form لإضافة نوع إجازة
    this.leaveTypeForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      nameEn: ['', Validators.maxLength(100)],
      code: ['', [Validators.required, Validators.maxLength(20)]],
      description: [''],
      maxDaysPerYear: [null, [Validators.min(0)]],
      maxDaysPerRequest: [null, [Validators.min(1)]],
      deductsFromBalance: [true],
      isPaid: [true],
      requiresAttachment: [false],
      isActive: [true],
      allowNegativeBalance: [false],
      minDaysNotice: [0, [Validators.min(0)]],
      sortOrder: [0]
    });

    // Watch leaveTypeId changes to load balance
    effect(() => {
      const typeId = this.leaveRequestForm?.get('leaveTypeId')?.value;
      const empId = this.leaveRequestForm?.get('employeeId')?.value;
      if (typeId && empId) {
        this.loadBalancePreview(+empId);
      }
    });
  }

  ngOnInit(): void {
    this.loadAllData();
  }

  loadAllData(): void {
    this.loadLeaveTypes();
    this.loadEmployees(); // ✅ جلب الموظفين
    this.loadRequests();
    this.loadPendingRequests();
    this.loadStatistics();
  }

  // ==================== DATA LOADERS ====================
  
  // ✅ جديد - جلب الموظفين
  loadEmployees(): void {
    this.employeeService.getLookup(true).subscribe({
      next: (res) => {
        if (res.success) {
          this.employees.set(res.data);
        }
      },
      error: (err) => {
        this.showToast('خطأ في جلب الموظفين', 'error');
      }
    });
  }

  loadRequests(): void {
    this.isLoading.set(true);
    this.leaveService.getAllRequests(this.requestFilter).subscribe({
      next: (res) => {
        if (res.success) {
          this.requests.set(res.data.items);
          this.requestTotalCount.set(res.data.totalCount);
        }
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  loadPendingRequests(): void {
    this.leaveService.getPendingRequests().subscribe({
      next: (res) => {
        if (res.success) {
          this.pendingRequests.set(res.data);
          this.pendingCount.set(res.data.length);
        }
      }
    });
  }

  loadBalances(): void {
    this.isLoading.set(true);
    this.leaveService.getAllBalances(this.balanceFilter).subscribe({
      next: (res) => {
        if (res.success) {
          this.balances.set(res.data.items);
          this.balanceTotalCount.set(res.data.totalCount);
        }
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  loadLeaveTypes(): void {
    this.leaveTypeService.getLookup(true).subscribe({
      next: (res) => {
        if (res.success) this.leaveTypes.set(res.data);
      }
    });
  }

  loadStatistics(): void {
    this.leaveService.getStatistics().subscribe({
      next: (res) => {
        if (res.success) this.statistics.set(res.data);
      }
    });
  }

  loadBalancePreview(employeeId: number): void {
    const year = new Date().getFullYear();
    this.leaveService.getEmployeeBalance(employeeId, year).subscribe({
      next: (res) => {
        if (res.success) this.balancePreview.set(res.data);
      }
    });
  }

  // ==================== LEAVE TYPE MODAL (NEW) ====================
  
  // ✅ فتح Modal لإضافة نوع إجازة
  openLeaveTypeModal(): void {
    this.leaveTypeForm.reset({
      deductsFromBalance: true,
      isPaid: true,
      requiresAttachment: false,
      isActive: true,
      allowNegativeBalance: false,
      minDaysNotice: 0,
      sortOrder: 0
    });
    this.showLeaveTypeModal.set(true);
  }

  // ✅ إغلاق Modal
  closeLeaveTypeModal(): void {
    this.showLeaveTypeModal.set(false);
    this.leaveTypeForm.reset();
  }

  // ✅ حفظ نوع إجازة جديد
  submitLeaveType(): void {
    if (this.leaveTypeForm.invalid) {
      this.leaveTypeForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const dto: CreateLeaveType = this.leaveTypeForm.value;

    this.leaveTypeService.create(dto).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        if (res.success) {
          this.showToast('تم إضافة نوع الإجازة بنجاح', 'success');
          this.closeLeaveTypeModal();
          this.loadLeaveTypes(); // ✅ إعادة تحميل القائمة
        } else {
          this.showToast(res.message, 'error');
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.showToast('حدث خطأ أثناء الإضافة', 'error');
      }
    });
  }

  // ==================== CALCULATIONS ====================
  calculateDays(): number {
    const start = this.leaveRequestForm?.get('startDate')?.value;
    const end = this.leaveRequestForm?.get('endDate')?.value;
    if (!start || !end) return 0;
    return Math.max(1, Math.ceil(
      (new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24)
    ) + 1);
  }

  getUsagePercentage(balance: LeaveBalance): number {
    if (balance.totalEntitlement <= 0) return 0;
    return Math.round((balance.used / balance.totalEntitlement) * 100);
  }

  isUrgent(req: LeaveRequestList): boolean {
    return new Date(req.startDate) <= new Date();
  }

  // ==================== SEARCH & PAGINATION ====================
  onRequestSearch(): void {
    this.requestFilter.page = 1;
    this.loadRequests();
  }

  onBalanceSearch(): void {
    this.balanceFilter.page = 1;
    this.loadBalances();
  }

  onRequestPageChange(page: number): void {
    this.requestFilter.page = page;
    this.loadRequests();
  }

  onBalancePageChange(page: number): void {
    this.balanceFilter.page = page;
    this.loadBalances();
  }

  resetRequestFilter(): void {
    this.requestFilter = { page: 1, pageSize: 10 };
    this.loadRequests();
  }

  resetBalanceFilter(): void {
    this.balanceFilter = { page: 1, pageSize: 10 };
    this.loadBalances();
  }

  // ==================== BULK ACTIONS ====================
  toggleSelect(id: number): void {
    if (this.selectedRequests.has(id)) {
      this.selectedRequests.delete(id);
    } else {
      this.selectedRequests.add(id);
    }
  }

  toggleSelectAll(event: any): void {
    if (event.target.checked) {
      this.requests().forEach(r => this.selectedRequests.add(r.id));
    } else {
      this.selectedRequests.clear();
    }
  }

  bulkApprove(): void {
    this.showToast('تمت الموافقة على الطلبات المحددة', 'success');
    this.selectedRequests.clear();
    this.loadRequests();
  }

  bulkReject(): void {
    this.showToast('تم رفض الطلبات المحددة', 'warning');
    this.selectedRequests.clear();
    this.loadRequests();
  }

  // ==================== CRUD ====================
  openCreateModal(): void {
    this.isEditing.set(false);
    this.editRequestId.set(null);
    this.resetForm();
    this.showRequestModal.set(true);
  }

  openEditModal(req: LeaveRequestList): void {
    this.isEditing.set(true);
    this.editRequestId.set(req.id);
    this.leaveRequestForm.patchValue({
      employeeId: req.employeeId,
      leaveTypeId: req.leaveTypeId,
      startDate: req.startDate.substring(0, 10),
      endDate: req.endDate.substring(0, 10),
      reason: '',
      notes: ''
    });
    this.showRequestModal.set(true);
  }

  closeRequestModal(event?: any): void {
    if (event?.target === event?.currentTarget || !event) {
      this.showRequestModal.set(false);
      this.resetForm();
      this.selectedFile = null;
    }
  }

  resetForm(): void {
    this.leaveRequestForm.reset();
    this.balancePreview.set(null);
  }

  submitRequest(): void {
    if (this.leaveRequestForm.invalid) {
      this.leaveRequestForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    const formValue = this.leaveRequestForm.value;
    const dto: CreateLeaveRequest = {
      employeeId: +formValue.employeeId, // ✅ تحويل إلى number
      leaveTypeId: +formValue.leaveTypeId, // ✅ تحويل إلى number
      startDate: new Date(formValue.startDate).toISOString(),
      endDate: new Date(formValue.endDate).toISOString(),
      reason: formValue.reason || undefined,
      notes: formValue.notes || undefined
    };

    if (this.isEditing()) {
      this.leaveService.updateRequest(this.editRequestId()!, dto as UpdateLeaveRequest).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          if (res.success) {
            this.showToast('تم تحديث الطلب بنجاح', 'success');
            this.closeRequestModal();
            this.loadRequests();
          } else {
            this.showToast(res.message, 'error');
          }
        },
        error: () => {
          this.isSubmitting.set(false);
          this.showToast('حدث خطأ أثناء التحديث', 'error');
        }
      });
    } else {
      this.leaveService.createRequest(dto).subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          if (res.success) {
            this.showToast('تم إنشاء طلب الإجازة بنجاح', 'success');
            this.closeRequestModal();
            this.loadRequests();
            this.loadPendingRequests();
          } else {
            this.showToast(res.message, 'error');
          }
        },
        error: () => {
          this.isSubmitting.set(false);
          this.showToast('حدث خطأ أثناء الإنشاء', 'error');
        }
      });
    }
  }

  deleteRequest(id: number): void {
    if (!confirm('هل أنت متأكد من حذف هذا الطلب؟')) return;
    this.isSubmitting.set(true);
    this.leaveService.deleteRequest(id).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        if (res.success) {
          this.showToast('تم حذف الطلب', 'success');
          this.loadRequests();
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.showToast('حدث خطأ', 'error');
      }
    });
  }

  // ==================== APPROVE / REJECT / CANCEL ====================
  openApproveModal(req: LeaveRequestList): void {
    this.approveModalData.set(req);
    this.approveNotes = '';
  }

  closeApproveModal(): void {
    this.approveModalData.set(null);
  }

  confirmApprove(): void {
    const req = this.approveModalData();
    if (!req) return;

    this.isSubmitting.set(true);
    this.leaveService.approveRequest(req.id, { notes: this.approveNotes }).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        if (res.success) {
          this.showToast('تمت الموافقة بنجاح', 'success');
          this.closeApproveModal();
          this.loadRequests();
          this.loadPendingRequests();
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.showToast('حدث خطأ', 'error');
      }
    });
  }

  openRejectModal(req: LeaveRequestList): void {
    this.rejectModalData.set(req);
    this.rejectReason = '';
  }

  closeRejectModal(): void {
    this.rejectModalData.set(null);
  }

  confirmReject(): void {
    const req = this.rejectModalData();
    if (!req || !this.rejectReason.trim()) return;

    this.isSubmitting.set(true);
    this.leaveService.rejectRequest(req.id, { rejectionReason: this.rejectReason }).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        if (res.success) {
          this.showToast('تم رفض الطلب', 'warning');
          this.closeRejectModal();
          this.loadRequests();
          this.loadPendingRequests();
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.showToast('حدث خطأ', 'error');
      }
    });
  }

  openCancelModal(req: LeaveRequestList): void {
    if (!confirm(`إلغاء طلب ${req.requestNumber}؟`)) return;
    const reason = prompt('سبب الإلغاء:');
    if (!reason) return;

    this.isSubmitting.set(true);
    this.leaveService.cancelRequest(req.id, { cancellationReason: reason }).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        if (res.success) {
          this.showToast('تم إلغاء الطلب', 'warning');
          this.loadRequests();
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.showToast('حدث خطأ', 'error');
      }
    });
  }

  // ==================== DETAILS ====================
  viewRequestDetails(req: LeaveRequestList): void {
    this.isLoading.set(true);
    this.leaveService.getRequestById(req.id).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.success) {
          this.detailModalData.set(res.data);
        }
      },
      error: () => this.isLoading.set(false)
    });
  }

  closeDetailModal(): void {
    this.detailModalData.set(null);
  }

  // ==================== FILE ====================
  onFileChange(event: any): void {
    this.selectedFile = event.target.files[0];
  }

  // ==================== TOAST ====================
  showToast(message: string, type: 'success' | 'error' | 'warning' = 'success'): void {
    this.toastMessage.set(message);
    this.toastType.set(type);
    setTimeout(() => this.clearToast(), 4000);
  }

  clearToast(): void {
    this.toastMessage.set('');
  }
}