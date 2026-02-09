/**
 * Notification service for PWA
 * Handles notification permissions, badges, and push notifications
 */

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: any;
  requireInteraction?: boolean;
  actions?: NotificationAction[];
}

class NotificationService {
  private permission: NotificationPermission = 'default';
  private registration: ServiceWorkerRegistration | null = null;

  /**
   * Initialize notification service
   */
  async initialize(): Promise<void> {
    if ('serviceWorker' in navigator) {
      try {
        this.registration = await navigator.serviceWorker.ready;
        this.permission = Notification.permission;
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }
  }

  /**
   * Request notification permission
   */
  async requestPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('This browser does not support notifications');
      return 'denied';
    }

    if (this.permission === 'default') {
      this.permission = await Notification.requestPermission();
    }

    return this.permission;
  }

  /**
   * Check if notifications are supported
   */
  isSupported(): boolean {
    return 'Notification' in window && 'serviceWorker' in navigator;
  }

  /**
   * Check if permission is granted
   */
  hasPermission(): boolean {
    return this.permission === 'granted';
  }

  /**
   * Show a notification
   */
  async showNotification(options: NotificationOptions): Promise<void> {
    if (!this.isSupported()) {
      console.warn('Notifications are not supported');
      return;
    }

    if (this.permission !== 'granted') {
      const permission = await this.requestPermission();
      if (permission !== 'granted') {
        console.warn('Notification permission denied');
        return;
      }
      this.permission = permission;
    }

    const notificationOptions: NotificationOptions = {
      icon: options.icon || '/icon-192.png',
      badge: options.badge || '/icon-192.png',
      tag: options.tag || 'flowqet-notification',
      requireInteraction: options.requireInteraction || false,
      ...options
    };

    if (this.registration) {
      await this.registration.showNotification(options.title, notificationOptions);
    } else {
      new Notification(options.title, notificationOptions);
    }
  }

  /**
   * Set notification badge count
   */
  async setBadge(count: number): Promise<void> {
    if ('setAppBadge' in navigator && typeof (navigator as any).setAppBadge === 'function') {
      try {
        if (count > 0) {
          await (navigator as any).setAppBadge(count);
        } else {
          await (navigator as any).clearAppBadge();
        }
      } catch (error) {
        console.error('Failed to set app badge:', error);
      }
    }
  }

  /**
   * Clear notification badge
   */
  async clearBadge(): Promise<void> {
    await this.setBadge(0);
  }

  /**
   * Get current badge count (if supported)
   */
  async getBadge(): Promise<number | undefined> {
    if ('getAppBadge' in navigator && typeof (navigator as any).getAppBadge === 'function') {
      try {
        return await (navigator as any).getAppBadge();
      } catch (error) {
        console.error('Failed to get app badge:', error);
        return undefined;
      }
    }
    return undefined;
  }

  /**
   * Close a notification by tag
   */
  async closeNotification(tag: string): Promise<void> {
    if (this.registration) {
      const notifications = await this.registration.getNotifications({ tag });
      notifications.forEach(notification => notification.close());
    }
  }

  /**
   * Close all notifications
   */
  async closeAllNotifications(): Promise<void> {
    if (this.registration) {
      const notifications = await this.registration.getNotifications();
      notifications.forEach(notification => notification.close());
    }
  }
}

// Export singleton instance
export const notificationService = new NotificationService();

