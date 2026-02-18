import api from "./api";

export const enrollmentService = {
  // Register student
  register: (data: any) =>
    api.post("/auth/register", data),
  
  // Create enrollment
  createEnrollment: (data: any) =>
    api.post("/enrollments", data),
  
  // Get student's enrollment
  getStudentEnrollment: (studentId: string) =>
    api.get(`/enrollments/student/${studentId}`),
  
  // Submit payment proof
  submitPaymentProof: (enrollmentId: string, proofData: any) =>
    api.post(`/enrollments/${enrollmentId}/payment-proof`, proofData),
  
  // Get payment status
  getPaymentStatus: (enrollmentId: string) =>
    api.get(`/enrollments/${enrollmentId}/payment-status`),
};