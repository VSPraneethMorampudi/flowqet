/**
 * Example component demonstrating notification and badge usage
 * This can be integrated into your Settings page or used as a reference
 */

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useNotifications } from '@/hooks/useNotifications';
import { Bell, BellOff, Download } from 'lucide-react';

export function NotificationExample() {
  const {
    permission,
    isSupported,
    badgeCount,
    requestPermission,
    showNotification,
    setBadge,
    clearBadge,
    hasPermission
  } = useNotifications();

  const handleTestNotification = async () => {
    if (!hasPermission()) {
      const perm = await requestPermission();
      if (perm !== 'granted') {
        alert('Notification permission is required');
        return;
      }
    }

    await showNotification({
      title: 'Test Notification',
      body: 'This is a test notification from Flowqet',
      tag: 'test-notification',
      icon: '/icon-192.png',
      badge: '/icon-192.png'
    });
  };

  const handleSetBadge = async (count: number) => {
    await setBadge(count);
  };

  if (!isSupported) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            Notifications are not supported in this browser
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          Notifications & Badge
        </CardTitle>
        <CardDescription>
          Manage notification permissions and app badge
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">Permission Status:</p>
          <p className="text-sm text-muted-foreground capitalize">{permission}</p>
        </div>

        {badgeCount !== undefined && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Badge Count:</p>
            <p className="text-sm text-muted-foreground">{badgeCount}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {permission !== 'granted' && (
            <Button onClick={requestPermission} variant="default">
              <Bell className="w-4 h-4 mr-2" />
              Request Permission
            </Button>
          )}

          {hasPermission() && (
            <>
              <Button onClick={handleTestNotification} variant="outline">
                <Bell className="w-4 h-4 mr-2" />
                Test Notification
              </Button>
              <Button onClick={() => handleSetBadge(1)} variant="outline" size="sm">
                Set Badge: 1
              </Button>
              <Button onClick={() => handleSetBadge(5)} variant="outline" size="sm">
                Set Badge: 5
              </Button>
              <Button onClick={clearBadge} variant="outline" size="sm">
                <BellOff className="w-4 h-4 mr-2" />
                Clear Badge
              </Button>
            </>
          )}
        </div>

        <div className="pt-4 border-t">
          <p className="text-xs text-muted-foreground">
            The app badge appears on the app icon when installed on mobile devices.
            Notifications work in both browser and installed app modes.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

