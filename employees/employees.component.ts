// src/app/pages/employees/employees.component.ts

import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';

import { debounceTime, Subject } from 'rxjs';
import { Gender, MaritalStatus, EmploymentType, EmployeeStatus, PaymentMethod, getGenderText, getMaritalStatusText, getEmploymentTypeText, getEmployeeStatusText, getPaymentMethodText, EmployeeListDto, EmployeeDetailDto, EmployeeStatisticsDto, EmployeeLookupDto, EmployeeFilterDto, UpdateEmployeeDto, CreateEmployeeDto, ChangeEmployeeStatusDto, TransferEmployeeDto } from '../../models/employees.model';
import { EmployeeService } from '../../services/employee/employee.service';

interface BranchLookup {
  id: number;
  name: string;
  code: string;
}

interface OrgUnitLookup {
  id: number;
  name: string;
}

interface JobTitleLookup {
  id: number;
  name: string;
}

@Component({
  selector: 'app-employees',
  standalone: false,
  templateUrl: './employees.component.html',
  
  styleUrls: ['./employees.component.scss']
})
export class EmployeesComponent implements OnInit {
  
  // Inject services
  private employeeService = inject(EmployeeService);
  private fb = inject(FormBuilder);

  // ═══════════════════════════════════════════════════════════════
  // Enums (for template access)
  // ═══════════════════════════════════════════════════════════════
  Gender = Gender;
  MaritalStatus = MaritalStatus;
  EmploymentType = EmploymentType;
  EmployeeStatus = EmployeeStatus;
  PaymentMethod = PaymentMethod;

  // Helper functions for template
  getGenderText = getGenderText;
  getMaritalStatusText = getMaritalStatusText;
  getEmploymentTypeText = getEmploymentTypeText;
  getEmployeeStatusText = getEmployeeStatusText;
  getPaymentMethodText = getPaymentMethodText;

  // ═══════════════════════════════════════════════════════════════
  // Data
  // ═══════════════════════════════════════════════════════════════
  employees: EmployeeListDto[] = [];
  selectedEmployee: EmployeeDetailDto | null = null;
  statistics: EmployeeStatisticsDto | null = null;

  // Dropdowns data
  branches: BranchLookup[] = [];
  organizationUnits: OrgUnitLookup[] = [];
  jobTitles: JobTitleLookup[] = [];
  managers: EmployeeLookupDto[] = [];
  
  nationalities: string[] = ['سعودي', 'مصري', 'سوري', 'يمني', 'أردني', 'فلسطيني', 'باكستاني', 'هندي', 'بنغلاديشي', 'فلبيني', 'أخرى'];
  cities: string[] = ['الرياض', 'جدة', 'مكة', 'المدينة', 'الدمام', 'الخبر', 'الطائف', 'تبوك', 'أبها', 'القصيم', 'حائل'];

  // Pagination
  currentPage = 1;
  pageSize = 10;
  totalCount = 0;
  totalPages = 0;

  // Filter
  filter: EmployeeFilterDto = {
    page: 1,
    pageSize: 10,
    searchTerm: '',
    branchId: undefined,
    organizationUnitId: undefined,
    jobTitleId: undefined,
    directManagerId: undefined,
    status: undefined,
    employmentType: undefined,
    gender: undefined,
    nationality: '',
    hireDateFrom: undefined,
    hireDateTo: undefined,
    activeOnly: undefined,
    includeChildUnits: false
  };

  // Search
  searchSubject = new Subject<string>();

  // Forms
  employeeForm!: FormGroup;
  statusForm!: FormGroup;
  transferForm!: FormGroup;

  isEditMode = false;
  editingEmployeeId: number | null = null;

  // Loading states
  isLoading = false;
  isSubmitting = false;
  isDeleting = false;

  // Modal states
  showFormModal = false;
  showDeleteModal = false;
  showDetailsModal = false;
  showStatusModal = false;
  showTransferModal = false;

  // Selected items for modals
  employeeToDelete: EmployeeListDto | null = null;
  employeeToChangeStatus: EmployeeListDto | null = null;
  employeeToTransfer: EmployeeListDto | null = null;

  // Dropdown
  activeDropdownId: number | null = null;

  // Toast
  toastMessage = '';
  toastType: 'success' | 'error' | 'info' = 'success';
  showToast = false;

  // Advanced Filters
  showAdvancedFilters = false;

  // ═══════════════════════════════════════════════════════════════
  // Lifecycle
  // ═══════════════════════════════════════════════════════════════

  ngOnInit(): void {
    this.initForms();
    this.loadEmployees();
    this.loadStatistics();
    this.loadDropdowns();
    this.setupSearch();
  }

  // ═══════════════════════════════════════════════════════════════
  // Form Initialization
  // ═══════════════════════════════════════════════════════════════

  private initForms(): void {
    this.employeeForm = this.fb.group({
      nameAr: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      nameEn: ['', Validators.maxLength(100)],
      nationalId: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(20)]],
      dateOfBirth: ['', Validators.required],
      gender: [Gender.Male, Validators.required],
      maritalStatus: [MaritalStatus.Single, Validators.required],
      nationality: ['سعودي', Validators.required],
      phone: ['', [Validators.required, Validators.maxLength(20)]],
      city: ['', Validators.required],
      address: ['', [Validators.required, Validators.maxLength(200)]],
      hireDate: ['', Validators.required],
      branchId: [null],
      organizationUnitId: [null],
      jobTitleId: ['', Validators.required],
      directManagerId: [null],
      employmentType: [EmploymentType.FullTime, Validators.required],
      status: [EmployeeStatus.Active, Validators.required],
      paymentMethod: [PaymentMethod.BankTransfer, Validators.required],
      bankName: ['', Validators.maxLength(100)],
      iban: ['', Validators.maxLength(50)],
      photoPath: [''],
      notes: ['', Validators.maxLength(500)]
    });

    this.statusForm = this.fb.group({
      status: ['', Validators.required],
      reason: ['', Validators.maxLength(500)],
      effectiveDate: ['']
    });

    this.transferForm = this.fb.group({
      newOrganizationUnitId: ['', Validators.required],
      newBranchId: [null],
      newDirectManagerId: [null],
      effectiveDate: ['', Validators.required],
      reason: ['', Validators.maxLength(500)]
    });
  }

  get f() { return this.employeeForm.controls; }
  get sf() { return this.statusForm.controls; }
  get tf() { return this.transferForm.controls; }

  // ═══════════════════════════════════════════════════════════════
  // Search Setup
  // ═══════════════════════════════════════════════════════════════

  private setupSearch(): void {
    this.searchSubject.pipe(debounceTime(400)).subscribe(searchTerm => {
      this.filter.searchTerm = searchTerm;
      this.filter.page = 1;
      this.currentPage = 1;
      this.loadEmployees();
    });
  }

  onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchSubject.next(value);
  }

  // ═══════════════════════════════════════════════════════════════
  // Load Data
  // ═══════════════════════════════════════════════════════════════

  loadEmployees(): void {
    this.isLoading = true;
    this.filter.page = this.currentPage;
    this.filter.pageSize = this.pageSize;

    this.employeeService.getAll(this.filter).subscribe({
      next: (response) => {
        if (response.success) {
          this.employees = response.data.items;
          this.totalCount = response.data.totalCount;
          this.totalPages = Math.ceil(this.totalCount / this.pageSize);
        } else {
          this.showToastMessage(response.message, 'error');
        }
        this.isLoading = false;
      },
      error: (error) => {
        this.showToastMessage('حدث خطأ أثناء تحميل البيانات', 'error');
        this.isLoading = false;
        console.error(error);
      }
    });
  }

  loadStatistics(): void {
    this.employeeService.getStatistics().subscribe({
      next: (response) => {
        if (response.success) {
          this.statistics = response.data;
        }
      },
      error: (error) => console.error('Error loading statistics', error)
    });
  }

  loadDropdowns(): void {
    // Load managers
    this.employeeService.getManagers().subscribe({
      next: (response) => {
        if (response.success) {
          this.managers = response.data;
        }
      },
      error: (error) => console.error('Error loading managers', error)
    });

    // TODO: Load branches, organization units, and job titles from their services
    // For demo purposes, adding sample data
    this.branches = [
      { id: 1, name: 'الفرع الرئيسي', code: 'MAIN' },
      { id: 2, name: 'فرع جدة', code: 'JED' },
      { id: 3, name: 'فرع الدمام', code: 'DMM' }
    ];

    this.organizationUnits = [
      { id: 1, name: 'إدارة الموارد البشرية' },
      { id: 2, name: 'إدارة المالية' },
      { id: 3, name: 'إدارة التقنية' },
      { id: 4, name: 'قسم التوظيف' },
      { id: 5, name: 'قسم الرواتب' }
    ];

    this.jobTitles = [
      { id: 1, name: 'مدير عام' },
      { id: 2, name: 'مدير قسم' },
      { id: 3, name: 'محاسب' },
      { id: 4, name: 'مبرمج' },
      { id: 5, name: 'موظف استقبال' },
      { id: 6, name: 'أخصائي موارد بشرية' }
    ];
  }

  loadEmployeeDetails(id: number): void {
    this.closeDropdown();
    this.employeeService.getDetailById(id).subscribe({
      next: (response) => {
        if (response.success) {
          this.selectedEmployee = response.data;
          this.showDetailsModal = true;
        } else {
          this.showToastMessage(response.message, 'error');
        }
      },
      error: (error) => {
        this.showToastMessage('حدث خطأ أثناء تحميل البيانات', 'error');
        console.error(error);
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // Filters
  // ═══════════════════════════════════════════════════════════════

  toggleAdvancedFilters(): void {
    this.showAdvancedFilters = !this.showAdvancedFilters;
  }

  applyFilter(): void {
    this.currentPage = 1;
    this.loadEmployees();
  }

  resetFilter(): void {
    this.filter = {
      page: 1,
      pageSize: this.pageSize,
      searchTerm: '',
      branchId: undefined,
      organizationUnitId: undefined,
      jobTitleId: undefined,
      directManagerId: undefined,
      status: undefined,
      employmentType: undefined,
      gender: undefined,
      nationality: '',
      hireDateFrom: undefined,
      hireDateTo: undefined,
      activeOnly: undefined,
      includeChildUnits: false
    };
    this.currentPage = 1;
    this.loadEmployees();
  }

  onStatusFilterChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filter.status = value === '' ? undefined : +value;
    this.applyFilter();
  }

  onBranchFilterChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filter.branchId = value === '' ? undefined : +value;
    this.applyFilter();
  }

  // ═══════════════════════════════════════════════════════════════
  // Pagination
  // ═══════════════════════════════════════════════════════════════

  onPageChange(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadEmployees();
  }

  onPageSizeChange(event: Event): void {
    this.pageSize = +(event.target as HTMLSelectElement).value;
    this.currentPage = 1;
    this.loadEmployees();
  }

  get pages(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, this.currentPage + 2);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  // ═══════════════════════════════════════════════════════════════
  // Modal Operations
  // ═══════════════════════════════════════════════════════════════

  openCreateModal(): void {
    this.isEditMode = false;
    this.editingEmployeeId = null;
    this.employeeForm.reset({
      gender: Gender.Male,
      maritalStatus: MaritalStatus.Single,
      nationality: 'سعودي',
      employmentType: EmploymentType.FullTime,
      status: EmployeeStatus.Active,
      paymentMethod: PaymentMethod.BankTransfer
    });
    this.showFormModal = true;
  }

  openEditModal(employee: EmployeeListDto): void {
    this.closeDropdown();
    this.isEditMode = true;
    this.editingEmployeeId = employee.id;

    this.employeeService.getById(employee.id).subscribe({
      next: (response) => {
        if (response.success) {
          const data = response.data;
          this.employeeForm.patchValue({
            nameAr: data.nameAr,
            nameEn: data.nameEn,
            nationalId: data.nationalId,
            dateOfBirth: this.formatDateForInput(data.dateOfBirth),
            gender: data.gender,
            maritalStatus: data.maritalStatus,
            nationality: data.nationality,
            phone: data.phone,
            city: data.city,
            address: data.address,
            branchId: data.branchId,
            organizationUnitId: data.organizationUnitId,
jobTitleId: +data.jobTitleId,          directManagerId: data.directManagerId,
            employmentType: data.employmentType,
            status: data.status,
            paymentMethod: data.paymentMethod,
            bankName: data.bankName,
            iban: data.iban,
            photoPath: data.photoPath,
            notes: data.notes
          });
          this.showFormModal = true;
        } else {
          this.showToastMessage(response.message, 'error');
        }
      },
      error: (error) => {
        this.showToastMessage('حدث خطأ أثناء تحميل البيانات', 'error');
        console.error(error);
      }
    });
  }

  openDeleteModal(employee: EmployeeListDto): void {
    this.closeDropdown();
    this.employeeToDelete = employee;
    this.showDeleteModal = true;
  }

  openStatusModal(employee: EmployeeListDto): void {
    this.closeDropdown();
    this.employeeToChangeStatus = employee;
    this.statusForm.reset({ status: employee.status });
    this.showStatusModal = true;
  }

  openTransferModal(employee: EmployeeListDto): void {
    this.closeDropdown();
    this.employeeToTransfer = employee;
    this.transferForm.reset({
      effectiveDate: this.formatDateForInput(new Date())
    });
    this.showTransferModal = true;
  }

  closeModals(): void {
    this.showFormModal = false;
    this.showDeleteModal = false;
    this.showDetailsModal = false;
    this.showStatusModal = false;
    this.showTransferModal = false;
    this.employeeForm.reset();
    this.statusForm.reset();
    this.transferForm.reset();
    this.editingEmployeeId = null;
    this.employeeToDelete = null;
    this.employeeToChangeStatus = null;
    this.employeeToTransfer = null;
    this.selectedEmployee = null;
  }

  // ═══════════════════════════════════════════════════════════════
  // Dropdown
  // ═══════════════════════════════════════════════════════════════

  toggleDropdown(id: number, event: Event): void {
    event.stopPropagation();
    this.activeDropdownId = this.activeDropdownId === id ? null : id;
  }

  closeDropdown(): void {
    this.activeDropdownId = null;
  }

  onDocumentClick(): void {
    this.closeDropdown();
  }

  // ═══════════════════════════════════════════════════════════════
  // CRUD Operations
  // ═══════════════════════════════════════════════════════════════

  saveEmployee(): void {
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      this.showToastMessage('يرجى تعبئة جميع الحقول المطلوبة', 'error');
      return;
    }

    this.isSubmitting = true;
    const formValue = this.employeeForm.value;

    if (this.isEditMode && this.editingEmployeeId) {
      const updateDto: UpdateEmployeeDto = {
        nameAr: formValue.nameAr.trim(),
        nameEn: formValue.nameEn?.trim() || undefined,
        nationalId: formValue.nationalId.trim(),
        dateOfBirth: formValue.dateOfBirth,
        gender: +formValue.gender,
        maritalStatus: +formValue.maritalStatus,
        nationality: formValue.nationality,
        phone: formValue.phone.trim(),
        city: formValue.city,
        address: formValue.address.trim(),
        branchId: formValue.branchId ? +formValue.branchId : null,
        organizationUnitId: formValue.organizationUnitId ? +formValue.organizationUnitId : null,
        jobTitleId: +formValue.jobTitleId,
        directManagerId: formValue.directManagerId ? +formValue.directManagerId : null,
        employmentType: +formValue.employmentType,
        status: +formValue.status,
        paymentMethod: +formValue.paymentMethod,
        bankName: formValue.bankName?.trim() || undefined,
        iban: formValue.iban?.trim() || undefined,
        photoPath: formValue.photoPath || undefined,
        notes: formValue.notes?.trim() || undefined
      };

      this.employeeService.update(this.editingEmployeeId, updateDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.showToastMessage(response.message || 'تم تحديث الموظف بنجاح', 'success');
            this.closeModals();
            this.loadEmployees();
            this.loadStatistics();
          } else {
            this.showToastMessage(response.message, 'error');
          }
          this.isSubmitting = false;
        },
        error: (error) => {
          this.showToastMessage(error.error?.message || 'حدث خطأ أثناء التحديث', 'error');
          this.isSubmitting = false;
        }
      });
    } else {
      const createDto: CreateEmployeeDto = {
        nameAr: formValue.nameAr.trim(),
        nameEn: formValue.nameEn?.trim() || undefined,
        nationalId: formValue.nationalId.trim(),
        dateOfBirth: formValue.dateOfBirth,
        gender: +formValue.gender,
        maritalStatus: +formValue.maritalStatus,
        nationality: formValue.nationality,
        phone: formValue.phone.trim(),
        city: formValue.city,
        address: formValue.address.trim(),
        hireDate: formValue.hireDate,
        branchId: formValue.branchId ? +formValue.branchId : null,
        organizationUnitId: formValue.organizationUnitId ? +formValue.organizationUnitId : null,
        jobTitleId: +formValue.jobTitleId,
        directManagerId: formValue.directManagerId ? +formValue.directManagerId : null,
        employmentType: +formValue.employmentType,
        status: +formValue.status,
        paymentMethod: +formValue.paymentMethod,
        bankName: formValue.bankName?.trim() || undefined,
        iban: formValue.iban?.trim() || undefined,
        photoPath: formValue.photoPath || undefined,
        notes: formValue.notes?.trim() || undefined
      };

      this.employeeService.create(createDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.showToastMessage(response.message || 'تم إضافة الموظف بنجاح', 'success');
            this.closeModals();
            this.loadEmployees();
            this.loadStatistics();
          } else {
            this.showToastMessage(response.message, 'error');
          }
          this.isSubmitting = false;
        },
        error: (error) => {
          this.showToastMessage(error.error?.message || 'حدث خطأ أثناء الإضافة', 'error');
          this.isSubmitting = false;
        }
      });
    }
  }

  deleteEmployee(): void {
    if (!this.employeeToDelete) return;

    this.isDeleting = true;
    this.employeeService.delete(this.employeeToDelete.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.showToastMessage(response.message || 'تم حذف الموظف بنجاح', 'success');
          this.closeModals();
          this.loadEmployees();
          this.loadStatistics();
        } else {
          this.showToastMessage(response.message, 'error');
        }
        this.isDeleting = false;
      },
      error: (error) => {
        this.showToastMessage(error.error?.message || 'حدث خطأ أثناء الحذف', 'error');
        this.isDeleting = false;
      }
    });
  }

  changeStatus(): void {
    if (this.statusForm.invalid || !this.employeeToChangeStatus) {
      this.statusForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.statusForm.value;

    const dto: ChangeEmployeeStatusDto = {
      status: +formValue.status,
      reason: formValue.reason?.trim() || undefined,
      effectiveDate: formValue.effectiveDate || undefined
    };

    this.employeeService.changeStatus(this.employeeToChangeStatus.id, dto).subscribe({
      next: (response) => {
        if (response.success) {
          this.showToastMessage(response.message || 'تم تغيير الحالة بنجاح', 'success');
          this.closeModals();
          this.loadEmployees();
          this.loadStatistics();
        } else {
          this.showToastMessage(response.message, 'error');
        }
        this.isSubmitting = false;
      },
      error: (error) => {
        this.showToastMessage(error.error?.message || 'حدث خطأ أثناء تغيير الحالة', 'error');
        this.isSubmitting = false;
      }
    });
  }

  transferEmployee(): void {
    if (this.transferForm.invalid || !this.employeeToTransfer) {
      this.transferForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.transferForm.value;

    const dto: TransferEmployeeDto = {
      newOrganizationUnitId: +formValue.newOrganizationUnitId,
      newBranchId: formValue.newBranchId ? +formValue.newBranchId : null,
      newDirectManagerId: formValue.newDirectManagerId ? +formValue.newDirectManagerId : null,
      effectiveDate: formValue.effectiveDate,
      reason: formValue.reason?.trim() || undefined
    };

    this.employeeService.transfer(this.employeeToTransfer.id, dto).subscribe({
      next: (response) => {
        if (response.success) {
          this.showToastMessage(response.message || 'تم نقل الموظف بنجاح', 'success');
          this.closeModals();
          this.loadEmployees();
        } else {
          this.showToastMessage(response.message, 'error');
        }
        this.isSubmitting = false;
      },
      error: (error) => {
        this.showToastMessage(error.error?.message || 'حدث خطأ أثناء النقل', 'error');
        this.isSubmitting = false;
      }
    });
  }
editFromDetails(): void {
  if (!this.selectedEmployee) return;
  
  const emp: EmployeeListDto = {
    id: this.selectedEmployee.id,
    employeeNumber: this.selectedEmployee.employeeNumber,
    nameAr: this.selectedEmployee.nameAr,
    photoPath: this.selectedEmployee.photoPath,
    branchName: this.selectedEmployee.branchName,
    organizationUnitName: this.selectedEmployee.organizationUnitName,
    jobTitleName: this.selectedEmployee.jobTitleName,
    phone: this.selectedEmployee.phone,
    status: this.selectedEmployee.status,
    statusText: this.selectedEmployee.statusText,
    hireDate: this.selectedEmployee.hireDate,
    yearsOfService: this.selectedEmployee.yearsOfService
  };
  
  this.showDetailsModal = false;
  this.selectedEmployee = null;
  this.openEditModal(emp);
}
  // ═══════════════════════════════════════════════════════════════
  // Validation
  // ═══════════════════════════════════════════════════════════════

  checkNationalId(): void {
    const nationalId = this.employeeForm.get('nationalId')?.value;
    if (!nationalId || nationalId.length < 5) return;

    this.employeeService.checkNationalId(nationalId, this.editingEmployeeId || undefined).subscribe({
      next: (response) => {
        if (!response.data) {
          this.employeeForm.get('nationalId')?.setErrors({ notUnique: true });
        }
      },
      error: (error) => console.error('Error checking national ID', error)
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // Helper Methods
  // ═══════════════════════════════════════════════════════════════

  showToastMessage(message: string, type: 'success' | 'error' | 'info'): void {
    this.toastMessage = message;
    this.toastType = type;
    this.showToast = true;
    setTimeout(() => this.showToast = false, 4000);
  }

  formatDateForInput(date: Date | string): string {
    if (!date) return '';
    const d = new Date(date);
    const month = ('0' + (d.getMonth() + 1)).slice(-2);
    const day = ('0' + d.getDate()).slice(-2);
    return `${d.getFullYear()}-${month}-${day}`;
  }

  getStatusClass(status: EmployeeStatus): string {
    const map: Record<EmployeeStatus, string> = {
      [EmployeeStatus.Active]: 'success',
      [EmployeeStatus.Suspended]: 'warning',
      [EmployeeStatus.Terminated]: 'danger'
    };
    return map[status] || '';
  }

  getYearsOfService(hireDate: Date | string): number {
    const hire = new Date(hireDate);
    const today = new Date();
    let years = today.getFullYear() - hire.getFullYear();
    const monthDiff = today.getMonth() - hire.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < hire.getDate())) {
      years--;
    }
    return Math.max(0, years);
  }
}