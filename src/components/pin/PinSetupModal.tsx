import { useState, useRef, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Lock, AlertCircle } from "lucide-react";

interface PinSetupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPinSet: (pin: string) => Promise<void>;
  isReminder?: boolean;
}

export function PinSetupModal({ open, onOpenChange, onPinSet, isReminder = false }: PinSetupModalProps) {
  const [pin, setPin] = useState(["", "", "", "", "", ""]);
  const [confirmPin, setConfirmPin] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"pin" | "confirm">("pin");
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const confirmInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (open) {
      setPin(["", "", "", "", "", ""]);
      setConfirmPin(["", "", "", "", "", ""]);
      setError("");
      setStep("pin");
      setLoading(false);
      // Focus first input
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 100);
    }
  }, [open]);

  const handlePinChange = (index: number, value: string, isConfirm = false) => {
    // Only allow digits
    if (value && !/^\d$/.test(value)) return;

    if (isConfirm) {
      const newConfirmPin = [...confirmPin];
      newConfirmPin[index] = value;
      setConfirmPin(newConfirmPin);
      setError("");

      // Auto-focus next input
      if (value && index < 5) {
        confirmInputRefs.current[index + 1]?.focus();
      }
    } else {
      const newPin = [...pin];
      newPin[index] = value;
      setPin(newPin);
      setError("");

      // Auto-focus next input
      if (value && index < 5) {
        inputRefs.current[index + 1]?.focus();
      } else if (!value && index > 0) {
        // Backspace - focus previous
        inputRefs.current[index - 1]?.focus();
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent, isConfirm = false) => {
    if (e.key === "Backspace" && !(isConfirm ? confirmPin[index] : pin[index]) && index > 0) {
      const refs = isConfirm ? confirmInputRefs : inputRefs;
      refs.current[index - 1]?.focus();
    }
  };

  const handlePinComplete = () => {
    const pinString = pin.join("");
    if (pinString.length === 6) {
      setStep("confirm");
      setTimeout(() => {
        confirmInputRefs.current[0]?.focus();
      }, 100);
    }
  };

  useEffect(() => {
    if (step === "pin") {
      const pinString = pin.join("");
      if (pinString.length === 6) {
        handlePinComplete();
      }
    }
  }, [pin]);

  const handleConfirmComplete = async () => {
    const pinString = pin.join("");
    const confirmPinString = confirmPin.join("");

    if (confirmPinString.length !== 6) {
      return;
    }

    if (pinString !== confirmPinString) {
      setError("PINs do not match. Please try again.");
      setConfirmPin(["", "", "", "", "", ""]);
      confirmInputRefs.current[0]?.focus();
      return;
    }

    setLoading(true);
    setError("");

    try {
      await onPinSet(pinString);
      onOpenChange(false);
    } catch (err: any) {
      setError(err.message || "Failed to set PIN. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (step === "confirm") {
      const confirmPinString = confirmPin.join("");
      if (confirmPinString.length === 6) {
        handleConfirmComplete();
      }
    }
  }, [confirmPin]);

  const handleSkip = () => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            {isReminder ? "Set Up PIN" : "Create 6-Digit PIN"}
          </DialogTitle>
          <DialogDescription>
            {isReminder
              ? "Set up a PIN to unlock your dashboard after idle timeout. This helps keep your account secure."
              : "Create a 6-digit PIN to unlock your dashboard after idle timeout."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {step === "pin" ? (
            <div className="space-y-4">
              <Label>Enter 6-Digit PIN</Label>
              <div className="flex gap-2 justify-center">
                {pin.map((digit, index) => (
                  <Input
                    key={index}
                    ref={(el) => (inputRefs.current[index] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handlePinChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    className="w-12 h-14 text-center text-2xl font-semibold"
                    autoFocus={index === 0}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Label>Confirm 6-Digit PIN</Label>
              <div className="flex gap-2 justify-center">
                {confirmPin.map((digit, index) => (
                  <Input
                    key={index}
                    ref={(el) => (confirmInputRefs.current[index] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handlePinChange(index, e.target.value, true)}
                    onKeyDown={(e) => handleKeyDown(index, e, true)}
                    className="w-12 h-14 text-center text-2xl font-semibold"
                    autoFocus={index === 0}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3">
            {isReminder && (
              <Button
                type="button"
                variant="outline"
                onClick={handleSkip}
                className="flex-1"
                disabled={loading}
              >
                Remind Me Later
              </Button>
            )}
            <Button
              type="button"
              onClick={() => {
                if (step === "pin") {
                  setStep("confirm");
                  setTimeout(() => {
                    confirmInputRefs.current[0]?.focus();
                  }, 100);
                } else {
                  handleConfirmComplete();
                }
              }}
              className={isReminder ? "flex-1" : "w-full"}
              disabled={loading || (step === "pin" ? pin.join("").length !== 6 : confirmPin.join("").length !== 6)}
            >
              {loading ? "Setting..." : step === "pin" ? "Continue" : "Set PIN"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

