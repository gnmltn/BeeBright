export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhone = (phone: string): boolean => {
  const phoneRegex = /^\+?[1-9]\d{1,14}$/;
  return phoneRegex.test(phone);
};

export const validateEnrollmentForm = (formData: any): string[] => {
  const errors: string[] = [];
  
  if (!formData.firstName?.trim()) errors.push("First name is required");
  if (!formData.lastName?.trim()) errors.push("Last name is required");
  if (!formData.email?.trim()) errors.push("Email is required");
  if (!validateEmail(formData.email)) errors.push("Invalid email format");
  if (!formData.phone?.trim()) errors.push("Phone number is required");
  if (!validatePhone(formData.phone)) errors.push("Invalid phone number");
  if (!formData.gradeLevel) errors.push("Grade level is required");
  if (!formData.guardianName?.trim()) errors.push("Guardian name is required");
  
  return errors;
};