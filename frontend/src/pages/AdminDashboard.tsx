import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Users,
  GraduationCap,
  BookOpen,
  DollarSign,
  TrendingUp,
  Calendar,
  FileText,
  Download,
  ChevronRight,
  ChevronLeft,
  ArrowUpRight,
  Mail,
  Phone,
  Shield,
  UserCheck,
  Loader2,
  Check,
  X,
  Plus,
  Trash2,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { UserAvatar } from "@/components/UserAvatar";
import { enrollmentService, userService, dashboardService, subjectService, scheduleService, paymentService, uploadsBaseUrl, type AdminEnrollment, type AdminUser, type AdminSchedule, type DashboardStats } from "@/services/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const AVAILABILITY_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const AVAILABILITY_TIME_SLOTS = [
  "08:00", "09:00", "10:00", "11:00", "12:00",
  "13:00", "14:00", "15:00", "16:00", "17:00", "18:00",
];
function formatTime12h(hhmm: string) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = h % 12 || 12;
  const ampm = h < 12 ? "AM" : "PM";
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}
function buildAvailabilityString(days: string[], start: string, end: string): string {
  if (days.length === 0 || !start || !end) return "";
  return `${days.join(", ")} ${formatTime12h(start)} - ${formatTime12h(end)}`;
}

type PaymentForExport = { _id: string; referenceNumber?: string; amount: number; status: string; createdAt?: string; paymentMethod?: string; student?: { firstName?: string; lastName?: string } };

const handleExportAll = (enrollmentsList: AdminEnrollment[], usersList: AdminUser[], paymentsList: PaymentForExport[]) => {
  let csvContent = "=== Bee Bright Tutorial Center — Full Report ===\nGenerated: " + new Date().toLocaleString() + "\n\n";

  csvContent += "--- ENROLLMENTS ---\nName,Grade,Subject,Date,Status\n";
  (enrollmentsList || []).forEach((e: AdminEnrollment) => {
    const name = e.student ? `${e.student.firstName} ${e.student.lastName}`.trim() : "—";
    const grade = e.student?.gradeLevel ?? "—";
    const subject = e.selectedSubjects?.map((s) => s.name).join("; ") || "—";
    const date = formatEnrollmentDate(e.enrollmentDate || e.createdAt);
    const status = enrollmentStatusLabel(e.status);
    csvContent += `${name},${grade},${subject},${date},${status}\n`;
  });

  csvContent += "\n--- PENDING PAYMENTS ---\nReference,Student,Amount,Status,Date,Method\n";
  (paymentsList || []).forEach((p) => {
    const studentName = p.student ? [p.student.firstName, p.student.lastName].filter(Boolean).join(" ").trim() : "—";
    const date = p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "—";
    csvContent += `${p.referenceNumber ?? p._id},${studentName},₱${p.amount ?? 0},${p.status},${date},${p.paymentMethod ?? "—"}\n`;
  });

  csvContent += "\n--- USERS ---\nName,Role,Email,Phone,Status\n";
  (usersList || []).forEach((u: AdminUser) => {
    const name = `${u.firstName || ""} ${u.lastName || ""}`.trim() || "—";
    const status = u.isActive ? "active" : "inactive";
    csvContent += `${name},${u.role},${u.email},${u.phone || "—"},${status}\n`;
  });

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `beebright_full_report_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success("Full report exported!");
};

function formatEnrollmentDate(d: string | undefined): string {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return "—";
  }
}

function enrollmentStatusLabel(status: string): string {
  const map: Record<string, string> = {
    active: "confirmed",
    pending: "pending",
    completed: "completed",
    cancelled: "cancelled",
  };
  return map[status] || status;
}

function paymentStatusLabel(paymentStatus: string): string {
  const map: Record<string, string> = {
    pending: "Pending",
    pending_verification: "Pending review",
    paid: "Paid",
    failed: "Failed",
    partial: "Partial",
  };
  return map[paymentStatus] || paymentStatus;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [enrollments, setEnrollments] = useState<AdminEnrollment[]>([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(true);
  const [enrollmentsError, setEnrollmentsError] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [viewEnrollmentId, setViewEnrollmentId] = useState<string | null>(null);
  type ViewEnrollmentData = {
    enrollment: AdminEnrollment & { student?: AdminEnrollment["student"] & { guardianName?: string; guardianPhone?: string } };
    payments: { _id: string; referenceNumber?: string; amount: number; status: string; gcashDetails?: { mobileNumber?: string; transactionId?: string; screenshotUrl?: string }; createdAt?: string }[];
  } | null;
  const [viewEnrollmentData, setViewEnrollmentData] = useState<ViewEnrollmentData>(null);
  const [viewEnrollmentLoading, setViewEnrollmentLoading] = useState(false);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);

  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [schedules, setSchedules] = useState<AdminSchedule[]>([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  type PendingPaymentItem = {
    _id: string;
    referenceNumber?: string;
    amount: number;
    status: string;
    paymentMethod?: string;
    createdAt?: string;
    student?: { firstName?: string; lastName?: string; email?: string; phone?: string };
  };
  const [pendingPayments, setPendingPayments] = useState<{ payments: PendingPaymentItem[] }>({ payments: [] });
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleOptionsLoading, setScheduleOptionsLoading] = useState(false);
  const [scheduleSlotsLoading, setScheduleSlotsLoading] = useState(false);
  const [scheduleSubmitLoading, setScheduleSubmitLoading] = useState(false);
  const [scheduleDeletingId, setScheduleDeletingId] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedSchedule, setSelectedSchedule] = useState<AdminSchedule | null>(null);
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<string[]>([]);
  const [scheduleBulkDeleting, setScheduleBulkDeleting] = useState(false);
  const [scheduleStudents, setScheduleStudents] = useState<{ _id: string; name: string; enrolledSubjects: { _id: string; name: string; code?: string }[] }[]>([]);
  const [scheduleTutors, setScheduleTutors] = useState<{ _id: string; name: string; email?: string }[]>([]);
  /** Per-day available slots (only days with slots). Key = day 0-6 string. */
  const [scheduleSlotsByDay, setScheduleSlotsByDay] = useState<Record<string, { startTime: string; endTime: string }[]>>({});
  const [scheduleForm, setScheduleForm] = useState({
    studentId: "",
    subjectId: "",
    tutorId: "",
    /** Selected time per day. Only days with a selection. daySlots[day] = { startTime, endTime }. */
    daySlots: {} as Record<number, { startTime: string; endTime: string } | null>,
  });
  /** Enrollment start for selected student: used for slot lookup and display. 1-month subscription starts this day. */
  const [scheduleEnrollmentStart, setScheduleEnrollmentStart] = useState<{ display: string; monthStart: string } | null>(null);

  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [addStudentSubmitting, setAddStudentSubmitting] = useState(false);
  const [addStudentPrograms, setAddStudentPrograms] = useState<{ _id: string; name: string; code?: string; price?: number }[]>([]);
  const [addStudentForm, setAddStudentForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    gradeLevel: "",
    guardianName: "",
    guardianPhone: "",
    selectedSubjectIds: [] as string[],
    paymentOption: "full" as "full" | "down",
    totalFee: "",
    paymentStatus: "paid" as string,
    status: "active" as string,
    enrollmentDate: new Date().toISOString().slice(0, 10),
  });

  const GRADE_LEVELS = ["Toddler", "Pre-Kindergarten", "Kindergarten", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7", "Grade 8", "Grade 9", "Grade 10"];
  const PAYMENT_STATUS_OPTIONS = [
    { value: "pending", label: "Pending" },
    { value: "pending_verification", label: "Pending verification" },
    { value: "paid", label: "Paid" },
  ];
  const ENROLLMENT_STATUS_OPTIONS = [
    { value: "pending", label: "Pending" },
    { value: "active", label: "Active" },
  ];

  const [addAdminOpen, setAddAdminOpen] = useState(false);
  const [addAdminSubmitting, setAddAdminSubmitting] = useState(false);
  const [addAdminForm, setAddAdminForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    password: "",
    phone: "",
  });

  const [addTutorOpen, setAddTutorOpen] = useState(false);
  const [addTutorSubmitting, setAddTutorSubmitting] = useState(false);
  const [subjectsList, setSubjectsList] = useState<{ _id: string; name: string; code?: string }[]>([]);
  const [addTutorForm, setAddTutorForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    password: "",
    phone: "",
    subjectsTaught: [] as string[],
    employmentType: "full-time" as "full-time" | "part-time",
    availability: "",
    availabilityDays: [] as string[],
    availabilityStart: "",
    availabilityEnd: "",
  });
  useEffect(() => {
    if (addStudentOpen) {
      subjectService.getAllSubjects().then((res) => {
        if (res.data?.success && Array.isArray(res.data.subjects)) {
          setAddStudentPrograms(res.data.subjects);
        }
      }).catch(() => setAddStudentPrograms([]));
    }
  }, [addStudentOpen]);

  useEffect(() => {
    if (addTutorOpen) {
      subjectService.getAllSubjects().then((res) => {
        if (res.data?.success && Array.isArray(res.data.subjects)) {
          setSubjectsList(res.data.subjects);
        }
      }).catch(() => setSubjectsList([]));
    }
  }, [addTutorOpen]);

  useEffect(() => {
    if (scheduleModalOpen) {
      setScheduleOptionsLoading(true);
      scheduleService.getOptions()
        .then((res) => {
          if (res.data?.success && Array.isArray(res.data.students)) {
            setScheduleStudents(res.data.students);
          } else {
            setScheduleStudents([]);
          }
        })
        .catch(() => setScheduleStudents([]))
        .finally(() => setScheduleOptionsLoading(false));
      setScheduleForm({
        studentId: "",
        subjectId: "",
        tutorId: "",
        daySlots: {},
      });
      setScheduleEnrollmentStart(null);
      setScheduleTutors([]);
      setScheduleSlotsByDay({});
    }
  }, [scheduleModalOpen]);

  useEffect(() => {
    if (!scheduleForm.subjectId) {
      setScheduleTutors([]);
      return;
    }
    scheduleService.getTutorsBySubject(scheduleForm.subjectId)
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.tutors)) {
          setScheduleTutors(res.data.tutors);
        } else {
          setScheduleTutors([]);
        }
      })
      .catch(() => setScheduleTutors([]));
  }, [scheduleForm.subjectId]);

  useEffect(() => {
    if (!scheduleForm.studentId) {
      setScheduleEnrollmentStart(null);
      return;
    }
    enrollmentService.getEnrollmentByStudent(scheduleForm.studentId)
      .then((res) => {
        if (res.data?.success && res.data.enrollment) {
          const en = res.data.enrollment as { startDate?: string; paymentVerifiedAt?: string; enrollmentDate?: string; updatedAt?: string; createdAt?: string };
          const raw = en.startDate || en.paymentVerifiedAt || en.enrollmentDate || en.updatedAt || en.createdAt;
          const d = raw ? new Date(raw) : new Date();
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          setScheduleEnrollmentStart({
            display: `${y}-${m}-${day}`,
            monthStart: `${y}-${m}-01`,
          });
        } else {
          setScheduleEnrollmentStart(null);
        }
      })
      .catch(() => setScheduleEnrollmentStart(null));
  }, [scheduleForm.studentId]);

  useEffect(() => {
    const { tutorId, studentId } = scheduleForm;
    const monthStart = scheduleEnrollmentStart?.monthStart;
    if (!tutorId || !monthStart) {
      setScheduleSlotsByDay({});
      return;
    }
    setScheduleSlotsLoading(true);
    scheduleService.getAvailableSlotsByDay(tutorId, monthStart, studentId || undefined)
      .then((res) => {
        if (res.data?.success && res.data.slotsByDay && typeof res.data.slotsByDay === "object") {
          setScheduleSlotsByDay(res.data.slotsByDay as Record<string, { startTime: string; endTime: string }[]>);
        } else {
          setScheduleSlotsByDay({});
        }
      })
      .catch(() => setScheduleSlotsByDay({}))
      .finally(() => setScheduleSlotsLoading(false));
  }, [scheduleForm.tutorId, scheduleForm.studentId, scheduleEnrollmentStart?.monthStart]);

  const fetchEnrollments = () => {
    setEnrollmentsError(null);
    enrollmentService
      .getAllEnrollments()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.enrollments)) {
          setEnrollments(res.data.enrollments);
        }
      })
      .catch((err) => {
        setEnrollmentsError(err.response?.data?.message || "Failed to load enrollments");
        toast.error("Failed to load enrollments");
      })
      .finally(() => setEnrollmentsLoading(false));
  };

  const fetchUsers = () => {
    setUsersError(null);
    userService
      .getAllUsers()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.users)) {
          setUsers(res.data.users);
        }
      })
      .catch((err) => {
        setUsersError(err.response?.data?.message || "Failed to load users");
        toast.error("Failed to load users");
      })
      .finally(() => setUsersLoading(false));
  };

  useEffect(() => {
    let cancelled = false;
    setEnrollmentsLoading(true);
    fetchEnrollments();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setUsersLoading(true);
    fetchUsers();
  }, []);

  useEffect(() => {
    dashboardService
      .getStats()
      .then((res) => {
        if (res.data?.success && res.data?.stats) {
          setDashboardStats(res.data.stats);
        }
      })
      .catch(() => setDashboardStats(null))
      .finally(() => setStatsLoading(false));
  }, []);

  const fetchSchedules = () => {
    setSchedulesLoading(true);
    scheduleService
      .list()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.schedules)) {
          setSchedules(res.data.schedules);
        } else {
          setSchedules([]);
        }
      })
      .catch(() => setSchedules([]))
      .finally(() => setSchedulesLoading(false));
  };
  useEffect(() => {
    fetchSchedules();
  }, []);

  const fetchPendingPayments = () => {
    setPaymentsLoading(true);
    paymentService
      .getPendingPayments()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.payments)) {
          setPendingPayments({ payments: res.data.payments });
        } else {
          setPendingPayments({ payments: [] });
        }
      })
      .catch(() => setPendingPayments({ payments: [] }))
      .finally(() => setPaymentsLoading(false));
  };
  useEffect(() => {
    fetchPendingPayments();
  }, []);

  useEffect(() => {
    if (!viewEnrollmentId) {
      setViewEnrollmentData(null);
      return;
    }
    setViewEnrollmentLoading(true);
    enrollmentService
      .getEnrollmentById(viewEnrollmentId)
      .then((res) => {
        if (res.data?.success && res.data?.enrollment) {
          setViewEnrollmentData({
            enrollment: res.data.enrollment,
            payments: res.data.payments || [],
          });
        }
      })
      .catch(() => {
        toast.error("Failed to load enrollment details");
        setViewEnrollmentId(null);
      })
      .finally(() => setViewEnrollmentLoading(false));
  }, [viewEnrollmentId]);

  const handleAcceptEnrollment = async (enrollmentId: string) => {
    setVerifyingId(enrollmentId);
    try {
      const res = await enrollmentService.verifyEnrollmentPayment(enrollmentId, true);
      if (res.data?.success) {
        toast.success("Enrollment accepted. Student is officially enrolled.");
        fetchEnrollments();
      } else {
        toast.error(res.data?.message || "Failed to accept enrollment");
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to accept enrollment";
      toast.error(msg);
    } finally {
      setVerifyingId(null);
    }
  };

  const handleRejectEnrollment = async (enrollmentId: string) => {
    setVerifyingId(enrollmentId);
    try {
      const res = await enrollmentService.verifyEnrollmentPayment(enrollmentId, false);
      if (res.data?.success) {
        toast.success("Enrollment rejected.");
        fetchEnrollments();
      } else {
        toast.error(res.data?.message || "Failed to reject enrollment");
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to reject enrollment";
      toast.error(msg);
    } finally {
      setVerifyingId(null);
    }
  };

  const handleViewEnrollment = (enrollmentId: string) => {
    setViewEnrollmentId(enrollmentId);
    setViewEnrollmentData(null);
  };

  const hashToTab: Record<string, string> = {
    "#enrollments": "enrollments",
    "#payments": "payments",
    "#reports": "reports",
    "#schedule": "schedule",
    "#users": "users",
  };
  const activeTab = hashToTab[location.hash] || "overview";

  const handleTabChange = (value: string) => {
    navigate(`/admin-dashboard#${value}`, { replace: true });
  };

  const roleColors: Record<string, string> = {
    student: "bg-primary/10 text-primary",
    tutor: "bg-info/10 text-info",
    admin: "bg-warning/10 text-warning",
  };

  const formatSlotTime = (hhmm: string) => {
    if (!hhmm) return "";
    const [h, m] = hhmm.split(":").map(Number);
    const h12 = h % 12 || 12;
    const ampm = h < 12 ? "AM" : "PM";
    return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
  };

  const scheduleDateOnly = (d: string | Date) => {
    const x = typeof d === "string" ? new Date(d) : d;
    const y = x.getFullYear();
    const m = x.getMonth();
    const day = x.getDate();
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };
  const todayStrLocal = useMemo(() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  }, []);
  const todaySchedulesCount = schedules.filter((s) => scheduleDateOnly(s.date) === todayStrLocal).length;
  const pendingPaymentsList = pendingPayments.payments || [];

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const startDay = first.getDay();
    const daysInMonth = last.getDate();
    const prevMonthDays = startDay;
    const totalCells = Math.ceil((prevMonthDays + daysInMonth) / 7) * 7 || 42;
    const result: { date: Date; dateStr: string; isCurrentMonth: boolean; isToday: boolean }[] = [];
    const start = new Date(first);
    start.setDate(start.getDate() - prevMonthDays);
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      result.push({
        date: d,
        dateStr,
        isCurrentMonth: d.getMonth() === month,
        isToday: dateStr === todayStrLocal,
      });
    }
    return result;
  }, [calendarMonth, todayStrLocal]);

  const schedulesByDate = useMemo(() => {
    const map: Record<string, AdminSchedule[]> = {};
    for (const s of schedules) {
      const key = scheduleDateOnly(s.date);
      if (!map[key]) map[key] = [];
      map[key].push(s);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
    }
    return map;
  }, [schedules]);

  const calendarMonthLabel = calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const thisMonthStart = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, "0")}-01`;
  const thisMonthEnd = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, "0")}-${String(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate()).padStart(2, "0")}`;
  const schedulesInCalendarMonth = useMemo(() => {
    return schedules.filter((s) => {
      const d = scheduleDateOnly(s.date);
      return d >= thisMonthStart && d <= thisMonthEnd;
    });
  }, [schedules, thisMonthStart, thisMonthEnd]);
  const schedulesThisMonth = schedulesInCalendarMonth.length;
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const weekStartStr = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, "0")}-${String(weekStart.getDate()).padStart(2, "0")}`;
  const weekEndStr = `${weekEnd.getFullYear()}-${String(weekEnd.getMonth() + 1).padStart(2, "0")}-${String(weekEnd.getDate()).padStart(2, "0")}`;
  const schedulesThisWeek = schedules.filter((s) => {
    const d = scheduleDateOnly(s.date);
    return d >= weekStartStr && d <= weekEndStr;
  }).length;
  const pendingPaymentsSum = pendingPaymentsList.reduce((sum, p) => sum + (p.amount || 0), 0);
  const pendingPaymentsCount = pendingPaymentsList.length;

  const roleIcons: Record<string, typeof Users> = {
    student: GraduationCap,
    tutor: BookOpen,
    admin: Shield,
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-muted">
        <div className="container mx-auto px-4 py-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
          >
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground">
                Admin Dashboard
              </h1>
              <p className="text-muted-foreground">Overview of Bee Bright Tutorial Center operations</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={() => handleExportAll(enrollments, users, pendingPaymentsList)}>
                <Download className="h-4 w-4 mr-2" />
                Export Report
              </Button>
              <Button className="btn-glow" onClick={() => setScheduleModalOpen(true)}>
                <Calendar className="h-4 w-4 mr-2" />
                Schedule
              </Button>
            </div>
          </motion.div>

          {/* Stats - fetched from database */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
          >
            <StatCard
              title="Total Students"
              value={statsLoading ? "—" : (dashboardStats?.totalStudents ?? 0)}
              icon={Users}
              variant="primary"
            />
            <StatCard
              title="Active Tutors"
              value={statsLoading ? "—" : (dashboardStats?.activeTutors ?? 0)}
              icon={GraduationCap}
              variant="info"
            />
            <StatCard
              title="Active Classes"
              value={statsLoading ? "—" : (dashboardStats?.activeClasses ?? 0)}
              icon={BookOpen}
              variant="success"
            />
            <StatCard
              title="Monthly Revenue"
              value={statsLoading ? "—" : `₱${(dashboardStats?.monthlyRevenue ?? 0).toLocaleString()}`}
              icon={DollarSign}
              variant="warning"
            />
          </motion.div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Revenue Chart */}
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="bg-card rounded-xl p-6 border border-border">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="font-display font-bold text-lg text-foreground">Revenue (This Month)</h3>
                    <span className="text-success text-sm font-medium">
                      ₱{(dashboardStats?.monthlyRevenue ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-3 h-48">
                    <div className="flex-1 flex flex-col items-center gap-2">
                      <div className="w-full bg-muted rounded-t-lg relative overflow-hidden h-full min-h-[80px]">
                        <div
                          className="absolute bottom-0 left-0 right-0 bg-primary rounded-t-lg transition-all duration-700"
                          style={{ height: `${dashboardStats?.monthlyRevenue ? Math.min(100, (dashboardStats.monthlyRevenue / 300000) * 100) : 0}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground">{new Date().toLocaleString("default", { month: "short" })}</span>
                      <span className="text-[10px] text-muted-foreground">₱{((dashboardStats?.monthlyRevenue ?? 0) / 1000).toFixed(0)}k</span>
                    </div>
                  </div>
                </motion.div>

                {/* Recent Enrollments */}
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="bg-card rounded-xl border border-border overflow-hidden">
                  <div className="p-4 border-b border-border flex items-center justify-between">
                    <h3 className="font-display font-bold text-lg text-foreground">Recent Enrollments</h3>
                    <Button variant="ghost" size="sm">View All <ChevronRight className="h-4 w-4 ml-1" /></Button>
                  </div>
                  <div className="divide-y divide-border">
                    {enrollmentsLoading ? (
                      <div className="flex items-center justify-center p-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : enrollments.slice(0, 5).length === 0 ? (
                      <div className="p-4 text-center text-sm text-muted-foreground">No enrollments yet</div>
                    ) : (
                      enrollments.slice(0, 5).map((enrollment) => {
                        const name = enrollment.student ? `${enrollment.student.firstName} ${enrollment.student.lastName}`.trim() : "—";
                        const initials = name !== "—" ? name.split(" ").map((n) => n[0]).join("").slice(0, 2) : "—";
                        const grade = enrollment.student?.gradeLevel ?? "—";
                        const subject = enrollment.selectedSubjects?.map((s) => s.name).join(", ") || "—";
                        const status = enrollmentStatusLabel(enrollment.status);
                        const studentImg = enrollment.student?.profileImage ? `${uploadsBaseUrl}/uploads/${enrollment.student.profileImage}` : null;
                        return (
                          <div key={enrollment._id} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
                            <div className="flex items-center gap-3">
                              <UserAvatar src={studentImg} fallback={initials} size={8} />
                              <div>
                                <p className="font-medium text-sm text-foreground">{name}</p>
                                <p className="text-xs text-muted-foreground">{grade} • {subject}</p>
                              </div>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                              status === "confirmed" ? "bg-success/10 text-success"
                                : status === "pending" ? "bg-warning/10 text-warning"
                                : status === "cancelled" ? "bg-destructive/10 text-destructive"
                                : "bg-info/10 text-info"
                            }`}>{status}</span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              </div>

              {/* Quick Stats - from database */}
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h4 className="text-sm text-muted-foreground mb-2">Today&apos;s Classes</h4>
                  <p className="text-3xl font-bold font-display text-foreground">{schedulesLoading ? "—" : todaySchedulesCount}</p>
                  <p className="text-sm text-muted-foreground mt-1">Sessions scheduled today (one room)</p>
                </div>
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h4 className="text-sm text-muted-foreground mb-2">Pending Payments</h4>
                  <p className="text-3xl font-bold font-display text-foreground">₱{pendingPaymentsSum.toLocaleString()}</p>
                  <p className="text-sm text-muted-foreground mt-1">{pendingPaymentsCount} payment(s) pending verification</p>
                </div>
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h4 className="text-sm text-muted-foreground mb-2">Total Schedules</h4>
                  <p className="text-3xl font-bold font-display text-foreground">{schedulesLoading ? "—" : schedules.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Student–tutor assignments</p>
                </div>
              </div>
            </TabsContent>

            {/* Enrollments Tab */}
            <TabsContent value="enrollments" className="space-y-6">
              <div className="bg-card rounded-xl border border-border overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <h3 className="font-display font-bold text-lg text-foreground">All Enrollments</h3>
                  <Button size="sm" onClick={() => setAddStudentOpen(true)}>Add New Student</Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Student</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Grade</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Subject</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Date</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Contact</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Payment</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Status</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {enrollmentsLoading ? (
                        <tr>
                          <td colSpan={8} className="p-8 text-center">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                          </td>
                        </tr>
                      ) : enrollmentsError ? (
                        <tr>
                          <td colSpan={8} className="p-8 text-center text-muted-foreground">{enrollmentsError}</td>
                        </tr>
                      ) : enrollments.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="p-8 text-center text-muted-foreground">No enrollments in the database yet.</td>
                        </tr>
                      ) : (
                        enrollments.map((enrollment) => {
                          const name = enrollment.student ? `${enrollment.student.firstName} ${enrollment.student.lastName}`.trim() : "—";
                          const initials = name !== "—" ? name.split(" ").map((n) => n[0]).join("").slice(0, 2) : "—";
                          const grade = enrollment.student?.gradeLevel ?? "—";
                          const subject = enrollment.selectedSubjects?.map((s) => s.name).join(", ") || "—";
                          const date = formatEnrollmentDate(enrollment.enrollmentDate || enrollment.createdAt);
                          const phone = enrollment.student?.phone ?? "—";
                          const paymentStatus = enrollment.paymentStatus ?? "pending";
                          const paymentLabel = paymentStatusLabel(paymentStatus);
                          const status = enrollmentStatusLabel(enrollment.status);
                          const canAcceptReject = enrollment.status === "pending" && verifyingId !== enrollment._id;
                          const isVerifying = verifyingId === enrollment._id;
                          const studentImg = enrollment.student?.profileImage ? `${uploadsBaseUrl}/uploads/${enrollment.student.profileImage}` : null;
                          return (
                            <tr key={enrollment._id} className="hover:bg-muted/50 transition-colors">
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <UserAvatar src={studentImg} fallback={initials} size={8} />
                                  <span className="font-medium text-foreground">{name}</span>
                                </div>
                              </td>
                              <td className="p-4 text-muted-foreground">{grade}</td>
                              <td className="p-4 text-muted-foreground">{subject}</td>
                              <td className="p-4 text-muted-foreground">{date}</td>
                              <td className="p-4 text-muted-foreground text-xs">{phone}</td>
                              <td className="p-4">
                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                  paymentStatus === "paid" ? "bg-success/10 text-success"
                                    : paymentStatus === "pending_verification" ? "bg-info/10 text-info"
                                    : paymentStatus === "failed" ? "bg-destructive/10 text-destructive"
                                    : "bg-warning/10 text-warning"
                                }`}>{paymentLabel}</span>
                              </td>
                              <td className="p-4">
                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                  status === "confirmed" ? "bg-success/10 text-success"
                                    : status === "pending" ? "bg-warning/10 text-warning"
                                    : status === "cancelled" ? "bg-destructive/10 text-destructive"
                                    : "bg-info/10 text-info"
                                }`}>{status}</span>
                              </td>
                              <td className="p-4">
                                <div className="flex items-center gap-1 flex-wrap">
                                  {canAcceptReject && (
                                    <>
                                      <Button
                                        variant="default"
                                        size="sm"
                                        className="bg-success hover:bg-success/90 text-success-foreground"
                                        onClick={() => handleAcceptEnrollment(enrollment._id)}
                                        disabled={isVerifying}
                                      >
                                        {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                                        Accept
                                      </Button>
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() => handleRejectEnrollment(enrollment._id)}
                                        disabled={isVerifying}
                                      >
                                        <X className="h-4 w-4 mr-1" />
                                        Reject
                                      </Button>
                                    </>
                                  )}
                                  <Button variant="ghost" size="sm" onClick={() => handleViewEnrollment(enrollment._id)}>View</Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>

            {/* Payments Tab - from database */}
            <TabsContent value="payments" className="space-y-6">
              {/* Payment Summary Cards - from DB / stats */}
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-card rounded-xl p-4 border border-border">
                  <p className="text-sm text-muted-foreground">Total Collected (this month)</p>
                  <p className="text-2xl font-bold text-success">₱{(dashboardStats?.monthlyRevenue ?? 0).toLocaleString()}</p>
                </div>
                <div className="bg-card rounded-xl p-4 border border-border">
                  <p className="text-sm text-muted-foreground">Pending Verification</p>
                  <p className="text-2xl font-bold text-warning">₱{pendingPaymentsSum.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground mt-1">{pendingPaymentsCount} payment(s)</p>
                </div>
                <div className="bg-card rounded-xl p-4 border border-border">
                  <p className="text-sm text-muted-foreground">Total Schedules</p>
                  <p className="text-2xl font-bold text-foreground">{schedulesLoading ? "—" : schedules.length}</p>
                </div>
              </div>

              <div className="bg-card rounded-xl border border-border overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <h3 className="font-display font-bold text-lg text-foreground">Pending Payment Verification</h3>
                  <span className="text-sm text-muted-foreground">{paymentsLoading ? "Loading..." : `${pendingPaymentsList.length} pending`}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Reference</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Student</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Amount</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Method</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Date</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Status</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paymentsLoading ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                          </td>
                        </tr>
                      ) : pendingPaymentsList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-muted-foreground">No payments pending verification.</td>
                        </tr>
                      ) : (
                        pendingPaymentsList.map((payment) => {
                          const studentName = payment.student
                            ? [payment.student.firstName, payment.student.lastName].filter(Boolean).join(" ").trim() || "—"
                            : "—";
                          const dateLabel = payment.createdAt
                            ? new Date(payment.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                            : "—";
                          const isVerifying = verifyingPaymentId === payment._id;
                          return (
                            <tr key={payment._id} className="hover:bg-muted/50 transition-colors">
                              <td className="p-4 font-mono text-sm text-foreground">{payment.referenceNumber ?? payment._id}</td>
                              <td className="p-4 text-foreground">{studentName}</td>
                              <td className="p-4 font-semibold text-foreground">₱{(payment.amount || 0).toLocaleString()}</td>
                              <td className="p-4 text-muted-foreground">{payment.paymentMethod ?? "GCash"}</td>
                              <td className="p-4 text-muted-foreground">{dateLabel}</td>
                              <td className="p-4">
                                <span className="text-xs px-2 py-1 rounded-full font-medium bg-warning/10 text-warning">{payment.status}</span>
                              </td>
                              <td className="p-4 flex items-center gap-1">
                                <Button variant="default" size="sm" disabled={isVerifying} onClick={async () => {
                                  setVerifyingPaymentId(payment._id);
                                  try {
                                    const res = await paymentService.verifyPayment(payment._id, true);
                                    if (res.data?.success) {
                                      toast.success("Payment verified.");
                                      fetchPendingPayments();
                                      fetchEnrollments();
                                    } else {
                                      toast.error(res.data?.message || "Failed to verify");
                                    }
                                  } catch (err: unknown) {
                                    const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to verify";
                                    toast.error(msg);
                                  } finally {
                                    setVerifyingPaymentId(null);
                                  }
                                }}>
                                  {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                  Verify
                                </Button>
                                <Button variant="ghost" size="sm" disabled={isVerifying} onClick={async () => {
                                  setVerifyingPaymentId(payment._id);
                                  try {
                                    const res = await paymentService.verifyPayment(payment._id, false, "Rejected by admin");
                                    if (res.data?.success) {
                                      toast.success("Payment rejected.");
                                      fetchPendingPayments();
                                      fetchEnrollments();
                                    } else {
                                      toast.error(res.data?.message || "Failed to reject");
                                    }
                                  } catch (err: unknown) {
                                    const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to reject";
                                    toast.error(msg);
                                  } finally {
                                    setVerifyingPaymentId(null);
                                  }
                                }}>
                                  <X className="h-4 w-4" />
                                  Reject
                                </Button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>

            {/* Reports Tab - no hardcoded reports; export uses DB data */}
            <TabsContent value="reports" className="space-y-6">
              <div className="bg-card rounded-xl border border-border overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <h3 className="font-display font-bold text-lg text-foreground">Reports</h3>
                </div>
                <div className="p-8 text-center text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium text-foreground">No generated reports</p>
                  <p className="text-sm mt-1">Use &quot;Export Report&quot; in the header to download current data (enrollments, pending payments, users) from the database as CSV.</p>
                </div>
              </div>
            </TabsContent>

            {/* Schedule Tab – calendar view */}
            <TabsContent value="schedule" className="space-y-6">
              {/* Summary cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-muted/50 rounded-xl p-4 border border-border">
                  <p className="text-sm text-muted-foreground">All Schedules</p>
                  <p className="text-2xl font-bold text-foreground">{schedulesLoading ? "—" : schedules.length}</p>
                  <p className="text-xs text-muted-foreground">sessions total</p>
                </div>
                <div className="bg-primary/5 rounded-xl p-4 border border-border">
                  <p className="text-sm text-muted-foreground">This Week</p>
                  <p className="text-2xl font-bold text-foreground">{schedulesLoading ? "—" : schedulesThisWeek}</p>
                  <p className="text-xs text-muted-foreground">sessions</p>
                </div>
                <div className="bg-info/5 rounded-xl p-4 border border-border">
                  <p className="text-sm text-muted-foreground">This Month</p>
                  <p className="text-2xl font-bold text-foreground">{schedulesLoading ? "—" : schedulesThisMonth}</p>
                  <p className="text-xs text-muted-foreground">{calendarMonthLabel}</p>
                </div>
              </div>

              {/* Calendar toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[160px] text-center font-semibold text-foreground">{calendarMonthLabel}</span>
                  <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => setSelectedScheduleIds(schedulesInCalendarMonth.map((s) => s._id))}>
                    Select all
                  </Button>
                  {selectedScheduleIds.length > 0 && (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => setSelectedScheduleIds([])}>
                        Clear selection
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={scheduleBulkDeleting}
                        onClick={async () => {
                          if (!confirm(`Delete ${selectedScheduleIds.length} selected session(s)?`)) return;
                          setScheduleBulkDeleting(true);
                          let done = 0;
                          let failed = 0;
                          for (const id of selectedScheduleIds) {
                            try {
                              const res = await scheduleService.delete(id);
                              if (res.data?.success) done++;
                              else failed++;
                            } catch {
                              failed++;
                            }
                          }
                          setScheduleBulkDeleting(false);
                          setSelectedScheduleIds([]);
                          setSelectedSchedule(null);
                          fetchSchedules();
                          if (failed > 0) toast.error(`${done} deleted, ${failed} failed.`);
                          else toast.success(`${done} session(s) deleted.`);
                        }}
                      >
                        {scheduleBulkDeleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
                        Delete selected ({selectedScheduleIds.length})
                      </Button>
                    </>
                  )}
                  <span className="text-sm px-3 py-1.5 rounded-md bg-primary text-primary-foreground font-medium">Month</span>
                  <Button className="btn-glow" size="sm" onClick={() => setScheduleModalOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Schedule
                  </Button>
                </div>
              </div>

              {/* Calendar grid + details panel */}
              <div className="flex gap-4 flex-col lg:flex-row">
                <div className="flex-1 bg-card rounded-xl border border-border overflow-hidden">
                  {schedulesLoading ? (
                    <div className="flex items-center justify-center py-24">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <div className="p-2">
                      <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                          <div key={day} className="bg-muted/50 p-2 text-center text-xs font-semibold text-muted-foreground">
                            {day}
                          </div>
                        ))}
                        {calendarDays.map((cell) => {
                          const daySchedules = schedulesByDate[cell.dateStr] || [];
                          return (
                            <div
                              key={cell.dateStr}
                              className={`min-h-[100px] p-2 flex flex-col bg-card ${!cell.isCurrentMonth ? "opacity-50" : ""} ${cell.isToday ? "ring-2 ring-primary rounded-md" : ""}`}
                            >
                              <span className={`text-sm font-medium ${cell.isToday ? "text-primary" : "text-foreground"}`}>{cell.date.getDate()}</span>
                              <div className="mt-1 space-y-1 flex-1 overflow-auto">
                                {daySchedules.map((s) => {
                                  const studentName = s.student ? [s.student.firstName, s.student.lastName].filter(Boolean).join(" ") : "—";
                                  const isDetailsSelected = selectedSchedule?._id === s._id;
                                  const isChecked = selectedScheduleIds.includes(s._id);
                                  return (
                                    <div
                                      key={s._id}
                                      role="button"
                                      tabIndex={0}
                                      onClick={() => setSelectedSchedule(s)}
                                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSelectedSchedule(s); }}
                                      className={`w-full text-left p-2 rounded text-xs truncate transition-colors flex items-start gap-2 cursor-pointer ${isDetailsSelected ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary hover:bg-primary/20"} ${isChecked ? "ring-2 ring-offset-1 ring-primary" : ""}`}
                                    >
                                      <Checkbox
                                        checked={isChecked}
                                        onCheckedChange={() => {
                                          setSelectedScheduleIds((prev) =>
                                            prev.includes(s._id) ? prev.filter((id) => id !== s._id) : [...prev, s._id]
                                          );
                                        }}
                                        onClick={(e) => e.stopPropagation()}
                                        className="mt-0.5 shrink-0"
                                        aria-label={`Select ${s.subject?.name ?? "session"} for deletion`}
                                      />
                                      <div className="min-w-0 flex-1">
                                        <span className="font-medium block">{s.subject?.name ?? "—"}</span>
                                        <span className="opacity-90">{formatSlotTime(s.startTime)}</span>
                                        <span className="opacity-75 block truncate">{studentName}</span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Schedule Details panel */}
                <div className="w-full lg:w-80 shrink-0 bg-card rounded-xl border border-border overflow-hidden">
                  <div className="p-4 border-b border-border flex items-center justify-between">
                    <h3 className="font-display font-bold text-foreground">Schedule Details</h3>
                    {selectedSchedule && (
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSelectedSchedule(null)}>
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="p-4">
                    {!selectedSchedule ? (
                      <p className="text-sm text-muted-foreground">Click a session in the calendar to view details.</p>
                    ) : (
                      (() => {
                        const s = selectedSchedule;
                        const studentName = s.student ? [s.student.firstName, s.student.middleName, s.student.lastName].filter(Boolean).join(" ") : "—";
                        const tutorName = s.tutor ? [s.tutor.firstName, s.tutor.middleName, s.tutor.lastName].filter(Boolean).join(" ") : "—";
                        const dateLabel = s.date ? new Date(s.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "—";
                        const timeLabel = s.startTime && s.endTime ? `${formatSlotTime(s.startTime)} – ${formatSlotTime(s.endTime)}` : "—";
                        const isDeleting = scheduleDeletingId === s._id;
                        return (
                          <div className="space-y-4">
                            <div>
                              <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary font-medium">{s.subject?.name ?? "Session"}</span>
                              <h4 className="font-semibold text-foreground mt-2">{s.subject?.name ?? "—"}</h4>
                              <p className="text-sm text-muted-foreground">{dateLabel} | {timeLabel}</p>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-muted-foreground">Tutor</p>
                              <div className="flex items-center gap-2 mt-1">
                                <UserAvatar
                                  src={s.tutor?.profileImage ? `${uploadsBaseUrl}/uploads/${s.tutor.profileImage}` : null}
                                  fallback={tutorName !== "—" ? tutorName.split(" ").map((n) => n[0]).join("").slice(0, 2) : "—"}
                                  size={8}
                                />
                                <p className="text-sm text-foreground">{tutorName}</p>
                              </div>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-muted-foreground">Student</p>
                              <div className="flex items-center gap-2 mt-1">
                                <UserAvatar
                                  src={s.student?.profileImage ? `${uploadsBaseUrl}/uploads/${s.student.profileImage}` : null}
                                  fallback={studentName !== "—" ? studentName.split(" ").map((n) => n[0]).join("").slice(0, 2) : "—"}
                                  size={8}
                                />
                                <p className="text-sm text-foreground">{studentName}</p>
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-destructive border-destructive/50 hover:bg-destructive/10"
                              disabled={isDeleting}
                              onClick={async () => {
                                if (!confirm("Delete this session?")) return;
                                setScheduleDeletingId(s._id);
                                try {
                                  const res = await scheduleService.delete(s._id);
                                  if (res.data?.success) {
                                    toast.success("Schedule deleted.");
                                    setSelectedSchedule(null);
                                    fetchSchedules();
                                  } else {
                                    toast.error(res.data?.message ?? "Failed to delete.");
                                  }
                                } catch (err: unknown) {
                                  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to delete schedule.";
                                  toast.error(msg);
                                } finally {
                                  setScheduleDeletingId(null);
                                }
                              }}
                            >
                              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
                              Delete session
                            </Button>
                          </div>
                        );
                      })()
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* Users Tab */}
            <TabsContent value="users" className="space-y-6">
              {/* User Summary */}
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-card rounded-xl p-4 border border-border flex items-center gap-4">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <GraduationCap className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{usersLoading ? "—" : users.filter(u => u.role === "student").length}</p>
                    <p className="text-sm text-muted-foreground">Students</p>
                  </div>
                </div>
                <div className="bg-card rounded-xl p-4 border border-border flex items-center gap-4">
                  <div className="h-12 w-12 rounded-lg bg-info/10 flex items-center justify-center">
                    <BookOpen className="h-6 w-6 text-info" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{usersLoading ? "—" : users.filter(u => u.role === "tutor").length}</p>
                    <p className="text-sm text-muted-foreground">Tutors</p>
                  </div>
                </div>
                <div className="bg-card rounded-xl p-4 border border-border flex items-center gap-4">
                  <div className="h-12 w-12 rounded-lg bg-warning/10 flex items-center justify-center">
                    <Shield className="h-6 w-6 text-warning" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{usersLoading ? "—" : users.filter(u => u.role === "admin").length}</p>
                    <p className="text-sm text-muted-foreground">Admins</p>
                  </div>
                </div>
              </div>

              <div className="bg-card rounded-xl border border-border overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between flex-wrap gap-2">
                  <h3 className="font-display font-bold text-lg text-foreground">All Users</h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button onClick={() => setAddStudentOpen(true)} size="sm" variant="default" className="gap-1">
                      <Plus className="h-4 w-4" />
                      Add Student
                    </Button>
                    <Button onClick={() => setAddTutorOpen(true)} size="sm" variant="default" className="gap-1">
                      <Plus className="h-4 w-4" />
                      Add Tutor
                    </Button>
                    <Button onClick={() => setAddAdminOpen(true)} size="sm" variant="outline" className="gap-1">
                      <Plus className="h-4 w-4" />
                      Add Admin
                    </Button>
                    <span className="text-sm text-muted-foreground">{usersLoading ? "Loading..." : `${users.length} users`}</span>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Name</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Role</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Email</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Phone</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Status</th>
                        <th className="text-left p-4 text-sm font-semibold text-foreground">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {usersLoading ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                          </td>
                        </tr>
                      ) : usersError ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-muted-foreground">{usersError}</td>
                        </tr>
                      ) : users.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-muted-foreground">No users in the database yet.</td>
                        </tr>
                      ) : (
                        users.map((u) => {
                          const name = `${u.firstName || ""} ${u.lastName || ""}`.trim() || "—";
                          const initials = name !== "—" ? name.split(" ").map((n) => n[0]).join("").slice(0, 2) : "—";
                          const status = u.isActive ? "active" : "inactive";
                          const userImg = u.profileImage ? `${uploadsBaseUrl}/uploads/${u.profileImage}` : null;
                          return (
                            <tr key={u._id} className="hover:bg-muted/50 transition-colors">
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <UserAvatar src={userImg} fallback={initials} size={8} />
                                  <span className="font-medium text-foreground">{name}</span>
                                </div>
                              </td>
                              <td className="p-4">
                                <span className={`text-xs px-2 py-1 rounded-full font-medium capitalize ${roleColors[u.role]}`}>{u.role}</span>
                              </td>
                              <td className="p-4 text-muted-foreground text-sm">{u.email}</td>
                              <td className="p-4 text-muted-foreground text-sm">{u.phone ?? "—"}</td>
                              <td className="p-4">
                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                  status === "active" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
                                }`}>{status}</span>
                              </td>
                              <td className="p-4">
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toast.info(`Emailing ${name}...`)}>
                                    <Mail className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toast.info(`Viewing ${name}'s profile...`)}>
                                    <UserCheck className="h-4 w-4" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Schedule popup form (hardcoded for now to show flow) */}
      <Dialog open={scheduleModalOpen} onOpenChange={setScheduleModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Add Schedule
            </DialogTitle>
            <DialogDescription>
              Assign a student to a tutor. The 1-month subscription starts on the student&apos;s official enrollment date. Select days of the week and a 2-hour time; only times not already taken by this tutor appear.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4 py-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const { studentId, subjectId, tutorId, daySlots } = scheduleForm;
              const daySlotsArray = (Object.entries(daySlots) as [string, { startTime: string; endTime: string } | null][])
                .filter(([, v]) => v != null)
                .map(([day, v]) => ({ dayOfWeek: Number(day), startTime: v!.startTime, endTime: v!.endTime }));
              if (!studentId || !subjectId || !tutorId || daySlotsArray.length === 0) {
                toast.error("Please fill all fields and choose at least one day and time.");
                return;
              }
              setScheduleSubmitLoading(true);
              try {
                const res = await scheduleService.createMonthly({
                  studentId,
                  subjectId,
                  tutorId,
                  daySlots: daySlotsArray,
                });
                if (res.data?.success) {
                  toast.success(res.data.message ?? "Monthly schedule created.");
                  setScheduleModalOpen(false);
                  setScheduleForm({ studentId: "", subjectId: "", tutorId: "", daySlots: {} });
                  setScheduleTutors([]);
                  setScheduleSlotsByDay({});
                  fetchSchedules();
                } else {
                  toast.error(res.data?.message || "Failed to create schedule.");
                }
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to create schedule.";
                toast.error(msg);
              } finally {
                setScheduleSubmitLoading(false);
              }
            }}
          >
            <div className="space-y-2">
              <Label>Student</Label>
              <Select
                value={scheduleForm.studentId}
                onValueChange={(v) => setScheduleForm((prev) => ({ ...prev, studentId: v, subjectId: "", tutorId: "", daySlots: {} }))}
                disabled={scheduleOptionsLoading}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      scheduleOptionsLoading
                        ? "Loading..."
                        : scheduleStudents.length === 0
                        ? "No enrolled students"
                        : "Select student"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {scheduleStudents.map((s) => (
                    <SelectItem key={s._id} value={s._id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {scheduleForm.studentId && (
              <div className="space-y-2">
                <Label>Subject / service (student&apos;s enrollment)</Label>
                <Select
                  value={scheduleForm.subjectId}
                  onValueChange={(v) => setScheduleForm((prev) => ({ ...prev, subjectId: v, tutorId: "", daySlots: {} }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {(scheduleStudents.find((s) => s._id === scheduleForm.studentId)?.enrolledSubjects ?? []).map((sub) => (
                      <SelectItem key={sub._id} value={sub._id}>
                        {sub.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {scheduleForm.subjectId && (
              <div className="space-y-2">
                <Label>Tutor (can teach this subject)</Label>
                <Select
                  value={scheduleForm.tutorId}
                  onValueChange={(v) => setScheduleForm((prev) => ({ ...prev, tutorId: v, daySlots: {} }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select tutor" />
                  </SelectTrigger>
                  <SelectContent>
                    {scheduleTutors.map((t) => (
                      <SelectItem key={t._id} value={t._id}>
                        {t.name}
                      </SelectItem>
                    ))}
                    {scheduleTutors.length === 0 && (
                      <SelectItem value="__none" disabled>No tutor for this subject</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
            {scheduleForm.tutorId && (
              <>
                {scheduleEnrollmentStart && (
                  <p className="text-sm text-muted-foreground rounded-md bg-muted/50 p-2">
                    Sessions will be created for 1 month starting from the student&apos;s enrollment date: <strong>{scheduleEnrollmentStart.display}</strong>. Choose a time for each day below (only days with availability are shown).
                  </p>
                )}
                {scheduleSlotsLoading ? (
                  <p className="text-xs text-muted-foreground">Loading available days and times...</p>
                ) : (
                  <div className="space-y-3">
                    <Label>Time per day (2-hour session — only when tutor and student are free)</Label>
                    {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                      const slots = scheduleSlotsByDay[String(d)] || [];
                      if (slots.length === 0) return null;
                      const dayLabels: Record<number, string> = { 0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday" };
                      const selected = scheduleForm.daySlots[d];
                      const value = selected ? `${selected.startTime}-${selected.endTime}` : "";
                      return (
                        <div key={d} className="flex flex-wrap items-center gap-2">
                          <span className="w-24 text-sm font-medium text-foreground">{dayLabels[d]}</span>
                          <Select
                            value={value}
                            onValueChange={(v) => {
                              const [start, end] = (v || "").split("-");
                              setScheduleForm((prev) => ({
                                ...prev,
                                daySlots: {
                                  ...prev.daySlots,
                                  [d]: start && end ? { startTime: start, endTime: end } : null,
                                },
                              }));
                            }}
                          >
                            <SelectTrigger className="w-[180px]">
                              <SelectValue placeholder="Select time" />
                            </SelectTrigger>
                            <SelectContent>
                              {slots.map((slot) => (
                                <SelectItem key={`${d}-${slot.startTime}-${slot.endTime}`} value={`${slot.startTime}-${slot.endTime}`}>
                                  {formatSlotTime(slot.startTime)} – {formatSlotTime(slot.endTime)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    })}
                    {Object.keys(scheduleSlotsByDay).length === 0 && !scheduleSlotsLoading && (
                      <p className="text-sm text-muted-foreground">No available days in the subscription month (tutor or student may be fully booked).</p>
                    )}
                  </div>
                )}
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setScheduleModalOpen(false)} disabled={scheduleSubmitLoading}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="btn-glow"
                disabled={
                  scheduleSubmitLoading ||
                  !scheduleForm.studentId ||
                  !scheduleForm.subjectId ||
                  !scheduleForm.tutorId ||
                  !scheduleEnrollmentStart ||
                  !Object.values(scheduleForm.daySlots).some(Boolean)
                }
              >
                {scheduleSubmitLoading ? "Saving..." : "Save monthly schedule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Tutor dialog */}
      <Dialog open={addTutorOpen} onOpenChange={setAddTutorOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Add Tutor
            </DialogTitle>
            <DialogDescription>
              Create a new tutor account. Email is provided by admin. Tutor can change password after first login.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4 py-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!addTutorForm.firstName?.trim() || !addTutorForm.lastName?.trim() || !addTutorForm.email?.trim() || !addTutorForm.password || !addTutorForm.phone?.trim()) {
                toast.error("First name, last name, email, password, and phone are required.");
                return;
              }
              setAddTutorSubmitting(true);
              try {
                const availabilityStr =
                  addTutorForm.employmentType === "part-time"
                    ? buildAvailabilityString(
                        addTutorForm.availabilityDays,
                        addTutorForm.availabilityStart,
                        addTutorForm.availabilityEnd
                      )
                    : undefined;
                const res = await userService.createTutor({
                  firstName: addTutorForm.firstName.trim(),
                  middleName: addTutorForm.middleName.trim() || undefined,
                  lastName: addTutorForm.lastName.trim(),
                  email: addTutorForm.email.trim(),
                  password: addTutorForm.password,
                  phone: addTutorForm.phone.trim(),
                  subjectsTaught: addTutorForm.subjectsTaught,
                  employmentType: addTutorForm.employmentType,
                  availability: availabilityStr || undefined,
                });
                if (res.data?.success) {
                  toast.success("Tutor created successfully.");
                  setAddTutorOpen(false);
                  setAddTutorForm({
                    firstName: "",
                    middleName: "",
                    lastName: "",
                    email: "",
                    password: "",
                    phone: "",
                    subjectsTaught: [],
                    employmentType: "full-time",
                    availability: "",
                    availabilityDays: [],
                    availabilityStart: "",
                    availabilityEnd: "",
                  });
                  fetchUsers();
                } else {
                  toast.error(res.data?.message || "Failed to create tutor.");
                }
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to create tutor.";
                toast.error(msg);
              } finally {
                setAddTutorSubmitting(false);
              }
            }}
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tutor-firstName">First Name</Label>
                <Input
                  id="tutor-firstName"
                  value={addTutorForm.firstName}
                  onChange={(e) => setAddTutorForm((f) => ({ ...f, firstName: e.target.value }))}
                  placeholder="Maria"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tutor-middleName">Middle Name (optional)</Label>
                <Input
                  id="tutor-middleName"
                  value={addTutorForm.middleName}
                  onChange={(e) => setAddTutorForm((f) => ({ ...f, middleName: e.target.value }))}
                  placeholder="Santos"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tutor-lastName">Last Name</Label>
              <Input
                id="tutor-lastName"
                value={addTutorForm.lastName}
                onChange={(e) => setAddTutorForm((f) => ({ ...f, lastName: e.target.value }))}
                placeholder="Dela Cruz"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tutor-email">Email (provided by admin)</Label>
              <Input
                id="tutor-email"
                type="email"
                value={addTutorForm.email}
                onChange={(e) => setAddTutorForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="tutor@beebright.edu.ph"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tutor-password">Password</Label>
                <Input
                  id="tutor-password"
                  type="password"
                  value={addTutorForm.password}
                  onChange={(e) => setAddTutorForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="Min 8 chars, 1 upper, 1 lower, 1 number, 1 special"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tutor-phone">Phone (Philippine)</Label>
                <Input
                  id="tutor-phone"
                  type="tel"
                  value={addTutorForm.phone}
                  onChange={(e) => setAddTutorForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="09XX XXX XXXX"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Services they can tutor</Label>
              <p className="text-xs text-muted-foreground">All center services. Select all that apply — used for scheduling.</p>
              <div className="flex flex-wrap gap-2 border rounded-lg p-3 bg-muted/30 max-h-40 overflow-y-auto">
                {subjectsList.map((s) => (
                  <Button
                    key={s._id}
                    type="button"
                    variant={addTutorForm.subjectsTaught.includes(s._id) ? "default" : "outline"}
                    size="sm"
                    onClick={() =>
                      setAddTutorForm((f) => ({
                        ...f,
                        subjectsTaught: f.subjectsTaught.includes(s._id)
                          ? f.subjectsTaught.filter((id) => id !== s._id)
                          : [...f.subjectsTaught, s._id],
                      }))
                    }
                  >
                    {s.name}
                  </Button>
                ))}
                {subjectsList.length === 0 && <span className="text-sm text-muted-foreground">Loading services...</span>}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Employment Type</Label>
              <Select
                value={addTutorForm.employmentType}
                onValueChange={(v) => setAddTutorForm((f) => ({ ...f, employmentType: v as "full-time" | "part-time" }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full-time">Full-time</SelectItem>
                  <SelectItem value="part-time">Part-time</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {addTutorForm.employmentType === "part-time" && (
              <div className="space-y-4 rounded-lg border border-border p-4 bg-muted/20">
                <div className="space-y-2">
                  <Label>Days available</Label>
                  <p className="text-xs text-muted-foreground">Click to select days this tutor is available.</p>
                  <div className="flex flex-wrap gap-2">
                    {AVAILABILITY_DAYS.map((day) => (
                      <Button
                        key={day}
                        type="button"
                        variant={addTutorForm.availabilityDays.includes(day) ? "default" : "outline"}
                        size="sm"
                        onClick={() =>
                          setAddTutorForm((f) => ({
                            ...f,
                            availabilityDays: f.availabilityDays.includes(day)
                              ? f.availabilityDays.filter((d) => d !== day)
                              : [...f.availabilityDays, day],
                          }))
                        }
                      >
                        {day}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Time available</Label>
                  <p className="text-xs text-muted-foreground">Click start and end time for this availability.</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">Start time</p>
                      <div className="flex flex-wrap gap-1">
                        {AVAILABILITY_TIME_SLOTS.map((slot) => (
                          <Button
                            key={`start-${slot}`}
                            type="button"
                            variant={addTutorForm.availabilityStart === slot ? "default" : "outline"}
                            size="sm"
                            className="text-xs"
                            onClick={() =>
                              setAddTutorForm((f) => ({
                                ...f,
                                availabilityStart: slot,
                                availabilityEnd: f.availabilityEnd && slot >= f.availabilityEnd ? "" : f.availabilityEnd,
                              }))
                            }
                          >
                            {formatTime12h(slot)}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1">End time</p>
                      <div className="flex flex-wrap gap-1">
                        {AVAILABILITY_TIME_SLOTS.filter(
                          (slot) => !addTutorForm.availabilityStart || slot > addTutorForm.availabilityStart
                        ).map((slot) => (
                          <Button
                            key={`end-${slot}`}
                            type="button"
                            variant={addTutorForm.availabilityEnd === slot ? "default" : "outline"}
                            size="sm"
                            className="text-xs"
                            onClick={() =>
                              setAddTutorForm((f) => ({ ...f, availabilityEnd: slot }))
                            }
                          >
                            {formatTime12h(slot)}
                          </Button>
                        ))}
                        {addTutorForm.availabilityStart && AVAILABILITY_TIME_SLOTS.filter((s) => s > addTutorForm.availabilityStart).length === 0 && (
                          <span className="text-xs text-muted-foreground">Pick a later start first</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {addTutorForm.availabilityDays.length > 0 && addTutorForm.availabilityStart && addTutorForm.availabilityEnd && (
                    <p className="text-xs text-muted-foreground pt-1">
                      Summary: {buildAvailabilityString(addTutorForm.availabilityDays, addTutorForm.availabilityStart, addTutorForm.availabilityEnd)}
                    </p>
                  )}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddTutorOpen(false)} disabled={addTutorSubmitting}>
                Cancel
              </Button>
              <Button type="submit" className="btn-glow" disabled={addTutorSubmitting}>
                {addTutorSubmitting ? "Creating..." : "Create Tutor"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Admin dialog */}
      <Dialog open={addAdminOpen} onOpenChange={setAddAdminOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Add Admin
            </DialogTitle>
            <DialogDescription>
              Create a new admin account. Data is saved to the database. Email and Philippine mobile number required.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4 py-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!addAdminForm.firstName?.trim() || !addAdminForm.lastName?.trim() || !addAdminForm.email?.trim() || !addAdminForm.password || !addAdminForm.phone?.trim()) {
                toast.error("First name, last name, email, password, and phone are required.");
                return;
              }
              setAddAdminSubmitting(true);
              try {
                const res = await userService.createAdmin({
                  firstName: addAdminForm.firstName.trim(),
                  middleName: addAdminForm.middleName?.trim() || undefined,
                  lastName: addAdminForm.lastName.trim(),
                  email: addAdminForm.email.trim(),
                  password: addAdminForm.password,
                  phone: addAdminForm.phone.trim(),
                });
                if (res.data?.success) {
                  toast.success(res.data?.message ?? "Admin created successfully.");
                  setAddAdminOpen(false);
                  setAddAdminForm({ firstName: "", middleName: "", lastName: "", email: "", password: "", phone: "" });
                  fetchUsers();
                } else {
                  toast.error(res.data?.message || "Failed to create admin.");
                }
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to create admin.";
                toast.error(msg);
              } finally {
                setAddAdminSubmitting(false);
              }
            }}
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="admin-firstName">First Name</Label>
                <Input id="admin-firstName" value={addAdminForm.firstName} onChange={(e) => setAddAdminForm((f) => ({ ...f, firstName: e.target.value }))} placeholder="Maria" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-middleName">Middle Name</Label>
                <Input id="admin-middleName" value={addAdminForm.middleName} onChange={(e) => setAddAdminForm((f) => ({ ...f, middleName: e.target.value }))} placeholder="Optional" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-lastName">Last Name</Label>
              <Input id="admin-lastName" value={addAdminForm.lastName} onChange={(e) => setAddAdminForm((f) => ({ ...f, lastName: e.target.value }))} placeholder="Dela Cruz" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input id="admin-email" type="email" value={addAdminForm.email} onChange={(e) => setAddAdminForm((f) => ({ ...f, email: e.target.value }))} placeholder="admin@beebright.com" required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="admin-password">Password</Label>
                <Input id="admin-password" type="password" value={addAdminForm.password} onChange={(e) => setAddAdminForm((f) => ({ ...f, password: e.target.value }))} placeholder="Min 8 chars, 1 upper, 1 lower, 1 number, 1 special" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-phone">Phone (Philippine)</Label>
                <Input id="admin-phone" type="tel" value={addAdminForm.phone} onChange={(e) => setAddAdminForm((f) => ({ ...f, phone: e.target.value }))} placeholder="09XX XXX XXXX" required />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddAdminOpen(false)} disabled={addAdminSubmitting}>
                Cancel
              </Button>
              <Button type="submit" className="btn-glow" disabled={addAdminSubmitting}>
                {addAdminSubmitting ? "Creating..." : "Add Admin"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add New Student (walk-in enrollment) dialog */}
      <Dialog open={addStudentOpen} onOpenChange={setAddStudentOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5" />
              Add New Student (Walk-in)
            </DialogTitle>
            <DialogDescription>
              Create a student account and enrollment in one step. All fields with * are required. Use Gmail and Philippine mobile number.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4 py-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!addStudentForm.firstName?.trim() || !addStudentForm.lastName?.trim() || !addStudentForm.email?.trim() || !addStudentForm.phone?.trim() || !addStudentForm.password || !addStudentForm.gradeLevel || !addStudentForm.guardianName?.trim()) {
                toast.error("Please fill all required fields.");
                return;
              }
              if (addStudentForm.selectedSubjectIds.length === 0) {
                toast.error("Select at least one program.");
                return;
              }
              const totalFeeNum = parseFloat(addStudentForm.totalFee);
              if (isNaN(totalFeeNum) || totalFeeNum < 0) {
                toast.error("Enter a valid total fee (number ≥ 0).");
                return;
              }
              setAddStudentSubmitting(true);
              try {
                const res = await enrollmentService.adminAddStudent({
                  firstName: addStudentForm.firstName.trim(),
                  middleName: addStudentForm.middleName?.trim() || undefined,
                  lastName: addStudentForm.lastName.trim(),
                  email: addStudentForm.email.trim(),
                  phone: addStudentForm.phone.trim(),
                  password: addStudentForm.password,
                  gradeLevel: addStudentForm.gradeLevel,
                  guardianName: addStudentForm.guardianName.trim(),
                  guardianPhone: addStudentForm.guardianPhone?.trim() || undefined,
                  selectedSubjectIds: addStudentForm.selectedSubjectIds,
                  paymentOption: addStudentForm.paymentOption,
                  totalFee: totalFeeNum,
                  paymentStatus: addStudentForm.paymentStatus,
                  status: addStudentForm.status,
                  enrollmentDate: addStudentForm.enrollmentDate || undefined,
                });
                if (res.data?.success) {
                  toast.success(res.data?.message ?? "Student added successfully.");
                  setAddStudentOpen(false);
                  setAddStudentForm({
                    firstName: "",
                    middleName: "",
                    lastName: "",
                    email: "",
                    phone: "",
                    password: "",
                    gradeLevel: "",
                    guardianName: "",
                    guardianPhone: "",
                    selectedSubjectIds: [],
                    paymentOption: "full",
                    totalFee: "",
                    paymentStatus: "paid",
                    status: "active",
                    enrollmentDate: new Date().toISOString().slice(0, 10),
                  });
                  fetchEnrollments();
                  fetchUsers();
                } else {
                  toast.error(res.data?.message || "Failed to add student.");
                }
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "Failed to add student.";
                toast.error(msg);
              } finally {
                setAddStudentSubmitting(false);
              }
            }}
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stu-firstName">First Name *</Label>
                <Input id="stu-firstName" value={addStudentForm.firstName} onChange={(e) => setAddStudentForm((f) => ({ ...f, firstName: e.target.value }))} placeholder="Juan" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="stu-middleName">Middle Name</Label>
                <Input id="stu-middleName" value={addStudentForm.middleName} onChange={(e) => setAddStudentForm((f) => ({ ...f, middleName: e.target.value }))} placeholder="Optional" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="stu-lastName">Last Name *</Label>
              <Input id="stu-lastName" value={addStudentForm.lastName} onChange={(e) => setAddStudentForm((f) => ({ ...f, lastName: e.target.value }))} placeholder="Dela Cruz" required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stu-email">Email (Gmail) *</Label>
                <Input id="stu-email" type="email" value={addStudentForm.email} onChange={(e) => setAddStudentForm((f) => ({ ...f, email: e.target.value }))} placeholder="student@gmail.com" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="stu-phone">Phone (Philippine) *</Label>
                <Input id="stu-phone" type="tel" value={addStudentForm.phone} onChange={(e) => setAddStudentForm((f) => ({ ...f, phone: e.target.value }))} placeholder="09XX XXX XXXX" required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="stu-password">Password *</Label>
              <Input
                id="stu-password"
                type="password"
                value={addStudentForm.password}
                onChange={(e) => setAddStudentForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Min 8 chars, 1 upper, 1 lower, 1 number, 1 special (@$!%*?&)"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stu-gradeLevel">Grade Level *</Label>
                <Select value={addStudentForm.gradeLevel} onValueChange={(v) => setAddStudentForm((f) => ({ ...f, gradeLevel: v }))} required>
                  <SelectTrigger id="stu-gradeLevel">
                    <SelectValue placeholder="Select grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {GRADE_LEVELS.map((g) => (
                      <SelectItem key={g} value={g}>{g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="stu-enrollmentDate">Enrollment Date</Label>
                <Input
                  id="stu-enrollmentDate"
                  type="date"
                  value={addStudentForm.enrollmentDate}
                  onChange={(e) => setAddStudentForm((f) => ({ ...f, enrollmentDate: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stu-guardianName">Guardian Name *</Label>
                <Input id="stu-guardianName" value={addStudentForm.guardianName} onChange={(e) => setAddStudentForm((f) => ({ ...f, guardianName: e.target.value }))} placeholder="Parent/Guardian" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="stu-guardianPhone">Guardian Phone</Label>
                <Input id="stu-guardianPhone" type="tel" value={addStudentForm.guardianPhone} onChange={(e) => setAddStudentForm((f) => ({ ...f, guardianPhone: e.target.value }))} placeholder="09XX XXX XXXX" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Program(s) *</Label>
              <p className="text-xs text-muted-foreground">Select one or more programs for this student.</p>
              <div className="flex flex-wrap gap-2 border border-border rounded-lg p-3 bg-muted/20 max-h-32 overflow-y-auto">
                {addStudentPrograms.map((prog) => (
                  <div key={prog._id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`prog-${prog._id}`}
                      checked={addStudentForm.selectedSubjectIds.includes(prog._id)}
                      onCheckedChange={(checked) => {
                        setAddStudentForm((f) => ({
                          ...f,
                          selectedSubjectIds: checked ? [...f.selectedSubjectIds, prog._id] : f.selectedSubjectIds.filter((id) => id !== prog._id),
                        }));
                      }}
                    />
                    <label htmlFor={`prog-${prog._id}`} className="text-sm font-medium cursor-pointer">{prog.name}</label>
                  </div>
                ))}
                {addStudentPrograms.length === 0 && <p className="text-sm text-muted-foreground">Loading programs...</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stu-paymentOption">Payment Option</Label>
                <Select value={addStudentForm.paymentOption} onValueChange={(v) => setAddStudentForm((f) => ({ ...f, paymentOption: v as "full" | "down" }))}>
                  <SelectTrigger id="stu-paymentOption">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">Full payment</SelectItem>
                    <SelectItem value="down">Down payment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="stu-totalFee">Total Fee (₱) *</Label>
                <Input
                  id="stu-totalFee"
                  type="number"
                  min={0}
                  step={0.01}
                  value={addStudentForm.totalFee}
                  onChange={(e) => setAddStudentForm((f) => ({ ...f, totalFee: e.target.value }))}
                  placeholder="0"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stu-paymentStatus">Payment Status</Label>
                <Select value={addStudentForm.paymentStatus} onValueChange={(v) => setAddStudentForm((f) => ({ ...f, paymentStatus: v }))}>
                  <SelectTrigger id="stu-paymentStatus">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="stu-status">Enrollment Status</Label>
                <Select value={addStudentForm.status} onValueChange={(v) => setAddStudentForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger id="stu-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ENROLLMENT_STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddStudentOpen(false)} disabled={addStudentSubmitting}>
                Cancel
              </Button>
              <Button type="submit" className="btn-glow" disabled={addStudentSubmitting || addStudentForm.selectedSubjectIds.length === 0}>
                {addStudentSubmitting ? "Saving..." : "Add Student"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Enrollment / Proof of Payment modal */}
      <Dialog open={!!viewEnrollmentId} onOpenChange={(open) => !open && setViewEnrollmentId(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Enrollment Details & Proof of Payment</DialogTitle>
            <DialogDescription>Review student info and uploaded payment proof before approving.</DialogDescription>
          </DialogHeader>
          {viewEnrollmentLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : viewEnrollmentData ? (
            <div className="space-y-6">
              <div className="p-4 bg-muted rounded-lg space-y-2">
                <h4 className="font-semibold text-foreground">Student & Enrollment</h4>
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{viewEnrollmentData.enrollment.student ? [viewEnrollmentData.enrollment.student.firstName, viewEnrollmentData.enrollment.student.lastName].filter(Boolean).join(" ") : "—"}</span>
                  {" · "}
                  Grade: {viewEnrollmentData.enrollment.student?.gradeLevel ?? "—"}
                  {" · "}
                  Total: ₱{(viewEnrollmentData.enrollment.totalFee ?? 0).toLocaleString()} ({viewEnrollmentData.enrollment.paymentOption ?? "—"})
                </p>
                <p className="text-xs text-muted-foreground">
                  Contact: {viewEnrollmentData.enrollment.student?.email ?? "—"} · {viewEnrollmentData.enrollment.student?.phone ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Guardian: {viewEnrollmentData.enrollment.student && "guardianName" in viewEnrollmentData.enrollment.student ? (viewEnrollmentData.enrollment.student as { guardianName?: string; guardianPhone?: string }).guardianName : "—"}
                  {" · "}
                  {viewEnrollmentData.enrollment.student && "guardianPhone" in viewEnrollmentData.enrollment.student ? (viewEnrollmentData.enrollment.student as { guardianPhone?: string }).guardianPhone : "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Subjects: {viewEnrollmentData.enrollment.selectedSubjects?.map((s) => s.name).join(", ") || "—"}
                </p>
              </div>
              <div className="space-y-3">
                <h4 className="font-semibold text-foreground">Payment(s) & Proof</h4>
                {viewEnrollmentData.payments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No payment records yet.</p>
                ) : (
                  viewEnrollmentData.payments.map((p) => (
                    <div key={p._id} className="p-4 border border-border rounded-lg space-y-2">
                      <p className="text-sm font-medium text-foreground">
                        Reference: <span className="font-mono">{p.referenceNumber ?? p._id}</span> · ₱{(p.amount ?? 0).toLocaleString()} · {p.status}
                      </p>
                      {p.gcashDetails?.transactionId && (
                        <p className="text-xs text-muted-foreground">GCash Transaction ID: {p.gcashDetails.transactionId}</p>
                      )}
                      {p.gcashDetails?.screenshotUrl ? (
                        <div className="mt-2">
                          <p className="text-xs text-muted-foreground mb-1">Proof of Payment:</p>
                          <img
                            src={p.gcashDetails.screenshotUrl}
                            alt="Payment receipt"
                            className="max-w-full max-h-64 object-contain rounded border border-border bg-muted"
                          />
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No screenshot uploaded.</p>
                      )}
                    </div>
                  ))
                )}
              </div>
              <DialogFooter>
                  <Button variant="outline" onClick={() => setViewEnrollmentId(null)}>
                    Close
                  </Button>
                  {viewEnrollmentData.enrollment.status === "pending" && (
                    <>
                      <Button
                        className="bg-success hover:bg-success/90 text-success-foreground"
                        onClick={() => {
                          if (viewEnrollmentId) handleAcceptEnrollment(viewEnrollmentId);
                          setViewEnrollmentId(null);
                        }}
                        disabled={verifyingId === viewEnrollmentId}
                      >
                        {verifyingId === viewEnrollmentId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                        Approve
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => {
                          if (viewEnrollmentId) handleRejectEnrollment(viewEnrollmentId);
                          setViewEnrollmentId(null);
                        }}
                        disabled={verifyingId === viewEnrollmentId}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </>
                  )}
                </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}