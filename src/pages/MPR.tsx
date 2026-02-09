import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar, Download, Printer, Edit2, Plus, Hash, FileText } from "lucide-react";
import { Ticket } from "@/types";
import { exportMPRAsDoc, exportMPRAsPDF, MPRData } from "@/lib/mprExport";

interface MPRRow {
  srNo: number;
  date: Date;
  taskDetails: string;
  status: string;
  remark: string;
  ticketId?: string; // Optional ticket ID for editing points
}

interface DailyNote {
  date: string; // ISO date string (YYYY-MM-DD)
  note: string;
}

interface TaskPoints {
  ticketId: string;
  points: number;
}

interface CustomTaskDetails {
  date: string; // ISO date string (YYYY-MM-DD)
  taskDetails: string;
}

interface CustomStatus {
  date: string; // ISO date string (YYYY-MM-DD)
  status: string;
}

export default function MPR() {
  const { tickets, getCurrentUser, getProjectById, workflowSettings, getTeamByUserId, getUserById } = useApp();
  const currentUser = getCurrentUser();
  const [searchParams] = useSearchParams();
  const monthFromUrl = searchParams.get("month");
  const [editingNoteDate, setEditingNoteDate] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [notesDialogOpen, setNotesDialogOpen] = useState(false);
  const [editingPointsTicketId, setEditingPointsTicketId] = useState<string | null>(null);
  const [pointsValue, setPointsValue] = useState("");
  const [pointsDialogOpen, setPointsDialogOpen] = useState(false);
  const [editingTaskDetailsDate, setEditingTaskDetailsDate] = useState<string | null>(null);
  const [taskDetailsText, setTaskDetailsText] = useState("");
  const [taskDetailsDialogOpen, setTaskDetailsDialogOpen] = useState(false);
  const [editingStatusDate, setEditingStatusDate] = useState<string | null>(null);
  const [statusValue, setStatusValue] = useState("");
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  
  const [selectedMonth, setSelectedMonth] = useState(() => {
    if (monthFromUrl) return monthFromUrl;
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  useEffect(() => {
    if (monthFromUrl) {
      setSelectedMonth(monthFromUrl);
    }
  }, [monthFromUrl]);

  // Load and save notes from localStorage
  const getNotesForUser = (): DailyNote[] => {
    if (!currentUser) return [];
    const key = `mpr_notes_${currentUser.id}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        return JSON.parse(stored) as DailyNote[];
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  const saveNotesForUser = (notes: DailyNote[]) => {
    if (!currentUser) return;
    const key = `mpr_notes_${currentUser.id}`;
    localStorage.setItem(key, JSON.stringify(notes));
  };

  const [userNotes, setUserNotes] = useState<DailyNote[]>(getNotesForUser());

  useEffect(() => {
    setUserNotes(getNotesForUser());
  }, [currentUser, selectedMonth]);

  // Load and save points from localStorage
  const getPointsForUser = (): TaskPoints[] => {
    if (!currentUser) return [];
    const key = `mpr_points_${currentUser.id}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        return JSON.parse(stored) as TaskPoints[];
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  const savePointsForUser = (points: TaskPoints[]) => {
    if (!currentUser) return;
    const key = `mpr_points_${currentUser.id}`;
    localStorage.setItem(key, JSON.stringify(points));
  };

  const [taskPoints, setTaskPoints] = useState<TaskPoints[]>(getPointsForUser());

  useEffect(() => {
    setTaskPoints(getPointsForUser());
  }, [currentUser, selectedMonth]);

  // Load and save custom task details from localStorage
  const getCustomTaskDetailsForUser = (): CustomTaskDetails[] => {
    if (!currentUser) return [];
    const key = `mpr_task_details_${currentUser.id}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        return JSON.parse(stored) as CustomTaskDetails[];
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  const saveCustomTaskDetailsForUser = (taskDetails: CustomTaskDetails[]) => {
    if (!currentUser) return;
    const key = `mpr_task_details_${currentUser.id}`;
    localStorage.setItem(key, JSON.stringify(taskDetails));
  };

  const [customTaskDetails, setCustomTaskDetails] = useState<CustomTaskDetails[]>(getCustomTaskDetailsForUser());

  useEffect(() => {
    setCustomTaskDetails(getCustomTaskDetailsForUser());
  }, [currentUser, selectedMonth]);

  // Load and save custom statuses from localStorage
  const getCustomStatusesForUser = (): CustomStatus[] => {
    if (!currentUser) return [];
    const key = `mpr_statuses_${currentUser.id}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        return JSON.parse(stored) as CustomStatus[];
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  const saveCustomStatusesForUser = (statuses: CustomStatus[]) => {
    if (!currentUser) return;
    const key = `mpr_statuses_${currentUser.id}`;
    localStorage.setItem(key, JSON.stringify(statuses));
  };

  const [customStatuses, setCustomStatuses] = useState<CustomStatus[]>(getCustomStatusesForUser());

  useEffect(() => {
    setCustomStatuses(getCustomStatusesForUser());
  }, [currentUser, selectedMonth]);

  const getCustomStatusForDate = (date: Date): string => {
    const dateKey = date.toISOString().split("T")[0];
    const status = customStatuses.find(s => s.date === dateKey);
    return status?.status || "";
  };

  const saveCustomStatusForDate = (date: Date, status: string) => {
    const dateKey = date.toISOString().split("T")[0];
    const updated = [...customStatuses];
    const existingIndex = updated.findIndex(s => s.date === dateKey);
    
    if (status.trim()) {
      if (existingIndex >= 0) {
        updated[existingIndex] = { date: dateKey, status: status.trim() };
      } else {
        updated.push({ date: dateKey, status: status.trim() });
      }
    } else {
      // Remove if empty
      if (existingIndex >= 0) {
        updated.splice(existingIndex, 1);
      }
    }
    
    setCustomStatuses(updated);
    saveCustomStatusesForUser(updated);
  };

  const handleEditStatus = (date: Date) => {
    const status = getCustomStatusForDate(date);
    setStatusValue(status);
    setEditingStatusDate(date.toISOString().split("T")[0]);
    setStatusDialogOpen(true);
  };

  const handleSaveStatus = () => {
    if (editingStatusDate) {
      const date = new Date(editingStatusDate);
      saveCustomStatusForDate(date, statusValue);
      setStatusDialogOpen(false);
      setEditingStatusDate(null);
      setStatusValue("");
    }
  };

  const getCustomTaskDetailsForDate = (date: Date): string => {
    const dateKey = date.toISOString().split("T")[0];
    const taskDetail = customTaskDetails.find(td => td.date === dateKey);
    return taskDetail?.taskDetails || "";
  };

  const saveCustomTaskDetailsForDate = (date: Date, taskDetails: string) => {
    const dateKey = date.toISOString().split("T")[0];
    const updated = [...customTaskDetails];
    const existingIndex = updated.findIndex(td => td.date === dateKey);
    
    if (taskDetails.trim()) {
      if (existingIndex >= 0) {
        updated[existingIndex] = { date: dateKey, taskDetails: taskDetails.trim() };
      } else {
        updated.push({ date: dateKey, taskDetails: taskDetails.trim() });
      }
    } else {
      // Remove if empty
      if (existingIndex >= 0) {
        updated.splice(existingIndex, 1);
      }
    }
    
    setCustomTaskDetails(updated);
    saveCustomTaskDetailsForUser(updated);
  };

  const handleEditTaskDetails = (date: Date) => {
    const taskDetails = getCustomTaskDetailsForDate(date);
    setTaskDetailsText(taskDetails);
    setEditingTaskDetailsDate(date.toISOString().split("T")[0]);
    setTaskDetailsDialogOpen(true);
  };

  const handleSaveTaskDetails = () => {
    if (editingTaskDetailsDate) {
      const date = new Date(editingTaskDetailsDate);
      saveCustomTaskDetailsForDate(date, taskDetailsText);
      setTaskDetailsDialogOpen(false);
      setEditingTaskDetailsDate(null);
      setTaskDetailsText("");
    }
  };

  const getPointsForTicket = (ticketId: string): number | undefined => {
    const pointEntry = taskPoints.find(p => p.ticketId === ticketId);
    return pointEntry?.points;
  };

  const savePointsForTicket = (ticketId: string, points: number) => {
    const updatedPoints = [...taskPoints];
    const existingIndex = updatedPoints.findIndex(p => p.ticketId === ticketId);
    
    if (points > 0) {
      if (existingIndex >= 0) {
        updatedPoints[existingIndex] = { ticketId, points };
      } else {
        updatedPoints.push({ ticketId, points });
      }
    } else {
      // Remove points if 0
      if (existingIndex >= 0) {
        updatedPoints.splice(existingIndex, 1);
      }
    }
    
    setTaskPoints(updatedPoints);
    savePointsForUser(updatedPoints);
  };

  const handleEditPoints = (ticket: Ticket) => {
    const currentPoints = getPointsForTicket(ticket.id) || ticket.estimate || 0;
    setPointsValue(currentPoints.toString());
    setEditingPointsTicketId(ticket.id);
    setPointsDialogOpen(true);
  };

  const handleSavePoints = () => {
    if (editingPointsTicketId) {
      const points = parseInt(pointsValue) || 0;
      savePointsForTicket(editingPointsTicketId, points);
      setPointsDialogOpen(false);
      setEditingPointsTicketId(null);
      setPointsValue("");
    }
  };

  const getNoteForDate = (date: Date): string => {
    const dateKey = date.toISOString().split("T")[0];
    const note = userNotes.find(n => n.date === dateKey);
    return note?.note || "";
  };

  const saveNoteForDate = (date: Date, note: string) => {
    const dateKey = date.toISOString().split("T")[0];
    const updatedNotes = [...userNotes];
    const existingIndex = updatedNotes.findIndex(n => n.date === dateKey);
    
    if (note.trim()) {
      if (existingIndex >= 0) {
        updatedNotes[existingIndex] = { date: dateKey, note: note.trim() };
      } else {
        updatedNotes.push({ date: dateKey, note: note.trim() });
      }
    } else {
      // Remove note if empty
      if (existingIndex >= 0) {
        updatedNotes.splice(existingIndex, 1);
      }
    }
    
    setUserNotes(updatedNotes);
    saveNotesForUser(updatedNotes);
  };

  const handleEditNote = (date: Date) => {
    const note = getNoteForDate(date);
    setNoteText(note);
    setEditingNoteDate(date.toISOString().split("T")[0]);
    setNotesDialogOpen(true);
  };

  const handleSaveNote = () => {
    if (editingNoteDate) {
      const date = new Date(editingNoteDate);
      saveNoteForDate(date, noteText);
      setNotesDialogOpen(false);
      setEditingNoteDate(null);
      setNoteText("");
    }
  };

  // Get ALL user's tickets (regardless of status or date)
  const allUserTickets = useMemo(() => {
    if (!currentUser) return [];
    return tickets.filter((ticket) => ticket.assigneeId === currentUser.id);
  }, [tickets, currentUser]);

  // Get user's tickets that have activity in the selected month
  const userTickets = useMemo(() => {
    if (!currentUser) return [];
    
    const [year, month] = selectedMonth.split("-").map(Number);
    const startDate = new Date(year, month - 1, 1);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    return allUserTickets.filter((ticket) => {
      // Include ticket if it overlaps with the selected month
      // (created before or during month, and updated during or after month start)
      const createdDate = new Date(ticket.createdAt);
      createdDate.setHours(0, 0, 0, 0);
      const updatedDate = new Date(ticket.updatedAt);
      updatedDate.setHours(0, 0, 0, 0);
      
      // Ticket overlaps if:
      // - Created before/during month and updated during/after month start, OR
      // - Created during month, OR
      // - Updated during month
      return (createdDate <= endDate && updatedDate >= startDate);
    });
  }, [allUserTickets, selectedMonth]);

  // Generate MPR rows grouped by date
  const mprRows = useMemo(() => {
    if (!currentUser) return [];

    const [year, month] = selectedMonth.split("-").map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const rows: MPRRow[] = [];
    let srNo = 1;

    // Define public holidays (format: YYYY-MM-DD) - needed for ticket assignment
    const holidays: Record<string, string> = {
      "2025-12-18": "Gurughasi Das Jayanti",
      "2025-12-25": "Christmas Day",
    };

    // Helper function to check if a date is a weekend or holiday
    const isNonWorkingDay = (date: Date): boolean => {
      const dayOfWeek = date.getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) return true; // Weekend
      
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const day = date.getDate();
      const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return !!holidays[dateKey]; // Holiday
    };

    // Group tickets by date - show ticket on all working days from creation to completion/update
    const startDate = new Date(year, month - 1, 1);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(year, month, 0, 23, 59, 59);
    
    const ticketsByDate = new Map<string, Ticket[]>();
    userTickets.forEach((ticket) => {
      const createdDate = new Date(ticket.createdAt);
      createdDate.setHours(0, 0, 0, 0);
      const updatedDate = new Date(ticket.updatedAt);
      updatedDate.setHours(0, 0, 0, 0);
      
      // Determine the date range for this ticket within the month
      // Start from creation date or month start (whichever is later)
      // End at update date or month end (whichever is earlier)
      const ticketStart = createdDate < startDate ? startDate : createdDate;
      const ticketEnd = updatedDate > endDate ? endDate : updatedDate;
      
      // Only process if there's overlap with the month
      if (ticketStart <= endDate && ticketEnd >= startDate) {
        // Add ticket to all working days from start to end (skip weekends and holidays)
        const currentDate = new Date(ticketStart);
        
        while (currentDate <= ticketEnd && currentDate <= endDate) {
          if (currentDate >= startDate && !isNonWorkingDay(currentDate)) {
            const year = currentDate.getFullYear();
            const month = currentDate.getMonth() + 1;
            const day = currentDate.getDate();
            const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (!ticketsByDate.has(dateKey)) {
        ticketsByDate.set(dateKey, []);
      }
      ticketsByDate.get(dateKey)!.push(ticket);
          }
          currentDate.setDate(currentDate.getDate() + 1);
        }
      }
    });

    // Generate rows for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month - 1, day);
      const dayOfWeek = date.getDay();
      // Format date key as YYYY-MM-DD without timezone conversion
      const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayTickets = ticketsByDate.get(dateKey) || [];

      // Check if it's a public holiday
      const holidayName = holidays[dateKey];
      if (holidayName) {
        rows.push({
          srNo: srNo++,
          date,
          taskDetails: holidayName,
          status: "",
          remark: holidayName,
        });
        continue;
      }

      // Check if it's a weekend
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        const dayName = dayOfWeek === 0 ? "SUNDAY" : "SATURDAY";
        rows.push({
          srNo: srNo++,
          date,
          taskDetails: dayName,
          status: "",
          remark: dayName,
        });
        continue;
      }

      // Add tickets for this day - combine all tickets into one row
      if (dayTickets.length > 0) {
        // Combine all task details with points
        const taskDetailsList: string[] = [];
        const statuses: string[] = [];
        const remarks: string[] = [];
        let totalPoints = 0;
        const ticketIds: string[] = [];
        
        dayTickets.forEach((ticket) => {
          const points = getPointsForTicket(ticket.id) || ticket.estimate || 0;
          totalPoints += points;
          ticketIds.push(ticket.id);
          
          const taskDetail = points > 0 
            ? `${ticket.key}: ${ticket.title} (${points} pts)`
            : `${ticket.key}: ${ticket.title}`;
          taskDetailsList.push(taskDetail);
          
          const status = ticket.status === "Done" ? "Completed" : 
                        ticket.status === "In Progress" || ticket.status === "In Review" ? "In progress" : 
                        ticket.status;
          statuses.push(status);
          
          if (ticket.description) {
            remarks.push(ticket.description);
          }
        });
        
        // Get note for this date
        const dateNote = getNoteForDate(date);
        
        // Combine task details with total points
        let combinedTaskDetails = taskDetailsList.join("; ");
        if (totalPoints > 0 && dayTickets.length > 1) {
          combinedTaskDetails += ` [Total: ${totalPoints} pts]`;
        }
        
        // Combine statuses (show unique statuses)
        const uniqueStatuses = [...new Set(statuses)];
        const combinedStatus = uniqueStatuses.join(", ");
        
        // Combine remarks
        let combinedRemark = remarks.join(" | ");
        if (dateNote) {
          combinedRemark = combinedRemark 
            ? `${combinedRemark} | ${dateNote}`
            : dateNote;
        }
          
          rows.push({
            srNo: srNo++,
            date,
          taskDetails: combinedTaskDetails,
          status: combinedStatus,
          remark: combinedRemark,
          ticketId: ticketIds.length === 1 ? ticketIds[0] : undefined, // Only store if single ticket for editing
        });
      } else {
        // No tasks for this day - check for custom task details, status, or note
        const dateNote = getNoteForDate(date);
        const customTaskDetail = getCustomTaskDetailsForDate(date);
        const customStatus = getCustomStatusForDate(date);
        rows.push({
          srNo: srNo++,
          date,
          taskDetails: customTaskDetail || (dateNote ? "Note" : ""),
          status: customStatus,
          remark: dateNote,
        });
      }
    }

    return rows;
  }, [userTickets, selectedMonth, taskPoints, userNotes, customTaskDetails, customStatuses]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    if (!currentUser) return;
    
    const [year, month] = selectedMonth.split("-").map(Number);
    const monthName = new Date(year, month - 1).toLocaleString("default", { month: "long" });
    const team = currentUser ? getTeamByUserId(currentUser.id) : undefined;
    const manager = team?.leadId ? getUserById(team.leadId) : undefined;

    const mprData: MPRData = {
      companyName: "RAMTECH SOFTWARE SOLUTIONS PRIVATE LIMITED",
      projectName: "State Geo Portal - GIS (CHIPS)",
      monthName,
      year,
      employeeName: currentUser.name,
      employeeDesignation: currentUser.designation || "",
      managerName: manager?.name || "Manager Name",
      managerDesignation: manager?.designation || "Manager Designation",
      rows: mprRows,
    };

    await exportMPRAsPDF(mprData);
  };

  const handleDownloadDoc = async () => {
    if (!currentUser) return;
    
    const [year, month] = selectedMonth.split("-").map(Number);
    const monthName = new Date(year, month - 1).toLocaleString("default", { month: "long" });
    const team = currentUser ? getTeamByUserId(currentUser.id) : undefined;
    const manager = team?.leadId ? getUserById(team.leadId) : undefined;

    const mprData: MPRData = {
      companyName: "RAMTECH SOFTWARE SOLUTIONS PRIVATE LIMITED",
      projectName: "State Geo Portal - GIS (CHIPS)",
      monthName,
      year,
      employeeName: currentUser.name,
      employeeDesignation: currentUser.designation || "",
      managerName: manager?.name || "Manager Name",
      managerDesignation: manager?.designation || "Manager Designation",
      rows: mprRows,
    };

    await exportMPRAsDoc(mprData);
  };

  const [year, month] = selectedMonth.split("-").map(Number);
  const monthName = new Date(year, month - 1).toLocaleString("default", { month: "long" });
  const yearNum = year;

  if (!currentUser) {
    return (
      <div className="p-6">
        <p>Please log in to view your MPR.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 print:p-0">
      {/* Header - Hidden when printing */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl md:text-2xl font-semibold text-foreground">Monthly Progress Report</h2>
          <p className="text-sm md:text-base text-muted-foreground">Generate your monthly task report</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
          <Select value={selectedMonth} onValueChange={setSelectedMonth}>
            <SelectTrigger className="w-full sm:w-48 bg-background">
              <Calendar className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => {
                const date = new Date();
                date.setMonth(date.getMonth() - i);
                const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
                const label = date.toLocaleString("default", { month: "long", year: "numeric" });
                return (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Button onClick={handlePrint} variant="outline" className="flex-1 sm:flex-initial">
              <Printer className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">Print</span>
            </Button>
            <Button onClick={handleDownloadPDF} variant="outline" className="flex-1 sm:flex-initial">
              <Download className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">PDF</span>
            </Button>
            <Button onClick={handleDownloadDoc} variant="outline" className="flex-1 sm:flex-initial">
              <FileText className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">DOC</span>
            </Button>
          </div>
        </div>
      </div>

      {/* MPR Document */}
      <div className="bg-white print:bg-white">
        <div className="p-4 md:p-8 print:p-4">
          {/* Company Header */}
          <div className="text-center mb-4 md:mb-6 print:mb-3 border-b border-gray-300 pb-3 print:pb-2">
            <h2 className="text-lg md:text-xl font-bold mb-1 print:text-base print:mb-0.5">
              RAMTECH SOFTWARE SOLUTIONS PRIVATE LIMITED
            </h2>
            <p className="text-sm md:text-base print:text-xs text-muted-foreground">
              State Geo Portal - GIS (CHIPS)
            </p>
          </div>

          {/* Title */}
          <div className="text-center mb-4 md:mb-8 print:mb-2">
            <h1 className="text-base md:text-2xl font-bold mb-2 print:text-lg print:mb-1">
              Monthly Progress Report {monthName} - {yearNum}
            </h1>
          </div>

          {/* Table */}
          <div className="overflow-x-auto -mx-4 md:mx-0">
            <table className="w-full border-collapse border border-gray-800 text-xs md:text-sm print:text-xs min-w-[600px]">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-800 p-2 print:p-1 text-left font-semibold print:text-xs">SR. No.</th>
                  <th className="border border-gray-800 p-2 print:p-1 text-left font-semibold print:text-xs">Date</th>
                  <th className="border border-gray-800 p-2 print:p-1 text-left font-semibold print:text-xs">Task Details</th>
                  <th className="border border-gray-800 p-2 print:p-1 text-left font-semibold print:text-xs">Status</th>
                  <th className="border border-gray-800 p-2 print:p-1 text-left font-semibold print:text-xs">Remark</th>
                </tr>
              </thead>
              <tbody>
                {mprRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="border border-gray-800 p-4 text-center text-muted-foreground">
                      No tasks found for this month
                    </td>
                  </tr>
                ) : (
                  mprRows.map((row, index) => {
                    const isWeekend = row.taskDetails === "SATURDAY" || row.taskDetails === "SUNDAY";
                    const isHoliday = row.taskDetails === "Gurughasi Das Jayanti" || row.taskDetails === "Christmas Day";
                    const isNonEditable = isWeekend || isHoliday;
                    return (
                      <tr key={index} className={`hover:bg-gray-50 print:hover:bg-transparent print:leading-tight ${isWeekend || isHoliday ? "text-destructive" : ""}`}>
                      <td className="border border-gray-800 p-2 print:p-1 text-center">{row.srNo}</td>
                      <td className="border border-gray-800 p-2 print:p-1">
                        {row.date.toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </td>
                        <td className="border border-gray-800 p-2 print:p-1">
                          <div className="flex items-center gap-2">
                            <span className="print:text-xs">{row.taskDetails || "—"}</span>
                            {!isNonEditable && row.ticketId && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0 print:hidden"
                                onClick={() => {
                                  const ticket = userTickets.find(t => t.id === row.ticketId);
                                  if (ticket) handleEditPoints(ticket);
                                }}
                                title="Edit points"
                              >
                                <Hash className="w-3 h-3" />
                              </Button>
                            )}
                            {!isNonEditable && !row.ticketId && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0 print:hidden"
                                onClick={() => handleEditTaskDetails(row.date)}
                                title="Edit task details"
                              >
                                {row.taskDetails ? (
                                  <Edit2 className="w-3 h-3" />
                                ) : (
                                  <Plus className="w-3 h-3" />
                                )}
                              </Button>
                            )}
                          </div>
                        </td>
                        <td className="border border-gray-800 p-2 print:p-1">
                          <div className="flex items-center gap-2">
                            <span className="print:text-xs">{row.status || "—"}</span>
                            {!isNonEditable && !row.ticketId && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0 print:hidden"
                                onClick={() => handleEditStatus(row.date)}
                                title="Edit status"
                              >
                                {row.status ? (
                                  <Edit2 className="w-3 h-3" />
                                ) : (
                                  <Plus className="w-3 h-3" />
                                )}
                              </Button>
                            )}
                          </div>
                        </td>
                      <td className="border border-gray-800 p-2 print:p-1 print:text-xs">{row.remark}</td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="mt-4 md:mt-8 print:mt-2">
            <div className="mb-4 md:mb-6 print:mb-2 text-xs md:text-sm print:text-xs text-muted-foreground">
            <p>Generated on: {new Date().toLocaleDateString()}</p>
            </div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 sm:gap-0 mt-6 md:mt-12 print:mt-4">
              {/* Employee Signature */}
              <div className="flex flex-col w-full sm:w-auto">
                <p className="text-xs md:text-sm print:text-xs font-semibold mb-1 print:mb-0.5">
                  {currentUser.name}
                </p>
                <p className="text-xs md:text-sm print:text-xs text-muted-foreground mb-1 print:mb-0.5">
                  Designation: {currentUser.designation || "Not specified"}
                </p>
                <p className="text-xs md:text-sm print:text-xs text-muted-foreground mb-4 md:mb-8 print:mb-2">
                  M/s RAMTECH Software Solution Pvt. Ltd.
                </p>
                <div className="border-t border-gray-800 w-full sm:w-48 print:w-32 pt-1 print:pt-0.5">
                  <p className="text-xs print:text-[10px] text-muted-foreground">Signature</p>
                </div>
              </div>
              
              {/* Manager Signature */}
              <div className="flex flex-col text-left sm:text-right w-full sm:w-auto">
                {(() => {
                  const team = currentUser ? getTeamByUserId(currentUser.id) : undefined;
                  const manager = team?.leadId ? getUserById(team.leadId) : undefined;
                  return (
                    <>
                      <p className="text-xs md:text-sm print:text-xs font-semibold mb-1 print:mb-0.5">
                        {manager?.name || "Manager Name"}
                      </p>
                      <p className="text-xs md:text-sm print:text-xs text-muted-foreground mb-4 md:mb-8 print:mb-2">
                        {manager?.designation || "Manager (CGCOG-GIS)"}
                      </p>
                      <div className="border-t border-gray-800 w-full sm:w-48 print:w-32 pt-1 print:pt-0.5 sm:ml-auto">
                        <p className="text-xs print:text-[10px] text-muted-foreground">Signature</p>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Note Editing Dialog */}
      <Dialog open={notesDialogOpen} onOpenChange={(open) => {
        setNotesDialogOpen(open);
        if (!open) {
          setEditingNoteDate(null);
          setNoteText("");
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingNoteDate ? (
                <>
                  {getNoteForDate(new Date(editingNoteDate)) ? "Edit Note" : "Add Note"} for{" "}
                  {new Date(editingNoteDate).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </>
              ) : (
                "Add Note"
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Enter your note or comment for this day..."
              className="min-h-[120px]"
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setNotesDialogOpen(false);
                  setEditingNoteDate(null);
                  setNoteText("");
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveNote}>
                Save Note
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Points Editing Dialog */}
      <Dialog open={pointsDialogOpen} onOpenChange={(open) => {
        setPointsDialogOpen(open);
        if (!open) {
          setEditingPointsTicketId(null);
          setPointsValue("");
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingPointsTicketId ? (
                <>
                  Edit Points for{" "}
                  {userTickets.find(t => t.id === editingPointsTicketId)?.key || "Task"}
                </>
              ) : (
                "Edit Points"
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="points">Points</Label>
              <Input
                id="points"
                type="number"
                min="0"
                value={pointsValue}
                onChange={(e) => setPointsValue(e.target.value)}
                placeholder="Enter points (e.g., 5)"
              />
              <p className="text-xs text-muted-foreground">
                Enter the number of points for this task. This will be displayed in Task Details.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setPointsDialogOpen(false);
                  setEditingPointsTicketId(null);
                  setPointsValue("");
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleSavePoints}>
                Save Points
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Task Details Editing Dialog */}
      <Dialog open={taskDetailsDialogOpen} onOpenChange={(open) => {
        setTaskDetailsDialogOpen(open);
        if (!open) {
          setEditingTaskDetailsDate(null);
          setTaskDetailsText("");
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingTaskDetailsDate ? (
                <>
                  {getCustomTaskDetailsForDate(new Date(editingTaskDetailsDate)) ? "Edit Task Details" : "Add Task Details"} for{" "}
                  {new Date(editingTaskDetailsDate).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </>
              ) : (
                "Add Task Details"
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="taskDetails">Task Details</Label>
              <Textarea
                id="taskDetails"
                value={taskDetailsText}
                onChange={(e) => setTaskDetailsText(e.target.value)}
                placeholder="Enter task details for this day..."
                className="min-h-[100px]"
              />
              <p className="text-xs text-muted-foreground">
                Enter the task details that will be displayed in the Task Details column for this day.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setTaskDetailsDialogOpen(false);
                  setEditingTaskDetailsDate(null);
                  setTaskDetailsText("");
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveTaskDetails}>
                Save Task Details
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Status Editing Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={(open) => {
        setStatusDialogOpen(open);
        if (!open) {
          setEditingStatusDate(null);
          setStatusValue("");
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingStatusDate ? (
                <>
                  {getCustomStatusForDate(new Date(editingStatusDate)) ? "Edit Status" : "Add Status"} for{" "}
                  {new Date(editingStatusDate).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </>
              ) : (
                "Add Status"
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={statusValue || "no-status"}
                onValueChange={(v) => setStatusValue(v === "no-status" ? "" : v)}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent className="bg-popover">
                  <SelectItem value="no-status">— (No Status)</SelectItem>
                  {workflowSettings.statuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Select the status that will be displayed in the Status column for this day.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setStatusDialogOpen(false);
                  setEditingStatusDate(null);
                  setStatusValue("");
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveStatus}>
                Save Status
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Print Styles - Matching PDF Output */}
      <style>{`
        @media print {
          /* Hide sidebar, header, and layout elements */
          aside,
          nav[class*="sidebar"],
          [class*="Sidebar"],
          [class*="TopBar"],
          header,
          [class*="top-bar"],
          [class*="main-layout"] > aside,
          [class*="main-layout"] > div > header,
          .print\\:hidden {
            display: none !important;
          }
          
          /* Reset body and main container */
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            font-family: Arial, sans-serif !important;
          }
          
          /* Remove margins from main layout */
          main {
            margin: 0 !important;
            padding: 0 !important;
            max-width: 100% !important;
            background: white !important;
          }
          
          /* Remove left margin from content area */
          [class*="ml-64"],
          [class*="ml-16"] {
            margin-left: 0 !important;
          }
          
          .print\\:p-0 {
            padding: 0 !important;
          }
          .print\\:bg-white {
            background: white !important;
  }
          .print\\:p-4 {
            padding: 1rem !important;
          }
          .print\\:p-8 {
            padding: 2rem !important;
          }
          
          @page {
            margin: 1cm !important;
            size: A4;
          }
          
          * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          
          .bg-white,
          div[class*="bg-white"] {
            background: white !important;
            page-break-inside: avoid !important;
          }
          
          /* Company Header */
          .text-center {
            text-align: center !important;
          }
          
          h2 {
            font-size: 18px !important;
            font-weight: bold !important;
            margin-bottom: 5px !important;
            margin-top: 0 !important;
          }
          
          p.text-sm {
            font-size: 14px !important;
            color: #666 !important;
          }
          
          /* Title */
          h1 {
            font-size: 16px !important;
            font-weight: bold !important;
            margin-bottom: 20px !important;
            margin-top: 20px !important;
            text-align: center !important;
          }
          
          /* Table Styles - Matching PDF */
          table {
            page-break-inside: avoid !important;
            font-size: 11px !important;
            width: 100% !important;
            border-collapse: collapse !important;
            margin: 0 0 30px 0 !important;
            border: 1px solid #000 !important;
          }
          
          th {
            font-size: 11px !important;
            font-weight: bold !important;
            padding: 4px !important;
            text-align: left !important;
            background-color: #f0f0f0 !important;
            border: 1px solid #000 !important;
          }
          
          td {
            padding: 4px !important;
            font-size: 11px !important;
            border: 1px solid #000 !important;
            text-align: left !important;
            word-wrap: break-word;
            overflow-wrap: break-word;
          }
          
          /* Center SR. No. column */
          td:first-child {
            text-align: center !important;
          }
          
          /* Signature Section */
          .mt-4,
          .mt-8 {
            margin-top: 20px !important;
          }
          
          .text-xs {
            font-size: 10px !important;
          }
          
          .text-sm {
            font-size: 11px !important;
          }
          
          .font-semibold {
            font-weight: 600 !important;
          }
          
          .border-t {
            border-top: 1px solid #000 !important;
            margin-top: 40px !important;
            padding-top: 5px !important;
          }
          
          /* Ensure proper spacing */
          .space-y-6 > * + * {
            margin-top: 1.5rem !important;
          }
        }
      `}</style>
    </div>
  );
}

