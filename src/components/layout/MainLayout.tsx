import { ReactNode, useState, useEffect } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { useApp } from "@/context/AppContext";
import { cn } from "@/lib/utils";
import { useIdleTimeout } from "@/hooks/useIdleTimeout";
import { PinUnlockModal } from "@/components/pin/PinUnlockModal";
import { PinSetupModal } from "@/components/pin/PinSetupModal";
import { ChatWidget } from "@/components/chat/ChatWidget";

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const { sidebarCollapsed, isAuthenticated, getCurrentUser, setPin, verifyPin } = useApp();
  const [isLocked, setIsLocked] = useState(false);
  const [showPinReminder, setShowPinReminder] = useState(false);
  const currentUser = getCurrentUser();

  // Check if user has PIN set on mount
  useEffect(() => {
    if (isAuthenticated && currentUser) {
      // Check if PIN reminder was already shown today
      const lastReminder = localStorage.getItem(`pinReminder_${currentUser.id}`);
      const today = new Date().toDateString();
      const hasPinSet = currentUser.pin === 'set' || currentUser.pin === true;
      
      if (!hasPinSet && (!lastReminder || lastReminder !== today)) {
        // Show reminder after a short delay
        const timer = setTimeout(() => {
          setShowPinReminder(true);
        }, 2000);
        return () => clearTimeout(timer);
      }
    }
  }, [isAuthenticated, currentUser]);

  const handleIdle = () => {
    if (isAuthenticated && currentUser?.pin) {
      setIsLocked(true);
    }
  };

  const hasPin = currentUser?.pin === 'set' || currentUser?.pin === true;

  const { isIdle, clearIdle } = useIdleTimeout({
    timeout: 10 * 60 * 1000, // 10 minutes
    onIdle: handleIdle,
    enabled: isAuthenticated && hasPin,
  });

  const handleUnlock = async (pin: string): Promise<boolean> => {
    const success = await verifyPin(pin);
    if (success) {
      setIsLocked(false);
      clearIdle();
    }
    return success;
  };

  const handlePinSet = async (pin: string) => {
    const result = await setPin(pin);
    if (result.success) {
      setShowPinReminder(false);
      // Mark reminder as shown today
      if (currentUser) {
        localStorage.setItem(`pinReminder_${currentUser.id}`, new Date().toDateString());
      }
    }
    return result;
  };

  const handleReminderSkip = () => {
    setShowPinReminder(false);
    // Mark reminder as shown today (will show again tomorrow)
    if (currentUser) {
      localStorage.setItem(`pinReminder_${currentUser.id}`, new Date().toDateString());
    }
  };

  if (isLocked) {
    return (
      <div className="min-h-screen bg-background">
        <PinUnlockModal open={isLocked} onUnlock={handleUnlock} />
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div
        className={cn(
          "transition-all duration-300",
          // Mobile: no margin, Desktop: margin based on sidebar state
          "md:ml-64",
          sidebarCollapsed && "md:ml-16"
        )}
      >
        <TopBar />
        <main className="p-3 md:p-6">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
      <PinSetupModal
        open={showPinReminder}
        onOpenChange={setShowPinReminder}
        onPinSet={handlePinSet}
        isReminder={true}
      />
      <ChatWidget />
    </div>
  );
}
