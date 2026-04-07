// src/app/pages/branches/branches.component.ts

import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import {
  BranchDto,
  BranchListDto,
  BranchFilterDto,
  CreateBranchDto,
  UpdateBranchDto
} from '../../models/branch.model';
import { debounceTime, Subject } from 'rxjs';
import { BranchService } from '../../services/branch/branch.service';

@Component({
  selector: 'app-branches',
  templateUrl: './branches.component.html',
  standalone: false,
  styleUrls: ['./branches.component.scss']
})
export class BranchesComponent implements OnInit {
  
  // Data
  branches: BranchListDto[] = [];
  selectedBranch: BranchDto | null = null;
  headquarters: BranchDto | null = null;
  
  // Pagination
  currentPage = 1;
  pageSize = 10;
  totalCount = 0;
  totalPages = 0;
  
  // Filter
  filter: BranchFilterDto = {
    page: 1,
    pageSize: 10,
    searchTerm: '',
    city: '',
    isActive: undefined,
    isHeadquarters: undefined,
    managerId: undefined
  };
  
  // Search
  searchSubject = new Subject<string>();
  
  // Form
  branchForm!: FormGroup;
  isEditMode = false;
  editingBranchId: number | null = null;
  
  // Loading
  isLoading = false;
  isSubmitting = false;
  isDeleting = false;
  
  // Modals
  showFormModal = false;
  showDeleteModal = false;
  showDetailsModal = false;
  branchToDelete: BranchListDto | null = null;

  // Dropdown
  activeDropdownId: number | null = null;

  // Toast
  toastMessage = '';
  toastType: 'success' | 'error' | 'info' = 'success';
  showToast = false;

  // Cities
  cities: string[] = ['الرياض', 'جدة', 'مكة', 'المدينة', 'الدمام', 'الخبر'];

  constructor(
    private branchService: BranchService,
    private fb: FormBuilder
  ) {
    this.initForm();
  }

  ngOnInit(): void {
    this.loadBranches();
    this.loadHeadquarters();
    this.setupSearch();
  }

  // ═══════════════════════════════════════════════════════════════
  // Form
  // ═══════════════════════════════════════════════════════════════

  private initForm(): void {
    this.branchForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      code: ['', [Validators.required, Validators.maxLength(20), Validators.pattern(/^[A-Z0-9_-]+$/)]],
      address: ['', Validators.maxLength(200)],
      city: ['', Validators.maxLength(50)],
      phone: ['', Validators.maxLength(20)],
      email: ['', [Validators.email, Validators.maxLength(100)]],
      managerId: [null],
      isActive: [true],
      isHeadquarters: [false],
      notes: ['', Validators.maxLength(500)]
    });
  }

  get f() { return this.branchForm.controls; }

  // ═══════════════════════════════════════════════════════════════
  // Search
  // ═══════════════════════════════════════════════════════════════

  private setupSearch(): void {
    this.searchSubject.pipe(debounceTime(400)).subscribe(searchTerm => {
      this.filter.searchTerm = searchTerm;
      this.filter.page = 1;
      this.loadBranches();
    });
  }

  onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchSubject.next(value);
  }

  // ═══════════════════════════════════════════════════════════════
  // Load Data
  // ═══════════════════════════════════════════════════════════════

  loadBranches(): void {
    this.isLoading = true;
    this.filter.page = this.currentPage;
    this.filter.pageSize = this.pageSize;

    this.branchService.getAll(this.filter).subscribe({
      next: (response) => {
        if (response.success) {
          this.branches = response.data.items;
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
      }
    });
  }

  loadHeadquarters(): void {
    this.branchService.getHeadquarters().subscribe({
      next: (response) => {
        if (response.success) {
          this.headquarters = response.data;
        }
      },
      error: () => {}
    });
  }

  loadBranchDetails(id: number): void {
    this.closeDropdown();
    this.branchService.getById(id).subscribe({
      next: (response) => {
        if (response.success) {
          this.selectedBranch = response.data;
          this.showDetailsModal = true;
        } else {
          this.showToastMessage(response.message, 'error');
        }
      },
      error: () => {
        this.showToastMessage('حدث خطأ أثناء تحميل البيانات', 'error');
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // Filter
  // ═══════════════════════════════════════════════════════════════

  applyFilter(): void {
    this.currentPage = 1;
    this.loadBranches();
  }

  resetFilter(): void {
    this.filter = {
      page: 1,
      pageSize: this.pageSize,
      searchTerm: '',
      city: '',
      isActive: undefined,
      isHeadquarters: undefined,
      managerId: undefined
    };
    this.currentPage = 1;
    this.loadBranches();
  }

  onStatusFilterChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.filter.isActive = value === '' ? undefined : value === 'true';
    this.applyFilter();
  }

  onCityFilterChange(event: Event): void {
    this.filter.city = (event.target as HTMLSelectElement).value;
    this.applyFilter();
  }

  // ═══════════════════════════════════════════════════════════════
  // Pagination
  // ═══════════════════════════════════════════════════════════════

  onPageChange(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadBranches();
  }

  onPageSizeChange(event: Event): void {
    this.pageSize = +(event.target as HTMLSelectElement).value;
    this.currentPage = 1;
    this.loadBranches();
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
    this.editingBranchId = null;
    this.branchForm.reset({ isActive: true, isHeadquarters: false });
    this.showFormModal = true;
  }

  openEditModal(branch: BranchListDto): void {
    this.closeDropdown();
    this.isEditMode = true;
    this.editingBranchId = branch.id;
    
    this.branchService.getById(branch.id).subscribe({
      next: (response) => {
        if (response.success) {
          const data = response.data;
          this.branchForm.patchValue({
            name: data.name,
            code: data.code,
            address: data.address,
            city: data.city,
            phone: data.phone,
            email: data.email,
            managerId: data.managerId,
            isActive: data.isActive,
            isHeadquarters: data.isHeadquarters,
            notes: data.notes
          });
          this.showFormModal = true;
        }
      },
      error: () => {
        this.showToastMessage('حدث خطأ أثناء تحميل البيانات', 'error');
      }
    });
  }

  openDeleteModal(branch: BranchListDto): void {
    this.closeDropdown();
    this.branchToDelete = branch;
    this.showDeleteModal = true;
  }

  closeModals(): void {
    this.showFormModal = false;
    this.showDeleteModal = false;
    this.showDetailsModal = false;
    this.branchForm.reset();
    this.editingBranchId = null;
    this.branchToDelete = null;
    this.selectedBranch = null;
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
  // CRUD
  // ═══════════════════════════════════════════════════════════════

  saveBranch(): void {
    if (this.branchForm.invalid) {
      this.branchForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.branchForm.value;

    if (this.isEditMode && this.editingBranchId) {
      const updateDto: UpdateBranchDto = { ...formValue, code: formValue.code.toUpperCase() };

      this.branchService.update(this.editingBranchId, updateDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.showToastMessage(response.message, 'success');
            this.closeModals();
            this.loadBranches();
            this.loadHeadquarters();
          } else {
            this.showToastMessage(response.message, 'error');
          }
          this.isSubmitting = false;
        },
        error: (error) => {
          this.showToastMessage(error.error?.message || 'حدث خطأ', 'error');
          this.isSubmitting = false;
        }
      });
    } else {
      const createDto: CreateBranchDto = { ...formValue, code: formValue.code.toUpperCase() };

      this.branchService.create(createDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.showToastMessage(response.message, 'success');
            this.closeModals();
            this.loadBranches();
            this.loadHeadquarters();
          } else {
            this.showToastMessage(response.message, 'error');
          }
          this.isSubmitting = false;
        },
        error: (error) => {
          this.showToastMessage(error.error?.message || 'حدث خطأ', 'error');
          this.isSubmitting = false;
        }
      });
    }
  }

  deleteBranch(): void {
    if (!this.branchToDelete) return;

    this.isDeleting = true;
    this.branchService.delete(this.branchToDelete.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.showToastMessage(response.message, 'success');
          this.closeModals();
          this.loadBranches();
        } else {
          this.showToastMessage(response.message, 'error');
        }
        this.isDeleting = false;
      },
      error: (error) => {
        this.showToastMessage(error.error?.message || 'حدث خطأ', 'error');
        this.isDeleting = false;
      }
    });
  }

  toggleStatus(branch: BranchListDto): void {
    this.closeDropdown();
    this.branchService.toggleStatus(branch.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.showToastMessage(response.message, 'success');
          this.loadBranches();
        } else {
          this.showToastMessage(response.message, 'error');
        }
      },
      error: (error) => {
        this.showToastMessage(error.error?.message || 'حدث خطأ', 'error');
      }
    });
  }

  setAsHeadquarters(branch: BranchListDto): void {
    this.closeDropdown();
    if (branch.isHeadquarters) {
      this.showToastMessage('هذا الفرع هو الفرع الرئيسي حالياً', 'info');
      return;
    }

    this.branchService.setAsHeadquarters(branch.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.showToastMessage(response.message, 'success');
          this.loadBranches();
          this.loadHeadquarters();
        } else {
          this.showToastMessage(response.message, 'error');
        }
      },
      error: (error) => {
        this.showToastMessage(error.error?.message || 'حدث خطأ', 'error');
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // Code Validation
  // ═══════════════════════════════════════════════════════════════

  checkCodeUnique(): void {
    const code = this.branchForm.get('code')?.value;
    if (!code || code.length < 2) return;

    this.branchService.checkCodeUnique(code, this.editingBranchId || undefined).subscribe({
      next: (response) => {
        if (!response.data) {
          this.branchForm.get('code')?.setErrors({ notUnique: true });
        }
      }
    });
  }

  formatCode(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = input.value.toUpperCase();
    this.branchForm.get('code')?.setValue(input.value);
  }

  // ═══════════════════════════════════════════════════════════════
  // Toast
  // ═══════════════════════════════════════════════════════════════

  showToastMessage(message: string, type: 'success' | 'error' | 'info'): void {
    this.toastMessage = message;
    this.toastType = type;
    this.showToast = true;
    setTimeout(() => this.showToast = false, 3000);
  }

  // ═══════════════════════════════════════════════════════════════
  // Statistics
  // ═══════════════════════════════════════════════════════════════

  get activeBranchesCount(): number {
    return this.branches.filter(b => b.isActive).length;
  }

  get inactiveBranchesCount(): number {
    return this.branches.filter(b => !b.isActive).length;
  }
}