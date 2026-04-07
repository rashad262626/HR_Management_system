import { Component, OnInit } from '@angular/core';
import { 
  ContractListItem, 
  ContractFilter, 
  ContractStatus, 
  ContractType,
  Contract,
  CreateContractDto,
  UpdateContractDto
} from '../../models/contract.model';
import { ContractService } from '../../services/contract/contract.service';
import { EmployeeService } from '../../services/employee/employee.service';

interface EmployeeBasic {
  id: number;
  fullName: string;
  employeeNumber: string;
}

@Component({
  selector: 'app-contracts',
  templateUrl: './contracts.component.html',
  standalone: false,

  styleUrls: ['./contracts.component.scss'],
})
export class ContractsComponent implements OnInit {
  // Data
  contracts: ContractListItem[] = [];
  employees: EmployeeBasic[] = [];
  selectedContract: Contract | null = null;
  showToast = false;
toastMessage = '';
toastType: 'success' | 'error' | 'warning' = 'success';
  // Pagination
  totalCount = 0;
  totalPages = 0;

  // Filter
  filter: ContractFilter = {
    page: 1,
    pageSize: 10,
    searchTerm: '',
    status: undefined,
    contractType: undefined
  };

  // UI States
  loading = false;
  saving = false;
  showModal = false;
  showViewModal = false;
  showDeleteModal = false;
  isEditMode = false;
  contractToDelete: ContractListItem | null = null;

  // Form Data
  contractForm: CreateContractDto & { status?: ContractStatus } = this.getEmptyForm();

  // Enums for template
  ContractType = ContractType;
  ContractStatus = ContractStatus;

  // Validation errors
  errors: { [key: string]: string } = {};

  constructor(
    private contractService: ContractService,
    private employeeService: EmployeeService
  ) {}

  ngOnInit(): void {
    this.loadContracts();
    this.loadEmployees();
  }

getInitials(name: string | undefined): string {
  if (!name) return '??';
  const parts = name.split(' ');
  if (parts.length >= 2) {
    return parts[0].charAt(0) + parts[1].charAt(0);
  }
  return name.substring(0, 2);
}

getStatusIcon(status: ContractStatus): string {
  switch (status) {
    case ContractStatus.Active:
      return 'fas fa-check-circle';
    case ContractStatus.Expired:
      return 'fas fa-clock';
    case ContractStatus.Cancelled:
      return 'fas fa-times-circle';
    default:
      return 'fas fa-question-circle';
  }
}

getDaysCategory(days: number): string {
  if (days < 0) return 'expired';
  if (days <= 30) return 'warning';
  return 'safe';
}

getActiveContractsCount(): number {
  return this.contracts.filter(c => c.status === ContractStatus.Active).length;
}

getExpiringContractsCount(): number {
  return this.contracts.filter(c => 
    c.status === ContractStatus.Active && 
    c.daysRemaining !== null && 
    c.daysRemaining !== undefined && 
    c.daysRemaining <= 30 && 
    c.daysRemaining >= 0
  ).length;
}

getExpiredContractsCount(): number {
  return this.contracts.filter(c => c.status === ContractStatus.Expired).length;
}

getToastIcon(): string {
  switch (this.toastType) {
    case 'success':
      return 'fas fa-check-circle';
    case 'error':
      return 'fas fa-times-circle';
    case 'warning':
      return 'fas fa-exclamation-triangle';
    default:
      return 'fas fa-info-circle';
  }
}

hideToast(): void {
  this.showToast = false;
}

printContract(): void {
  window.print();
}

// تحديث showNotification
showNotification(message: string, type: 'success' | 'error' | 'warning'): void {
  this.toastMessage = message;
  this.toastType = type;
  this.showToast = true;
  
  setTimeout(() => {
    this.showToast = false;
  }, 4000);
}
  // ==================== Data Loading ====================

  loadContracts(): void {
    this.loading = true;
    this.contractService.getAll(this.filter).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.contracts = response.data.items;
          this.totalCount = response.data.totalCount;
          this.totalPages = Math.ceil(this.totalCount / this.filter.pageSize!);
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading contracts:', error);
        this.loading = false;
        this.showNotification('حدث خطأ أثناء تحميل العقود', 'error');
      }
    });
  }

  loadEmployees(): void {
    this.employeeService.getAll({ page: 1, pageSize: 1000 }).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.employees = response.data.items.map((emp: any) => ({
            id: emp.id,
            fullName: emp.fullName || `${emp.firstName} ${emp.lastName}`,
            employeeNumber: emp.employeeNumber
          }));
        }
      },
      error: (error) => {
        console.error('Error loading employees:', error);
      }
    });
  }

  // ==================== CRUD Operations ====================

  // Create
  openCreateModal(): void {
    this.isEditMode = false;
    this.contractForm = this.getEmptyForm();
    this.errors = {};
    this.showModal = true;
  }

  // View
  viewContract(id: number): void {
    this.loading = true;
    this.contractService.getById(id).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.selectedContract = response.data;
          this.showViewModal = true;
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading contract:', error);
        this.loading = false;
        this.showNotification('حدث خطأ أثناء تحميل بيانات العقد', 'error');
      }
    });
  }

  // Edit
  editContract(id: number): void {
    this.loading = true;
    this.contractService.getById(id).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.selectedContract = response.data;
          this.isEditMode = true;
          this.contractForm = {
            employeeId: response.data.employeeId,
            contractType: response.data.contractType,
            startDate: this.formatDateForInput(response.data.startDate),
            endDate: response.data.endDate ? this.formatDateForInput(response.data.endDate) : undefined,
            probationMonths: response.data.probationMonths,
            basicSalary: response.data.basicSalary,
            housingAllowance: response.data.housingAllowance,
            transportAllowance: response.data.transportAllowance,
            otherAllowances: response.data.otherAllowances,
            termsAndConditions: response.data.termsAndConditions,
            signedFilePath: response.data.signedFilePath,
            status: response.data.status
          };
          this.errors = {};
          this.showModal = true;
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading contract:', error);
        this.loading = false;
        this.showNotification('حدث خطأ أثناء تحميل بيانات العقد', 'error');
      }
    });
  }

  // Save (Create or Update)
  saveContract(): void {
    if (!this.validateForm()) {
      return;
    }

    this.saving = true;

    if (this.isEditMode && this.selectedContract) {
      const updateDto: UpdateContractDto = {
        contractType: this.contractForm.contractType,
        startDate: this.contractForm.startDate,
        endDate: this.contractForm.endDate,
        probationMonths: this.contractForm.probationMonths,
        basicSalary: this.contractForm.basicSalary,
        housingAllowance: this.contractForm.housingAllowance,
        transportAllowance: this.contractForm.transportAllowance,
        otherAllowances: this.contractForm.otherAllowances,
        termsAndConditions: this.contractForm.termsAndConditions,
        status: this.contractForm.status || ContractStatus.Active,
        signedFilePath: this.contractForm.signedFilePath
      };

      this.contractService.update(this.selectedContract.id, updateDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.showNotification('تم تحديث العقد بنجاح', 'success');
            this.closeModal();
            this.loadContracts();
          } else {
            this.showNotification(response.message || 'حدث خطأ أثناء التحديث', 'error');
          }
          this.saving = false;
        },
        error: (error) => {
          console.error('Error updating contract:', error);
          this.saving = false;
          this.handleApiError(error);
        }
      });
    } else {
      const createDto: CreateContractDto = {
        employeeId: this.contractForm.employeeId,
        contractType: this.contractForm.contractType,
        startDate: this.contractForm.startDate,
        endDate: this.contractForm.endDate,
        probationMonths: this.contractForm.probationMonths,
        basicSalary: this.contractForm.basicSalary,
        housingAllowance: this.contractForm.housingAllowance,
        transportAllowance: this.contractForm.transportAllowance,
        otherAllowances: this.contractForm.otherAllowances,
        termsAndConditions: this.contractForm.termsAndConditions,
        signedFilePath: this.contractForm.signedFilePath
      };

      this.contractService.create(createDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.showNotification('تم إضافة العقد بنجاح', 'success');
            this.closeModal();
            this.loadContracts();
          } else {
            this.showNotification(response.message || 'حدث خطأ أثناء الإضافة', 'error');
          }
          this.saving = false;
        },
        error: (error) => {
          console.error('Error creating contract:', error);
          this.saving = false;
          this.handleApiError(error);
        }
      });
    }
  }

  // Delete
  confirmDelete(contract: ContractListItem): void {
    this.contractToDelete = contract;
    this.showDeleteModal = true;
  }

  deleteContract(): void {
    if (!this.contractToDelete) return;

    this.saving = true;
    this.contractService.delete(this.contractToDelete.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.showNotification('تم حذف العقد بنجاح', 'success');
          this.closeDeleteModal();
          this.loadContracts();
        } else {
          this.showNotification(response.message || 'حدث خطأ أثناء الحذف', 'error');
        }
        this.saving = false;
      },
      error: (error) => {
        console.error('Error deleting contract:', error);
        this.saving = false;
        this.showNotification('حدث خطأ أثناء حذف العقد', 'error');
      }
    });
  }

  // ==================== Modal Controls ====================

  closeModal(): void {
    this.showModal = false;
    this.isEditMode = false;
    this.selectedContract = null;
    this.contractForm = this.getEmptyForm();
    this.errors = {};
  }

  closeViewModal(): void {
    this.showViewModal = false;
    this.selectedContract = null;
  }

  closeDeleteModal(): void {
    this.showDeleteModal = false;
    this.contractToDelete = null;
  }

  // ==================== Form Helpers ====================

  getEmptyForm(): CreateContractDto & { status?: ContractStatus } {
    return {
      employeeId: 0,
      contractType: ContractType.Fixed,
      startDate: this.formatDateForInput(new Date().toISOString()),
      endDate: undefined,
      probationMonths: undefined,
      basicSalary: 0,
      housingAllowance: 0,
      transportAllowance: 0,
      otherAllowances: 0,
      termsAndConditions: '',
      signedFilePath: '',
      status: ContractStatus.Active
    };
  }

  validateForm(): boolean {
    this.errors = {};

    if (!this.contractForm.employeeId || this.contractForm.employeeId === 0) {
      this.errors['employeeId'] = 'يرجى اختيار الموظف';
    }

    if (!this.contractForm.startDate) {
      this.errors['startDate'] = 'تاريخ البداية مطلوب';
    }

    if (this.contractForm.contractType === ContractType.Fixed && !this.contractForm.endDate) {
      this.errors['endDate'] = 'تاريخ النهاية مطلوب للعقود محددة المدة';
    }

    if (this.contractForm.endDate && this.contractForm.startDate) {
      if (new Date(this.contractForm.endDate) <= new Date(this.contractForm.startDate)) {
        this.errors['endDate'] = 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية';
      }
    }

    if (!this.contractForm.basicSalary || this.contractForm.basicSalary <= 0) {
      this.errors['basicSalary'] = 'الراتب الأساسي مطلوب ويجب أن يكون أكبر من صفر';
    }

    if (this.contractForm.housingAllowance < 0) {
      this.errors['housingAllowance'] = 'بدل السكن لا يمكن أن يكون سالباً';
    }

    if (this.contractForm.transportAllowance < 0) {
      this.errors['transportAllowance'] = 'بدل النقل لا يمكن أن يكون سالباً';
    }

    if (this.contractForm.otherAllowances < 0) {
      this.errors['otherAllowances'] = 'البدلات الأخرى لا يمكن أن تكون سالبة';
    }

    return Object.keys(this.errors).length === 0;
  }

  calculateTotalSalary(): number {
    return (this.contractForm.basicSalary || 0) +
           (this.contractForm.housingAllowance || 0) +
           (this.contractForm.transportAllowance || 0) +
           (this.contractForm.otherAllowances || 0);
  }

  formatDateForInput(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toISOString().split('T')[0];
  }

  // ==================== Filter & Pagination ====================

  resetFilters(): void {
    this.filter = {
      page: 1,
      pageSize: 10,
      searchTerm: '',
      status: undefined,
      contractType: undefined
    };
    this.loadContracts();
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.filter.page = page;
      this.loadContracts();
    }
  }

  getPages(): number[] {
    const pages: number[] = [];
    const maxPagesToShow = 5;
    let startPage = Math.max(1, this.filter.page! - Math.floor(maxPagesToShow / 2));
    let endPage = Math.min(this.totalPages, startPage + maxPagesToShow - 1);
    
    if (endPage - startPage + 1 < maxPagesToShow) {
      startPage = Math.max(1, endPage - maxPagesToShow + 1);
    }

    for (let i = startPage; i <= endPage; i++) {197
      pages.push(i);
    }
    return pages;
  }

  getStartRecord(): number {
    return (this.filter.page! - 1) * this.filter.pageSize! + 1;
  }

  getEndRecord(): number {
    return Math.min(this.filter.page! * this.filter.pageSize!, this.totalCount);
  }

  // ==================== UI Helpers ====================

  getStatusClass(status: ContractStatus): string {
    switch (status) {
      case ContractStatus.Active:
        return 'badge badge-success';
      case ContractStatus.Expired:
        return 'badge badge-secondary';
      case ContractStatus.Cancelled:
        return 'badge badge-danger';
      default:
        return 'badge badge-secondary';
    }
  }

  getDaysRemainingClass(days: number): string {
    if (days < 0) return 'text-danger font-weight-bold';
    if (days <= 30) return 'text-warning font-weight-bold';
    return 'text-success';
  }

  getContractTypeText(type: ContractType): string {
    switch (type) {
      case ContractType.Fixed:
        return 'محدد المدة';
      case ContractType.Permanent:
        return 'غير محدد المدة';
      case ContractType.Probation:
        return 'فترة تجربة';
      default:
        return '';
    }
  }

  getStatusText(status: ContractStatus): string {
    switch (status) {
      case ContractStatus.Active:
        return 'ساري';
      case ContractStatus.Expired:
        return 'منتهي';
      case ContractStatus.Cancelled:
        return 'ملغي';
      default:
        return '';
    }
  }

  handleApiError(error: any): void {
    if (error.error?.errors) {
      for (const key of Object.keys(error.error.errors)) {
        this.errors[key.toLowerCase()] = error.error.errors[key].join(', ');
      }
    } else if (error.error?.message) {
      this.showNotification(error.error.message, 'error');
    } else {
      this.showNotification('حدث خطأ غير متوقع', 'error');
    }
  }


}