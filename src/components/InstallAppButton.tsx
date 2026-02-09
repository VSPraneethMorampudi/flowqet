import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Smartphone, Share2, Plus, Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    // Detect device type
    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    // Check if app is already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    // Listen for beforeinstallprompt event (Android Chrome/Edge)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Check if app was just installed
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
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
        setDeferredPrompt(null);
      }
    } else {
      // Show manual instructions
      setShowInstructions(true);
    }
  };

  if (isInstalled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Check className="h-5 w-5 text-green-600" />
            App Installed
          </CardTitle>
          <CardDescription>
            Flowqet is installed on your device
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5" />
          Install App
        </CardTitle>
        <CardDescription>
          Install Flowqet on your device for better experience and faster performance
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {deferredPrompt ? (
          <Button onClick={handleInstallClick} className="w-full" size="lg">
            <Download className="h-4 w-4 mr-2" />
            Install Flowqet
          </Button>
        ) : (
          <Dialog open={showInstructions} onOpenChange={setShowInstructions}>
            <DialogTrigger asChild>
              <Button onClick={handleInstallClick} className="w-full" size="lg">
                <Download className="h-4 w-4 mr-2" />
                Install Flowqet
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5" />
                  Install Flowqet
                </DialogTitle>
                <DialogDescription>
                  Follow these steps to install Flowqet on your device
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {isIOS ? (
                  <>
                    <div className="space-y-2">
                      <div className="flex items-start gap-3">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                          1
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">Tap the Share button</p>
                          <p className="text-sm text-muted-foreground">
                            Look for the <Share2 className="h-4 w-4 inline" /> Share icon in your browser's toolbar (bottom on iPhone, top on iPad)
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-start gap-3">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                          2
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">Select "Add to Home Screen"</p>
                          <p className="text-sm text-muted-foreground">
                            Scroll down and tap <Plus className="h-4 w-4 inline" /> "Add to Home Screen"
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-start gap-3">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                          3
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">Confirm installation</p>
                          <p className="text-sm text-muted-foreground">
                            Tap "Add" in the top right corner
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <div className="flex items-start gap-3">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                          1
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">Look for the install icon</p>
                          <p className="text-sm text-muted-foreground">
                            Check your browser's address bar for an install icon or banner
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-start gap-3">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                          2
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">Or use browser menu</p>
                          <p className="text-sm text-muted-foreground">
                            Go to browser menu (⋮) → "Install App" or "Add to Home Screen"
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
              <Button
                onClick={() => setShowInstructions(false)}
                className="w-full"
              >
                Got it!
              </Button>
            </DialogContent>
          </Dialog>
        )}
        <p className="text-xs text-muted-foreground text-center">
          Installing the app provides faster loading and better experience
        </p>
      </CardContent>
    </Card>
  );
}

