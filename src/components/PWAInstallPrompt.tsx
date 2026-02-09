import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { X, Download, Smartphone, Share2, Plus } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [showManualInstructions, setShowManualInstructions] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const { requestPermission, isSupported } = useNotifications();

  useEffect(() => {
    // Detect device type
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    const isAndroidDevice = /android/.test(userAgent);
    const isMobileDevice = isIOSDevice || isAndroidDevice || /mobile/.test(userAgent);
    setIsIOS(isIOSDevice);
    setIsAndroid(isAndroidDevice);

    // Check if app is already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    // Check if user dismissed the prompt before
    const dismissed = localStorage.getItem('pwa-install-dismissed');
    if (dismissed) {
      const dismissedTime = parseInt(dismissed, 10);
      const daysSinceDismissed = (Date.now() - dismissedTime) / (1000 * 60 * 60 * 24);
      // Show again after 7 days
      if (daysSinceDismissed < 7) {
        return;
      }
    }

    // Listen for beforeinstallprompt event (Android Chrome/Edge)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowInstallPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // For mobile devices, show prompt automatically after a short delay
    if (isMobileDevice) {
      const timer = setTimeout(() => {
        setShowInstallPrompt(true);
      }, 2000); // Show after 2 seconds on mobile
      return () => clearTimeout(timer);
    }

    // Check if app was just installed
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setShowInstallPrompt(false);
      setDeferredPrompt(null);
      localStorage.removeItem('pwa-install-dismissed');
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      // Android Chrome/Edge - use native prompt
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === 'accepted') {
        setShowInstallPrompt(false);
        setDeferredPrompt(null);
      }
    } else {
      // Show manual instructions
      setShowManualInstructions(true);
    }
  };

  const handleDismiss = () => {
    setShowInstallPrompt(false);
    localStorage.setItem('pwa-install-dismissed', Date.now().toString());
  };

  const handleRequestNotifications = async () => {
    if (isSupported) {
      await requestPermission();
    }
  };

  if (isInstalled) {
    return null;
  }

  // Always show install button in header/settings, but show prompt card conditionally
  return (
    <>
      {/* Install Prompt Card - Shows automatically on mobile */}
      {showInstallPrompt && (
        <Card className="fixed bottom-0 left-0 right-0 md:bottom-4 md:left-auto md:right-4 md:w-96 z-50 shadow-2xl border-2 border-primary/20 animate-in slide-in-from-bottom-4 md:rounded-lg">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Download className="h-5 w-5 text-primary" />
                Install Flowqet App
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={handleDismiss}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <CardDescription>
              Download Flowqet to your phone for faster performance and better experience
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {deferredPrompt ? (
              // Android - Native install prompt available
              <Button onClick={handleInstallClick} className="w-full" size="lg">
                <Download className="h-4 w-4 mr-2" />
                Install Now
              </Button>
            ) : (
              // iOS or other browsers - Show manual instructions
              <Dialog open={showManualInstructions} onOpenChange={setShowManualInstructions}>
                <DialogTrigger asChild>
                  <Button onClick={handleInstallClick} className="w-full" size="lg">
                    <Download className="h-4 w-4 mr-2" />
                    Show Installation Steps
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Smartphone className="h-5 w-5" />
                      Install Flowqet on Your Phone
                    </DialogTitle>
                    <DialogDescription>
                      Follow these simple steps to add Flowqet to your home screen
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    {isIOS ? (
                      <>
                        <div className="space-y-2">
                          <div className="flex items-start gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold shrink-0">
                              1
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">Tap the Share button</p>
                              <p className="text-sm text-muted-foreground mt-1">
                                Look for the <Share2 className="h-4 w-4 inline mx-1" /> Share icon in your browser's toolbar (bottom on iPhone, top on iPad)
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-start gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold shrink-0">
                              2
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">Select "Add to Home Screen"</p>
                              <p className="text-sm text-muted-foreground mt-1">
                                Scroll down in the share menu and tap <Plus className="h-4 w-4 inline mx-1" /> "Add to Home Screen"
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-start gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold shrink-0">
                              3
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">Confirm installation</p>
                              <p className="text-sm text-muted-foreground mt-1">
                                Tap "Add" in the top right corner to complete installation
                              </p>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <div className="flex items-start gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold shrink-0">
                              1
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">Look for the install banner</p>
                              <p className="text-sm text-muted-foreground mt-1">
                                Check your browser's address bar for an install icon or banner at the top
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-start gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold shrink-0">
                              2
                            </div>
                            <div className="flex-1">
                              <p className="font-medium">Or use browser menu</p>
                              <p className="text-sm text-muted-foreground mt-1">
                                Tap the menu (⋮) → "Install App" or "Add to Home Screen"
                              </p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  <Button
                    onClick={() => setShowManualInstructions(false)}
                    className="w-full"
                    size="lg"
                  >
                    Got it!
                  </Button>
                </DialogContent>
              </Dialog>
            )}
            {isSupported && (
              <Button
                onClick={handleRequestNotifications}
                variant="outline"
                className="w-full"
              >
                Enable Notifications
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}

