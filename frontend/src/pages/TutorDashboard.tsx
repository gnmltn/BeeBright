import { useEffect, useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Users,
  Calendar,
  BookOpen,
  FileText,
  Plus,
  Download,
  Mail,
  Phone,
  Video,
  Loader2,
  Link as LinkIcon,
  Image as ImageIcon,
  Trash2,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { UserAvatar } from "@/components/UserAvatar";
import {
  scheduleService,
  materialService,
  gradeService,
  uploadsBaseUrl,
  type LearningMaterialItem,
  type GradeItem,
} from "@/services/api";
import { PROGRAM_CATEGORIES } from "@/constants/programs";
import { AITab } from "@/components/ai/AITab";

/** Infer material type from file extension for backend */
function inferMaterialTypeFromFile(file: File): string {
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".pdf")) return "pdf";
  if (/\.(mp4|webm|mov|avi|mkv)$/.test(name)) return "video";
  if (/\.(jpg|jpeg|png|gif|webp|svg)$/.test(name)) return "image";
  if (/\.(doc|docx|xls|xlsx|txt|csv)$/.test(name)) return "document";
  return "other";
}

const CATEGORIES = [
  "Lecture Notes",
  "Video Lecture",
  "Practice & Exercises",
  "Reference",
  "Reading",
  "Slides",
  "Other",
];

function formatTime12h(hhmm: string) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = h % 12 || 12;
  const ampm = h < 12 ? "AM" : "PM";
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

// Radix UI SelectItem throws a runtime error when value="".
// Use a sentinel that can never collide with a real MongoDB ObjectId.
const ALL_STUDENTS_VALUE = "__all__";

export default function TutorDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // ─── Sessions ────────────────────────────────────────────────────────────────
  const [sessions, setSessions] = useState<
    {
      _id: string;
      date: string;
      startTime: string;
      endTime: string;
      student?: {
        _id: string;
        firstName: string;
        lastName: string;
        middleName?: string;
        email?: string;
        gradeLevel?: string;
        phone?: string;
      };
      subject?: { _id: string; name: string; code?: string };
    }[]
  >([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  useEffect(() => {
    setSessionsLoading(true);
    scheduleService
      .getMySessions()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.schedules)) {
          setSessions(res.data.schedules);
        } else {
          setSessions([]);
        }
      })
      .catch(() => setSessions([]))
      .finally(() => setSessionsLoading(false));
  }, []);

  const scheduleDateOnly = (d: string) => {
    if (!d) return "";
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  };

  const todayStr = useMemo(() => {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  }, []);

  // ─── Assigned students (Students tab) ────────────────────────────────────────
  const assignedStudents = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        grade: string;
        subject: string;
        schedule: string;
        email: string;
        phone: string;
        sessionCount: number;
        profileImage?: string;
      }
    >();
    sessions.forEach((s) => {
      if (!s.student || !s.subject) return;
      const key = `${s.student._id}-${s.subject._id}`;
      const name = [s.student.firstName, s.student.middleName, s.student.lastName]
        .filter(Boolean)
        .join(" ");
      const existing = map.get(key);
      if (existing) {
        existing.sessionCount += 1;
        existing.schedule += `; ${new Date(s.date).toLocaleDateString("en-US", {
          weekday: "short",
        })} ${formatTime12h(s.startTime)}`;
      } else {
        map.set(key, {
          name,
          grade: s.student.gradeLevel ?? "—",
          subject: s.subject.name,
          schedule: `${new Date(s.date).toLocaleDateString("en-US", {
            weekday: "short",
          })} ${formatTime12h(s.startTime)}`,
          email: s.student.email ?? "",
          phone: s.student.phone ?? "",
          sessionCount: 1,
          profileImage: (s.student as { profileImage?: string }).profileImage,
        });
      }
    });
    return Array.from(map.values());
  }, [sessions]);

  // ─── Materials state ──────────────────────────────────────────────────────────
  const [materials, setMaterials] = useState<LearningMaterialItem[]>([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState("Lecture Notes");
  const [formSubjectIds, setFormSubjectIds] = useState<string[]>([]);
  const [formUrl, setFormUrl] = useState("");
  const [formFile, setFormFile] = useState<File | null>(null);
  const [formAssignedStudentIds, setFormAssignedStudentIds] = useState<string[]>([]);
  const [formInputMode, setFormInputMode] = useState<"url" | "file">("file");

  // ─── Grades state ─────────────────────────────────────────────────────────────
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [gradeFormStudentId, setGradeFormStudentId] = useState("");
  const [gradeFormProgramCategoryId, setGradeFormProgramCategoryId] = useState("");
  const [gradeFormSubjectItem, setGradeFormSubjectItem] = useState("");
  const [gradeFormScore, setGradeFormScore] = useState("");
  const [gradeFormMaxScore, setGradeFormMaxScore] = useState("100");
  const [gradeFormPeriod, setGradeFormPeriod] = useState("");
  const [gradeFormRemarks, setGradeFormRemarks] = useState("");
  // sentinel instead of "" — Radix SelectItem crashes on value=""
  const [gradeFilterStudentId, setGradeFilterStudentId] = useState(ALL_STUDENTS_VALUE);
  const [gradeSubmitting, setGradeSubmitting] = useState(false);

  // ─── Inline edit state for grade history rows ─────────────────────────────────
  // editingGradeId: which row is currently being edited (null = none)
  // editFields: the live field values for the row being edited
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null);
  const [editScore, setEditScore] = useState("");
  const [editMaxScore, setEditMaxScore] = useState("");
  const [editPeriod, setEditPeriod] = useState("");
  const [editRemarks, setEditRemarks] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  // ─── Tutor's subject list (for material upload checkboxes) ───────────────────
  const tutorProgramsList = useMemo(() => {
    if (!Array.isArray(user?.subjectsTaught)) return [];
    return user.subjectsTaught
      .map((s: unknown) => {
        if (!s || typeof s !== "object" || !("name" in s) || !("_id" in s)) return null;
        const sub = s as { _id: unknown; name: string };
        const id = sub._id != null ? String(sub._id) : null;
        return id ? { _id: id, name: sub.name } : null;
      })
      .filter((x): x is { _id: string; name: string } => x != null);
  }, [user?.subjectsTaught]);

  // ─── Unique students this tutor teaches ──────────────────────────────────────
  const tutorAssignedStudentsList = useMemo(() => {
    const seen = new Set<string>();
    const list: { _id: string; name: string }[] = [];
    sessions.forEach((s) => {
      if (!s.student) return;
      const id = s.student._id != null ? String(s.student._id) : "";
      if (!id || seen.has(id)) return;
      seen.add(id);
      list.push({
        _id: id,
        name: [s.student.firstName, s.student.middleName, s.student.lastName]
          .filter(Boolean)
          .join(" "),
      });
    });
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [sessions]);

  // ─── Students in selected programs (material upload) ─────────────────────────
  const studentsForSelectedPrograms = useMemo(() => {
    if (!Array.isArray(formSubjectIds) || formSubjectIds.length === 0) return [];
    const subjectSet = new Set(formSubjectIds.map((id) => String(id)));
    const seen = new Set<string>();
    const list: { _id: string; name: string }[] = [];
    sessions.forEach((s) => {
      if (!s.student || !s.subject) return;
      const rawId = (s.subject as { _id?: unknown })._id ?? (s.subject as unknown);
      const subjectId = rawId != null ? String(rawId) : "";
      if (!subjectId || !subjectSet.has(subjectId)) return;
      const studentId = s.student._id != null ? String(s.student._id) : "";
      if (!studentId || seen.has(studentId)) return;
      seen.add(studentId);
      list.push({
        _id: studentId,
        name: [s.student.firstName, s.student.middleName, s.student.lastName]
          .filter(Boolean)
          .join(" "),
      });
    });
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [sessions, formSubjectIds]);

  // ─── Program categories filtered to the selected student ─────────────────────
  // How it works:
  //   1. Collect all subject names for sessions where this tutor teaches the
  //      selected student.
  //   2. Match those subject names against PROGRAM_CATEGORIES using keyword
  //      heuristics (label, description, subjectItems, and common mappings).
  //   3. If matching finds results → show only those programs.
  //      If no match (subject name is too generic, e.g. "Math") → fall back to
  //      showing all programs so the tutor is never blocked.
  const programCategoriesForSelectedStudent = useMemo(() => {
    if (!gradeFormStudentId) return [];

    // Gather subject names from sessions for this tutor ↔ student pair
    const subjectNamesForStudent = new Set<string>();
    sessions.forEach((s) => {
      if (!s.student || !s.subject) return;
      if (String(s.student._id) !== gradeFormStudentId) return;
      if (s.subject.name) subjectNamesForStudent.add(s.subject.name.toLowerCase().trim());
    });

    if (subjectNamesForStudent.size === 0) return PROGRAM_CATEGORIES;

    const matched = PROGRAM_CATEGORIES.filter((prog) => {
      const labelLower = prog.label.toLowerCase();
      const descLower = prog.description.toLowerCase();
      const itemsLower = prog.subjectItems.map((i) => i.toLowerCase());

      for (const subName of subjectNamesForStudent) {
        // 1. Direct: subject name appears in program label or description
        if (labelLower.includes(subName) || descLower.includes(subName)) return true;
        // 2. Direct: subject name appears in any subjectItem
        if (itemsLower.some((item) => item.includes(subName))) return true;
        // 3. Keyword mapping — common subject names → specific programs
        if (
          (subName.includes("toddler") || subName.includes("playgroup")) &&
          prog.id === "toddlers_playgroup"
        ) return true;
        if (
          (subName.includes("pre-k") || subName.includes("prek") ||
           subName.includes("pre k") || subName.includes("prekinder")) &&
          prog.id === "prek_readiness"
        ) return true;
        if (
          (subName.includes("kinder") || subName.includes("kindergarten")) &&
          prog.id === "kindergarten_readiness"
        ) return true;
        if (
          (subName.includes("sped") || subName.includes("special ed") ||
           subName.includes("iep") || subName.includes("special education")) &&
          prog.id === "sped_tutorial"
        ) return true;
        if (
          (subName.includes("exam") || subName.includes("review") ||
           subName.includes("entrance") || subName.includes("prep")) &&
          prog.id === "exam_prep"
        ) return true;
        if (
          (subName.includes("math") || subName.includes("english") ||
           subName.includes("science") || subName.includes("filipino") ||
           subName.includes("araling") || subName.includes("social") ||
           subName.includes("grade") || subName.includes("tutorial") ||
           subName.includes("reading") || subName.includes("writing")) &&
          prog.id === "academic_tutorial"
        ) return true;
      }
      return false;
    });

    // If keyword matching found at least one match, show only those.
    // Otherwise fall back to all so the tutor is never left with an empty list.
    return matched.length > 0 ? matched : PROGRAM_CATEGORIES;
  }, [gradeFormStudentId, sessions]);

  // ─── Subject items for selected program — filtered to exclude already-graded ──
  // Logic:
  //   1. Get the full list of subjectItems for the chosen program.
  //   2. Look at all existing grades for (selected student, selected program label,
  //      selected period). Any subjectItem that already has a grade entry is
  //      excluded so the tutor can't accidentally double-enter it.
  //   3. The period field is part of the key because the same subject CAN be
  //      graded multiple times across different periods (Q1, Q2, etc.).
  //   4. We only filter when all three selectors (student, program, period) are
  //      populated; otherwise show all items so the tutor isn't confused.
  // Filter subject items: hide subjects already graded for this student + program.
  // Period is NOT part of the filter key — we filter as soon as student + program
  // are selected so already-graded subjects disappear immediately, without waiting
  // for the tutor to type a period first (which was the previous bug).
  const gradeSubjectItems: string[] = useMemo(() => {
    if (!gradeFormProgramCategoryId) return [];

    const allItems =
      PROGRAM_CATEGORIES.find((p) => p.id === gradeFormProgramCategoryId)
        ?.subjectItems ?? [];

    if (!gradeFormStudentId) return allItems;

    const prog = PROGRAM_CATEGORIES.find((p) => p.id === gradeFormProgramCategoryId);
    if (!prog) return allItems;

    // Collect subjectItems already graded for this student + program (any period)
    const gradedItems = new Set<string>();
    grades.forEach((g) => {
      if (!g.student) return;
      if (String(g.student._id) !== gradeFormStudentId) return;
      if (g.programCategory !== prog.label) return;
      gradedItems.add(g.subjectItem);
    });

    return allItems.filter((item) => !gradedItems.has(item));
  }, [gradeFormProgramCategoryId, gradeFormStudentId, grades]);

  // ─── Inline edit handlers ─────────────────────────────────────────────────────
  const startEditGrade = (g: GradeItem) => {
    setEditingGradeId(g._id);
    setEditScore(String(g.score));
    setEditMaxScore(String(g.maxScore));
    setEditPeriod(g.period);
    setEditRemarks(g.remarks ?? "");
  };

  const cancelEditGrade = () => {
    setEditingGradeId(null);
    setEditScore("");
    setEditMaxScore("");
    setEditPeriod("");
    setEditRemarks("");
  };

  const saveEditGrade = (id: string) => {
    const scoreNum = Number(editScore);
    const maxNum = Number(editMaxScore);
    if (Number.isNaN(scoreNum) || scoreNum < 0) {
      toast.error("Enter a valid score (0 or higher).");
      return;
    }
    if (Number.isNaN(maxNum) || maxNum < 1) {
      toast.error("Max score must be at least 1.");
      return;
    }
    if (scoreNum > maxNum) {
      toast.error("Score cannot exceed max score.");
      return;
    }
    if (!editPeriod.trim()) {
      toast.error("Period is required.");
      return;
    }
    setEditSaving(true);
    gradeService
      .updateGrade(id, {
        score: scoreNum,
        maxScore: maxNum,
        period: editPeriod.trim(),
        remarks: editRemarks.trim() || undefined,
      })
      .then((res) => {
        if (res.data?.success) {
          toast.success("Grade updated.");
          cancelEditGrade();
          fetchGrades();
        } else {
          toast.error("Failed to update grade.");
        }
      })
      .catch((err) =>
        toast.error(err.response?.data?.message || "Failed to update grade.")
      )
      .finally(() => setEditSaving(false));
  };

  // ─── Data fetchers ────────────────────────────────────────────────────────────
  const fetchMaterials = () => {
    setMaterialsLoading(true);
    materialService
      .getMyMaterials()
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.materials)) {
          setMaterials(res.data.materials);
        } else {
          setMaterials([]);
        }
      })
      .catch(() => setMaterials([]))
      .finally(() => setMaterialsLoading(false));
  };

  useEffect(() => {
    if (user?.role === "tutor") fetchMaterials();
  }, [user?.role]);

  const fetchGrades = () => {
    setGradesLoading(true);
    const studentIdParam =
      gradeFilterStudentId === ALL_STUDENTS_VALUE ? undefined : gradeFilterStudentId;
    gradeService
      .getGradesAsTutor(studentIdParam)
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.grades)) {
          setGrades(res.data.grades);
        } else {
          setGrades([]);
        }
      })
      .catch(() => setGrades([]))
      .finally(() => setGradesLoading(false));
  };

  useEffect(() => {
    if (user?.role === "tutor") fetchGrades();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role, gradeFilterStudentId]);

  useEffect(() => {
    if (user?.role === "tutor" && location.hash === "#grades") {
      fetchGrades();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.hash, user?.role]);

  // ─── Grade handlers ───────────────────────────────────────────────────────────
  const handleAddGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !gradeFormStudentId ||
      !gradeFormProgramCategoryId ||
      !gradeFormSubjectItem ||
      !gradeFormPeriod.trim() ||
      !gradeFormScore.trim()
    ) {
      toast.error("Please fill Student, Program, Subject, Period, and Score.");
      return;
    }
    const prog = PROGRAM_CATEGORIES.find((p) => p.id === gradeFormProgramCategoryId);
    if (!prog) { toast.error("Invalid program selected."); return; }
    const scoreNum = Number(gradeFormScore);
    const maxNum = gradeFormMaxScore ? Number(gradeFormMaxScore) : 100;
    if (Number.isNaN(scoreNum) || scoreNum < 0) {
      toast.error("Enter a valid score (0 or higher).");
      return;
    }
    if (Number.isNaN(maxNum) || maxNum < 1 || scoreNum > maxNum) {
      toast.error("Enter a valid max score and ensure score ≤ max score.");
      return;
    }
    setGradeSubmitting(true);
    gradeService
      .addGrade({
        studentId: gradeFormStudentId,
        programCategory: prog.label,
        subjectItem: gradeFormSubjectItem,
        score: scoreNum,
        maxScore: maxNum,
        period: gradeFormPeriod.trim(),
        remarks: gradeFormRemarks.trim() || undefined,
      })
      .then((res) => {
        if (res.data?.success) {
          toast.success("Grade recorded.");
          setGradeFormScore("");
          setGradeFormMaxScore("100");
          setGradeFormPeriod("");
          setGradeFormRemarks("");
          fetchGrades();
        } else {
          toast.error(res.data?.message || "Failed to add grade.");
        }
      })
      .catch((err) =>
        toast.error(err.response?.data?.message || "Failed to add grade.")
      )
      .finally(() => setGradeSubmitting(false));
  };

  const handleDeleteGrade = (id: string) => {
    if (!confirm("Delete this grade entry?")) return;
    gradeService
      .deleteGrade(id)
      .then(() => { toast.success("Grade deleted."); fetchGrades(); })
      .catch((err) => toast.error(err.response?.data?.message || "Delete failed."));
  };

  // ─── Material upload helpers ──────────────────────────────────────────────────
  useEffect(() => {
    if (formSubjectIds.length === 0) {
      setFormAssignedStudentIds((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const idSet = new Set(studentsForSelectedPrograms.map((s) => String(s._id)));
    setFormAssignedStudentIds((prev) => {
      const next = prev.filter((id) => idSet.has(String(id)));
      return next.length === prev.length && next.every((id, i) => prev[i] === id)
        ? prev
        : next;
    });
  }, [formSubjectIds.join(","), studentsForSelectedPrograms.length]);

  const openUploadDialog = () => {
    setFormTitle("");
    setFormDescription("");
    setFormCategory("Lecture Notes");
    setFormSubjectIds([]);
    setFormInputMode("file");
    setFormUrl("");
    setFormFile(null);
    setFormAssignedStudentIds([]);
    setUploadDialogOpen(true);
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) { toast.error("Title is required."); return; }
    if (!formCategory.trim()) { toast.error("Category is required."); return; }
    const isWebLink = formInputMode === "url";
    if (isWebLink) {
      if (!formUrl.trim()) { toast.error("URL is required for web link materials."); return; }
    } else {
      if (!formFile) { toast.error("Please select a file to upload."); return; }
    }
    if (formAssignedStudentIds.length === 0) {
      toast.error("Select at least one student to assign this material to.");
      return;
    }
    const materialType = isWebLink
      ? "web_link"
      : formFile ? inferMaterialTypeFromFile(formFile) : "other";
    const formData = new FormData();
    formData.append("title", formTitle.trim());
    formData.append("description", formDescription.trim());
    formData.append("materialType", materialType);
    formData.append("category", formCategory.trim());
    if (formSubjectIds.length > 0) formData.append("subjectId", formSubjectIds[0]);
    if (isWebLink) formData.append("url", formUrl.trim());
    if (formFile) formData.append("file", formFile);
    formData.append("assignedStudents", JSON.stringify(formAssignedStudentIds));
    setUploading(true);
    materialService
      .createMaterial(formData)
      .then((res) => {
        if (res.data?.success) {
          toast.success("Material uploaded successfully.");
          setUploadDialogOpen(false);
          fetchMaterials();
        } else {
          toast.error("Upload failed.");
        }
      })
      .catch((err) => toast.error(err.response?.data?.message || "Upload failed."))
      .finally(() => setUploading(false));
  };

  const handleDeleteMaterial = (id: string) => {
    if (!confirm("Delete this material? Students will no longer see it.")) return;
    materialService
      .deleteMaterial(id)
      .then(() => { toast.success("Material deleted."); fetchMaterials(); })
      .catch((err) => toast.error(err.response?.data?.message || "Delete failed."));
  };

  // ─── Derived display data ─────────────────────────────────────────────────────
  const materialsByCategory = useMemo(() => {
    const map = new Map<string, LearningMaterialItem[]>();
    materials.forEach((m) => {
      const cat = m.category || "Other";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(m);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [materials]);

  const todaySchedule = useMemo(() => {
    return sessions
      .filter((s) => scheduleDateOnly(s.date) === todayStr)
      .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""))
      .map((s) => {
        const now = new Date();
        const [h, m] = (s.startTime || "00:00").split(":").map(Number);
        const startDate = new Date(now);
        startDate.setHours(h, m, 0, 0);
        const [eh, em] = (s.endTime || "00:00").split(":").map(Number);
        const endDate = new Date(now);
        endDate.setHours(eh, em, 0, 0);
        let status = "upcoming";
        if (now >= endDate) status = "completed";
        else if (now >= startDate) status = "ongoing";
        return {
          time: formatTime12h(s.startTime),
          endTime: formatTime12h(s.endTime),
          student: s.student
            ? [s.student.firstName, s.student.middleName, s.student.lastName]
                .filter(Boolean).join(" ")
            : "—",
          subject: s.subject?.name ?? "—",
          status,
        };
      });
  }, [sessions, todayStr]);

  const scheduleGrid = useMemo(() => {
    const dateSet = new Set<string>();
    const timeSet = new Set<string>();
    const map = new Map<string, { student: string; subject: string }>();
    sessions.forEach((s) => {
      const dateStr = scheduleDateOnly(s.date);
      const startTime = s.startTime || "00:00";
      dateSet.add(dateStr);
      timeSet.add(startTime);
      const student = s.student
        ? [s.student.firstName, s.student.middleName, s.student.lastName]
            .filter(Boolean).join(" ")
        : "—";
      map.set(`${dateStr}|${startTime}`, { student, subject: s.subject?.name ?? "—" });
    });
    const sortedDates = Array.from(dateSet).sort();
    const sortedTimes = Array.from(timeSet).sort((a, b) => a.localeCompare(b));
    return {
      dates: sortedDates,
      times: sortedTimes,
      getSession: (dateStr: string, startTime: string) =>
        map.get(`${dateStr}|${startTime}`),
      formatDateHeader: (dateStr: string) => {
        const d = new Date(dateStr + "T12:00:00");
        return `${d.toLocaleDateString("en-US", { month: "short" })} ${d.getDate()} ${d.toLocaleDateString("en-US", { weekday: "short" })}`;
      },
    };
  }, [sessions]);

  // ─── Tab routing ──────────────────────────────────────────────────────────────
  const hashToTab: Record<string, string> = {
    "#students": "students",
    "#schedule": "schedule",
    "#materials": "materials",
    "#grades": "grades",
    "#ai": "ai",
  };
  const activeTab = hashToTab[location.hash] || "students";
  const handleTabChange = (value: string) => {
    navigate(`/tutor-dashboard#${value}`, { replace: true });
  };

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <DashboardLayout>
      <div className="min-h-screen bg-muted">
        <div className="container mx-auto px-4 py-8">

          {/* Page header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
          >
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground">
                Tutor Dashboard
              </h1>
              <p className="text-muted-foreground">Welcome back, {user?.name}!</p>
            </div>
            <Button className="btn-glow" onClick={openUploadDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Upload Material
            </Button>
          </motion.div>

          <div className="grid lg:grid-cols-4 gap-6">

            {/* ── Sidebar ── */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="lg:col-span-1 space-y-6"
            >
              {/* Profile card */}
              <div className="bg-card rounded-xl p-6 border border-border">
                <div className="text-center">
                  <div className="flex justify-center mb-4">
                    <UserAvatar
                      src={user?.profileImageUrl}
                      fallback={
                        (user?.firstName?.[0] || "") + (user?.lastName?.[0] || "") || "T"
                      }
                      size={20}
                    />
                  </div>
                  <h3 className="font-display font-bold text-lg text-foreground">{user?.name}</h3>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                  <div className="flex flex-wrap gap-2 justify-center mt-3">
                    {(user?.subjectsTaught ?? []).map((s) => (
                      <span
                        key={typeof s === "object" ? (s as { _id: string })._id : s}
                        className="px-3 py-1 bg-primary/10 text-primary text-xs rounded-full font-medium"
                      >
                        {typeof s === "object" && s && "name" in s
                          ? (s as { name: string }).name
                          : String(s)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Today's schedule */}
              <div className="bg-card rounded-xl p-4 border border-border">
                <h4 className="font-semibold text-foreground mb-4">Today&apos;s Schedule</h4>
                <div className="space-y-3">
                  {sessionsLoading ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : todaySchedule.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">No sessions today</p>
                  ) : (
                    todaySchedule.map((item, index) => (
                      <div
                        key={index}
                        className={`flex items-center gap-3 p-3 rounded-lg ${
                          item.status === "ongoing"
                            ? "bg-primary/10 border border-primary/30"
                            : item.status === "completed"
                            ? "bg-muted opacity-60"
                            : "bg-muted"
                        }`}
                      >
                        <div className="text-center min-w-[50px]">
                          <p className="text-xs font-medium text-muted-foreground">{item.time}</p>
                          <p className="text-[10px] text-muted-foreground">{item.endTime}</p>
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-foreground">{item.student}</p>
                          <p className="text-xs text-muted-foreground">{item.subject}</p>
                        </div>
                        {item.status === "ongoing" && (
                          <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
                        )}
                        {item.status === "completed" && (
                          <span className="text-[10px] text-success font-medium">Done</span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>

            {/* ── Main content ── */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-3 space-y-6"
            >
              {/*
                NOTE: No <TabsList> here. The DashboardLayout already renders
                the hash-based tab navigation bar. Adding a second <TabsList>
                was causing the duplicate tab strip visible in the screenshot.
                The <Tabs> wrapper below is kept only for its value/onValueChange
                context so <TabsContent> switching works correctly.
              */}
              <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">

                {/* ══ STUDENTS TAB — stats live here (the "overview") ══ */}
                <TabsContent value="students" className="space-y-6">
                  {/* Stats — ONLY on this tab (students = overview) */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard
                      title="Assigned Students"
                      value={sessionsLoading ? "—" : assignedStudents.length}
                      icon={Users}
                      variant="primary"
                    />
                    <StatCard
                      title="Classes Today"
                      value={sessionsLoading ? "—" : todaySchedule.length}
                      icon={Calendar}
                      variant="info"
                    />
                    <StatCard
                      title="Total Sessions"
                      value={sessionsLoading ? "—" : sessions.length}
                      icon={BookOpen}
                      variant="success"
                    />
                    <StatCard
                      title="Subjects"
                      value={user?.subjectsTaught?.length ?? 0}
                      icon={FileText}
                      variant="warning"
                    />
                  </div>

                  <div className="bg-card rounded-xl border border-border overflow-hidden">
                    <div className="p-4 border-b border-border flex items-center justify-between">
                      <h3 className="font-display font-bold text-lg text-foreground">
                        Assigned Students
                      </h3>
                      <span className="text-sm text-muted-foreground">
                        {sessionsLoading ? "..." : `${assignedStudents.length} students`}
                      </span>
                    </div>
                    <div className="divide-y divide-border">
                      {sessionsLoading ? (
                        <div className="flex items-center justify-center py-12">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : assignedStudents.length === 0 ? (
                        <p className="p-6 text-center text-muted-foreground">
                          No assigned students yet. Admin will assign schedules.
                        </p>
                      ) : (
                        assignedStudents.map((student, index) => (
                          <div key={index} className="p-4 hover:bg-muted/50 transition-colors">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-4">
                                <UserAvatar
                                  src={
                                    student.profileImage
                                      ? `${uploadsBaseUrl}/uploads/${student.profileImage}`
                                      : null
                                  }
                                  fallback={student.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                                  size={10}
                                />
                                <div>
                                  <p className="font-semibold text-foreground">{student.name}</p>
                                  <p className="text-sm text-muted-foreground">
                                    {student.grade} • {student.subject}
                                  </p>
                                </div>
                              </div>
                              <div className="hidden md:flex items-center gap-2">
                                {student.email && (
                                  <Button
                                    type="button" variant="ghost" size="icon" className="h-8 w-8"
                                    onClick={() => toast.info(`Emailing ${student.name}...`)}
                                  >
                                    <Mail className="h-4 w-4" />
                                  </Button>
                                )}
                                {student.phone && (
                                  <Button
                                    type="button" variant="ghost" size="icon" className="h-8 w-8"
                                    onClick={() => toast.info(`Calling ${student.phone}...`)}
                                  >
                                    <Phone className="h-4 w-4" />
                                  </Button>
                                )}
                                <Button
                                  type="button" variant="ghost" size="icon" className="h-8 w-8"
                                  onClick={() => toast.info(`Starting video call with ${student.name}...`)}
                                >
                                  <Video className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                            <div className="ml-14 mt-1">
                              <p className="text-xs text-muted-foreground">{student.schedule}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </TabsContent>

                {/* ══ SCHEDULE TAB ══ */}
                <TabsContent value="schedule" className="space-y-6">
                  <div className="bg-card rounded-xl p-6 border border-border overflow-x-auto">
                    <h3 className="font-display font-bold text-lg mb-1 text-foreground">
                      Teaching Schedule
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Dates at the top, times on the left — in sequential order.
                    </p>
                    {sessionsLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : scheduleGrid.dates.length === 0 || scheduleGrid.times.length === 0 ? (
                      <p className="text-center text-muted-foreground py-8">No sessions scheduled yet.</p>
                    ) : (
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr>
                            <th className="text-left p-2 border border-border bg-muted/60 font-semibold text-foreground sticky left-0 z-10 min-w-[90px]">
                              Time
                            </th>
                            {scheduleGrid.dates.map((dateStr) => (
                              <th
                                key={dateStr}
                                className="p-2 border border-border bg-muted/60 font-semibold text-foreground text-center min-w-[100px]"
                              >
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
                                        <p className="text-xs font-medium text-foreground truncate" title={session.student}>
                                          {session.student}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground">{session.subject}</p>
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

                {/* ══ GRADES TAB ══ */}
                <TabsContent value="grades" className="space-y-6">
                  <div className="bg-card rounded-xl border border-border p-6">
                    <h2 className="text-2xl font-bold text-foreground mb-1">Grade Management</h2>
                    <p className="text-muted-foreground">
                      Record and track student grades for your programs and subjects.
                    </p>
                  </div>

                  {/* Grade Input Form */}
                  <div className="bg-card rounded-xl border border-border">
                    <div className="p-4 border-b border-border">
                      <h3 className="font-bold text-lg text-foreground">Grade Input Form</h3>
                      <p className="text-sm text-muted-foreground">
                        Select a student first — only programs for their enrolled subjects will appear.
                      </p>
                    </div>
                    <div className="p-4">
                      {tutorAssignedStudentsList.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          You have no assigned students yet. Grades can be added once you
                          have schedules with students.
                        </p>
                      ) : (
                        <form onSubmit={handleAddGrade} className="space-y-4">
                          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

                            {/* Student — resets program + subject on change */}
                            <div className="grid gap-1.5">
                              <Label>Student *</Label>
                              <Select
                                value={gradeFormStudentId}
                                onValueChange={(v) => {
                                  setGradeFormStudentId(v);
                                  setGradeFormProgramCategoryId("");
                                  setGradeFormSubjectItem("");
                                }}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select student" />
                                </SelectTrigger>
                                <SelectContent>
                                  {tutorAssignedStudentsList.map((stu) => (
                                    <SelectItem key={stu._id} value={stu._id}>
                                      {stu.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Program Category — filtered to selected student's subjects */}
                            <div className="grid gap-1.5">
                              <Label>Program Category *</Label>
                              <Select
                                value={gradeFormProgramCategoryId}
                                onValueChange={(v) => {
                                  setGradeFormProgramCategoryId(v);
                                  setGradeFormSubjectItem("");
                                }}
                                disabled={!gradeFormStudentId}
                              >
                                <SelectTrigger>
                                  <SelectValue
                                    placeholder={
                                      gradeFormStudentId ? "Select program" : "Select student first"
                                    }
                                  />
                                </SelectTrigger>
                                <SelectContent>
                                  {programCategoriesForSelectedStudent.map((p) => (
                                    <SelectItem key={p.id} value={p.id}>
                                      {p.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Subject / Skill — disabled until program chosen, filtered to exclude already-graded */}
                            <div className="grid gap-1.5">
                              <Label>Subject / Skill *</Label>
                              <Select
                                value={gradeFormSubjectItem}
                                onValueChange={setGradeFormSubjectItem}
                                disabled={
                                  !gradeFormProgramCategoryId ||
                                  gradeSubjectItems.length === 0
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue
                                    placeholder={
                                      !gradeFormProgramCategoryId
                                        ? "Select program first"
                                        : gradeSubjectItems.length === 0 &&
                                          gradeFormStudentId
                                        ? "All subjects already graded"
                                        : "Select subject"
                                    }
                                  />
                                </SelectTrigger>
                                <SelectContent>
                                  {gradeSubjectItems.map((item) => (
                                    <SelectItem key={item} value={item}>{item}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Period */}
                            <div className="grid gap-1.5">
                              <Label>Period (e.g. Q1 2024) *</Label>
                              <Input
                                value={gradeFormPeriod}
                                onChange={(e) => setGradeFormPeriod(e.target.value)}
                                placeholder="Q1 2024"
                              />
                            </div>
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="grid gap-1.5">
                              <Label>Score *</Label>
                              <Input
                                type="number" min={0}
                                value={gradeFormScore}
                                onChange={(e) => setGradeFormScore(e.target.value)}
                                placeholder="85"
                              />
                            </div>
                            <div className="grid gap-1.5">
                              <Label>Max Score</Label>
                              <Input
                                type="number" min={1}
                                value={gradeFormMaxScore}
                                onChange={(e) => setGradeFormMaxScore(e.target.value)}
                                placeholder="100"
                              />
                            </div>
                            <div className="grid gap-1.5 sm:col-span-2">
                              <Label>Remarks (optional)</Label>
                              <Input
                                value={gradeFormRemarks}
                                onChange={(e) => setGradeFormRemarks(e.target.value)}
                                placeholder="e.g. Good progress"
                              />
                            </div>
                          </div>

                          <Button type="submit" disabled={gradeSubmitting}>
                            {gradeSubmitting ? (
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            ) : null}
                            Record Grade
                          </Button>
                        </form>
                      )}
                    </div>
                  </div>

                  {/* Grade History */}
                  <div className="bg-card rounded-xl border border-border">
                    <div className="p-4 border-b border-border flex items-center justify-between gap-4 flex-wrap">
                      <h3 className="font-bold text-lg text-foreground">Grade History</h3>
                      {/* sentinel value "__all__" — Radix crashes on value="" */}
                      <Select value={gradeFilterStudentId} onValueChange={setGradeFilterStudentId}>
                        <SelectTrigger className="w-[200px]">
                          <SelectValue placeholder="All students" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ALL_STUDENTS_VALUE}>All students</SelectItem>
                          {tutorAssignedStudentsList.map((stu) => (
                            <SelectItem key={stu._id} value={stu._id}>{stu.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="p-4">
                      {gradesLoading ? (
                        <div className="flex justify-center py-12">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : grades.length === 0 ? (
                        <p className="text-center text-muted-foreground py-6">
                          {tutorAssignedStudentsList.length === 0
                            ? "No assigned students yet."
                            : "No grades recorded yet."}
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead className="bg-muted">
                              <tr>
                                <th className="text-left p-3 font-semibold">Student</th>
                                <th className="text-left p-3 font-semibold">Program</th>
                                <th className="text-left p-3 font-semibold">Subject</th>
                                <th className="text-left p-3 font-semibold">Score</th>
                                <th className="text-left p-3 font-semibold">Max</th>
                                <th className="text-left p-3 font-semibold">Period</th>
                                <th className="text-left p-3 font-semibold">Remarks</th>
                                <th className="p-3 text-right font-semibold">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {grades.map((g) => {
                                const isEditing = editingGradeId === g._id;
                                return (
                                  <tr
                                    key={g._id}
                                    className={`transition-colors ${isEditing ? "bg-primary/5" : "hover:bg-muted/50"}`}
                                  >
                                    {/* Student — never editable */}
                                    <td className="p-3 whitespace-nowrap">
                                      {g.student
                                        ? `${g.student.firstName} ${g.student.lastName}`
                                        : "—"}
                                    </td>

                                    {/* Program — never editable */}
                                    <td className="p-3 max-w-[140px]">
                                      <span className="truncate block" title={g.programCategory}>
                                        {g.programCategory}
                                      </span>
                                    </td>

                                    {/* Subject — never editable */}
                                    <td className="p-3 max-w-[160px]">
                                      <span className="truncate block" title={g.subjectItem}>
                                        {g.subjectItem}
                                      </span>
                                    </td>

                                    {/* Score — editable */}
                                    <td className="p-2 font-medium">
                                      {isEditing ? (
                                        <Input
                                          type="number"
                                          min={0}
                                          value={editScore}
                                          onChange={(e) => setEditScore(e.target.value)}
                                          className="w-20 h-8 text-sm"
                                        />
                                      ) : (
                                        <span>
                                          {g.score}
                                          {g.percentage != null && (
                                            <span className="text-muted-foreground ml-1 text-xs">
                                              ({g.percentage}%)
                                            </span>
                                          )}
                                        </span>
                                      )}
                                    </td>

                                    {/* Max Score — editable */}
                                    <td className="p-2">
                                      {isEditing ? (
                                        <Input
                                          type="number"
                                          min={1}
                                          value={editMaxScore}
                                          onChange={(e) => setEditMaxScore(e.target.value)}
                                          className="w-20 h-8 text-sm"
                                        />
                                      ) : (
                                        g.maxScore
                                      )}
                                    </td>

                                    {/* Period — editable */}
                                    <td className="p-2">
                                      {isEditing ? (
                                        <Input
                                          value={editPeriod}
                                          onChange={(e) => setEditPeriod(e.target.value)}
                                          className="w-28 h-8 text-sm"
                                          placeholder="Q1 2024"
                                        />
                                      ) : (
                                        g.period
                                      )}
                                    </td>

                                    {/* Remarks — editable */}
                                    <td className="p-2">
                                      {isEditing ? (
                                        <Input
                                          value={editRemarks}
                                          onChange={(e) => setEditRemarks(e.target.value)}
                                          className="w-36 h-8 text-sm"
                                          placeholder="Remarks"
                                        />
                                      ) : (
                                        <span className="text-muted-foreground">
                                          {g.remarks || "—"}
                                        </span>
                                      )}
                                    </td>

                                    {/* Action buttons */}
                                    <td className="p-2">
                                      <div className="flex items-center justify-end gap-1">
                                        {isEditing ? (
                                          <>
                                            {/* Save */}
                                            <Button
                                              type="button"
                                              size="icon"
                                              variant="ghost"
                                              className="h-7 w-7 text-success hover:text-success hover:bg-success/10"
                                              disabled={editSaving}
                                              onClick={() => saveEditGrade(g._id)}
                                              title="Save changes"
                                            >
                                              {editSaving
                                                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                : <Check className="h-3.5 w-3.5" />}
                                            </Button>
                                            {/* Cancel */}
                                            <Button
                                              type="button"
                                              size="icon"
                                              variant="ghost"
                                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                              onClick={cancelEditGrade}
                                              title="Cancel"
                                            >
                                              <X className="h-3.5 w-3.5" />
                                            </Button>
                                          </>
                                        ) : (
                                          <>
                                            {/* Edit */}
                                            <Button
                                              type="button"
                                              size="icon"
                                              variant="ghost"
                                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                              onClick={() => startEditGrade(g)}
                                              title="Edit grade"
                                            >
                                              <Pencil className="h-3.5 w-3.5" />
                                            </Button>
                                            {/* Delete */}
                                            <Button
                                              type="button"
                                              size="icon"
                                              variant="ghost"
                                              className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                              onClick={() => handleDeleteGrade(g._id)}
                                              title="Delete grade"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </TabsContent>

                {/* ══ MATERIALS TAB ══ */}
                <TabsContent value="materials" className="space-y-6">
                  <div className="bg-card rounded-xl border border-border overflow-hidden">
                    <div className="p-4 border-b border-border flex items-center justify-between">
                      <h3 className="font-display font-bold text-lg text-foreground">Teaching Materials</h3>
                      <Button type="button" size="sm" onClick={openUploadDialog}>
                        <Plus className="h-4 w-4 mr-2" />
                        Upload Now
                      </Button>
                    </div>
                    <div className="divide-y divide-border">
                      {materialsLoading ? (
                        <div className="flex items-center justify-center py-12">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : materials.length === 0 ? (
                        <p className="p-8 text-center text-muted-foreground">
                          No materials uploaded yet. Use &quot;Upload Now&quot; to add PDFs, videos,
                          web links, or images for your students.
                        </p>
                      ) : (
                        materialsByCategory.map(([category, items]) => (
                          <div key={category} className="p-4">
                            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                              {category}
                            </h4>
                            <div className="space-y-2">
                              {items.map((material) => {
                                const isFile = material.storageType === "file";
                                const href =
                                  isFile && material.filePath
                                    ? `${uploadsBaseUrl}/uploads/${material.filePath}`
                                    : material.url || "#";
                                const icon =
                                  material.materialType === "video" ? (
                                    <Video className="h-5 w-5 text-warning" />
                                  ) : material.materialType === "web_link" ? (
                                    <LinkIcon className="h-5 w-5 text-info" />
                                  ) : material.materialType === "image" ? (
                                    <ImageIcon className="h-5 w-5 text-success" />
                                  ) : (
                                    <FileText className="h-5 w-5 text-info" />
                                  );
                                const assignedNames = (material.assignedStudents || [])
                                  .map((s) =>
                                    [s.firstName, s.middleName, s.lastName].filter(Boolean).join(" ")
                                  )
                                  .join(", ");
                                return (
                                  <div
                                    key={material._id}
                                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                                  >
                                    <div className="flex items-center gap-4 min-w-0">
                                      <div className="h-10 w-10 rounded-lg bg-background border border-border flex items-center justify-center shrink-0">
                                        {icon}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-semibold text-foreground truncate">{material.title}</p>
                                        <p className="text-sm text-muted-foreground">
                                          {material.materialType} • {material.subject?.name ?? "—"}
                                          {assignedNames ? ` • For: ${assignedNames}` : ""}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <Button type="button" size="sm" variant="ghost" asChild>
                                        <a href={href} target="_blank" rel="noopener noreferrer">
                                          <Download className="h-4 w-4" />
                                        </a>
                                      </Button>
                                      <Button
                                        type="button" size="sm" variant="ghost"
                                        onClick={() => handleDeleteMaterial(material._id)}
                                      >
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </TabsContent>

                {/* ══ AI TAB ══ */}
                <TabsContent value="ai" className="space-y-6">
                  <div className="bg-card rounded-xl p-6 border border-border">
                    <h3 className="font-display font-bold text-lg mb-2 text-foreground">
                      AI Assistant &amp; Recommendations
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Recommend materials (slides, practice) to students who need extra support.
                      Chat for quick answers about Bee Bright.
                    </p>
                    <AITab
                      title="AI Assistant"
                      description="Recommend these materials to students who are struggling or want extra practice. Chat for schedule and system help."
                    />
                  </div>
                </TabsContent>

              </Tabs>
            </motion.div>
          </div>
        </div>
      </div>

      {/* ── Upload material dialog ── */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Upload Learning Material</DialogTitle>
            <DialogDescription>
              Add a PDF, video, web link, image, or document. Choose a category and which
              students can see it.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUploadSubmit} className="flex flex-col gap-4 overflow-y-auto pr-2">
            <div className="grid gap-2">
              <Label htmlFor="mat-title">Title *</Label>
              <Input
                id="mat-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Chapter 3 Notes"
                maxLength={200}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mat-desc">Description (optional)</Label>
              <Textarea
                id="mat-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Brief description for students"
                rows={2}
                maxLength={2000}
                className="resize-none"
              />
            </div>
            <div className="grid gap-2">
              <Label>Category *</Label>
              <Select value={formCategory} onValueChange={setFormCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Program(s) * (choose to see enrolled students)</Label>
              {tutorProgramsList.length === 0 ? (
                <p className="text-sm text-muted-foreground">No programs assigned. Contact admin.</p>
              ) : (
                <div className="rounded-md border border-border p-3 flex flex-wrap gap-3">
                  {tutorProgramsList.map((prog) => (
                    <label key={prog._id} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={formSubjectIds.includes(prog._id)}
                        onCheckedChange={(checked) => {
                          setFormSubjectIds((prev) =>
                            checked ? [...prev, prog._id] : prev.filter((id) => id !== prog._id)
                          );
                        }}
                      />
                      <span className="text-sm font-medium">{prog.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="grid gap-2">
              <Label>Link or file *</Label>
              <div className="flex gap-2 border border-border rounded-md p-1 bg-muted/30">
                <Button
                  type="button"
                  variant={formInputMode === "file" ? "secondary" : "ghost"}
                  size="sm" className="flex-1"
                  onClick={() => { setFormInputMode("file"); setFormUrl(""); }}
                >
                  Upload file
                </Button>
                <Button
                  type="button"
                  variant={formInputMode === "url" ? "secondary" : "ghost"}
                  size="sm" className="flex-1"
                  onClick={() => { setFormInputMode("url"); setFormFile(null); }}
                >
                  Web link
                </Button>
              </div>
              {formInputMode === "url" ? (
                <Input
                  id="mat-url" type="url"
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="https://..."
                />
              ) : (
                <div>
                  <Input
                    id="mat-file" type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.mp4,.webm,.mov,.avi,.jpg,.jpeg,.png,.gif,.webp,.svg,.txt,.csv"
                    onChange={(e) => setFormFile(e.target.files?.[0] ?? null)}
                  />
                  {formFile && (
                    <p className="text-xs text-muted-foreground mt-1">{formFile.name}</p>
                  )}
                </div>
              )}
            </div>
            <div className="grid gap-2">
              <Label>Assign to students * (only students enrolled in selected programs)</Label>
              {formSubjectIds.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Select at least one program above to see students enrolled in that program.
                </p>
              ) : studentsForSelectedPrograms.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No students are currently enrolled in the selected program(s).
                </p>
              ) : (
                <ScrollArea className="h-32 rounded-md border border-border p-2">
                  <div className="flex flex-col gap-2">
                    {studentsForSelectedPrograms.map((stu) => (
                      <label key={stu._id} className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={formAssignedStudentIds.includes(stu._id)}
                          onCheckedChange={(checked) => {
                            setFormAssignedStudentIds((prev) =>
                              checked ? [...prev, stu._id] : prev.filter((id) => id !== stu._id)
                            );
                          }}
                        />
                        <span className="text-sm">{stu.name}</span>
                      </label>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setUploadDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={uploading}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Upload Now
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}