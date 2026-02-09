/**
 * Mobile Optimization Utilities
 * Touch interactions, gestures, and mobile-specific features
 */

/**
 * Check if device is mobile
 */
export function isMobileDevice(): boolean {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || 
         window.innerWidth < 768;
}

/**
 * Check if device supports touch
 */
export function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/**
 * Haptic feedback (vibration) for mobile devices
 */
export function hapticFeedback(pattern: 'light' | 'medium' | 'heavy' | 'success' | 'error' = 'light'): void {
  if (!('vibrate' in navigator)) return;
  
  const patterns = {
    light: [10],
    medium: [20],
    heavy: [30],
    success: [10, 50, 10],
    error: [20, 50, 20, 50, 20],
  };
  
  navigator.vibrate(patterns[pattern]);
}

/**
 * Prevent zoom on double tap (mobile)
 */
export function preventDoubleTapZoom(element: HTMLElement): void {
  let lastTouchEnd = 0;
  
  element.addEventListener('touchend', (event) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
      event.preventDefault();
    }
    lastTouchEnd = now;
  }, false);
}

/**
 * Swipe detection
 */
export interface SwipeHandlers {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
}

export function addSwipeListener(
  element: HTMLElement,
  handlers: SwipeHandlers,
  threshold: number = 50
): () => void {
  let touchStartX = 0;
  let touchStartY = 0;
  let touchEndX = 0;
  let touchEndY = 0;

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
  };

  const handleTouchEnd = (e: TouchEvent) => {
    touchEndX = e.changedTouches[0].screenX;
    touchEndY = e.changedTouches[0].screenY;
    handleSwipe();
  };

  const handleSwipe = () => {
    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      // Horizontal swipe
      if (Math.abs(deltaX) > threshold) {
        if (deltaX > 0 && handlers.onSwipeRight) {
          handlers.onSwipeRight();
        } else if (deltaX < 0 && handlers.onSwipeLeft) {
          handlers.onSwipeLeft();
        }
      }
    } else {
      // Vertical swipe
      if (Math.abs(deltaY) > threshold) {
        if (deltaY > 0 && handlers.onSwipeDown) {
          handlers.onSwipeDown();
        } else if (deltaY < 0 && handlers.onSwipeUp) {
          handlers.onSwipeUp();
        }
      }
    }
  };

  element.addEventListener('touchstart', handleTouchStart, { passive: true });
  element.addEventListener('touchend', handleTouchEnd, { passive: true });

  // Return cleanup function
  return () => {
    element.removeEventListener('touchstart', handleTouchStart);
    element.removeEventListener('touchend', handleTouchEnd);
  };
}

/**
 * Pull to refresh
 */
export function addPullToRefresh(
  element: HTMLElement,
  onRefresh: () => Promise<void>
): () => void {
  let startY = 0;
  let currentY = 0;
  let isPulling = false;
  let pullDistance = 0;

  const handleTouchStart = (e: TouchEvent) => {
    if (element.scrollTop === 0) {
      startY = e.touches[0].clientY;
      isPulling = true;
    }
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isPulling) return;
    
    currentY = e.touches[0].clientY;
    pullDistance = currentY - startY;

    if (pullDistance > 0 && element.scrollTop === 0) {
      // Add visual feedback
      element.style.transform = `translateY(${Math.min(pullDistance, 100)}px)`;
      e.preventDefault();
    }
  };

  const handleTouchEnd = async () => {
    if (!isPulling) return;
    
    if (pullDistance > 80) {
      // Trigger refresh
      await onRefresh();
    }
    
    element.style.transform = '';
    isPulling = false;
    pullDistance = 0;
  };

  element.addEventListener('touchstart', handleTouchStart, { passive: false });
  element.addEventListener('touchmove', handleTouchMove, { passive: false });
  element.addEventListener('touchend', handleTouchEnd);

  return () => {
    element.removeEventListener('touchstart', handleTouchStart);
    element.removeEventListener('touchmove', handleTouchMove);
    element.removeEventListener('touchend', handleTouchEnd);
  };
}

/**
 * Ensure minimum touch target size (44x44px)
 */
export function ensureTouchTargetSize(element: HTMLElement): void {
  if (isMobileDevice()) {
    const rect = element.getBoundingClientRect();
    const minSize = 44;
    
    if (rect.width < minSize || rect.height < minSize) {
      element.style.minWidth = `${minSize}px`;
      element.style.minHeight = `${minSize}px`;
    }
  }
}

/**
 * Viewport height fix for mobile browsers
 */
export function fixMobileViewport(): void {
  if (isMobileDevice()) {
    const setVH = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };
    
    setVH();
    window.addEventListener('resize', setVH);
    window.addEventListener('orientationchange', setVH);
  }
}

/**
 * Check if device is tablet
 */
export function isTabletDevice(): boolean {
  return /iPad|Android/i.test(navigator.userAgent) && window.innerWidth >= 768 && window.innerWidth < 1024;
}

/**
 * Check if screen is portrait orientation
 */
export function isPortraitOrientation(): boolean {
  return window.innerHeight > window.innerWidth;
}

/**
 * Get viewport dimensions optimized for responsive components
 */
export function getViewportDimensions() {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    isMobile: window.innerWidth < 640,
    isTablet: window.innerWidth >= 640 && window.innerWidth < 1024,
    isDesktop: window.innerWidth >= 1024,
  };
}

/**
 * Enable smooth scrolling for iOS
 */
export function enableSmoothScroll(element: HTMLElement): void {
  element.style.webkitOverflowScrolling = 'touch';
  element.style.scrollBehavior = 'smooth';
}

/**
 * Debounce function for resize and orientation events
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Add responsive resize listener
 */
export function addResponsiveListener(callback: () => void): () => void {
  const debouncedCallback = debounce(callback, 300);
  
  window.addEventListener('resize', debouncedCallback);
  window.addEventListener('orientationchange', debouncedCallback);
  
  return () => {
    window.removeEventListener('resize', debouncedCallback);
    window.removeEventListener('orientationchange', debouncedCallback);
  };
}

/**
 * Optimize image loading for mobile
 */
export function getResponsiveImageSrc(
  baseUrl: string,
  size: 'small' | 'medium' | 'large' = 'medium'
): string {
  const sizes = {
    small: '320w',
    medium: '640w',
    large: '1024w',
  };
  
  return `${baseUrl}?w=${sizes[size]}`;
}

/**
 * Prevent accidental zoom on input focus
 */
export function setInputFontSize(element: HTMLInputElement | HTMLTextAreaElement): void {
  // Prevent iOS zoom on input focus by using 16px minimum font size
  element.style.fontSize = '16px';
}

