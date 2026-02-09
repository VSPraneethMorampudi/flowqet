import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { apiService } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckCircle2, XCircle, MapPin, AlertCircle, Loader2, Clock, RefreshCw } from "lucide-react";
import { format, parseISO } from "date-fns";
import { formatIndiaTimeOnly, toIndiaDate } from "@/lib/timezone";
import { toast } from "@/hooks/use-toast";
import { Attendance } from "@/types";

// Office locations - users can check in/out at any of these locations
const OFFICE_LOCATIONS = [
  {
    name: "CHiPS CBD Naya Raipur",
    latitude: 21.171085,
    longitude: 81.771662,
    radius: 80, // 80 meters
  },
  {
    name: "CHiPS Civil Lines",
    latitude: 21.24002342378984,
    longitude: 81.64831339933444,
    radius: 80, // 80 meters
  },
];

// Calculate distance between two coordinates using Haversine formula
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

interface AttendanceWidgetProps {
  className?: string;
}

export function AttendanceWidget({ className }: AttendanceWidgetProps) {
  const { currentUserId } = useApp();
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [isWithinRange, setIsWithinRange] = useState<boolean | null>(null);
  const [locationPermission, setLocationPermission] = useState<PermissionState | null>(null);
  const [detectedLocation, setDetectedLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [refreshingLocation, setRefreshingLocation] = useState(false);

  // Check location permission on mount
  useEffect(() => {
    checkLocationPermission();
  }, []);

  const checkLocationPermission = async () => {
    if (!navigator.geolocation) {
      setLocationPermission('denied');
      return;
    }

    // Try to use Permissions API
    if (navigator.permissions) {
      try {
        const result = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
        setLocationPermission(result.state);
        
        result.onchange = () => {
          setLocationPermission(result.state);
        };
        return;
      } catch (error) {
        // Permissions API might not support geolocation, fall through
        console.warn('Permissions API check failed:', error);
      }
    }

    // Fallback: Try to get location to check permission
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationPermission('granted');
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setLocationPermission('denied');
        } else {
          setLocationPermission('prompt');
        }
      },
      { timeout: 1000, maximumAge: 0 }
    );
  };

  // Load today's attendance
  useEffect(() => {
    loadTodayAttendance();
  }, []);

  // Auto-validate location when permission is granted
  useEffect(() => {
    if (locationPermission === 'granted' && !todayAttendance?.checkInTime) {
      // Validate location automatically when permission is granted
      validateLocation().catch((error) => {
        // Silently handle errors - user can manually check in
        console.log('Auto location validation failed:', error);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationPermission, todayAttendance?.checkInTime]);

  const loadTodayAttendance = async () => {
    try {
      setLoading(true);
      const today = format(new Date(), "yyyy-MM-dd");
      const data = await apiService.getAttendance({ date: today });
      if (data && data.length > 0) {
        setTodayAttendance(data[0]);
      } else {
        setTodayAttendance(null);
      }
    } catch (error: any) {
      console.error("Failed to load attendance:", error);
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by your browser"));
        return;
      }

      // Always use high accuracy for better location precision
      // This ensures GPS is used on mobile and more accurate methods on desktop
      const options: PositionOptions = {
        enableHighAccuracy: true, // Always use high accuracy for precise location
        timeout: 30000, // 30 second timeout
        maximumAge: 0, // Don't use cached location - always get fresh location
      };

      navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });
  };

  const validateLocation = async (): Promise<{ valid: boolean; distance: number; location: string; officeName?: string }> => {
    try {
      const position = await getCurrentLocation();
      const { latitude, longitude } = position.coords;
      
      // Store detected location for debugging
      setDetectedLocation({ lat: latitude, lon: longitude });
      
      // Check distance to all office locations
      let minDistance = Infinity;
      let nearestOffice: typeof OFFICE_LOCATIONS[0] | null = null;
      
      for (const office of OFFICE_LOCATIONS) {
        const dist = calculateDistance(
          latitude,
          longitude,
          office.latitude,
          office.longitude
        );
        
        if (dist < minDistance) {
          minDistance = dist;
          nearestOffice = office;
        }
      }

      // Check if within range of nearest office
      const valid = nearestOffice ? minDistance <= nearestOffice.radius : false;
      const location = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

      setDistance(minDistance);
      setIsWithinRange(valid);

      return { 
        valid, 
        distance: minDistance, 
        location,
        officeName: nearestOffice?.name 
      };
    } catch (error: any) {
      setLocationError(error.message);
      throw error;
    }
  };

  const handleCheckIn = async () => {
    if (todayAttendance?.checkInTime) {
      toast({
        title: "Already Checked In",
        description: "You have already checked in today",
        variant: "destructive",
      });
      return;
    }

    // Check location permission first
    if (locationPermission === 'denied') {
      toast({
        title: "Location Permission Denied",
        description: "Location access is required for check-in. Please enable location permission in your browser settings and try again.",
        variant: "destructive",
      });
      return;
    }

    // Re-check permission if not already checked
    if (locationPermission === null) {
      await checkLocationPermission();
      // Wait a bit for permission state to update
      await new Promise(resolve => setTimeout(resolve, 500));
      if (locationPermission === 'denied') {
        toast({
          title: "Location Permission Denied",
          description: "Location access is required for check-in. Please enable location permission in your browser settings and try again.",
          variant: "destructive",
        });
        return;
      }
    }

    try {
      setCheckingIn(true);
      setLocationError(null);

      // Validate location
      const { valid, distance, location } = await validateLocation();

      if (!valid) {
        toast({
          title: "Location Out of Range",
          description: `You are ${Math.round(distance)} meters away from the nearest office. Please be within 80 meters of either office location.`,
          variant: "destructive",
        });
        setCheckingIn(false);
        return;
      }

      // Check in with location
      const result = await apiService.checkIn(location);
      if (result.success) {
        toast({
          title: "Checked In",
          description: `Successfully checked in at ${format(new Date(), "hh:mm a")}`,
        });
        await loadTodayAttendance();
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to check in",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      // Handle specific geolocation error codes
      if (error.code === 1 || error.message?.includes("permission denied") || error.message?.includes("PERMISSION_DENIED")) {
        setLocationPermission('denied');
        toast({
          title: "Location Permission Denied",
          description: "Location access is required for check-in. Please enable location permission in your browser settings and try again.",
          variant: "destructive",
        });
      } else if (error.code === 2 || error.message?.includes("position unavailable") || error.message?.includes("POSITION_UNAVAILABLE")) {
        toast({
          title: "Location Unavailable",
          description: "Unable to determine your location. Please ensure your device's location services are enabled and try again.",
          variant: "destructive",
        });
      } else if (error.code === 3 || error.message?.includes("timeout") || error.message?.includes("TIMEOUT") || error.message?.includes("expired")) {
        toast({
          title: "Location Timeout",
          description: "Location request timed out. This may happen if GPS signal is weak. Please try again or move to an area with better GPS reception.",
          variant: "destructive",
        });
      } else if (error.message?.includes("Geolocation") || error.message?.includes("not supported")) {
        toast({
          title: "Location Error",
          description: "Location services are not available. Please enable location services and try again.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: error.message || "Failed to check in",
          variant: "destructive",
        });
      }
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCheckOut = async () => {
    if (!todayAttendance?.checkInTime) {
      toast({
        title: "Not Checked In",
        description: "Please check in first",
        variant: "destructive",
      });
      return;
    }

    if (todayAttendance?.checkOutTime) {
      toast({
        title: "Already Checked Out",
        description: "You have already checked out today",
        variant: "destructive",
      });
      return;
    }

    // Check location permission first
    if (locationPermission === 'denied') {
      toast({
        title: "Location Permission Denied",
        description: "Location access is required for check-out. Please enable location permission in your browser settings and try again.",
        variant: "destructive",
      });
      return;
    }

    // Re-check permission if not already checked
    if (locationPermission === null) {
      await checkLocationPermission();
      // Wait a bit for permission state to update
      await new Promise(resolve => setTimeout(resolve, 500));
      if (locationPermission === 'denied') {
        toast({
          title: "Location Permission Denied",
          description: "Location access is required for check-out. Please enable location permission in your browser settings and try again.",
          variant: "destructive",
        });
        return;
      }
    }

    try {
      setCheckingOut(true);
      setLocationError(null);

      // Validate location
      const { valid, distance, location } = await validateLocation();

      if (!valid) {
        toast({
          title: "Location Out of Range",
          description: `You are ${Math.round(distance)} meters away from the nearest office. Please be within 80 meters of either office location.`,
          variant: "destructive",
        });
        setCheckingOut(false);
        return;
      }

      // Check out with location
      const result = await apiService.checkOut(0, location);
      if (result.success) {
        toast({
          title: "Checked Out",
          description: `Successfully checked out at ${format(new Date(), "hh:mm a")}`,
        });
        await loadTodayAttendance();
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to check out",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      // Handle specific geolocation error codes
      if (error.code === 1 || error.message?.includes("permission denied") || error.message?.includes("PERMISSION_DENIED")) {
        setLocationPermission('denied');
        toast({
          title: "Location Permission Denied",
          description: "Location access is required for check-out. Please enable location permission in your browser settings and try again.",
          variant: "destructive",
        });
      } else if (error.code === 2 || error.message?.includes("position unavailable") || error.message?.includes("POSITION_UNAVAILABLE")) {
        toast({
          title: "Location Unavailable",
          description: "Unable to determine your location. Please ensure your device's location services are enabled and try again.",
          variant: "destructive",
        });
      } else if (error.code === 3 || error.message?.includes("timeout") || error.message?.includes("TIMEOUT") || error.message?.includes("expired")) {
        const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        toast({
          title: "Location Timeout",
          description: isMobileDevice 
            ? "Location request timed out. This may happen if GPS signal is weak. Please try again or move to an area with better GPS reception."
            : "Location request timed out. On desktop, location uses network-based services which may be slower. Please ensure your browser has location permission and try again. You may need to allow location access in your browser settings.",
          variant: "destructive",
        });
      } else if (error.message?.includes("Geolocation") || error.message?.includes("not supported")) {
        toast({
          title: "Location Error",
          description: "Location services are not available. Please enable location services and try again.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: error.message || "Failed to check out",
          variant: "destructive",
        });
      }
    } finally {
      setCheckingOut(false);
    }
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Attendance
        </CardTitle>
        <CardDescription>Check in/out for today</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Today's Status */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Check In</span>
            {todayAttendance?.checkInTime ? (
              <Badge variant="default" className="flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {formatIndiaTimeOnly(todayAttendance.checkInTime)}
              </Badge>
            ) : (
              <Badge variant="outline">Not checked in</Badge>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Check Out</span>
            {todayAttendance?.checkOutTime ? (
              <Badge variant="default" className="flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {formatIndiaTimeOnly(todayAttendance.checkOutTime)}
              </Badge>
            ) : (
              <Badge variant="outline">Not checked out</Badge>
            )}
          </div>
          {todayAttendance?.workingHours && todayAttendance.workingHours > 0 && (
            <div className="flex items-center justify-between pt-2 border-t">
              <span className="text-sm font-medium">Working Hours</span>
              <span className="text-sm font-semibold">
                {todayAttendance.workingHours.toFixed(2)}h
              </span>
            </div>
          )}
        </div>

        {/* Location Required Info */}
        {locationPermission !== 'denied' && (
          <Alert>
            <MapPin className="w-4 h-4" />
            <AlertTitle>Location Required</AlertTitle>
            <AlertDescription>
              Location access is required for check-in/check-out. Please enable location permission when prompted.
            </AlertDescription>
          </Alert>
        )}

        {/* Location Permission Status */}
        {locationPermission === 'denied' && (
          <Alert variant="destructive">
            <AlertCircle className="w-4 h-4" />
            <AlertTitle>Location Permission Denied</AlertTitle>
            <AlertDescription>
              Location access is required for check-in/check-out. Please enable location permission in your browser settings.
            </AlertDescription>
          </Alert>
        )}

        {/* Location Status */}
        {locationPermission !== 'denied' && (
          <div className="space-y-2">
            {isWithinRange !== null && (
              <Alert variant={isWithinRange ? "default" : "destructive"}>
                <MapPin className="w-4 h-4" />
                <AlertTitle className="flex items-center justify-between">
                  <span>
                    {isWithinRange ? "Within Range" : "Out of Range"}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={async () => {
                      setRefreshingLocation(true);
                      try {
                        await validateLocation();
                        toast({
                          title: "Location Refreshed",
                          description: "Your location has been updated.",
                        });
                      } catch (error: any) {
                        toast({
                          title: "Location Error",
                          description: error.message || "Failed to refresh location",
                          variant: "destructive",
                        });
                      } finally {
                        setRefreshingLocation(false);
                      }
                    }}
                    disabled={refreshingLocation}
                  >
                    <RefreshCw className={`w-3 h-3 ${refreshingLocation ? 'animate-spin' : ''}`} />
                  </Button>
                </AlertTitle>
                <AlertDescription className="space-y-1">
                  {distance !== null && (
                    <>
                      <div>
                        You are {Math.round(distance)} meters from the nearest office.
                        {!isWithinRange && ` Must be within 80 meters of either office location.`}
                      </div>
                      {detectedLocation && (
                        <div className="text-xs mt-2 opacity-75">
                          Detected location: {detectedLocation.lat.toFixed(6)}, {detectedLocation.lon.toFixed(6)}
                        </div>
                      )}
                    </>
                  )}
                </AlertDescription>
              </Alert>
            )}
            {isWithinRange === null && locationPermission === 'granted' && (
              <Alert>
                <MapPin className="w-4 h-4" />
                <AlertTitle>Checking Location...</AlertTitle>
                <AlertDescription>
                  Please wait while we determine your location.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2">
          {!todayAttendance?.checkInTime ? (
            <Button
              onClick={handleCheckIn}
              disabled={checkingIn || locationPermission === 'denied'}
              className="flex-1"
              size="sm"
            >
              {checkingIn ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Checking In...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Check In
                </>
              )}
            </Button>
          ) : !todayAttendance?.checkOutTime ? (
            <Button
              onClick={handleCheckOut}
              disabled={checkingOut || locationPermission === 'denied'}
              variant="outline"
              className="flex-1"
              size="sm"
            >
              {checkingOut ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Checking Out...
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 mr-2" />
                  Check Out
                </>
              )}
            </Button>
          ) : (
            <div className="text-sm text-muted-foreground text-center w-full py-2">
              Already checked out for today
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

