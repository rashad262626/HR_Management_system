import { Component, OnInit } from '@angular/core';
interface StatsCard {
  title: string;
  value: number;
  icon: string;
  color: string;
  bgColor: string;
  trend: number;
  trendLabel: string;
}

interface Activity {
  user: string;
  action: string;
  time: string;
  icon: string;
  iconBg: string;
}

interface PendingRequest {
  employee: string;
  type: string;
  duration: string;
  date: string;
  status: string;
  avatar: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: false,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  
  Math = Math;

  statsCards: StatsCard[] = [
    {
      title: 'إجمالي الموظفين',
      value: 248,
      icon: 'fas fa-users',
      color: '#3b82f6',
      bgColor: 'rgba(59, 130, 246, 0.1)',
      trend: 12,
      trendLabel: 'من الشهر الماضي'
    },
    {
      title: 'الموظفون النشطون',
      value: 235,
      icon: 'fas fa-user-check',
      color: '#10b981',
      bgColor: 'rgba(16, 185, 129, 0.1)',
      trend: 5,
      trendLabel: 'من الأسبوع الماضي'
    },
    {
      title: 'طلبات الإجازات',
      value: 18,
      icon: 'fas fa-calendar-check',
      color: '#f59e0b',
      bgColor: 'rgba(245, 158, 11, 0.1)',
      trend: -3,
      trendLabel: 'من الأسبوع الماضي'
    },
    {
      title: 'أذونات الخروج',
      value: 7,
      icon: 'fas fa-door-open',
      color: '#ef4444',
      bgColor: 'rgba(239, 68, 68, 0.1)',
      trend: 2,
      trendLabel: 'اليوم'
    }
  ];

  recentActivities: Activity[] = [
    {
      user: 'أحمد محمد',
      action: 'قدم طلب إجازة سنوية لمدة 5 أيام',
      time: 'منذ 10 دقائق',
      icon: 'fas fa-calendar-plus',
      iconBg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)'
    },
    {
      user: 'فاطمة علي',
      action: 'تم الموافقة على طلب إذن الخروج',
      time: 'منذ 30 دقيقة',
      icon: 'fas fa-check-circle',
      iconBg: 'linear-gradient(135deg, #10b981, #059669)'
    },
    {
      user: 'محمد خالد',
      action: 'قام بتحديث بيانات الموظف',
      time: 'منذ ساعة',
      icon: 'fas fa-user-edit',
      iconBg: 'linear-gradient(135deg, #f59e0b, #d97706)'
    },
    {
      user: 'سارة أحمد',
      action: 'رفعت شهادة صحية جديدة',
      time: 'منذ ساعتين',
      icon: 'fas fa-file-medical',
      iconBg: 'linear-gradient(135deg, #8b5cf6, #7c3aed)'
    },
    {
      user: 'عمر حسن',
      action: 'تم إنشاء عقد عمل جديد',
      time: 'منذ 3 ساعات',
      icon: 'fas fa-file-signature',
      iconBg: 'linear-gradient(135deg, #ec4899, #db2777)'
    }
  ];

  pendingRequests: PendingRequest[] = [
    {
      employee: 'خالد محمود',
      type: 'إجازة سنوية',
      duration: '5 أيام',
      date: '2024-02-15',
      status: 'pending',
      avatar: 'خ'
    },
    {
      employee: 'نورة عبدالله',
      type: 'إجازة مرضية',
      duration: '3 أيام',
      date: '2024-02-18',
      status: 'pending',
      avatar: 'ن'
    },
    {
      employee: 'ياسر أحمد',
      type: 'إذن خروج',
      duration: '2 ساعة',
      date: '2024-02-10',
      status: 'pending',
      avatar: 'ي'
    }
  ];

  quickStats = [
    { label: 'العقود المنتهية قريباً', value: 5, color: '#ef4444' },
    { label: 'الشهادات المنتهية', value: 3, color: '#f59e0b' },
    { label: 'الموظفون الجدد هذا الشهر', value: 8, color: '#10b981' }
  ];

  ngOnInit(): void {}
}