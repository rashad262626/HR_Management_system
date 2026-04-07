// src/app/features/organization-units/organization-units.component.ts

import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { OrganizationUnitType, OrganizationUnitTypeLabels } from '../../models/organization-unit-type.enum';
import { OrganizationUnitListDto, OrganizationUnitDto, BranchOrganizationTreeDto, OrganizationUnitLookupDto, OrganizationUnitFilterDto, OrganizationUnitTreeDto, UpdateOrganizationUnitDto, CreateOrganizationUnitDto } from '../../models/organization-unit.model';
import { OrganizationUnitService } from '../../services/organization-unit.servic/organization-unit.servic.service';



@Component({
  selector: 'app-organization-units',
  templateUrl: './organization-units.component.html',
  styleUrls: ['./organization-units.component.scss'],
  standalone:false,
})
export class OrganizationUnitsComponent implements OnInit, OnDestroy {

  private destroy$ = new Subject<void>();

  // ═══════════════════════════════════════════════════════════════
  // البيانات
  // ═══════════════════════════════════════════════════════════════
  
  units: OrganizationUnitListDto[] = [];
  selectedUnit: OrganizationUnitDto | null = null;
  treeData: BranchOrganizationTreeDto[] = [];
  parentUnits: OrganizationUnitLookupDto[] = [];
  
  // للـ Dropdowns
  branches: { id: number; name: string }[] = [];
  unitTypes = [
    { value: OrganizationUnitType.Administration, label: 'إدارة' },
    { value: OrganizationUnitType.Department, label: 'قسم' },
    { value: OrganizationUnitType.Unit, label: 'وحدة' }
  ];

  // ═══════════════════════════════════════════════════════════════
  // حالة الـ UI
  // ═══════════════════════════════════════════════════════════════
  
  loading = false;
  saving = false;
  showModal = false;
  showDeleteModal = false;
  showDetailsModal = false;
  isEditMode = false;
  viewMode: 'table' | 'tree' = 'table';
  
  // ═══════════════════════════════════════════════════════════════
  // الفلترة والترقيم
  // ═══════════════════════════════════════════════════════════════
  
  filter: OrganizationUnitFilterDto = {
    page: 1,
    pageSize: 10,
    searchTerm: '',
    isActive: undefined
  };
  
  totalCount = 0;
  totalPages = 0;

  // ═══════════════════════════════════════════════════════════════
  // الإحصائيات
  // ═══════════════════════════════════════════════════════════════
  
  statsData = {
    total: 0,
    administrations: 0,
    departments: 0,
    units: 0
  };

  // ═══════════════════════════════════════════════════════════════
  // النموذج
  // ═══════════════════════════════════════════════════════════════
  
  unitForm!: FormGroup;
  searchControl = '';

  // ═══════════════════════════════════════════════════════════════
  // الإشعارات
  // ═══════════════════════════════════════════════════════════════
  
  notification = { 
    show: false, 
    message: '', 
    type: 'success' as 'success' | 'error' | 'warning' 
  };

  constructor(
    private fb: FormBuilder,
    private organizationUnitService: OrganizationUnitService
  ) {
    this.initForm();
  }

  ngOnInit(): void {
    this.loadUnits();
    this.loadBranches();
    this.loadTree();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ═══════════════════════════════════════════════════════════════
  // تهيئة النموذج
  // ═══════════════════════════════════════════════════════════════

  private initForm(): void {
    this.unitForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      code: ['', [Validators.required, Validators.maxLength(20), Validators.pattern(/^[A-Z0-9_-]+$/)]],
      unitType: [OrganizationUnitType.Department, Validators.required],
      branchId: [null, Validators.required],
      parentId: [null],
      managerId: [null],
      displayOrder: [0],
      description: ['', Validators.maxLength(500)],
      isActive: [true]
    });

    // عند تغيير الفرع، تحديث قائمة الوحدات الأعلى
    this.unitForm.get('branchId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(branchId => {
        if (branchId) {
          this.loadParentUnits(branchId);
        } else {
          this.parentUnits = [];
        }
        // إعادة تعيين الوحدة الأعلى عند تغيير الفرع
        this.unitForm.patchValue({ parentId: null }, { emitEvent: false });
      });
  }

  // ═══════════════════════════════════════════════════════════════
  // تحميل البيانات
  // ═══════════════════════════════════════════════════════════════

  loadUnits(): void {
    this.loading = true;
    this.organizationUnitService.getAll(this.filter)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.units = response.data.items;
            this.totalCount = response.data.totalCount;
            this.totalPages = Math.ceil(this.totalCount / this.filter.pageSize!);
            this.calculateStats();
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading units:', error);
          this.showNotification('حدث خطأ أثناء تحميل البيانات', 'error');
          this.loading = false;
        }
      });
  }

  loadTree(): void {
    this.organizationUnitService.getFullTree()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.treeData = response.data;
            // تعيين expanded = false لجميع العقد
            this.treeData.forEach(branch => {
              this.initTreeNodes(branch.organizationUnits);
            });
          }
        },
        error: (error) => console.error('Error loading tree:', error)
      });
  }

  private initTreeNodes(nodes: OrganizationUnitTreeDto[]): void {
    nodes.forEach(node => {
      node.expanded = false;
      if (node.children && node.children.length > 0) {
        this.initTreeNodes(node.children);
      }
    });
  }

  loadBranches(): void {
    // TODO: استدعاء BranchService الحقيقي
    // مؤقتاً - بيانات وهمية
    this.branches = [
      { id: 1, name: 'الفرع الرئيسي' },
      { id: 2, name: 'فرع جدة' },
      { id: 3, name: 'فرع الدمام' }
    ];
  }

  loadParentUnits(branchId: number): void {
    this.organizationUnitService.getLookup(branchId, undefined, true)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            // استبعاد الوحدة الحالية من القائمة عند التعديل
            const currentId = this.selectedUnit?.id;
            this.parentUnits = response.data.filter(u => u.id !== currentId);
          }
        },
        error: (error) => console.error('Error loading parent units:', error)
      });
  }

  // ═══════════════════════════════════════════════════════════════
  // حساب الإحصائيات
  // ═══════════════════════════════════════════════════════════════

  private calculateStats(): void {
    this.statsData.total = this.totalCount;
    this.statsData.administrations = this.units.filter(
      u => u.unitType === OrganizationUnitType.Administration
    ).length;
    this.statsData.departments = this.units.filter(
      u => u.unitType === OrganizationUnitType.Department
    ).length;
    this.statsData.units = this.units.filter(
      u => u.unitType === OrganizationUnitType.Unit
    ).length;
  }

  // ═══════════════════════════════════════════════════════════════
  // البحث والفلترة
  // ═══════════════════════════════════════════════════════════════

  onSearch(): void {
    this.filter.searchTerm = this.searchControl;
    this.filter.page = 1;
    this.loadUnits();
  }

  onFilterChange(): void {
    this.filter.page = 1;
    this.loadUnits();
  }

  clearFilters(): void {
    this.filter = {
      page: 1,
      pageSize: 10,
      searchTerm: '',
      isActive: undefined,
      branchId: undefined,
      unitType: undefined
    };
    this.searchControl = '';
    this.loadUnits();
  }

  // ═══════════════════════════════════════════════════════════════
  // الترقيم (Pagination)
  // ═══════════════════════════════════════════════════════════════

  onPageChange(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.filter.page = page;
    this.loadUnits();
  }

  onPageSizeChange(): void {
    this.filter.page = 1;
    this.loadUnits();
  }

  get pages(): number[] {
    const pages: number[] = [];
    const maxPages = 5;
    let start = Math.max(1, this.filter.page! - Math.floor(maxPages / 2));
    let end = Math.min(this.totalPages, start + maxPages - 1);
    
    if (end - start + 1 < maxPages) {
      start = Math.max(1, end - maxPages + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  // ═══════════════════════════════════════════════════════════════
  // عمليات CRUD
  // ═══════════════════════════════════════════════════════════════

  openCreateModal(): void {
    this.isEditMode = false;
    this.selectedUnit = null;
    this.parentUnits = [];
    this.unitForm.reset({
      unitType: OrganizationUnitType.Department,
      displayOrder: 0,
      isActive: true
    });
    this.showModal = true;
  }

  openEditModal(unit: OrganizationUnitListDto): void {
    this.openEditModalById(unit.id);
  }

  openEditModalById(id: number): void {
    this.isEditMode = true;
    this.loading = true;

    this.organizationUnitService.getById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.selectedUnit = response.data;
            
            // تحميل الوحدات الأعلى للفرع المحدد أولاً
            this.organizationUnitService.getLookup(response.data.branchId, undefined, true)
              .pipe(takeUntil(this.destroy$))
              .subscribe({
                next: (lookupResponse) => {
                  if (lookupResponse.success && lookupResponse.data) {
                    // استبعاد الوحدة الحالية
                    this.parentUnits = lookupResponse.data.filter(u => u.id !== id);
                  }
                  
                  // تعبئة النموذج
                  this.unitForm.patchValue({
                    name: response.data!.name,
                    code: response.data!.code,
                    unitType: response.data!.unitType,
                    branchId: response.data!.branchId,
                    parentId: response.data!.parentId,
                    managerId: response.data!.managerId,
                    displayOrder: response.data!.displayOrder,
                    description: response.data!.description,
                    isActive: response.data!.isActive
                  });
                  
                  this.showModal = true;
                  this.loading = false;
                },
                error: () => {
                  this.loading = false;
                }
              });
          } else {
            this.loading = false;
          }
        },
        error: (error) => {
          console.error('Error loading unit:', error);
          this.showNotification('حدث خطأ أثناء تحميل البيانات', 'error');
          this.loading = false;
        }
      });
  }

  openDetailsModal(unit: OrganizationUnitListDto): void {
    this.openDetailsModalById(unit.id);
  }

  openDetailsModalById(id: number): void {
    this.loading = true;
    
    this.organizationUnitService.getById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.selectedUnit = response.data;
            this.showDetailsModal = true;
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading unit details:', error);
          this.showNotification('حدث خطأ أثناء تحميل التفاصيل', 'error');
          this.loading = false;
        }
      });
  }

  openDeleteModal(unit: OrganizationUnitListDto): void {
    this.organizationUnitService.getById(unit.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.selectedUnit = response.data;
            this.showDeleteModal = true;
          }
        },
        error: (error) => {
          console.error('Error:', error);
        }
      });
  }

  closeModal(): void {
    this.showModal = false;
    this.showDeleteModal = false;
    this.showDetailsModal = false;
    this.selectedUnit = null;
    this.parentUnits = [];
  }

  saveUnit(): void {
    if (this.unitForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    this.saving = true;
    const formValue = this.unitForm.value;

    if (this.isEditMode && this.selectedUnit) {
      const updateDto: UpdateOrganizationUnitDto = {
        name: formValue.name,
        code: formValue.code.toUpperCase(),
        unitType: formValue.unitType,
        branchId: formValue.branchId,
        parentId: formValue.parentId,
        managerId: formValue.managerId,
        level: this.calculateLevel(formValue.parentId),
        displayOrder: formValue.displayOrder || 0,
        description: formValue.description,
        isActive: formValue.isActive
      };

      this.organizationUnitService.update(this.selectedUnit.id, updateDto)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.closeModal();
              this.loadUnits();
              this.loadTree();
              this.showNotification('تم تحديث الوحدة التنظيمية بنجاح', 'success');
            } else {
              this.showNotification(response.message || 'حدث خطأ', 'error');
            }
            this.saving = false;
          },
          error: (error) => {
            console.error('Error updating unit:', error);
            this.showNotification(error.message || 'حدث خطأ أثناء التحديث', 'error');
            this.saving = false;
          }
        });
    } else {
      const createDto: CreateOrganizationUnitDto = {
        name: formValue.name,
        code: formValue.code.toUpperCase(),
        unitType: formValue.unitType,
        branchId: formValue.branchId,
        parentId: formValue.parentId,
        managerId: formValue.managerId,
        level: this.calculateLevel(formValue.parentId),
        displayOrder: formValue.displayOrder || 0,
        description: formValue.description,
        isActive: formValue.isActive ?? true
      };

      this.organizationUnitService.create(createDto)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.closeModal();
              this.loadUnits();
              this.loadTree();
              this.showNotification('تم إنشاء الوحدة التنظيمية بنجاح', 'success');
            } else {
              this.showNotification(response.message || 'حدث خطأ', 'error');
            }
            this.saving = false;
          },
          error: (error) => {
            console.error('Error creating unit:', error);
            this.showNotification(error.message || 'حدث خطأ أثناء الإنشاء', 'error');
            this.saving = false;
          }
        });
    }
  }

  deleteUnit(): void {
    if (!this.selectedUnit) return;

    this.saving = true;
    this.organizationUnitService.delete(this.selectedUnit.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.closeModal();
            this.loadUnits();
            this.loadTree();
            this.showNotification('تم حذف الوحدة التنظيمية بنجاح', 'success');
          } else {
            this.showNotification(response.message || 'لا يمكن حذف الوحدة', 'error');
          }
          this.saving = false;
        },
        error: (error) => {
          console.error('Error deleting unit:', error);
          this.showNotification(error.message || 'لا يمكن حذف الوحدة', 'error');
          this.saving = false;
        }
      });
  }

  toggleStatus(unit: OrganizationUnitListDto): void {
    this.organizationUnitService.toggleStatus(unit.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadUnits();
            this.showNotification(response.message || 'تم تغيير الحالة بنجاح', 'success');
          } else {
            this.showNotification(response.message || 'حدث خطأ', 'error');
          }
        },
        error: (error) => {
          console.error('Error toggling status:', error);
          this.showNotification('حدث خطأ أثناء تغيير الحالة', 'error');
          // إعادة تحميل لإرجاع الحالة الأصلية
          this.loadUnits();
        }
      });
  }

  editFromDetails(): void {
    if (this.selectedUnit) {
      const id = this.selectedUnit.id;
      this.showDetailsModal = false;
      this.selectedUnit = null;
      setTimeout(() => {
        this.openEditModalById(id);
      }, 100);
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // Tree View
  // ═══════════════════════════════════════════════════════════════

  toggleView(mode: 'table' | 'tree'): void {
    this.viewMode = mode;
    if (mode === 'tree' && this.treeData.length === 0) {
      this.loadTree();
    }
  }

  toggleTreeNode(node: OrganizationUnitTreeDto, event: Event): void {
    event.stopPropagation();
    node.expanded = !node.expanded;
  }

  selectTreeNode(node: OrganizationUnitTreeDto): void {
    this.openDetailsModalById(node.id);
  }

  editTreeNode(node: OrganizationUnitTreeDto, event: Event): void {
    event.stopPropagation();
    this.openEditModalById(node.id);
  }

  // ═══════════════════════════════════════════════════════════════
  // مساعدات
  // ═══════════════════════════════════════════════════════════════

  private calculateLevel(parentId: number | null): number {
    if (!parentId) return 1;
    const parent = this.parentUnits.find(u => u.id === parentId);
    return parent ? parent.level + 1 : 1;
  }

  private markFormGroupTouched(): void {
    Object.keys(this.unitForm.controls).forEach(key => {
      this.unitForm.get(key)?.markAsTouched();
    });
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.unitForm.get(fieldName);
    return field ? field.invalid && field.touched : false;
  }

  getFieldError(fieldName: string): string {
    const field = this.unitForm.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.errors['required']) return 'هذا الحقل مطلوب';
    if (field.errors['maxlength']) return `الحد الأقصى ${field.errors['maxlength'].requiredLength} حرف`;
    if (field.errors['pattern']) return 'الصيغة غير صحيحة (أحرف إنجليزية كبيرة وأرقام فقط)';
    
    return 'قيمة غير صحيحة';
  }

  getUnitTypeLabel(type: OrganizationUnitType): string {
    return OrganizationUnitTypeLabels[type] || 'غير معروف';
  }

  getUnitTypeClass(type: OrganizationUnitType): string {
    switch (type) {
      case OrganizationUnitType.Administration: return 'badge-administration';
      case OrganizationUnitType.Department: return 'badge-department';
      case OrganizationUnitType.Unit: return 'badge-unit';
      default: return '';
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // الإشعارات
  // ═══════════════════════════════════════════════════════════════

  showNotification(message: string, type: 'success' | 'error' | 'warning'): void {
    this.notification = { show: true, message, type };
    setTimeout(() => {
      this.notification.show = false;
    }, 4000);
  }

  // ═══════════════════════════════════════════════════════════════
  // التصدير والطباعة
  // ═══════════════════════════════════════════════════════════════

  exportToExcel(): void {
    // TODO: تنفيذ التصدير
    this.showNotification('جاري تطوير هذه الميزة', 'warning');
  }

  printTable(): void {
    window.print();
  }

  // ═══════════════════════════════════════════════════════════════
  // Track By للأداء
  // ═══════════════════════════════════════════════════════════════

  trackByUnitId(index: number, unit: OrganizationUnitListDto): number {
    return unit.id;
  }

  trackByNodeId(index: number, node: OrganizationUnitTreeDto): number {
    return node.id;
  }

  trackByBranchId(index: number, branch: BranchOrganizationTreeDto): number {
    return branch.branchId;
  }
}