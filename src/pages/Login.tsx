import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LogIn, Mail, Lock, Eye, EyeOff, KeyRound } from "lucide-react";

const REMEMBER_ME_KEY = 'flowqet_remember_me';
const REMEMBERED_EMAIL_KEY = 'flowqet_remembered_email';

export default function Login() {
  const { login, loginWithPin, isAuthenticated } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loginMode, setLoginMode] = useState<"password" | "pin">("password");
  // Load remembered email on mount
  useEffect(() => {
    const remembered = localStorage.getItem(REMEMBER_ME_KEY) === 'true';
    const rememberedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    
    if (remembered && rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handlePinChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return;

    const newPin = [...pin];
    newPin[index] = value;
    setPin(newPin);
    setError("");

    if (value && index < 5) {
      const nextInput = document.getElementById(`pin-${index + 1}`) as HTMLInputElement;
      nextInput?.focus();
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !pin[index] && index > 0) {
      const prevInput = document.getElementById(`pin-${index - 1}`) as HTMLInputElement;
      prevInput?.focus();
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    // Check online status
    if (!navigator.onLine) {
      setError("Internet connection is required to login. Please check your connection and try again.");
      setLoading(false);
      return;
    }

    // Basic validation
    if (!email.trim()) {
      setError("Email is required");
      setLoading(false);
      return;
    }

    if (!password.trim()) {
      setError("Password is required");
      setLoading(false);
      return;
    }

    try {
      const result = await login(email.trim(), password);
      
      if (result.success) {
        // Handle remember me
        if (rememberMe) {
          localStorage.setItem(REMEMBER_ME_KEY, 'true');
          localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
        } else {
          localStorage.removeItem(REMEMBER_ME_KEY);
          localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }

        setTimeout(() => {
          navigate("/", { replace: true });
        }, 100);
      } else {
        const errorMsg = result.error || "Login failed. Please check your credentials.";
        setError(errorMsg);
      }
    } catch (error: any) {
      let errorMsg = "An error occurred. Please try again.";
      if (error?.message) {
        errorMsg = error.message;
      } else if (typeof error === 'string') {
        errorMsg = error;
      } else if (error?.error) {
        errorMsg = error.error;
      }
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const pinString = pin.join("");
    if (pinString.length !== 6) {
      setError("Please enter a 6-digit PIN");
      setLoading(false);
      return;
    }

    // Check online status
    if (!navigator.onLine) {
      setError("Internet connection is required to login. Please check your connection and try again.");
      setLoading(false);
      return;
    }

    // Basic validation
    if (!email.trim()) {
      setError("Email is required");
      setLoading(false);
      return;
    }

    try {
      const result = await loginWithPin(email.trim(), pinString);
      
      if (result.success) {
        // Handle remember me
        if (rememberMe) {
          localStorage.setItem(REMEMBER_ME_KEY, 'true');
          localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
        } else {
          localStorage.removeItem(REMEMBER_ME_KEY);
          localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }

        setTimeout(() => {
          navigate("/", { replace: true });
        }, 100);
      } else {
        const errorMsg = result.error || "PIN login failed. Please check your credentials.";
        setError(errorMsg);
        setPin(["", "", "", "", "", ""]);
        const firstInput = document.getElementById('pin-0') as HTMLInputElement;
        firstInput?.focus();
      }
    } catch (error: any) {
      let errorMsg = "An error occurred. Please try again.";
      if (error?.message) {
        errorMsg = error.message;
      } else if (typeof error === 'string') {
        errorMsg = error;
      } else if (error?.error) {
        errorMsg = error.error;
      }
      setError(errorMsg);
      setPin(["", "", "", "", "", ""]);
    } finally {
      setLoading(false);
    }
  };

  // Auto-submit PIN when all 6 digits are entered
  useEffect(() => {
    const pinString = pin.join("");
    if (pinString.length === 6 && !loading && loginMode === "pin") {
      const form = document.querySelector('form');
      if (form) {
        form.requestSubmit();
      }
    }
  }, [pin, loading, loginMode]);

  const isLoginDisabled = loading;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-4">
            <div className="w-12 h-12 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-xl">F</span>
            </div>
          </div>
          <CardTitle className="text-2xl text-center">Welcome back</CardTitle>
          <CardDescription className="text-center">
            Sign in to your Flowqet account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={loginMode} onValueChange={(v) => setLoginMode(v as "password" | "pin")} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="password">
                <Lock className="w-4 h-4 mr-2" />
                Password
              </TabsTrigger>
              <TabsTrigger value="pin">
                <KeyRound className="w-4 h-4 mr-2" />
                PIN
              </TabsTrigger>
            </TabsList>

            {/* Password Login */}
            <TabsContent value="password">
              <form onSubmit={handlePasswordSubmit} className="space-y-4 mt-4">
                {/* Alerts */}

                {error && !error.includes('Internet') && (
              <Alert variant="destructive" className="animate-in fade-in slide-in-from-top-2">
                <AlertDescription className="font-medium">{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Input
                  id="email"
                  type="email"
                  placeholder="your.email@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  className="pl-10 bg-background"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  to="/forgot-password"
                  className="text-sm text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  className="pl-10 pr-12 bg-background"
                  required
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowPassword(!showPassword);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-all z-20 cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={0}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

                <div className="flex items-center gap-1.5">
                  <Checkbox
                    id="remember-me"
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked === true)}
                    className="h-3 w-3 mt-0.5"
                  />
                  <Label
                    htmlFor="remember-me"
                    className="text-xs font-normal cursor-pointer leading-none"
                  >
                    Remember me
                  </Label>
                </div>

                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={isLoginDisabled}
                >
              <LogIn className="w-4 h-4 mr-2" />
                  {loading 
                    ? "Signing in..." 
                    : "Sign in"}
                </Button>
              </form>
            </TabsContent>

            {/* PIN Login */}
            <TabsContent value="pin">
              <form onSubmit={handlePinSubmit} className="space-y-4 mt-4">
                {/* Alerts */}

                {error && !error.includes('Internet') && (
                  <Alert variant="destructive" className="animate-in fade-in slide-in-from-top-2">
                    <AlertDescription className="font-medium">{error}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email-pin">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                    <Input
                      id="email-pin"
                      type="email"
                      placeholder="your.email@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError("");
                      }}
                      className="pl-10 bg-background"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Enter 6-digit PIN</Label>
                  <div className="flex gap-2 justify-center">
                    {pin.map((digit, index) => (
                      <Input
                        key={index}
                        id={`pin-${index}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handlePinChange(index, e.target.value)}
                        onKeyDown={(e) => handlePinKeyDown(index, e)}
                        className="w-12 h-14 text-center text-2xl font-semibold"
                        autoFocus={index === 0}
                        disabled={loading}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="remember-me-pin"
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked === true)}
                  />
                  <Label
                    htmlFor="remember-me-pin"
                    className="text-sm font-normal cursor-pointer"
                  >
                    Remember me
                  </Label>
                </div>

                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={isLoginDisabled || pin.join("").length !== 6}
                >
                  <KeyRound className="w-4 h-4 mr-2" />
                  {loading 
                    ? "Signing in..." 
                    : "Sign in with PIN"}
            </Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="text-center text-sm text-muted-foreground mt-4">
              Don't have an account?{" "}
              <Link to="/signup" className="text-primary hover:underline">
                Sign up
              </Link>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
