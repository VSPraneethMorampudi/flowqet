import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppProvider, useApp } from "@/context/AppContext";
import { MainLayout } from "@/components/layout/MainLayout";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { ChatWidget } from "@/components/chat/ChatWidget";
import Dashboard from "./pages/Dashboard";
import Board from "./pages/Board";
import Tickets from "./pages/Tickets";
import Team from "./pages/Team";
import Calendar from "./pages/Calendar";
import Attendance from "./pages/Attendance";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import MPR from "./pages/MPR";
import LeaveLetter from "./pages/LeaveLetter";
import Audit from "./pages/Audit";
import Chat from "./pages/Chat";
import NotFound from "./pages/NotFound";
import { AuditorRoute } from "@/components/auth/AuditorRoute";

// Protected Route Component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitialized } = useApp();
  
  // Wait for initialization to complete before checking authentication
  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return <>{children}</>;
}

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AppProvider>
        <Toaster />
        <Sonner />
        <PWAInstallPrompt />
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AuditorRoute>
                    <MainLayout>
                      <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/board" element={<Board />} />
                        <Route path="/tickets" element={<Tickets />} />
                        <Route path="/team" element={<Team />} />
                        <Route path="/calendar" element={<Calendar />} />
                        <Route path="/attendance" element={<Attendance />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/mpr" element={<MPR />} />
                        <Route path="/leave-letter" element={<LeaveLetter />} />
                        <Route path="/audit" element={<Audit />} />
                        <Route path="/chat" element={<Chat />} />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </MainLayout>
                  </AuditorRoute>
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
