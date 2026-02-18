import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { GraduationCap, Users, Shield, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Navbar } from "@/components/layout/Navbar";
import beeMascot from "@/assets/bee-mascot.png";

// Define role options using UserRole type
const roles: Array<{
  id: 'student' | 'tutor' | 'admin';
  name: string;
  icon: typeof GraduationCap;
  description: string;
  demoEmail: string;
  color: string;
}> = [
  {
    id: "student",
    name: "Student",
    icon: GraduationCap,
    description: "Access your lessons and progress",
    demoEmail: "student@beebright.com",
    color: "from-primary to-primary/80",
  },
  {
    id: "tutor",
    name: "Tutor",
    icon: Users,
    description: "Manage your classes and students",
    demoEmail: "tutor@beebright.com",
    color: "from-primary to-primary/80",
  },
  {
    id: "admin",
    name: "Admin",
    icon: Shield,
    description: "Full system administration",
    demoEmail: "admin@beebright.com",
    color: "from-accent to-accent/80",
  },
];

export default function Login() {
  const [selectedRole, setSelectedRole] = useState<'student' | 'tutor' | 'admin' | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, isAuthenticated, user, authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const pendingMessage = (location.state as { message?: string })?.message;

  // Only redirect to dashboard if user is allowed access (students need enrollmentStatus === 'active')
  const canAccessDashboard = user && (user.role !== "student" || user.enrollmentStatus === "active");

  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated && canAccessDashboard) {
      const dashboardRoutes: Record<'student' | 'tutor' | 'admin', string> = {
        student: "/student-dashboard",
        tutor: "/tutor-dashboard",
        admin: "/admin-dashboard",
      };
      navigate(dashboardRoutes[user!.role as 'student' | 'tutor' | 'admin'], { replace: true });
    }
  }, [isAuthenticated, user, authLoading, navigate, canAccessDashboard]);

  const handleRoleSelect = (role: 'student' | 'tutor' | 'admin') => {
    setSelectedRole(role);
    const roleData = roles.find((r) => r.id === role);
    if (roleData) {
      setEmail(roleData.demoEmail);
      setPassword("demo123");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) {
      toast({
        title: "Please select a role",
        description: "Choose whether you're a Student, Tutor, or Admin",
        variant: "destructive",
      });
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const result = await login(email.trim().toLowerCase(), password, selectedRole);
      if (result.success) {
        toast({
          title: "Welcome back!",
          description: `Logged in as ${selectedRole}`,
        });
        const dashboardRoutes: Record<'student' | 'tutor' | 'admin', string> = {
          student: "/student-dashboard",
          tutor: "/tutor-dashboard",
          admin: "/admin-dashboard",
        };
        navigate(dashboardRoutes[selectedRole], { replace: true });
      } else {
        toast({
          title: "Login failed",
          description: result.message || "Please check your credentials",
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Login failed",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent" />
      </div>
    );
  }
  if (isAuthenticated && canAccessDashboard) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Redirecting to dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl">
          {pendingMessage && (
            <div className="mb-4 p-4 rounded-lg bg-warning/10 text-warning border border-warning/20 text-sm text-center">
              {pendingMessage}
            </div>
          )}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-8"
          >
            <img src={beeMascot} alt="Bee Bright" className="h-20 w-20 mx-auto mb-4" />
            <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">
              <span className="text-primary">Bee</span>
              <span className="text-foreground"> Bright</span> Login
            </h1>
            <p className="text-muted-foreground">Select your role to continue</p>
          </motion.div>

        {/* Role Selection */}
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          {roles.map((role, index) => (
            <motion.div
              key={role.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card
                className={`cursor-pointer transition-all duration-300 hover:shadow-lg ${
                  selectedRole === role.id
                    ? "ring-2 ring-primary border-primary"
                    : "hover:border-primary/50"
                }`}
                onClick={() => handleRoleSelect(role.id)}
              >
                <CardHeader className="text-center pb-2">
                  <div
                    className={`w-16 h-16 mx-auto rounded-full bg-gradient-to-br ${role.color} flex items-center justify-center mb-3`}
                  >
                    <role.icon className="h-8 w-8 text-primary-foreground" />
                  </div>
                  <CardTitle className="text-xl">{role.name}</CardTitle>
                  <CardDescription>{role.description}</CardDescription>
                </CardHeader>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Login Form - always interactive so submit works */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: selectedRole ? 1 : 0.6 }}
          className=""
        >
          <Card className="max-w-md mx-auto">
            <CardHeader>
              <CardTitle>Enter your credentials</CardTitle>
              <CardDescription>
                {selectedRole
                  ? "Demo accounts are pre-filled for testing"
                  : "Select a role above first, then enter credentials"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={!selectedRole}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={!selectedRole}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full btn-glow"
                  size="lg"
                  disabled={!selectedRole || isSubmitting}
                >
                  {isSubmitting
                    ? "Logging in..."
                    : `Login as ${selectedRole ? roles.find((r) => r.id === selectedRole)?.name : "..."}`}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>
        </div>
      </div>
    </div>
  );
}