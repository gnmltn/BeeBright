import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  Clock,
  CheckCircle,
  Award,
  Bell,
  ChevronRight,
  Video,
  Upload,
  MessageSquare,
  FileText,
  Loader2,
  Download,
  Link as LinkIcon,
  Image as ImageIcon,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { UserAvatar } from "@/components/UserAvatar";
import { enrollmentService, scheduleService, aiService, materialService, gradeService, uploadsBaseUrl, type LearningMaterialItem, type GradeItem } from "@/services/api";
import { AITab } from "@/components/ai/AITab";
import type { RecommendationItem } from "@/components/ai/AITab";

function formatTime12h(hhmm: string) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = h % 12 || 12;
  const ampm = h < 12 ? "AM" : "PM";
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [enrollments, setEnrollments] = useState<{ _id: string; selectedSubjects?: { _id: string; name: string }[]; status?: string }[]>([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(true);
  const [schedules, setSchedules] = useState<{
    _id: string;
    date: string;
    startTime: string;
    endTime: string;
    subject?: { name: string };
    tutor?: { firstName?: string; lastName?: string; middleName?: string };
  }[]>([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [materialsRecs, setMaterialsRecs] = useState<RecommendationItem[]>([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [assignedMaterials, setAssignedMaterials] = useState<LearningMaterialItem[]>([]);
  const [assignedMaterialsLoading, setAssignedMaterialsLoading] = useState(false);
  const [progressGrades, setProgressGrades] = useState<GradeItem[]>([]);
  const [progressGradesLoading, setProgressGradesLoading] = useState(false);

  useEffect(() => {
    setProgressGradesLoading(true);
    gradeService
      .getMyProgress()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.grades)) {
          setProgressGrades(res.data.grades);
        } else {
          setProgressGrades([]);
        }
      })
      .catch(() => setProgressGrades([]))
      .finally(() => setProgressGradesLoading(false));
  }, []);

  useEffect(() => {
    setAssignedMaterialsLoading(true);
    materialService
      .getAssignedMaterials()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.materials)) {
          setAssignedMaterials(res.data.materials);
        } else {
          setAssignedMaterials([]);
        }
      })
      .catch(() => setAssignedMaterials([]))
      .finally(() => setAssignedMaterialsLoading(false));
  }, []);

  useEffect(() => {
    enrollmentService
      .getMyEnrollments()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.enrollments)) {
          setEnrollments(res.data.enrollments);
        } else {
          setEnrollments([]);
        }
      })
      .catch(() => setEnrollments([]))
      .finally(() => setEnrollmentsLoading(false));
  }, []);

  useEffect(() => {
    scheduleService
      .getMyClasses()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.schedules)) {
          setSchedules(res.data.schedules);
        } else {
          setSchedules([]);
        }
      })
      .catch(() => setSchedules([]))
      .finally(() => setSchedulesLoading(false));
  }, []);

  useEffect(() => {
    setMaterialsLoading(true);
    aiService
      .getRecommendations()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.recommendations)) {
          setMaterialsRecs(res.data.recommendations);
        } else {
          setMaterialsRecs([]);
        }
      })
      .catch(() => setMaterialsRecs([]))
      .finally(() => setMaterialsLoading(false));
  }, []);

  const enrolledSubjectsList = useMemo(() => {
    const list: { _id: string; name: string }[] = [];
    const seen = new Set<string>();
    for (const en of enrollments) {
      if (en.status !== "active") continue;
      for (const s of en.selectedSubjects || []) {
        const id = (s._id || s).toString();
        if (!seen.has(id)) {
          seen.add(id);
          list.push({ _id: id, name: s.name });
        }
      }
    }
    return list;
  }, [enrollments]);

  const scheduleDateOnly = (d: string) => {
    if (!d) return "";
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  };

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, []);

  const upcomingClasses = useMemo(() => {
    return schedules
      .filter((s) => new Date(s.date).getTime() >= today)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 10)
      .map((s) => {
        const d = new Date(s.date);
        const dateLabel = d.toDateString() === new Date().toDateString()
          ? "Today"
          : d.toDateString() === new Date(Date.now() + 86400000).toDateString()
            ? "Tomorrow"
            : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
        const tutorName = s.tutor
          ? [s.tutor.firstName, s.tutor.middleName, s.tutor.lastName].filter(Boolean).join(" ")
          : "—";
        return {
          _id: s._id,
          subject: s.subject?.name ?? "—",
          time: `${formatTime12h(s.startTime)} – ${formatTime12h(s.endTime)}`,
          date: dateLabel,
          tutor: tutorName,
        };
      });
  }, [schedules, today]);

  /** Schedule grid: dates (Feb 17 Mon) at top, times on left, sequential order — same as tutor */
  const scheduleGrid = useMemo(() => {
    const dateSet = new Set<string>();
    const timeSet = new Set<string>();
    const map = new Map<string, { subject: string; tutor: string }>();
    schedules.forEach((s) => {
      const dateStr = scheduleDateOnly(s.date);
      const startTime = s.startTime || "00:00";
      dateSet.add(dateStr);
      timeSet.add(startTime);
      const tutor = s.tutor
        ? [s.tutor.firstName, s.tutor.middleName, s.tutor.lastName].filter(Boolean).join(" ")
        : "—";
      map.set(`${dateStr}|${startTime}`, { subject: s.subject?.name ?? "—", tutor });
    });
    const sortedDates = Array.from(dateSet).sort();
    const sortedTimes = Array.from(timeSet).sort((a, b) => a.localeCompare(b));
    return {
      dates: sortedDates,
      times: sortedTimes,
      getSession: (dateStr: string, startTime: string) => map.get(`${dateStr}|${startTime}`),
      formatDateHeader: (dateStr: string) => {
        const d = new Date(dateStr + "T12:00:00");
        const shortMonth = d.toLocaleDateString("en-US", { month: "short" });
        const dayNum = d.getDate();
        const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
        return `${shortMonth} ${dayNum} ${dayName}`;
      },
    };
  }, [schedules]);

  const assignedMaterialsByCategory = useMemo(() => {
    const map = new Map<string, LearningMaterialItem[]>();
    assignedMaterials.forEach((m) => {
      const cat = m.category || "Other";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(m);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [assignedMaterials]);

  /** Group grades by program category for Progress tab */
  const gradesByProgram = useMemo(() => {
    const map = new Map<string, GradeItem[]>();
    progressGrades.forEach((g) => {
      const cat = g.programCategory || "Other";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(g);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [progressGrades]);

  const overallProgressPercent = useMemo(() => {
    if (progressGrades.length === 0) return null;
    const total = progressGrades.reduce((sum, g) => sum + (g.percentage ?? Math.round((g.score / g.maxScore) * 100)), 0);
    return Math.round(total / progressGrades.length);
  }, [progressGrades]);

  const hashToTab: Record<string, string> = {
    "#subjects": "overview",
    "#schedule": "schedule",
    "#progress": "progress",
    "#materials": "materials",
    "#notifications": "notifications",
    "#ai": "ai",
  };
  const activeTab = hashToTab[location.hash] || "overview";

  const handleTabChange = (value: string) => {
    const tabToHash: Record<string, string> = {
      overview: "subjects",
      schedule: "schedule",
      progress: "progress",
      materials: "materials",
      notifications: "notifications",
      ai: "ai",
    };
    navigate(`/student-dashboard#${tabToHash[value] || value}`, { replace: true });
  };

  const handleQuickAction = (action: string) => {
    switch (action) {
      case "Submit Assignment":
        toast.info("Submit assignment", { description: "Feature coming soon." });
        break;
      case "Contact Tutor":
        toast.info("Contact tutor", { description: "Feature coming soon." });
        break;
      case "View Grades":
        toast.info("View grades", { description: "Feature coming soon." });
        break;
      case "Learning Materials":
        navigate("/student-dashboard#materials", { replace: true });
        break;
      default:
        toast(action);
    }
  };

  const avatarInitials = user?.firstName && user?.lastName
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : "ST";

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-muted">
        <div className="container mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
          >
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground">
                Student Dashboard
              </h1>
              <p className="text-muted-foreground">Welcome back, {user?.name || "Student"}!</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" className="relative">
                <Bell className="h-5 w-5" />
              </Button>
            </div>
          </motion.div>

          <div className="grid lg:grid-cols-4 gap-6">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-1 space-y-6"
            >
              <div className="bg-card rounded-xl p-6 border border-border">
                <div className="text-center">
                  <div className="flex justify-center mb-4">
                    <UserAvatar
                      src={user?.profileImageUrl}
                      fallback={avatarInitials}
                      size={20}
                    />
                  </div>
                  <h3 className="font-display font-bold text-lg text-foreground">
                    {user?.name || "Student"}
                  </h3>
                  <p className="text-sm text-muted-foreground">{user?.email ?? "—"}</p>
                  <span className="inline-block mt-2 px-3 py-1 bg-primary/10 text-primary text-sm rounded-full font-medium">
                    {user?.gradeLevel ?? "—"}
                  </span>
                </div>
                <div className="mt-6 pt-6 border-t border-border">
                  <p className="text-sm text-muted-foreground text-center">{user?.email ?? "—"}</p>
                </div>
              </div>

              <div className="bg-card rounded-xl p-4 border border-border space-y-2">
                <h4 className="font-semibold text-sm text-foreground mb-3">Quick Actions</h4>
                {[
                  { label: "Submit Assignment", icon: Upload },
                  { label: "Contact Tutor", icon: MessageSquare },
                  { label: "Learning Materials", icon: FileText },
                  { label: "View Grades", icon: Award },
                ].map((action) => (
                  <button
                    key={action.label}
                    onClick={() => handleQuickAction(action.label)}
                    className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-muted transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <action.icon className="h-4 w-4 text-primary" />
                      <span className="text-sm text-muted-foreground">{action.label}</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-3 space-y-6"
            >
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title="Enrolled Subjects" value={enrollmentsLoading ? "—" : enrolledSubjectsList.length} icon={BookOpen} variant="primary" />
                <StatCard title="Classes This Week" value={schedulesLoading ? "—" : schedules.filter((s) => {
                  const d = new Date(s.date).getTime();
                  const weekStart = new Date();
                  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
                  weekStart.setHours(0, 0, 0, 0);
                  const weekEnd = weekStart.getTime() + 7 * 86400000;
                  return d >= weekStart.getTime() && d < weekEnd;
                }).length} icon={Calendar} variant="info" />
                <StatCard title="Total Sessions" value={schedulesLoading ? "—" : schedules.length} icon={CheckCircle} variant="success" />
                <StatCard title="Upcoming" value={upcomingClasses.length} icon={Award} variant="warning" />
              </div>

              <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
                <TabsContent value="overview" className="space-y-6">
                  <div className="bg-card rounded-xl border border-border overflow-hidden">
                    <div className="p-4 border-b border-border flex items-center justify-between">
                      <h3 className="font-display font-bold text-lg text-foreground">My Programs</h3>
                      <span className="text-sm text-muted-foreground">{enrollmentsLoading ? "..." : `${enrolledSubjectsList.length} subjects`}</span>
                    </div>
                    <div className="divide-y divide-border">
                      {enrollmentsLoading ? (
                        <div className="flex items-center justify-center py-12">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : enrolledSubjectsList.length === 0 ? (
                        <p className="p-8 text-center text-muted-foreground">No enrolled subjects yet. Complete enrollment to see your subjects here.</p>
                      ) : (
                        enrolledSubjectsList.map((subject) => (
                          <div key={subject._id} className="p-4 hover:bg-muted/50 transition-colors">
                            <div className="flex items-center gap-4">
                              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <BookOpen className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-semibold text-foreground">{subject.name}</p>
                                <p className="text-sm text-muted-foreground">Enrolled</p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="schedule" className="space-y-6">
                  <div className="bg-card rounded-xl p-6 border border-border">
                    <h3 className="font-display font-bold text-lg mb-4 text-foreground">Upcoming Classes</h3>
                    {schedulesLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : upcomingClasses.length === 0 ? (
                      <p className="text-center text-muted-foreground py-8">No upcoming classes. Your schedule will appear here once the admin assigns you to sessions.</p>
                    ) : (
                      <div className="space-y-3">
                        {upcomingClasses.map((cls) => (
                          <div key={cls._id} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                            <div className="flex items-center gap-4">
                              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                <BookOpen className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-semibold text-foreground">{cls.subject}</p>
                                <p className="text-sm text-muted-foreground">with {cls.tutor}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-foreground">{cls.time}</p>
                              <p className="text-sm text-muted-foreground">{cls.date}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-card rounded-xl p-6 border border-border overflow-x-auto">
                    <h3 className="font-display font-bold text-lg mb-2 text-foreground">My Schedule</h3>
                    <p className="text-sm text-muted-foreground mb-4">Dates and days at the top, time on the left — in sequential order.</p>
                    {schedulesLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : scheduleGrid.dates.length === 0 || scheduleGrid.times.length === 0 ? (
                      <p className="text-center text-muted-foreground py-8">No schedule yet. Your classes will appear here once assigned.</p>
                    ) : (
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr>
                            <th className="text-left p-2 border border-border bg-muted/60 font-semibold text-foreground sticky left-0 z-10 min-w-[90px]">
                              Time
                            </th>
                            {scheduleGrid.dates.map((dateStr) => (
                              <th key={dateStr} className="p-2 border border-border bg-muted/60 font-semibold text-foreground text-center min-w-[100px]">
                                {scheduleGrid.formatDateHeader(dateStr)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {scheduleGrid.times.map((startTime) => (
                            <tr key={startTime}>
                              <td className="p-2 border border-border bg-muted/30 font-medium text-foreground sticky left-0 z-10 whitespace-nowrap">
                                {formatTime12h(startTime)}
                              </td>
                              {scheduleGrid.dates.map((dateStr) => {
                                const session = scheduleGrid.getSession(dateStr, startTime);
                                return (
                                  <td key={dateStr} className="p-2 border border-border align-top">
                                    {session ? (
                                      <div className="p-2 bg-primary/10 rounded-lg text-center min-h-[52px]">
                                        <p className="text-xs font-medium text-foreground truncate" title={session.subject}>{session.subject}</p>
                                        <p className="text-[10px] text-muted-foreground truncate" title={session.tutor}>with {session.tutor}</p>
                                      </div>
                                    ) : (
                                      <div className="min-h-[52px]" />
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="materials" className="space-y-6">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-primary/10 p-6 md:p-8"
                  >
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2" />
                    <div className="absolute bottom-0 left-0 w-48 h-48 bg-primary/5 rounded-full translate-y-1/2 -translate-x-1/2" />
                    <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="h-14 w-14 rounded-2xl bg-primary/15 flex items-center justify-center shrink-0">
                        <FileText className="h-7 w-7 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-display text-xl md:text-2xl font-bold text-foreground">Learning Materials</h3>
                        <p className="text-sm text-muted-foreground mt-1">Materials assigned by your tutor and recommended resources by subject.</p>
                      </div>
                    </div>
                  </motion.div>

                  <div className="rounded-2xl border border-border bg-card overflow-hidden">
                    <div className="p-4 border-b border-border">
                      <h4 className="font-display font-bold text-foreground">Assigned by your tutor</h4>
                      <p className="text-sm text-muted-foreground">PDFs, videos, links, and documents shared with you.</p>
                    </div>
                    {assignedMaterialsLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : assignedMaterials.length === 0 ? (
                      <p className="p-6 text-center text-muted-foreground">No materials assigned yet. Your tutor will add materials here for you.</p>
                    ) : (
                      <div className="divide-y divide-border">
                        {assignedMaterialsByCategory.map(([category, items]) => (
                          <div key={category} className="p-4">
                            <h5 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">{category}</h5>
                            <div className="space-y-2">
                              {items.map((material) => {
                                const isFile = material.storageType === "file";
                                const href = isFile && material.filePath
                                  ? `${uploadsBaseUrl}/uploads/${material.filePath}`
                                  : material.url || "#";
                                const icon = material.materialType === "video" ? <Video className="h-5 w-5 text-warning" /> : material.materialType === "web_link" ? <LinkIcon className="h-5 w-5 text-info" /> : material.materialType === "image" ? <ImageIcon className="h-5 w-5 text-success" /> : <FileText className="h-5 w-5 text-info" />;
                                return (
                                  <a
                                    key={material._id}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-4 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                                  >
                                    <div className="h-10 w-10 rounded-lg bg-background border border-border flex items-center justify-center shrink-0">
                                      {icon}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="font-semibold text-foreground truncate group-hover:text-primary">{material.title}</p>
                                      <p className="text-sm text-muted-foreground">
                                        {material.materialType} {material.subject?.name ? `• ${material.subject.name}` : ""}
                                        {material.description ? ` — ${material.description}` : ""}
                                      </p>
                                    </div>
                                    <Download className="h-4 w-4 text-muted-foreground shrink-0" />
                                  </a>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <h4 className="font-display font-bold text-foreground">AI recommendations</h4>
                  {materialsLoading ? (
                    <div className="flex items-center justify-center py-16">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  ) : materialsRecs.length === 0 ? (
                    <div className="rounded-2xl border border-border bg-card p-12 text-center">
                      <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                        <FileText className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <p className="font-medium text-foreground">No materials yet</p>
                      <p className="text-sm text-muted-foreground mt-1">Enroll in subjects to get personalized learning materials and recommendations here.</p>
                    </div>
                  ) : (
                    <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2">
                      {materialsRecs.map((rec, idx) => (
                        <motion.div
                          key={rec.subjectId}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.06 }}
                          className="group rounded-2xl border border-border bg-card overflow-hidden hover:shadow-md hover:border-primary/20 transition-all duration-200"
                        >
                          <div className="flex items-center gap-3 p-4 border-b border-border bg-muted/30">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                              <BookOpen className="h-5 w-5 text-primary" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-display font-bold text-foreground truncate">{rec.subjectName}</h4>
                              <p className="text-xs text-muted-foreground truncate">{rec.reason}</p>
                            </div>
                          </div>
                          <div className="p-4 flex flex-wrap gap-3">
                            {rec.materials.map((m, i) => {
                              const isVideo = /video|recap/i.test(m.type);
                              const isSlides = /slide|powerpoint|ppt/i.test(m.type);
                              const Icon = isVideo ? Video : isSlides ? FileText : BookOpen;
                              return (
                                <div
                                  key={i}
                                  className="flex items-start gap-3 rounded-xl bg-muted/50 hover:bg-muted px-4 py-3 min-w-[140px] flex-1 border border-transparent hover:border-border transition-colors"
                                >
                                  <div className="h-9 w-9 rounded-lg bg-background flex items-center justify-center shrink-0 shadow-sm">
                                    <Icon className="h-4 w-4 text-primary" />
                                  </div>
                                  <div className="min-w-0 pt-0.5">
                                    <p className="text-sm font-semibold text-foreground leading-tight">{m.type}</p>
                                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{m.description}</p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}

                  {materialsRecs.length > 0 && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-center text-sm text-muted-foreground"
                    >
                      Need more? Ask your tutor or use the AI tab for personalized suggestions.
                    </motion.p>
                  )}
                </TabsContent>

                <TabsContent value="ai" className="space-y-6">
                  <div className="bg-card rounded-xl p-6 border border-border">
                    <h3 className="font-display font-bold text-lg mb-2 text-foreground">AI Assistant &amp; Recommendations</h3>
                    <p className="text-sm text-muted-foreground mb-4">Get recommended learning materials (slides, practice) for your subjects and ask questions about your schedule or enrollment.</p>
                    <AITab
                      title="AI Assistant"
                      description="Recommended learning materials and slides for your enrolled subjects. If you're struggling, use these suggestions and ask your tutor for more. Chat for quick answers about Bee Bright."
                    />
                  </div>
                </TabsContent>

                <TabsContent value="progress" className="space-y-6">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-primary/10 p-6 md:p-8"
                  >
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2" />
                    <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="h-14 w-14 rounded-2xl bg-primary/15 flex items-center justify-center shrink-0">
                        <Award className="h-7 w-7 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-display text-xl md:text-2xl font-bold text-foreground">My Progress</h3>
                        <p className="text-sm text-muted-foreground mt-1">Grades and progress from your tutors, by program and subject.</p>
                      </div>
                    </div>
                  </motion.div>

                  {progressGradesLoading ? (
                    <div className="flex justify-center py-16">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  ) : progressGrades.length === 0 ? (
                    <div className="rounded-2xl border border-border bg-card p-12 text-center">
                      <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                        <Award className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <p className="font-medium text-foreground">No grades yet</p>
                      <p className="text-sm text-muted-foreground mt-1">Your tutors will add grades here as you complete activities and assessments.</p>
                    </div>
                  ) : (
                    <>
                      {overallProgressPercent != null && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="rounded-2xl border border-border bg-card p-6"
                        >
                          <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Overall average</h4>
                          <div className="flex items-center gap-4">
                            <div className="relative h-24 w-24 rounded-full bg-muted flex items-center justify-center">
                              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 36 36">
                                <path
                                  className="text-muted stroke-current"
                                  strokeWidth="3"
                                  fill="none"
                                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                />
                                <path
                                  className="text-primary stroke-current transition-all duration-700"
                                  strokeWidth="3"
                                  strokeDasharray={`${overallProgressPercent}, 100`}
                                  fill="none"
                                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                />
                              </svg>
                              <span className="absolute text-2xl font-bold text-foreground">{overallProgressPercent}%</span>
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">{progressGrades.length} grade(s) recorded</p>
                              <p className="text-xs text-muted-foreground mt-1">Across your programs and subjects</p>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      <div className="space-y-6">
                        {gradesByProgram.map(([programLabel, items], idx) => {
                          const avg = items.length > 0
                            ? Math.round(
                                items.reduce((s, g) => s + (g.percentage ?? Math.round((g.score / g.maxScore) * 100)), 0) / items.length
                              )
                            : 0;
                          const headerBg = avg >= 90 ? "bg-success/10" : avg >= 75 ? "bg-primary/10" : avg >= 60 ? "bg-warning/10" : "bg-destructive/10";
                          const avgColor = avg >= 90 ? "text-success" : avg >= 75 ? "text-primary" : avg >= 60 ? "text-warning" : "text-destructive";
                          return (
                            <motion.div
                              key={programLabel}
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.05 }}
                              className="rounded-2xl border border-border bg-card overflow-hidden"
                            >
                              <div className={`p-4 border-b border-border ${headerBg}`}>
                                <h4 className="font-display font-bold text-foreground">{programLabel}</h4>
                                <p className="text-sm text-muted-foreground mt-0.5">
                                  Average: <span className={`font-semibold ${avgColor}`}>{avg}%</span> · {items.length} grade(s)
                                </p>
                              </div>
                              <div className="divide-y divide-border">
                                {items.map((g) => {
                                  const pct = g.percentage ?? Math.round((g.score / g.maxScore) * 100);
                                  const barColor = pct >= 90 ? "bg-success" : pct >= 75 ? "bg-primary" : pct >= 60 ? "bg-warning" : "bg-destructive";
                                  const tutorName = g.tutor ? [g.tutor.firstName, g.tutor.lastName].filter(Boolean).join(" ") : "";
                                  return (
                                    <div key={g._id} className="p-4 hover:bg-muted/30 transition-colors">
                                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                        <span className="font-medium text-foreground">{g.subjectItem}</span>
                                        <span className="text-sm text-muted-foreground">
                                          {g.score} / {g.maxScore} ({pct}%) · {g.period}
                                          {tutorName && ` · ${tutorName}`}
                                        </span>
                                      </div>
                                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                                        <div
                                          className={`h-full rounded-full ${barColor} transition-all duration-500`}
                                          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                                        />
                                      </div>
                                      {g.remarks && (
                                        <p className="text-xs text-muted-foreground mt-2 italic">&ldquo;{g.remarks}&rdquo;</p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </TabsContent>

                <TabsContent value="notifications" className="space-y-6">
                  <div className="bg-card rounded-xl p-6 border border-border">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-display font-bold text-lg text-foreground">Notifications</h3>
                    </div>
                    <div className="py-8 text-center text-muted-foreground">
                      No notifications yet.
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </motion.div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
