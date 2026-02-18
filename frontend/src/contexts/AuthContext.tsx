import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { authService } from "@/services/api";

export type UserRole = "student" | "tutor" | "admin";

export interface User {
  id: string;
  name: string; // Combined name for frontend display
  firstName: string;
  middleName?: string;
  lastName: string;
  email: string;
  role: UserRole;
  phone?: string;
  isActive?: boolean;
  // Student fields
  gradeLevel?: string;
  guardianName?: string;
  guardianPhone?: string;
  // Tutor/Student fields
  enrolledSubjects?: string[];
  subjectsTaught?: { _id: string; name: string; code?: string }[];
  employmentType?: 'full-time' | 'part-time';
  availability?: string;
  enrollmentStatus?: string;
  paymentStatus?: string;
  lastLogin?: string;
  profileImageUrl?: string | null;
  // Admin fields (optional)
  adminLevel?: "admin" | "super_admin";
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  /** True until initial session restore (getMe) has finished. Prevents redirect-to-login on refresh. */
  authLoading: boolean;
  login: (email: string, password: string, role: UserRole) => Promise<{ success: boolean; message?: string; user?: User }>;
  /** Set auth from enrollment/register response (token + user) so user is logged in after submitting enrollment */
  setAuthFromEnrollment: (token: string, userData: { id: string; firstName: string; middleName?: string; lastName: string; email: string; role: string; gradeLevel?: string }) => void;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Verify token with backend on mount – only restore session if token is valid.
  // This prevents showing a stale "logged in as admin" from localStorage when the token is expired or invalid.
  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    if (!storedToken) {
      localStorage.removeItem("beebright_user");
      setAuthLoading(false);
      return;
    }
    authService
      .getMe()
      .then((res) => {
        if (res.data?.success && res.data?.user) {
          const u = res.data.user;
          const fullName = [u.firstName, u.middleName, u.lastName].filter(Boolean).join(" ").trim();
          const frontendUser: User = {
            id: u.id,
            firstName: u.firstName,
            middleName: u.middleName,
            lastName: u.lastName,
            name: fullName || `${u.firstName || ""} ${u.lastName || ""}`.trim(),
            email: u.email,
            role: u.role as UserRole,
            phone: u.phone,
            isActive: u.isActive,
            gradeLevel: u.gradeLevel,
            guardianName: u.guardianName,
            guardianPhone: u.guardianPhone,
            enrolledSubjects: u.enrolledSubjects || [],
            subjectsTaught: u.subjectsTaught || [],
            employmentType: u.employmentType,
            availability: u.availability,
            enrollmentStatus: u.enrollmentStatus,
            paymentStatus: u.paymentStatus,
            lastLogin: u.lastLogin,
            profileImageUrl: u.profileImageUrl ?? null,
          };
          setUser(frontendUser);
          localStorage.setItem("beebright_user", JSON.stringify(frontendUser));
        } else {
          localStorage.removeItem("token");
          localStorage.removeItem("beebright_user");
          setUser(null);
        }
      })
      .catch(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("beebright_user");
        setUser(null);
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, []);

  const login = async (email: string, password: string, role: UserRole): Promise<{ success: boolean; message?: string; user?: User }> => {
    try {
      const { data } = await authService.login({ email, password, role });
      if (data?.success && data?.user) {
        const u = data.user;
        // Students who are not yet accepted cannot log in – treat as login failed
        if (u.role === 'student' && u.enrollmentStatus !== 'active') {
          return { success: false, message: 'Your account is pending admin approval. You cannot log in until your enrollment is accepted.' };
        }
        const fullName = [u.firstName, u.middleName, u.lastName].filter(Boolean).join(" ").trim();
        const frontendUser: User = {
          id: u.id,
          firstName: u.firstName,
          middleName: u.middleName ?? '',
          lastName: u.lastName,
          name: fullName || `${u.firstName || ''} ${u.lastName || ''}`.trim(),
          email: u.email,
          role: u.role as UserRole,
          phone: u.phone,
          isActive: u.isActive,
          gradeLevel: u.gradeLevel,
          guardianName: u.guardianName,
          guardianPhone: u.guardianPhone,
          enrolledSubjects: u.enrolledSubjects || [],
          subjectsTaught: u.subjectsTaught || [],
          employmentType: u.employmentType,
          availability: u.availability,
          enrollmentStatus: u.enrollmentStatus,
          paymentStatus: u.paymentStatus,
          lastLogin: u.lastLogin,
          profileImageUrl: u.profileImageUrl ?? null,
        };
        setUser(frontendUser);
        localStorage.setItem("token", data.token);
        localStorage.setItem("beebright_user", JSON.stringify(frontendUser));
        return { success: true, user: frontendUser };
      }
      return { success: false, message: (data as { message?: string })?.message || 'Invalid email or password' };
    } catch (err: unknown) {
      const axErr = err as { response?: { data?: { message?: string }; status?: number } };
      const message = axErr.response?.data?.message || (axErr.response?.status === 401 ? 'Invalid email or password' : 'Network error. Please try again.');
      return { success: false, message };
    }
  };

  const setAuthFromEnrollment = (token: string, userData: { id: string; firstName: string; middleName?: string; lastName: string; email: string; role: string; gradeLevel?: string }) => {
    const fullName = [userData.firstName, userData.middleName, userData.lastName].filter(Boolean).join(" ").trim();
    const frontendUser: User = {
      id: userData.id,
      firstName: userData.firstName,
      middleName: userData.middleName,
      lastName: userData.lastName,
      name: fullName || `${userData.firstName} ${userData.lastName}`.trim(),
      email: userData.email,
      role: userData.role as UserRole,
      gradeLevel: userData.gradeLevel,
      enrolledSubjects: [],
      subjectsTaught: [],
    };
    setUser(frontendUser);
    localStorage.setItem("token", token);
    localStorage.setItem("beebright_user", JSON.stringify(frontendUser));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("beebright_user");
    localStorage.removeItem("token");
  };

  const updateUser = (updates: Partial<User>) => {
    if (user) {
      const fn = updates.firstName ?? user.firstName;
      const mn = updates.middleName ?? user.middleName;
      const ln = updates.lastName ?? user.lastName;
      const updatedUser = { 
        ...user, 
        ...updates,
        name: [fn, mn, ln].filter(Boolean).join(" ").trim() || user.name,
        // Ensure enrolledSubjects exists
        enrolledSubjects: updates.enrolledSubjects || user.enrolledSubjects || []
      };
      setUser(updatedUser);
      localStorage.setItem("beebright_user", JSON.stringify(updatedUser));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        authLoading,
        login,
        setAuthFromEnrollment,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}