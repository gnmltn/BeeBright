import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle, Smartphone, Upload, Copy, AlertCircle, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { paymentService } from "@/services/api";
import qrImage from "@/assets/qr.jpg";

export interface GcashInfo {
  accountNumber: string;
  accountName: string;
  email?: string;
}

export interface GcashInfoResponse {
  gcash: GcashInfo;
  instructions?: { title: string; steps?: string[]; warnings?: string[] };
  verification?: { email?: string; phone?: string; hours?: string };
}

interface StudentPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  enrollmentId?: string;
  studentId?: string;
  studentName?: string;
  email?: string;
  amount: number;
  paymentOption: "down" | "full";
  onPaymentComplete: () => void;
}


const StudentPaymentModal: React.FC<StudentPaymentModalProps> = ({
  isOpen,
  onClose,
  enrollmentId,
  studentId,
  studentName,
  email,
  amount,
  paymentOption,
  onPaymentComplete
}) => {
  const [step, setStep] = useState<"pay" | "upload" | "success">("pay");
  const [isLoading, setIsLoading] = useState(false);
  const [paymentData, setPaymentData] = useState<any>(null);
  const [mobileNumber, setMobileNumber] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>("");
  const [gcashInfo, setGcashInfo] = useState<GcashInfoResponse | null>(null);
  const [gcashInfoLoading, setGcashInfoLoading] = useState(false);
  const [showGcashPopup, setShowGcashPopup] = useState(false);
  const { toast } = useToast();

  // Fetch GCash info and (if enrollmentId) create payment record in background for proof submission
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setGcashInfoLoading(true);
    paymentService
      .getGcashInfo()
      .then((res) => {
        if (!cancelled && res.data?.success) setGcashInfo(res.data);
      })
      .catch(() => {
        if (!cancelled) {
          setGcashInfo({
            gcash: { accountNumber: "09307517208", accountName: "Gaea Nizza L.", email: "gaealatina@gmail.com" },
            instructions: { title: "Send to Bee Bright GCash Account", steps: [], warnings: [] },
          });
        }
      })
      .finally(() => { if (!cancelled) setGcashInfoLoading(false); });

    if (enrollmentId) {
      paymentService
        .initiateStudentPayment(enrollmentId)
        .then((res) => {
          if (!cancelled && res.data?.success) setPaymentData(res.data);
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [isOpen, enrollmentId]);

  const handleCopyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: `${label} copied to clipboard`,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({
          title: "File too large",
          description: "Please upload an image smaller than 5MB",
          variant: "destructive",
        });
        return;
      }
     
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid file type",
          description: "Please upload an image file",
          variant: "destructive",
        });
        return;
      }
     
      setScreenshotFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshotPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitProof = async () => {
    if (!mobileNumber || !transactionId || !screenshotFile) {
      toast({
        title: "Missing information",
        description: "Please fill all fields and upload screenshot",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
     
      // Convert file to base64
      const base64Image = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(screenshotFile);
      });

      // If this is a new enrollment (no enrollmentId yet), just proceed to success
      if (!enrollmentId) {
        setStep("success");
        toast({
          title: "Success!",
          description: "Payment proof submitted successfully",
        });
        return;
      }

      const paymentId = paymentData.payment?.id ?? paymentData.payment?._id;
      if (!paymentId) {
        toast({ title: "Error", description: "Payment session invalid. Please start again.", variant: "destructive" });
        return;
      }
      const response = await paymentService.submitPaymentProof(
        paymentId,
        {
          mobileNumber,
          transactionId,
          screenshotUrl: base64Image
        }
      );

      if (response.data.success) {
        setStep("success");
        toast({
          title: "Success!",
          description: "Payment proof submitted successfully",
        });
      } else {
        toast({
          title: "Submission failed",
          description: response.data.message || "Failed to submit payment proof",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      const msg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        (typeof error.response?.data === "string" ? error.response.data : null) ||
        "Failed to submit payment proof";
      toast({
        title: "Error",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const renderPayStep = () => (
    <div className="space-y-5">
      <div className="text-center">
        <h3 className="text-xl font-bold text-foreground">Pay with GCash</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Scan the Bee Bright QR code or send to the account below
        </p>
      </div>

      <div className="flex flex-col items-center">
        <div className="w-52 h-52 p-3 bg-white rounded-xl border-2 border-primary/20 shadow-sm">
          <img
            src={qrImage}
            alt="Bee Bright GCash – Scan to pay"
            className="w-full h-full object-contain rounded-lg"
          />
        </div>
        <p className="text-xs text-muted-foreground mt-2">Bee Bright QR code</p>
      </div>

      <div className="bg-muted/60 p-4 rounded-lg border border-border">
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <p className="text-xs text-muted-foreground">Amount to pay</p>
            <p className="text-lg font-bold text-primary">₱{amount.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Payment</p>
            <p className="font-medium capitalize text-foreground">
              {paymentOption} {paymentOption === "down" && "(50%)"}
            </p>
          </div>
        </div>
        {studentName && (
          <p className="text-sm text-muted-foreground border-t border-border pt-2">Student: {studentName}</p>
        )}
      </div>

      <div className="bg-yellow-50 dark:bg-yellow-950/30 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
        <h4 className="font-medium text-yellow-900 dark:text-yellow-100 mb-2 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-yellow-600" />
          Bee Bright – GCash account
        </h4>
        {gcashInfoLoading ? (
          <div className="flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading...
          </div>
        ) : (
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Number:</span>
              <span className="font-mono font-semibold">{gcashInfo?.gcash?.accountNumber ?? "—"}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Name:</span>
              <span className="font-semibold">{gcashInfo?.gcash?.accountName ?? "—"}</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full mt-2 border-yellow-300 text-yellow-800 hover:bg-yellow-100 dark:border-yellow-700 dark:text-yellow-200"
              onClick={() => setShowGcashPopup(true)}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              View full GCash details & instructions
            </Button>
          </div>
        )}
      </div>

      <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-3 rounded-lg">
        <h4 className="font-medium text-amber-900 dark:text-amber-100 text-sm mb-1.5">Important</h4>
        <ul className="space-y-1 text-xs text-amber-800 dark:text-amber-200">
          <li>• Send the <strong>exact amount</strong> (₱{amount.toLocaleString()}) to the account above only.</li>
          <li>• After paying, <strong>take a screenshot</strong> of your payment confirmation.</li>
          <li>• You will submit that screenshot on the next step so the <strong>admin can approve or reject</strong> your enrollment.</li>
        </ul>
      </div>

      <Button
        onClick={() => setStep("upload")}
        className="w-full bg-gradient-to-r from-orange-600 to-yellow-600 hover:from-orange-700 hover:to-yellow-700"
        size="lg"
      >
        I&apos;ve paid – submit proof of payment
        <CheckCircle className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );

  const renderUploadStep = () => (
    <div className="space-y-5">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-br from-orange-500 to-yellow-500 mb-3">
          <Upload className="h-7 w-7 text-white" />
        </div>
        <h3 className="text-lg font-bold text-foreground">Submit proof of payment</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Upload a screenshot of your GCash payment. The admin will use this to approve or reject your enrollment.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="mobileNumber">GCash Mobile Number *</Label>
          <Input
            id="mobileNumber"
            type="tel"
            placeholder="09123456789"
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="transactionId">GCash Transaction ID *</Label>
          <Input
            id="transactionId"
            placeholder="Ex: 012345678912"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            required
          />
          <p className="text-xs text-gray-500 mt-1">
            Found in GCash app under "Transaction History"
          </p>
        </div>

        <div>
          <Label htmlFor="screenshot">Payment Screenshot *</Label>
          <div className="mt-2 border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-yellow-500 transition-colors">
            <Input
              id="screenshot"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <label htmlFor="screenshot" className="cursor-pointer">
              <Upload className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-600 font-medium">
                Click to upload payment screenshot
              </p>
              <p className="text-sm text-gray-500 mt-1">
                PNG, JPG up to 5MB
              </p>
            </label>
          </div>

          {screenshotPreview && (
            <div className="mt-4">
              <Label>Screenshot Preview</Label>
              <div className="mt-2 border rounded-lg p-3 bg-gray-50">
                <img
                  src={screenshotPreview}
                  alt="Payment screenshot"
                  className="max-h-48 mx-auto rounded shadow-sm"
                />
                <p className="text-xs text-center text-muted-foreground mt-2">
                  Screenshot will be reviewed by admin for approval or rejection
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={() => setStep("pay")}
          className="flex-1"
        >
          Back
        </Button>
        <Button
          onClick={handleSubmitProof}
          disabled={isLoading || !mobileNumber || !transactionId || !screenshotFile}
          className="flex-1 bg-gradient-to-r from-orange-600 to-yellow-600"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            <>
              Submit proof
              <CheckCircle className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  );

  const renderSuccessStep = () => (
    <div className="space-y-5 text-center">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200 }}
        className="w-20 h-20 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center mx-auto"
      >
        <CheckCircle className="h-10 w-10 text-orange-600" />
      </motion.div>
      <h3 className="text-xl font-bold text-foreground">Proof submitted</h3>
      <p className="text-sm text-muted-foreground">
        Your payment screenshot has been sent. The admin will review it to approve or reject your enrollment.
      </p>
      <div className="bg-muted/60 p-4 rounded-lg text-left text-sm">
        <h4 className="font-medium text-foreground mb-2">What happens next?</h4>
        <ul className="space-y-1.5 text-muted-foreground">
          <li>• Admin reviews your screenshot (usually 1–2 business days).</li>
          <li>• You will be notified if your enrollment is <strong className="text-foreground">approved</strong> or <strong className="text-foreground">rejected</strong>.</li>
          <li>• If approved, your enrollment is activated.</li>
        </ul>
      </div>
      <Button onClick={onPaymentComplete} className="w-full" size="lg">
        Done
        <CheckCircle className="ml-2 h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-yellow-600 to-orange-600 flex items-center justify-center">
              <Smartphone className="h-4 w-4 text-white" />
            </div>
            GCash Payment - Bee Bright
          </DialogTitle>
          <DialogDescription>
            {step === "pay" && "Scan QR or send to Bee Bright, then submit proof"}
            {step === "upload" && "Upload screenshot for admin to approve or reject"}
            {step === "success" && "Proof submitted – admin will review"}
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          {step === "pay" && renderPayStep()}
          {step === "upload" && renderUploadStep()}
          {step === "success" && renderSuccessStep()}
        </div>

        <div className="text-xs text-gray-500 text-center border-t pt-4">
          <p>Need help? Email <a href={`mailto:${gcashInfo?.verification?.email ?? "payments@beebright.com"}`} className="text-yellow-600 hover:underline">{gcashInfo?.verification?.email ?? "payments@beebright.com"}</a></p>
          <p className="mt-1">or call <span className="font-medium">{gcashInfo?.verification?.phone ?? "(02) 8123-4567"}</span> ({gcashInfo?.verification?.hours ?? "Mon-Fri 9AM-5PM"})</p>
        </div>
      </DialogContent>
    </Dialog>

    {/* GCash details popup – payment handler info */}
    <Dialog open={showGcashPopup} onOpenChange={setShowGcashPopup}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-orange-600" />
            Bee Bright GCash – Where to Send Payment
          </DialogTitle>
          <DialogDescription>
            Send the exact amount to this GCash account only. Do not send to any other number.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {gcashInfo?.gcash && (
            <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Account Number</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-foreground">{gcashInfo.gcash.accountNumber}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => handleCopyToClipboard(gcashInfo.gcash.accountNumber, "Account number")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Account Name</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{gcashInfo.gcash.accountName}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => handleCopyToClipboard(gcashInfo.gcash.accountName, "Account name")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {gcashInfo.gcash.email && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">Email</span>
                  <span className="text-sm font-medium text-foreground">{gcashInfo.gcash.email}</span>
                </div>
              )}
            </div>
          )}
          {gcashInfo?.instructions?.steps && gcashInfo.instructions.steps.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-foreground">Steps</h4>
              <ul className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                {gcashInfo.instructions.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}
          {gcashInfo?.instructions?.warnings && gcashInfo.instructions.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-3 space-y-1">
              <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-200">Important</h4>
              <ul className="space-y-1 text-sm text-amber-700 dark:text-amber-300">
                {gcashInfo.instructions.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  </>
  );
};

export default StudentPaymentModal;