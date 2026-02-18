import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { User, Phone, Lock, GraduationCap, BookOpen, Shield, X, Pencil } from "lucide-react";
import { subjectService, authService } from "@/services/api";

const gradeOptions = [
  "Toddler", "Pre-Kindergarten", "Kindergarten",
  "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6",
  "Grade 7", "Grade 8", "Grade 9", "Grade 10",
];

export interface SubjectOption {
  _id: string;
  name: string;
  code?: string;
}

export default function ProfileSettings() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();

  if (!user) return null;

  // Form state - use backend field names
  const [firstName, setFirstName] = useState(user?.firstName || user?.name?.split(' ')[0] || "");
  const [middleName, setMiddleName] = useState((user as { middleName?: string })?.middleName || "");
  const [lastName, setLastName] = useState(user?.lastName || user?.name?.split(' ')[1] || "");
  const [phone, setPhone] = useState(user?.phone || "");
  
  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Student fields - match backend names
  const [gradeLevel, setGradeLevel] = useState(user?.gradeLevel || "");
  const [guardianName, setGuardianName] = useState(user?.guardianName || "");
  const [guardianPhone, setGuardianPhone] = useState(user?.guardianPhone || "");

  // Tutor fields - store subject IDs (from API); same programs as enrollment/scheduling
  const tutorSubjectIds = Array.isArray(user?.subjectsTaught)
    ? (user.subjectsTaught as { _id: string }[]).map((s) => (typeof s === "object" && s?._id ? s._id : String(s)))
    : [];
  const [subjectsTaught, setSubjectsTaught] = useState<string[]>(tutorSubjectIds);
  const [employmentType, setEmploymentType] = useState<'full-time' | 'part-time'>(
    (user as { employmentType?: 'full-time' | 'part-time' })?.employmentType || 'full-time'
  );
  const [availability, setAvailability] = useState((user as { availability?: string })?.availability || "");
  const [subjectOptions, setSubjectOptions] = useState<SubjectOption[]>([]);
  const [profileImageUploading, setProfileImageUploading] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const syncFormFromUser = () => {
    setFirstName(user?.firstName || user?.name?.split(" ")[0] || "");
    setMiddleName((user as { middleName?: string })?.middleName || "");
    setLastName(user?.lastName || user?.name?.split(" ")[1] || "");
    setPhone(user?.phone || "");
    setGradeLevel(user?.gradeLevel || "");
    setGuardianName(user?.guardianName || "");
    setGuardianPhone(user?.guardianPhone || "");
    const ids = Array.isArray(user?.subjectsTaught)
      ? (user.subjectsTaught as { _id: string }[]).map((s) => (typeof s === "object" && s?._id ? s._id : String(s)))
      : [];
    setSubjectsTaught(ids);
    setEmploymentType((user as { employmentType?: "full-time" | "part-time" })?.employmentType || "full-time");
    setAvailability((user as { availability?: string })?.availability || "");
  };

  useEffect(() => {
    subjectService.getAllSubjects().then((res) => {
      if (res.data?.success && Array.isArray(res.data.subjects)) {
        setSubjectOptions(res.data.subjects);
      }
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!user || user.role !== "tutor") return;
    const ids = Array.isArray(user.subjectsTaught)
      ? (user.subjectsTaught as { _id: string }[]).map((s) => (typeof s === "object" && s?._id ? s._id : String(s)))
      : [];
    setSubjectsTaught(ids);
    setEmploymentType((user as { employmentType?: 'full-time' | 'part-time' }).employmentType || "full-time");
    setAvailability((user as { availability?: string }).availability || "");
  }, [user?.id, user?.role]);

  // Helper function to get full name
  const getFullName = () => [firstName, middleName, lastName].filter(Boolean).join(" ").trim();

  const handleSaveProfile = async () => {
    try {
      const updates: any = {
        firstName: firstName.trim(),
        middleName: middleName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
      };

      // Add role-specific fields
      if (user.role === "student") {
        updates.gradeLevel = gradeLevel;
        updates.guardianName = guardianName.trim();
        updates.guardianPhone = guardianPhone.trim();
      } else if (user.role === "tutor") {
        updates.subjectsTaught = subjectsTaught;
        updates.employmentType = employmentType;
        updates.availability = availability.trim();
      }

      const { data } = await authService.updateProfile(updates);
      
      if (data.success && data.user) {
        const u = data.user;
        const updatedUser = {
          ...user,
          firstName: u.firstName,
          middleName: u.middleName,
          lastName: u.lastName,
          name: u.name || getFullName(),
          phone: u.phone,
          gradeLevel: u.gradeLevel,
          guardianName: u.guardianName,
          guardianPhone: u.guardianPhone,
          subjectsTaught: u.subjectsTaught || [],
          employmentType: u.employmentType,
          availability: u.availability || "",
          profileImageUrl: (u as { profileImageUrl?: string | null }).profileImageUrl ?? user.profileImageUrl ?? null,
        };
        updateUser(updatedUser);
        setIsEditingProfile(false);
        toast({
          title: "Profile Updated",
          description: "Your profile has been saved successfully.",
        });
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to update profile",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Update error:', error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast({
        title: "Error",
        description: "Please enter your current password.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword.length < 8) {
      toast({
        title: "Error",
        description: "New password must be at least 8 characters.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Error",
        description: "New passwords do not match.",
        variant: "destructive",
      });
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/auth/change-password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword,
          newPassword
        })
      });

      const data = await response.json();
      
      if (data.success) {
        toast({
          title: "Password Changed",
          description: "Your password has been updated successfully.",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to change password",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Password change error:', error);
      toast({
        title: "Error",
        description: "Failed to change password",
        variant: "destructive",
      });
    }
  };

  const toggleSubject = (subjectId: string) => {
    setSubjectsTaught((prev) =>
      prev.includes(subjectId)
        ? prev.filter((id) => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please select an image file (e.g. JPG, PNG, GIF, WebP).",
        variant: "destructive",
      });
      return;
    }
    setProfileImageUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      try {
        const { data } = await authService.uploadProfileImage(dataUrl);
        if (data?.success && data.profileImageUrl) {
          updateUser({ profileImageUrl: data.profileImageUrl });
          toast({
            title: "Profile picture updated",
            description: "Your profile picture has been saved.",
          });
        } else {
          toast({
            title: "Error",
            description: data?.message || "Failed to upload profile picture",
            variant: "destructive",
          });
        }
      } catch (err) {
        toast({
          title: "Error",
          description: "Failed to upload profile picture",
          variant: "destructive",
        });
      } finally {
        setProfileImageUploading(false);
        e.target.value = "";
      }
    };
    reader.onerror = () => {
      setProfileImageUploading(false);
      e.target.value = "";
      toast({
        title: "Error",
        description: "Failed to read image file",
        variant: "destructive",
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Profile Settings</h1>
          <p className="text-muted-foreground">Manage your account information and preferences</p>
        </div>

        {/* Profile Avatar Section */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="relative">
                <UserAvatar
                  src={user.profileImageUrl}
                  fallback={`${user.firstName?.[0] || user.name?.[0] || "U"}${user.lastName?.[0] || user.name?.split(" ")[1]?.[0] || ""}`}
                  size={20}
                />
                <label className="absolute bottom-0 right-0 flex items-center justify-center h-8 w-8 rounded-full bg-primary text-primary-foreground cursor-pointer hover:opacity-90 shadow-md">
                  <User className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={profileImageUploading}
                    onChange={handleProfileImageChange}
                  />
                </label>
              </div>
              <div>
                <h2 className="text-lg font-semibold">{getFullName() || user.email}</h2>
                <p className="text-sm text-muted-foreground capitalize">{user.role}</p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                <p className="text-xs text-muted-foreground mt-1">Click the icon to change profile picture (any image type)</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Personal Information
            </CardTitle>
            <CardDescription>Update your personal details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Enter your first name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="middleName">Middle Name <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input
                  id="middleName"
                  value={middleName}
                  onChange={(e) => setMiddleName(e.target.value)}
                  placeholder="Enter your middle name"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Enter your last name"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                value={user.email}
                disabled
                className="bg-muted"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                Phone Number
              </Label>
              <Input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter your phone number"
              />
            </div>
          </CardContent>
        </Card>

        {/* Role-Specific Fields */}
        {user.role === "student" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5" />
                Student Information
              </CardTitle>
              <CardDescription>Your academic details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="gradeLevel">Grade Level</Label>
                <Select value={gradeLevel} onValueChange={setGradeLevel}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select your grade level" />
                  </SelectTrigger>
                  <SelectContent>
                    {gradeOptions.map((grade) => (
                      <SelectItem key={grade} value={grade}>
                        {grade}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianName">Guardian Name</Label>
                <Input
                  id="guardianName"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Guardian name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardianPhone">Guardian Phone</Label>
                <Input
                  id="guardianPhone"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="Guardian phone number"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {user.role === "tutor" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Tutor Information
              </CardTitle>
              <CardDescription>Programs you can teach (same as enrollment; used for scheduling)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Subjects / Programs You Can Teach</Label>
                <div className="flex flex-wrap gap-2">
                  {subjectOptions.map((subject) => (
                    <Button
                      key={subject._id}
                      type="button"
                      variant={subjectsTaught.includes(subject._id) ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleSubject(subject._id)}
                      className="gap-1"
                    >
                      {subject.name}
                      {subjectsTaught.includes(subject._id) && (
                        <X className="h-3 w-3" />
                      )}
                    </Button>
                  ))}
                </div>
                {subjectOptions.length === 0 && (
                  <p className="text-sm text-muted-foreground">Loading programs...</p>
                )}
                {subjectsTaught.length > 0 && subjectOptions.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    Selected: {subjectsTaught.length} program(s)
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Employment Type</Label>
                <Select value={employmentType} onValueChange={(v) => setEmploymentType(v as 'full-time' | 'part-time')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full-time">Full-time</SelectItem>
                    <SelectItem value="part-time">Part-time</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {employmentType === "part-time" && (
                <div className="space-y-2">
                  <Label htmlFor="availability">Date &amp; Time Available</Label>
                  <Input
                    id="availability"
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    placeholder="e.g. Mon, Wed 2:00 PM - 6:00 PM; Sat 9:00 AM - 12:00 PM"
                  />
                  <p className="text-xs text-muted-foreground">Specify when you are available for scheduling.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {user.role === "admin" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Admin Information
              </CardTitle>
              <CardDescription>Your administrative role</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Admin settings will be available in a future update.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Save Profile Button */}
        <div className="flex justify-end">
          <Button onClick={handleSaveProfile} size="lg">
            Save Profile
          </Button>
        </div>

        {/* Password & Security */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Password & Security
            </CardTitle>
            <CardDescription>Change your password</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Password must be at least 8 characters long and include uppercase, lowercase, number, and special character.
            </p>
            <div className="flex justify-end">
              <Button onClick={handleChangePassword} variant="secondary">
                Change Password
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}