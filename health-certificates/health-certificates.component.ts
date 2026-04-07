// health-certificates.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import {
  HealthCertificateListDto,
  HealthCertificateAlertDto,
  HealthCertificateFilterDto,
  CertificateStatus,
  HealthCertificateService,
  CreateHealthCertificateDto,
  UpdateHealthCertificateDto
} from '../../services/healthcertificate/healthcertificate.service';
import { EmployeeLookupDto } from '../../models/employees.model';
import { EmployeeService } from '../../services/employee/employee.service';

@Component({
  selector: 'app-health-certificates',
  templateUrl: './health-certificates.component.html',
  styleUrls: ['./health-certificates.component.scss'],
  standalone: false
})
export class HealthCertificatesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();

  certificates: HealthCertificateListDto[] = [];
  employees: EmployeeLookupDto[] = [];
  expiringCertificates: HealthCertificateAlertDto[] = [];
  expiredCertificates: HealthCertificateAlertDto[] = [];

  currentPage = 1;
  pageSize = 10;
  totalCount = 0;
  totalPages = 0;
  pageSizeOptions = [5, 10, 25, 50];
  Math = Math;

  filter: HealthCertificateFilterDto = {
    page: 1,
    pageSize: 10
  };
  searchTerm = '';
  selectedStatus?: CertificateStatus;
  CertificateStatus = CertificateStatus;

  certificateForm!: FormGroup;
  uploadForm!: FormGroup;
  selectedFile?: File;
  filePreview?: string;

  isLoading = false;
  isSubmitting = false;
  showModal = false;
  showUploadModal = false;
  showAlertModal = false;
  showDeleteModal = false;
  showViewModal = false;
  isEditMode = false;
  selectedCertificateId?: number;
  selectedCertificate?: HealthCertificateListDto;
  errorMessage = '';
  successMessage = '';

  alertDays = 30;

  stats = {
    total: 0,
    valid: 0,
    expiring: 0,
    expired: 0
  };

  constructor(
    private healthCertService: HealthCertificateService,
    private employeeService: EmployeeService,
    private fb: FormBuilder
  ) {
    this.initForms();
    this.setupSearch();
  }

  ngOnInit(): void {
    this.loadEmployees();
    this.loadCertificates();
    this.loadAlerts();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initForms(): void {
    this.certificateForm = this.fb.group({
      employeeId: [null, Validators.required],
      certificateNumber: ['', [Validators.required, Validators.maxLength(50)]],
      issueDate: ['', Validators.required],
      expiryDate: ['', Validators.required],
      issuingAuthority: ['', [Validators.required, Validators.maxLength(100)]],
      filePath: ['']
    });

    this.uploadForm = this.fb.group({
      employeeId: [null, Validators.required],
      certificateNumber: ['', [Validators.required, Validators.maxLength(50)]],
      issueDate: ['', Validators.required],
      expiryDate: ['', Validators.required],
      issuingAuthority: ['', [Validators.required, Validators.maxLength(100)]]
    });

    this.certificateForm.get('issueDate')?.valueChanges.subscribe(() => this.validateDates('certificateForm'));
    this.certificateForm.get('expiryDate')?.valueChanges.subscribe(() => this.validateDates('certificateForm'));
    this.uploadForm.get('issueDate')?.valueChanges.subscribe(() => this.validateDates('uploadForm'));
    this.uploadForm.get('expiryDate')?.valueChanges.subscribe(() => this.validateDates('uploadForm'));
  }

  private validateDates(formName: string): void {
    const form = formName === 'certificateForm' ? this.certificateForm : this.uploadForm;
    const issueDate = form.get('issueDate')?.value;
    const expiryDate = form.get('expiryDate')?.value;

    if (issueDate && expiryDate && new Date(expiryDate) <= new Date(issueDate)) {
      form.get('expiryDate')?.setErrors({ invalidDate: true });
    } else if (expiryDate) {
      const errors = form.get('expiryDate')?.errors;
      if (errors && errors['invalidDate']) {
        delete errors['invalidDate'];
        if (Object.keys(errors).length === 0) {
          form.get('expiryDate')?.setErrors(null);
        }
      }
    }
  }

  private setupSearch(): void {
    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(term => {
      this.searchTerm = term;
      this.currentPage = 1;
      this.loadCertificates();
    });
  }

  // ✅ FIXED
  loadEmployees(): void {
    this.employeeService.getLookup(true).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.employees = response.data;
        }
      },
      error: (error) => {
        console.error('Error loading employees:', error);
        this.showError('حدث خطأ أثناء تحميل قائمة الموظفين');
      }
    });
  }

  // ✅ FIXED: response.isSuccess → response.success
  loadCertificates(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.filter = {
      ...this.filter,
      page: this.currentPage,
      pageSize: this.pageSize,
      searchTerm: this.searchTerm || undefined,
      status: this.selectedStatus
    };

    this.healthCertService.getAll(this.filter).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.certificates = response.data.items;
          this.totalCount = response.data.totalCount;
          this.totalPages = Math.ceil(this.totalCount / this.pageSize);
          this.calculateStats();
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading certificates:', error);
        this.errorMessage = 'حدث خطأ أثناء تحميل البيانات';
        this.isLoading = false;
      }
    });
  }

  private calculateStats(): void {
    this.stats.total = this.totalCount;
    this.stats.valid = this.certificates.filter(c => c.status === CertificateStatus.Valid).length;
    this.stats.expiring = this.certificates.filter(c => c.status === CertificateStatus.Expiring).length;
    this.stats.expired = this.certificates.filter(c => c.status === CertificateStatus.Expired).length;
  }

  // ✅ FIXED: response.isSuccess → response.success (both calls)
  loadAlerts(): void {
    this.healthCertService.getExpiringCertificates(this.alertDays).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.expiringCertificates = response.data;
        }
      },
      error: (error) => console.error('Error loading expiring certificates:', error)
    });

    this.healthCertService.getExpiredCertificates().pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.expiredCertificates = response.data;
        }
      },
      error: (error) => console.error('Error loading expired certificates:', error)
    });
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchSubject.next(value);
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadCertificates();
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadCertificates();
  }

  onPageSizeChange(): void {
    this.currentPage = 1;
    this.loadCertificates();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = undefined;
    this.filter = { page: 1, pageSize: 10 };
    this.currentPage = 1;
    this.pageSize = 10;
    this.loadCertificates();
  }

  onPageChange(page: number): void {
    if (page >= 1 && page <= this.totalPages && page !== this.currentPage) {
      this.currentPage = page;
      this.loadCertificates();
    }
  }

  get visiblePages(): number[] {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(this.totalPages, start + maxVisible - 1);

    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  // ═══════════════════════════════════════════════════
  // MODAL OPERATIONS
  // ═══════════════════════════════════════════════════

  openCreateModal(): void {
    this.isEditMode = false;
    this.selectedCertificateId = undefined;
    this.certificateForm.reset();
    this.certificateForm.get('employeeId')?.enable();
    this.errorMessage = '';
    this.showModal = true;
    document.body.classList.add('modal-open');
  }

  // ✅ FIXED: response.isSuccess → response.success
  openEditModal(certificate: HealthCertificateListDto): void {
    this.isEditMode = true;
    this.selectedCertificateId = certificate.id;
    this.errorMessage = '';

    this.healthCertService.getById(certificate.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.certificateForm.patchValue({
            employeeId: response.data.employeeId,
            certificateNumber: response.data.certificateNumber,
            issueDate: this.formatDateForInput(response.data.issueDate),
            expiryDate: this.formatDateForInput(response.data.expiryDate),
            issuingAuthority: response.data.issuingAuthority,
            filePath: response.data.filePath
          });
          this.certificateForm.get('employeeId')?.disable();
          this.showModal = true;
          document.body.classList.add('modal-open');
        }
      },
      error: (error) => {
        console.error('Error loading certificate details:', error);
        this.showError('حدث خطأ أثناء تحميل بيانات الشهادة');
      }
    });
  }

  openUploadModal(): void {
    this.uploadForm.reset();
    this.selectedFile = undefined;
    this.filePreview = undefined;
    this.errorMessage = '';
    this.showUploadModal = true;
    document.body.classList.add('modal-open');
  }

  openAlertModal(): void {
    this.loadAlerts();
    this.showAlertModal = true;
    document.body.classList.add('modal-open');
  }

  openDeleteModal(certificate: HealthCertificateListDto): void {
    this.selectedCertificate = certificate;
    this.showDeleteModal = true;
    document.body.classList.add('modal-open');
  }

  closeModal(): void {
    this.showModal = false;
    this.showUploadModal = false;
    this.showAlertModal = false;
    this.showDeleteModal = false;
    this.showViewModal = false;
    this.certificateForm.reset();
    this.uploadForm.reset();
    this.selectedFile = undefined;
    this.filePreview = undefined;
    this.errorMessage = '';
    this.selectedCertificate = undefined;
    document.body.classList.remove('modal-open');
  }

  // ═══════════════════════════════════════════════════
  // FILE HANDLING
  // ═══════════════════════════════════════════════════

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file) {
      const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type)) {
        this.errorMessage = 'نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG';
        input.value = '';
        return;
      }

      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        this.errorMessage = 'حجم الملف يجب ألا يتجاوز 10 ميجابايت';
        input.value = '';
        return;
      }

      this.selectedFile = file;
      this.errorMessage = '';

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          this.filePreview = e.target?.result as string;
        };
        reader.readAsDataURL(file);
      } else {
        this.filePreview = undefined;
      }
    }
  }

  removeFile(): void {
    this.selectedFile = undefined;
    this.filePreview = undefined;
  }

  // ═══════════════════════════════════════════════════
  // CRUD OPERATIONS
  // ═══════════════════════════════════════════════════

  onSubmit(): void {
    if (this.certificateForm.invalid) {
      Object.keys(this.certificateForm.controls).forEach(key => {
        const control = this.certificateForm.get(key);
        if (control?.errors) {
          console.log(`Control ${key} has errors:`, control.errors);
        }
      });
      this.markFormGroupTouched(this.certificateForm);
      return;
    }

    if (this.isEditMode && this.selectedCertificateId) {
      this.updateCertificate();
    } else {
      this.createCertificate();
    }
  }

  // ✅ FIXED: response.isSuccess → response.success
  createCertificate(): void {
    this.isSubmitting = true;
    this.errorMessage = '';

    const formValue = this.certificateForm.getRawValue();

    const dto: CreateHealthCertificateDto = {
      employeeId: formValue.employeeId,
      certificateNumber: formValue.certificateNumber,
      issueDate: formValue.issueDate,
      expiryDate: formValue.expiryDate,
      issuingAuthority: formValue.issuingAuthority,
      filePath: formValue.filePath || ''
    };

    this.healthCertService.create(dto).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.success) {
          this.showSuccess('تم إضافة الشهادة بنجاح');
          this.closeModal();
          this.loadCertificates();
          this.loadAlerts();
        } else {
          this.errorMessage = response.message || 'حدث خطأ أثناء إضافة الشهادة';
        }
      },
      error: (error) => {
        this.isSubmitting = false;
        this.errorMessage = error.error?.message || error.error?.errors?.join(', ') || 'حدث خطأ أثناء إضافة الشهادة';
      }
    });
  }

  // ✅ FIXED: response.isSuccess → response.success
  updateCertificate(): void {
    if (!this.selectedCertificateId) return;

    this.isSubmitting = true;
    this.errorMessage = '';

    const formValue = this.certificateForm.getRawValue();
    const dto: UpdateHealthCertificateDto = {
      certificateNumber: formValue.certificateNumber,
      issueDate: formValue.issueDate,
      expiryDate: formValue.expiryDate,
      issuingAuthority: formValue.issuingAuthority,
      filePath: formValue.filePath || ''
    };

    this.healthCertService.update(this.selectedCertificateId, dto).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.success) {
          this.showSuccess('تم تعديل الشهادة بنجاح');
          this.closeModal();
          this.loadCertificates();
          this.loadAlerts();
        } else {
          this.errorMessage = response.message || 'حدث خطأ أثناء تعديل الشهادة';
        }
      },
      error: (error) => {
        this.isSubmitting = false;
        this.errorMessage = error.error?.message || error.error?.errors?.join(', ') || 'حدث خطأ أثناء تعديل الشهادة';
      }
    });
  }

  // ✅ FIXED: response.isSuccess → response.success
  onUploadSubmit(): void {
    if (this.uploadForm.invalid || !this.selectedFile) {
      this.markFormGroupTouched(this.uploadForm);
      if (!this.selectedFile) {
        this.errorMessage = 'يرجى اختيار ملف الشهادة';
      }
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';

    const formValue = this.uploadForm.value;
    const formData = new FormData();
    formData.append('employeeId', formValue.employeeId.toString());
    formData.append('certificateNumber', formValue.certificateNumber);
    formData.append('issueDate', formValue.issueDate);
    formData.append('expiryDate', formValue.expiryDate);
    formData.append('issuingAuthority', formValue.issuingAuthority);
    formData.append('file', this.selectedFile);

    this.healthCertService.upload(formData).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.success) {
          this.showSuccess('تم رفع الشهادة بنجاح');
          this.closeModal();
          this.loadCertificates();
          this.loadAlerts();
        } else {
          this.errorMessage = response.message || 'حدث خطأ أثناء رفع الشهادة';
        }
      },
      error: (error) => {
        this.isSubmitting = false;
        this.errorMessage = error.error?.message || error.error?.errors?.join(', ') || 'حدث خطأ أثناء رفع الشهادة';
      }
    });
  }

  // ✅ FIXED: response.isSuccess → response.success
  confirmDelete(): void {
    if (!this.selectedCertificate) return;

    this.isSubmitting = true;

    this.healthCertService.delete(this.selectedCertificate.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response.success) {
          this.showSuccess('تم حذف الشهادة بنجاح');
          this.closeModal();
          this.loadCertificates();
          this.loadAlerts();
        } else {
          this.showError(response.message || 'حدث خطأ أثناء حذف الشهادة');
        }
      },
      error: (error) => {
        this.isSubmitting = false;
        this.showError(error.error?.message || 'حدث خطأ أثناء حذف الشهادة');
        this.closeModal();
      }
    });
  }

  downloadFile(certificate: HealthCertificateListDto): void {
    this.healthCertService.downloadFile(certificate.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `certificate_${certificate.certificateNumber}.pdf`;
        link.click();
        window.URL.revokeObjectURL(url);
      },
      error: (error) => {
        this.showError('حدث خطأ أثناء تحميل الملف');
      }
    });
  }

  // ✅ FIXED: response.isSuccess → response.success
  refreshStatuses(): void {
    this.isLoading = true;
    this.healthCertService.updateStatuses().pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        if (response.success) {
          this.loadCertificates();
          this.loadAlerts();
          this.showSuccess('تم تحديث حالات الشهادات بنجاح');
        }
      },
      error: (error) => {
        this.isLoading = false;
        this.showError('حدث خطأ أثناء تحديث الحالات');
      }
    });
  }

  // ═══════════════════════════════════════════════════
  // HELPER METHODS
  // ═══════════════════════════════════════════════════

  getStatusClass(status: CertificateStatus): string {
    return this.healthCertService.getStatusClass(status);
  }

  getStatusText(status: CertificateStatus): string {
    return this.healthCertService.getStatusText(status);
  }

  getAlertClass(alertLevel: string): string {
    return this.healthCertService.getAlertClass(alertLevel);
  }

  formatDate(date: Date | string): string {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('ar-SA');
  }

  formatDateForInput(date: Date | string): string {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      control?.markAsTouched();
      control?.markAsDirty();
    });
  }

  private showSuccess(message: string): void {
    this.successMessage = message;
    setTimeout(() => this.successMessage = '', 4000);
  }

  private showError(message: string): void {
    this.errorMessage = message;
    setTimeout(() => this.errorMessage = '', 5000);
  }

  getTotalAlerts(): number {
    return this.expiringCertificates.length + this.expiredCertificates.length;
  }

  getEmployeeName(employeeId: number): string {
    const employee = this.employees.find(e => e.id === employeeId);
    if (employee) {
      return `${employee.displayName} (${employee.employeeNumber})`;
    }
    return '';
  }

  getEmployeeDisplayName(employee: EmployeeLookupDto): string {
    return `${employee.displayName} (${employee.employeeNumber})`;
  }

  isFieldInvalid(form: FormGroup, fieldName: string): boolean {
    const field = form.get(fieldName);
    return field ? field.invalid && (field.dirty || field.touched) : false;
  }

  getFieldError(form: FormGroup, fieldName: string): string {
    const field = form.get(fieldName);
    if (field?.errors) {
      if (field.errors['required']) return 'هذا الحقل مطلوب';
      if (field.errors['maxlength']) return `الحد الأقصى ${field.errors['maxlength'].requiredLength} حرف`;
      if (field.errors['invalidDate']) return 'تاريخ الانتهاء يجب أن يكون بعد تاريخ الإصدار';
    }
    return '';
  }
}