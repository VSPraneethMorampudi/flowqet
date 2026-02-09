import { useEffect, useState, useCallback } from 'react';
import { notificationService, NotificationOptions } from '@/lib/notifications';

export function useNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSupported, setIsSupported] = useState(false);
  const [badgeCount, setBadgeCount] = useState<number | undefined>(undefined);

  useEffect(() => {
    // Initialize notification service
    notificationService.initialize().then(() => {
      setIsSupported(notificationService.isSupported());
      setPermission(Notification.permission);
      
      // Get initial badge count
      notificationService.getBadge().then(count => {
        setBadgeCount(count);
      });
    });
  }, []);

  const requestPermission = useCallback(async () => {
    const newPermission = await notificationService.requestPermission();
    setPermission(newPermission);
    return newPermission;
  }, []);

  const showNotification = useCallback(async (options: NotificationOptions) => {
    await notificationService.showNotification(options);
  }, []);

  const setBadge = useCallback(async (count: number) => {
    await notificationService.setBadge(count);
    setBadgeCount(count);
  }, []);

  const clearBadge = useCallback(async () => {
    await notificationService.clearBadge();
    setBadgeCount(0);
  }, []);

  const hasPermission = useCallback(() => {
    return notificationService.hasPermission();
  }, []);

  return {
    permission,
    isSupported,
    badgeCount,
    requestPermission,
    showNotification,
    setBadge,
    clearBadge,
    hasPermission
  };
}

