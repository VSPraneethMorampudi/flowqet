import { useState, useEffect, useMemo } from "react";
import { useApp } from "@/context/AppContext";
import { apiService } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Clock, CheckCircle2, XCircle, AlertCircle, Calendar as CalendarIcon2, MapPin, Edit2 } from "lucide-react";
import { format, parseISO, isToday, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth } from "date-fns";
import { formatIndiaTimeOnly, toIndiaDate, toIndiaDateTimeLocal, fromIndiaDateTimeLocal } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import type { Attendance, AttendanceStatus } from "@/types";

export default function Attendance() {
  const { currentUserId, users, permissions, getCurrentUser } = useApp();
  const currentUser = getCurrentUser();
  
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [breakDuration, setBreakDuration] = useState<number>(0);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState<Attendance | null>(null);
  
  // Get today's attendance
  const todayAttendance = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    return attendance.find(a => a.date === today && a.userId === (selectedUserId || currentUserId));
  }, [attendance, selectedUserId, currentUserId]);

  // Load attendance data
  useEffect(() => {
    loadAttendance();
    loadStats();
  }, [selectedDate, selectedUserId]);

  const loadAttendance = async () => {
    try {
      setLoading(true);
      const startDate = format(startOfMonth(selectedDate), 'yyyy-MM-dd');
      const endDate = format(endOfMonth(selectedDate), 'yyyy-MM-dd');
      
      const params: any = {
        startDate,
        endDate,
      };
      
      if (selectedUserId && (permissions.canViewAllTickets || currentUser?.role === 'Admin' || currentUser?.role === 'Manager')) {
        params.userId = selectedUserId;
      }
      
      const data = await apiService.getAttendance(params);
      setAttendance(data);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to load attendance",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const startDate = format(startOfMonth(selectedDate), 'yyyy-MM-dd');
      const endDate = format(endOfMonth(selectedDate), 'yyyy-MM-dd');
      
      const params: any = {
        startDate,
        endDate,
      };
      
      if (selectedUserId && (permissions.canViewAllTickets || currentUser?.role === 'Admin' || currentUser?.role === 'Manager')) {
        params.userId = selectedUserId;
      }
      
      const data = await apiService.getAttendanceStats(params);
      setStats(data);
    } catch (error: any) {
      console.error("Failed to load stats:", error);
    }
  };

  const handleCheckIn = async () => {
    // Check location permission - Location is mandatory
    if (!navigator.geolocation) {
      toast({
        title: "Location Not Supported",
        description: "Geolocation is not supported by your browser. Please use a browser that supports location services.",
        variant: "destructive",
      });
      return;
    }

    try {
      // Get current location
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
      });

      const { latitude, longitude } = position.coords;
      const location = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

      // Office locations
      const OFFICE_LOCATIONS = [
        { name: "CHiPS CBD Naya Raipur", latitude: 21.171085, longitude: 81.771662, radius: 80 },
        { name: "CHiPS Civil Lines", latitude: 21.24002342378984, longitude: 81.64831339933444, radius: 80 },
      ];

      // Calculate distance using Haversine formula
      const R = 6371e3; // Earth's radius in meters
      let minDistance = Infinity;
      
      for (const office of OFFICE_LOCATIONS) {
        const φ1 = (latitude * Math.PI) / 180;
        const φ2 = (office.latitude * Math.PI) / 180;
        const Δφ = ((office.latitude - latitude) * Math.PI) / 180;
        const Δλ = ((office.longitude - longitude) * Math.PI) / 180;
        
        const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
                  Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;
        
        if (distance < minDistance) {
          minDistance = distance;
        }
      }

      // Check if within range
      if (minDistance > 80) {
        toast({
          title: "Location Out of Range",
          description: `You are ${Math.round(minDistance)} meters away from the nearest office. Please be within 80 meters of either office location.`,
          variant: "destructive",
        });
        return;
      }

      // Check in with location
      const result = await apiService.checkIn(location);
      if (result.success) {
        toast({
          title: "Checked In",
          description: "You have successfully checked in",
        });
        loadAttendance();
        loadStats();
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
    }
  };

  const handleCheckOut = async () => {
    // Check location permission - Location is mandatory
    if (!navigator.geolocation) {
      toast({
        title: "Location Not Supported",
        description: "Geolocation is not supported by your browser. Please use a browser that supports location services.",
        variant: "destructive",
      });
      return;
    }

    try {
      // Get current location with optimized settings for desktop/mobile
      // Desktop browsers often need longer timeout and can use less accurate location
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        const options: PositionOptions = {
          // Desktop: use less accurate but faster location, Mobile: use high accuracy
          enableHighAccuracy: isMobile,
          // Longer timeout for desktop (60s) since it relies on network-based location
          timeout: isMobile ? 30000 : 60000,
          // Accept cached location up to 5 minutes for desktop, 1 minute for mobile
          maximumAge: isMobile ? 60000 : 300000,
        };
        
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          options
        );
      });

      const { latitude, longitude } = position.coords;
      const location = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

      // Office locations
      const OFFICE_LOCATIONS = [
        { name: "CHiPS CBD Naya Raipur", latitude: 21.171085, longitude: 81.771662, radius: 80 },
        { name: "CHiPS Civil Lines", latitude: 21.24002342378984, longitude: 81.64831339933444, radius: 80 },
      ];

      // Calculate distance using Haversine formula
      const R = 6371e3; // Earth's radius in meters
      let minDistance = Infinity;
      
      for (const office of OFFICE_LOCATIONS) {
        const φ1 = (latitude * Math.PI) / 180;
        const φ2 = (office.latitude * Math.PI) / 180;
        const Δφ = ((office.latitude - latitude) * Math.PI) / 180;
        const Δλ = ((office.longitude - longitude) * Math.PI) / 180;
        
        const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
                  Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;
        
        if (distance < minDistance) {
          minDistance = distance;
        }
      }

      // Check if within range
      if (minDistance > 80) {
        toast({
          title: "Location Out of Range",
          description: `You are ${Math.round(minDistance)} meters away from the nearest office. Please be within 80 meters of either office location.`,
          variant: "destructive",
        });
        return;
      }

      // Check out with location
      const result = await apiService.checkOut(breakDuration, location);
      if (result.success) {
        toast({
          title: "Checked Out",
          description: "You have successfully checked out",
        });
        setBreakDuration(0);
        loadAttendance();
        loadStats();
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
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        toast({
          title: "Location Timeout",
          description: isMobile 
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
    }
  };

  const handleEdit = (attendance: Attendance) => {
    // Only allow users to edit their own attendance, or admins/managers can edit any
    if (attendance.userId !== currentUserId && 
        currentUser?.role !== 'Admin' && 
        currentUser?.role !== 'Manager') {
      toast({
        title: "Permission Denied",
        description: "You can only edit your own attendance records.",
        variant: "destructive",
      });
      return;
    }
    setEditingAttendance(attendance);
    setEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!editingAttendance) return;
    
    try {
      const result = await apiService.updateAttendance(editingAttendance);
      if (result.success) {
        toast({
          title: "Updated",
          description: "Attendance record updated successfully",
        });
        setEditModalOpen(false);
        setEditingAttendance(null);
        loadAttendance();
        loadStats();
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to update attendance",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update attendance",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: AttendanceStatus) => {
    const variants: Record<AttendanceStatus, { variant: "default" | "secondary" | "destructive" | "outline"; icon: any }> = {
      "Present": { variant: "default", icon: CheckCircle2 },
      "Absent": { variant: "destructive", icon: XCircle },
      "Late": { variant: "secondary", icon: AlertCircle },
      "Half-day": { variant: "outline", icon: Clock },
      "On Leave": { variant: "secondary", icon: CalendarIcon2 },
    };
    
    const config = variants[status] || variants.Present;
    const Icon = config.icon;
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="w-3 h-3" />
        {status}
      </Badge>
    );
  };

  const getAttendanceForDate = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return attendance.find(a => a.date === dateStr && a.userId === (selectedUserId || currentUserId));
  };

  const calendarDays = useMemo(() => {
    const start = startOfMonth(selectedDate);
    const end = endOfMonth(selectedDate);
    return eachDayOfInterval({ start, end });
  }, [selectedDate]);

  if (!currentUser) {
    return (
      <div className="p-6">
        <p>Please log in to view attendance.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-semibold text-foreground">Attendance</h2>
          <p className="text-sm md:text-base text-muted-foreground">Track your daily attendance and working hours</p>
        </div>
        <div className="flex items-center gap-2">
          {(permissions.canViewAllTickets || currentUser.role === 'Admin' || currentUser.role === 'Manager') && (
            <Select
              value={selectedUserId || currentUserId || ''}
              onValueChange={(value) => setSelectedUserId(value === currentUserId ? null : value)}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select user" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={currentUserId || ''}>
                  {currentUser.name} (Me)
                </SelectItem>
                {users
                  .filter(u => u.id !== currentUserId && u.status === 'active')
                  .map(user => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-[200px] justify-start text-left font-normal">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {format(selectedDate, "MMMM yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(date) => date && setSelectedDate(date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Check In/Out Card */}
      {!selectedUserId || selectedUserId === currentUserId ? (
        <Card>
          <CardHeader>
            <CardTitle>Today's Attendance</CardTitle>
            <CardDescription>Check in and check out for today</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Check In</Label>
                    <div className="space-y-1">
                      <div className="text-sm font-medium">
                        {todayAttendance?.checkInTime
                          ? formatIndiaTimeOnly(todayAttendance.checkInTime)
                          : 'Not checked in'}
                      </div>
                      {todayAttendance?.checkInTime && (
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          {todayAttendance.checkInOfficeName && (
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              <span>{todayAttendance.checkInOfficeName}</span>
                            </div>
                          )}
                          {todayAttendance.checkInDistance !== undefined && (
                            <div>Distance: {Math.round(todayAttendance.checkInDistance)}m from office</div>
                          )}
                          {todayAttendance.checkInLocation && (
                            <div className="text-xs opacity-70">
                              {todayAttendance.checkInLocation}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Check Out</Label>
                    <div className="space-y-1">
                      <div className="text-sm font-medium">
                        {todayAttendance?.checkOutTime
                          ? formatIndiaTimeOnly(todayAttendance.checkOutTime)
                          : 'Not checked out'}
                      </div>
                      {todayAttendance?.checkOutTime && (
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          {todayAttendance.checkOutOfficeName && (
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              <span>{todayAttendance.checkOutOfficeName}</span>
                            </div>
                          )}
                          {todayAttendance.checkOutDistance !== undefined && (
                            <div>Distance: {Math.round(todayAttendance.checkOutDistance)}m from office</div>
                          )}
                          {todayAttendance.checkOutLocation && (
                            <div className="text-xs opacity-70">
                              {todayAttendance.checkOutLocation}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                {todayAttendance?.workingHours && todayAttendance.workingHours > 0 && (
                  <div>
                    <Label>Working Hours</Label>
                    <div className="mt-2 text-lg font-semibold">
                      {todayAttendance.workingHours.toFixed(2)} hours
                    </div>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2">
                {!todayAttendance?.checkInTime ? (
                  <Button onClick={handleCheckIn} className="w-full sm:w-auto">
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Check In
                  </Button>
                ) : !todayAttendance?.checkOutTime ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(todayAttendance)}
                      className="w-full sm:w-auto"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Check-In Time
                    </Button>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="outline" className="w-full sm:w-auto">
                          <XCircle className="w-4 h-4 mr-2" />
                          Check Out
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Check Out</DialogTitle>
                          <DialogDescription>Enter your break duration (in minutes)</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="breakDuration">Break Duration (minutes)</Label>
                            <Input
                              id="breakDuration"
                              type="number"
                              min="0"
                              value={breakDuration}
                              onChange={(e) => setBreakDuration(parseInt(e.target.value) || 0)}
                              className="mt-2"
                            />
                          </div>
                          <Button onClick={handleCheckOut} className="w-full">
                            Confirm Check Out
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(todayAttendance)}
                      className="w-full sm:w-auto"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Times
                    </Button>
                    <div className="text-sm text-muted-foreground text-center">
                      Already checked out for today
                    </div>
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Statistics */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Present Days</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.presentDays || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Absent Days</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.absentDays || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Average Hours</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgWorkingHours?.toFixed(1) || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Hours</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalWorkingHours?.toFixed(1) || 0}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Calendar View */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Calendar</CardTitle>
          <CardDescription>View attendance for {format(selectedDate, "MMMM yyyy")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-7 gap-1">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} className="p-2 text-center text-sm font-semibold text-muted-foreground">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((date) => {
                const record = getAttendanceForDate(date);
                const isCurrentDate = isToday(date);
                const isSelectedMonth = isSameMonth(date, selectedDate);
                
                return (
                  <div
                    key={date.toISOString()}
                    className={cn(
                      "min-h-[60px] p-2 border rounded-lg cursor-pointer hover:bg-accent transition-colors",
                      !isSelectedMonth && "opacity-40",
                      isCurrentDate && "ring-2 ring-primary"
                    )}
                    onClick={() => record && handleEdit(record)}
                  >
                    <div className="text-sm font-medium mb-1">{format(date, "d")}</div>
                    {record && (
                      <div className="space-y-1">
                        {getStatusBadge(record.status)}
                            {record.checkInTime && (
                          <div className="text-xs text-muted-foreground space-y-0.5">
                            <div>{formatIndiaTimeOnly(record.checkInTime)}</div>
                            {record.checkInOfficeName && (
                              <div className="flex items-center gap-1 opacity-70">
                                <MapPin className="w-2 h-2" />
                                <span className="truncate">{record.checkInOfficeName}</span>
                                {record.checkInDistance !== undefined && (
                                  <span>({Math.round(record.checkInDistance)}m)</span>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        {record.workingHours && record.workingHours > 0 && (
                          <div className="text-xs font-medium">
                            {record.workingHours.toFixed(1)}h
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Attendance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance History</CardTitle>
          <CardDescription>Detailed attendance records for {format(selectedDate, "MMMM yyyy")}</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : attendance.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No attendance records found</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Working Hours</TableHead>
                  <TableHead>Break</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendance.map((record) => {
                  const user = users.find(u => u.id === record.userId);
                  return (
                    <TableRow key={record.id}>
                      <TableCell>
                        {format(parseISO(record.date), "MMM dd, yyyy")}
                        {isToday(parseISO(record.date)) && (
                          <Badge variant="outline" className="ml-2">Today</Badge>
                        )}
                      </TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {record.checkInTime ? (
                            <>
                              <div className="font-medium">
                                {formatIndiaTimeOnly(record.checkInTime)}
                              </div>
                              {record.checkInOfficeName && (
                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  <span>{record.checkInOfficeName}</span>
                                  {record.checkInDistance !== undefined && (
                                    <span>({Math.round(record.checkInDistance)}m)</span>
                                  )}
                                </div>
                              )}
                            </>
                          ) : (
                            "-"
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {record.checkOutTime ? (
                            <>
                              <div className="font-medium">
                                {formatIndiaTimeOnly(record.checkOutTime)}
                              </div>
                              {record.checkOutOfficeName && (
                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  <span>{record.checkOutOfficeName}</span>
                                  {record.checkOutDistance !== undefined && (
                                    <span>({Math.round(record.checkOutDistance)}m)</span>
                                  )}
                                </div>
                              )}
                            </>
                          ) : (
                            "-"
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {record.workingHours && record.workingHours > 0
                          ? `${record.workingHours.toFixed(2)}h`
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {record.breakDuration && record.breakDuration > 0
                          ? `${record.breakDuration}m`
                          : "-"}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(record)}
                          disabled={record.userId !== currentUserId && 
                                   currentUser?.role !== 'Admin' && 
                                   currentUser?.role !== 'Manager'}
                        >
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Modal */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Attendance</DialogTitle>
            <DialogDescription>Update attendance record details</DialogDescription>
          </DialogHeader>
          {editingAttendance && (
            <div className="space-y-4">
              <div>
                <Label>Status</Label>
                <Select
                  value={editingAttendance.status}
                  onValueChange={(value) =>
                    setEditingAttendance({ ...editingAttendance, status: value as AttendanceStatus })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Present">Present</SelectItem>
                    <SelectItem value="Absent">Absent</SelectItem>
                    <SelectItem value="Late">Late</SelectItem>
                    <SelectItem value="Half-day">Half-day</SelectItem>
                    <SelectItem value="On Leave">On Leave</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Check In Time (IST)</Label>
                  <Input
                    type="datetime-local"
                    value={editingAttendance.checkInTime ? toIndiaDateTimeLocal(editingAttendance.checkInTime) : ''}
                    onChange={(e) =>
                      setEditingAttendance({
                        ...editingAttendance,
                        checkInTime: e.target.value ? fromIndiaDateTimeLocal(e.target.value) : undefined,
                      })
                    }
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label>Check Out Time (IST)</Label>
                  <Input
                    type="datetime-local"
                    value={editingAttendance.checkOutTime ? toIndiaDateTimeLocal(editingAttendance.checkOutTime) : ''}
                    onChange={(e) =>
                      setEditingAttendance({
                        ...editingAttendance,
                        checkOutTime: e.target.value ? fromIndiaDateTimeLocal(e.target.value) : undefined,
                      })
                    }
                    className="mt-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Working Hours</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={editingAttendance.workingHours || 0}
                    onChange={(e) =>
                      setEditingAttendance({
                        ...editingAttendance,
                        workingHours: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label>Break Duration (minutes)</Label>
                  <Input
                    type="number"
                    value={editingAttendance.breakDuration || 0}
                    onChange={(e) =>
                      setEditingAttendance({
                        ...editingAttendance,
                        breakDuration: parseInt(e.target.value) || 0,
                      })
                    }
                    className="mt-2"
                  />
                </div>
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea
                  value={editingAttendance.notes || ''}
                  onChange={(e) =>
                    setEditingAttendance({
                      ...editingAttendance,
                      notes: e.target.value,
                    })
                  }
                  className="mt-2"
                  rows={3}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditModalOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveEdit}>Save Changes</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

