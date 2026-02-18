import axios from 'axios';

// Create axios instance - FIXED: Use correct environment variable
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Add auth token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Don't redirect on 401 when the request was for login – let the login page show the error
    const isLoginRequest = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('beebright_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth Service - FIXED endpoints
export const authService = {
  register: (userData) => api.post('/auth/register', userData),
  login: (credentials) => api.post('/auth/login', credentials),
  getMe: () => api.get('/auth/me'),
  updateProfile: (profileData) => api.put('/auth/update-profile', profileData),
  /** Upload profile picture (image as base64 data URL, e.g. from FileReader) */
  uploadProfileImage: (image: string) => api.put('/auth/profile-image', { image }),
  changePassword: (passwordData) => 
    api.put('/auth/change-password', passwordData),
};

// Payment Service - FIXED endpoints
export const paymentService = {
  getGcashInfo: () => api.get('/payments/gcash-info'),

  initiateStudentPayment: (enrollmentId) =>
    api.post('/payments/initiate/student', { enrollmentId }),

  submitPaymentProof: (paymentId, data) =>
    api.post(`/payments/${paymentId}/submit-proof`, data),

  getPaymentStatus: (paymentId) =>
    api.get(`/payments/${paymentId}/status`),

  getMyPayments: () => api.get('/payments/student/my-payments'),

  getEnrollmentPaymentStatus: (enrollmentId) =>
    api.get(`/payments/student/status/${enrollmentId}`),
  getPendingPayments: () => api.get('/payments/admin/payments/pending'),
  verifyPayment: (paymentId: string, verified: boolean, rejectionReason?: string) =>
    api.put(`/payments/admin/payments/${paymentId}/verify`, { verified, rejectionReason }),
};

// Enrollment Service
export const enrollmentService = {
  submitEnrollment: (data: {
    firstName?: string;
    middleName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    password?: string;
    gradeLevel?: string;
    guardianName?: string;
    guardianPhone?: string;
    selectedSubjectCodes: string[];
    totalFee: number;
    paymentOption: 'full' | 'down';
  }) => api.post('/enrollments/submit', data),
  createEnrollment: (data: Record<string, unknown>) => api.post('/enrollments', data),
  getMyEnrollments: () => api.get('/enrollments/my-enrollments'),
  getEnrollment: (enrollmentId: string) => api.get(`/enrollments/${enrollmentId}`),
  /** Admin: get enrollment for a student (e.g. to get official enrollment start date) */
  getEnrollmentByStudent: (studentId: string) => api.get(`/enrollments/student/${studentId}`),
  /** Admin: get all enrollments from database */
  getAllEnrollments: () => api.get('/enrollments'),
  /** Admin: get single enrollment with payments (for View proof of payment) */
  getEnrollmentById: (enrollmentId: string) => api.get(`/enrollments/${enrollmentId}`),
  updateEnrollmentStatus: (enrollmentId: string, status: string) =>
    api.put(`/enrollments/${enrollmentId}/status`, { status }),
  /** Admin: accept (verified: true) or reject (verified: false) enrollment. When accepted, student is officially enrolled. */
  verifyEnrollmentPayment: (enrollmentId: string, verified: boolean) =>
    api.put(`/enrollments/${enrollmentId}/verify-payment`, { verified }),
  /** Admin: add new student (walk-in enrollment) – creates User + Enrollment */
  adminAddStudent: (data: {
    firstName: string;
    middleName?: string;
    lastName: string;
    email: string;
    phone: string;
    password: string;
    gradeLevel: string;
    guardianName: string;
    guardianPhone?: string;
    selectedSubjectIds: string[];
    paymentOption: 'full' | 'down';
    totalFee: number;
    paymentStatus: string;
    status: string;
    enrollmentDate?: string;
  }) => api.post('/enrollments/admin/add-student', data),
};

export interface AdminEnrollment {
  _id: string;
  student?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    gradeLevel?: string;
    profileImage?: string;
  } | null;
  selectedSubjects?: { _id: string; name: string; code?: string; price?: number }[];
  totalFee: number;
  paymentOption: string;
  paymentStatus: string;
  status: string;
  referenceNumber?: string;
  enrollmentDate?: string;
  createdAt?: string;
}

// User Service (Admin)
export const userService = {
  /** Admin: get all users from database */
  getAllUsers: () => api.get('/users'),
  /** Admin: create tutor (firstName, middleName?, lastName, email, password, phone, subjectsTaught ids[], employmentType, availability?) */
  createTutor: (data: {
    firstName: string;
    middleName?: string;
    lastName: string;
    email: string;
    password: string;
    phone: string;
    subjectsTaught: string[];
    employmentType: 'full-time' | 'part-time';
    availability?: string;
  }) => api.post('/users/tutors', data),
  /** Admin: create admin user */
  createAdmin: (data: {
    firstName: string;
    middleName?: string;
    lastName: string;
    email: string;
    password: string;
    phone: string;
  }) => api.post('/users/admins', data),
};

// Dashboard Service (Admin)
export const dashboardService = {
  /** Admin: get dashboard summary stats from database */
  getStats: () => api.get('/dashboard/stats'),
};

export interface DashboardStats {
  totalStudents: number;
  activeTutors: number;
  activeClasses: number;
  monthlyRevenue: number;
}

export interface AdminUser {
  _id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  phone?: string;
  role: string;
  isActive?: boolean;
  gradeLevel?: string;
  enrollmentStatus?: string;
  subjectsTaught?: { _id: string; name: string; code?: string }[];
  employmentType?: 'full-time' | 'part-time';
  availability?: string;
  profileImage?: string;
  createdAt?: string;
}

export interface AdminSchedule {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  student?: { _id: string; firstName: string; lastName: string; middleName?: string; email?: string; gradeLevel?: string; profileImage?: string };
  tutor?: { _id: string; firstName: string; lastName: string; middleName?: string; email?: string; profileImage?: string };
  subject?: { _id: string; name: string; code?: string };
}

// Subject Service
export const subjectService = {
  getAllSubjects: () => api.get('/subjects'),
  getSubject: (subjectId) => api.get(`/subjects/${subjectId}`),
};

// Schedule Service – admin list; tutor my-sessions; student my-classes
export const scheduleService = {
  getOptions: () => api.get('/schedules/options'),
  getTutorsBySubject: (subjectId: string) => api.get('/schedules/tutors', { params: { subjectId } }),
  getAvailableSlots: (tutorId: string, date: string) =>
    api.get('/schedules/available-slots', { params: { tutorId, date } }),
  getSlotsTemplate: (tutorId: string) =>
    api.get('/schedules/slots-template', { params: { tutorId } }),
  getAvailableSlotsMonthly: (tutorId: string, monthStart: string, daysOfWeek: number[], studentId?: string) =>
    api.get('/schedules/available-slots-monthly', {
      params: { tutorId, monthStart, daysOfWeek: daysOfWeek.join(','), ...(studentId ? { studentId } : {}) },
    }),
  getAvailableSlotsByDay: (tutorId: string, monthStart: string, studentId?: string) =>
    api.get('/schedules/available-slots-by-day', {
      params: { tutorId, monthStart, ...(studentId ? { studentId } : {}) },
    }),
  create: (data: { studentId: string; tutorId: string; subjectId: string; date: string; startTime: string; endTime: string }) =>
    api.post('/schedules', data),
  createMonthly: (data: {
    studentId: string;
    tutorId: string;
    subjectId: string;
    daySlots: { dayOfWeek: number; startTime: string; endTime: string }[];
  }) => api.post('/schedules/monthly', data),
  list: () => api.get('/schedules'),
  delete: (scheduleId: string) => api.delete(`/schedules/${scheduleId}`),
  getMySessions: () => api.get('/schedules/my-sessions'),
  getMyClasses: () => api.get('/schedules/student/my-classes'),
};

// AI: recommendations (by role) + chatbot
export const aiService = {
  getRecommendations: () => api.get('/ai/recommendations'),
  chat: (message: string) => api.post('/ai/chat', { message }),
};

// Learning materials (tutor upload, student view assigned)
const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const uploadsBaseUrl = apiBase.replace(/\/api\/?$/, '');

export interface LearningMaterialItem {
  _id: string;
  title: string;
  description?: string;
  materialType: 'pdf' | 'video' | 'web_link' | 'image' | 'document' | 'other';
  category: string;
  storageType: 'file' | 'url';
  filePath?: string | null;
  fileName?: string | null;
  url?: string | null;
  uploadedBy?: { _id: string; firstName: string; lastName: string };
  assignedStudents?: { _id: string; firstName: string; lastName: string; middleName?: string }[];
  subject?: { _id: string; name: string; code?: string } | null;
  createdAt?: string;
}

export const materialService = {
  getMyMaterials: () => api.get<{ success: boolean; materials: LearningMaterialItem[] }>('/materials'),
  getAssignedMaterials: () => api.get<{ success: boolean; materials: LearningMaterialItem[] }>('/materials/student/assigned'),
  createMaterial: (formData: FormData) => api.post<{ success: boolean; material: LearningMaterialItem }>('/materials', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  deleteMaterial: (id: string) => api.delete(`/materials/${id}`),
};

// Grades (tutor: add/list; student: my progress)
export interface GradeItem {
  _id: string;
  student?: { _id: string; firstName: string; lastName: string; middleName?: string; gradeLevel?: string };
  tutor?: { _id: string; firstName: string; lastName: string };
  programCategory: string;
  subjectItem: string;
  score: number;
  maxScore: number;
  percentage?: number;
  period: string;
  remarks?: string;
  createdAt?: string;
}

export const gradeService = {
  addGrade: (data: { studentId: string; programCategory: string; subjectItem: string; score: number; maxScore?: number; period: string; remarks?: string }) =>
    api.post<{ success: boolean; grade: GradeItem }>('/grades', data),
  getGradesAsTutor: (studentId?: string) =>
    api.get<{ success: boolean; grades: GradeItem[] }>('/grades', studentId ? { params: { studentId } } : undefined),
  getGradesForStudent: (studentId: string) =>
    api.get<{ success: boolean; grades: GradeItem[] }>(`/grades/student/${studentId}`),
  getMyProgress: () => api.get<{ success: boolean; grades: GradeItem[] }>('/grades/my-progress'),
  updateGrade: (id: string, data: { score?: number; maxScore?: number; period?: string; remarks?: string }) =>
    api.put<{ success: boolean; grade: GradeItem }>(`/grades/${id}`, data),
  deleteGrade: (id: string) => api.delete(`/grades/${id}`),
};

export default api;