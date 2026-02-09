import { useState, useEffect, useMemo } from "react";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Printer, Mail, Sparkles, Download, Edit2, Eye, ChevronLeft, ChevronRight, PanelLeftClose } from "lucide-react";
import { generateLeaveLetter, calculateWorkingDays, LeaveLetterData } from "@/lib/aiLeaveLetter";
import { formatIndiaDate } from "@/lib/timezone";
import { apiService } from "@/lib/api";
import { DOCUMENT_API_URL } from "@/lib/documentApi";
import { toast } from "@/hooks/use-toast";

export default function LeaveLetter() {
  const { getCurrentUser, users } = useApp();
  const currentUser = getCurrentUser();
  const [loading, setLoading] = useState(false);
  const [generatedLetter, setGeneratedLetter] = useState<string>("");
  const [editedLetter, setEditedLetter] = useState<string>("");
  const [isEditing, setIsEditing] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [isFormMinimized, setIsFormMinimized] = useState(false);

  // Get managers list for dropdown (exclude current user)
  const managers = users.filter((u) => 
    (u.role === "Manager" || u.role === "Admin" || u.role === "TeamLead") && 
    u.id !== currentUser?.id &&
    u.email
  );

  // Get manager from hierarchy (user that currentUser reports to)
  const manager = currentUser?.reportsTo 
    ? users.find((u) => u.id === currentUser.reportsTo)
    : null;

  // Auto-populate form data from user and hierarchy
  const getAutoPopulatedData = useMemo(() => {
    return {
      employeeName: currentUser?.name || "",
      employeeId: currentUser?.id || "", // Using user ID as employee ID
      designation: currentUser?.designation || "",
      managerName: manager?.name || "",
      managerEmail: manager?.email || "",
      date: new Date().toISOString().split("T")[0],
    };
  }, [currentUser, manager]);

  const [formData, setFormData] = useState<LeaveLetterData>(() => ({
    ...getAutoPopulatedData,
    leaveType: "Casual Leave",
    startDate: "",
    endDate: "",
    numberOfDays: 1,
    reason: "",
    additionalNotes: "",
  } as LeaveLetterData));

  // Update form data when user or manager changes
  useEffect(() => {
    if (currentUser) {
      setFormData((prev) => ({
        ...prev,
        ...getAutoPopulatedData,
      }));
    }
  }, [currentUser, getAutoPopulatedData]);

  const handleInputChange = (field: keyof LeaveLetterData, value: any) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      
      // Auto-calculate days if both dates are set
      if (field === "startDate" || field === "endDate") {
        if (updated.startDate && updated.endDate) {
          const days = calculateWorkingDays(updated.startDate, updated.endDate);
          updated.numberOfDays = days;
        }
      }
      
      return updated;
    });
  };

  const handleGenerate = async () => {
    if (!formData.startDate || !formData.endDate || !formData.reason) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields (Start Date, End Date, and Reason)",
        variant: "destructive",
      });
      return;
    }

    // Validate manager information
    if (!formData.managerName || !formData.managerEmail) {
      toast({
        title: "Manager Not Found",
        description: "Manager information is missing. Please contact admin to set up your reporting structure.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const letter = await generateLeaveLetter(formData);
      setGeneratedLetter(letter);
      setEditedLetter(letter);
      setIsEditing(false);
      // Auto-hide the form after generating the letter
      setIsFormMinimized(true);
    } catch (error) {
      console.error("Error generating letter:", error);
      toast({
        title: "Error",
        description: "Error generating leave letter. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    const letterToPrint = isEditing ? editedLetter : generatedLetter;
    if (!letterToPrint) {
      toast({
        title: "No Letter",
        description: "Please generate a leave letter first",
        variant: "destructive",
      });
      return;
    }
    window.print();
  };

  const handleDownload = async (format: 'pdf' | 'docx' = 'pdf') => {
    const letterToDownload = isEditing ? editedLetter : generatedLetter;
    if (!letterToDownload) {
      toast({
        title: "No Letter",
        description: "Please generate a leave letter first",
        variant: "destructive",
      });
      return;
    }

    try {
      const requestData = {
        ...formData,
        letter: letterToDownload,
      };

      const endpoint = format === 'pdf' 
        ? `${DOCUMENT_API_URL}/api/generate-leave-letter-pdf`
        : `${DOCUMENT_API_URL}/api/generate-leave-letter-docx`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.statusText}`);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const extension = format === 'pdf' ? 'pdf' : 'docx';
      a.download = `Leave_Letter_${formData.employeeName.replace(/\s+/g, "_")}_${formData.startDate}.${extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating document:', error);
      toast({
        title: "Download Failed",
        description: `Failed to generate ${format.toUpperCase()} file. Please ensure the Python backend service is running on ${DOCUMENT_API_URL}`,
        variant: "destructive",
      });
      // Fallback to text file
      const blob = new Blob([letterToDownload], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Leave_Letter_${formData.employeeName.replace(/\s+/g, "_")}_${formData.startDate}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const handleSendEmail = async () => {
    const letterToSend = isEditing ? editedLetter : generatedLetter;
    
    if (!letterToSend || !formData.managerEmail) {
      toast({
        title: "Missing Information",
        description: "Please generate a leave letter and provide manager email",
        variant: "destructive",
      });
      return;
    }

    setSendingEmail(true);
    try {
      await apiService.sendLeaveLetter({
        to: formData.managerEmail,
        subject: `Leave Application - ${formData.leaveType} - ${formData.employeeName}`,
        letter: letterToSend,
        employeeName: formData.employeeName,
        employeeId: formData.employeeId,
        designation: formData.designation,
      });
      toast({
        title: "Success",
        description: "Leave letter sent successfully!",
      });
      // Update generated letter if it was edited
      if (isEditing) {
        setGeneratedLetter(editedLetter);
        setIsEditing(false);
      }
    } catch (error: any) {
      console.error("Error sending email:", error);
      toast({
        title: "Error",
        description: error.message || "Error sending email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Leave Letter Generator</h2>
          <p className="text-muted-foreground">Generate professional leave letters with AI assistance</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsFormMinimized(!isFormMinimized)}
          className="flex items-center gap-2"
        >
          {isFormMinimized ? (
            <>
              <ChevronRight className="w-4 h-4" />
              Show Form
            </>
          ) : (
            <>
              <PanelLeftClose className="w-4 h-4" />
              Hide Form
            </>
          )}
        </Button>
      </div>

      <div className={`grid gap-6 ${isFormMinimized ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        {/* Form */}
        {!isFormMinimized && (
          <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              Leave Details
            </CardTitle>
            <CardDescription>Fill in the details to generate your leave letter</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Auto-populated information (read-only display) */}
            <div className="bg-muted/50 p-4 rounded-lg space-y-2">
              <div className="text-sm font-semibold text-muted-foreground mb-2">Your Information (Auto-filled)</div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Name:</span> <span className="font-medium">{formData.employeeName || "Not available"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Employee ID:</span> <span className="font-medium">{formData.employeeId || "Not available"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Designation:</span> <span className="font-medium">{formData.designation || "Not available"}</span>
                </div>
              </div>
            </div>

            {/* Manager Selection - Show if no manager assigned, or allow override */}
            {!manager || !formData.managerEmail ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="managerEmail">Manager Email *</Label>
                  <Select
                    value={formData.managerEmail}
                    onValueChange={(value) => {
                      handleInputChange("managerEmail", value);
                      const selectedManager = managers.find((m) => m.email === value);
                      if (selectedManager) {
                        handleInputChange("managerName", selectedManager.name);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select manager" />
                    </SelectTrigger>
                    <SelectContent>
                      {managers.length > 0 ? (
                        managers.map((mgr) => (
                          <SelectItem key={mgr.id} value={mgr.email || ""}>
                            {mgr.name} ({mgr.email})
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="" disabled>No managers available</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="managerName">Manager Name *</Label>
                  <Input
                    id="managerName"
                    value={formData.managerName}
                    onChange={(e) => handleInputChange("managerName", e.target.value)}
                    placeholder="Enter manager name"
                  />
                </div>
              </>
            ) : (
              <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                <div className="text-sm font-semibold text-muted-foreground mb-2">Manager Information (Auto-filled)</div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Manager:</span> <span className="font-medium">{formData.managerName || "Not assigned"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Manager Email:</span> <span className="font-medium">{formData.managerEmail || "Not assigned"}</span>
                  </div>
                </div>
                <div className="mt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      // Allow user to change manager even if one is assigned
                      setFormData((prev) => ({
                        ...prev,
                        managerName: "",
                        managerEmail: "",
                      }));
                    }}
                  >
                    Change Manager
                  </Button>
                </div>
              </div>
            )}

            {/* User input fields */}
            <div className="space-y-2">
              <Label htmlFor="leaveType">Leave Type *</Label>
              <Select
                value={formData.leaveType}
                onValueChange={(value) => handleInputChange("leaveType", value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sick Leave">Sick Leave</SelectItem>
                  <SelectItem value="Casual Leave">Casual Leave</SelectItem>
                  <SelectItem value="Earned Leave">Earned Leave</SelectItem>
                  <SelectItem value="Compensatory Leave">Compensatory Leave</SelectItem>
                  <SelectItem value="Leave Without Pay">Leave Without Pay</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date *</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => handleInputChange("startDate", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date *</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => handleInputChange("endDate", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="numberOfDays">Number of Days</Label>
              <Input
                id="numberOfDays"
                type="number"
                min="1"
                value={formData.numberOfDays}
                onChange={(e) => handleInputChange("numberOfDays", parseInt(e.target.value) || 1)}
                readOnly
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reason">Reason for Leave *</Label>
              <Textarea
                id="reason"
                value={formData.reason}
                onChange={(e) => handleInputChange("reason", e.target.value)}
                placeholder="e.g., I am not feeling well and require medical attention"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="additionalNotes">Additional Notes</Label>
              <Textarea
                id="additionalNotes"
                value={formData.additionalNotes}
                onChange={(e) => handleInputChange("additionalNotes", e.target.value)}
                placeholder="Any additional information..."
                rows={2}
              />
            </div>

            <Button onClick={handleGenerate} disabled={loading} className="w-full">
              <Sparkles className="w-4 h-4 mr-2" />
              {loading ? "Generating..." : "Generate Leave Letter"}
            </Button>
          </CardContent>
        </Card>
        )}

        {/* Generated Letter */}
        <Card className={isFormMinimized ? 'w-full' : ''}>
          <CardHeader>
            <CardTitle>Generated Leave Letter</CardTitle>
            <CardDescription>Review, print, or email your leave letter</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {generatedLetter ? (
              <>
                <div className="flex flex-col sm:flex-row gap-2 print:hidden">
                  <Button 
                    onClick={() => setIsEditing(!isEditing)} 
                    variant={isEditing ? "default" : "outline"} 
                    className="flex-1"
                  >
                    {isEditing ? (
                      <>
                        <Eye className="w-4 h-4 mr-2" />
                        View
                      </>
                    ) : (
                      <>
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit
                      </>
                    )}
                  </Button>
                  <Button onClick={handlePrint} variant="outline" className="flex-1">
                    <Printer className="w-4 h-4 mr-2" />
                    Print
                  </Button>
                  <Button onClick={() => handleDownload('pdf')} variant="outline" className="flex-1">
                    <Download className="w-4 h-4 mr-2" />
                    PDF
                  </Button>
                  <Button onClick={() => handleDownload('docx')} variant="outline" className="flex-1">
                    <Download className="w-4 h-4 mr-2" />
                    DOCX
                  </Button>
                  <Button
                    onClick={handleSendEmail}
                    disabled={sendingEmail || !formData.managerEmail}
                    className="flex-1"
                  >
                    <Mail className="w-4 h-4 mr-2" />
                    {sendingEmail ? "Sending..." : "Send Email"}
                  </Button>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <Label htmlFor="editedLetter">Edit Leave Letter</Label>
                    <Textarea
                      id="editedLetter"
                      value={editedLetter}
                      onChange={(e) => setEditedLetter(e.target.value)}
                      className="min-h-[400px] font-mono text-sm"
                      placeholder="Edit your leave letter here..."
                    />
                    <div className="flex gap-2">
                      <Button
                        onClick={() => {
                          setEditedLetter(generatedLetter);
                          setIsEditing(false);
                        }}
                        variant="outline"
                        size="sm"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={() => {
                          setGeneratedLetter(editedLetter);
                          setIsEditing(false);
                          toast({
                            title: "Saved",
                            description: "Letter updated successfully",
                          });
                        }}
                        size="sm"
                      >
                        Save Changes
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Printable Letter Format */
                  <div className="bg-white p-8 print:p-8 border border-gray-200 print:border-0">
                    <div className="space-y-4 print:space-y-3">
                      {/* To Section */}
                      <div>
                        <p className="font-semibold mb-2">To,</p>
                        <p className="font-semibold">The Manager - {formData.managerName || "Manager"}</p>
                        <p className="text-sm text-muted-foreground">
                          {currentUser?.designation ? `${currentUser.designation}` : ""}
                        </p>
                      </div>

                      {/* Subject */}
                      <div>
                        <p className="font-semibold">
                          <strong>Subject:</strong> Request for {formData.leaveType}
                        </p>
                      </div>

                      {/* Salutation */}
                      <div>
                        <p>Dear {formData.managerName || "Sir/Madam"},</p>
                      </div>

                      {/* Letter Body */}
                      <div className="whitespace-pre-wrap text-sm leading-relaxed">
                        {editedLetter.split("\n\n").map((paragraph, idx) => (
                          <p key={idx} className="mb-3">
                            {paragraph}
                          </p>
                        ))}
                      </div>

                      {/* Closing */}
                      <div className="mt-6">
                        <p className="mb-4">Best regards,</p>
                        <div>
                          <p className="font-semibold">{formData.employeeName}</p>
                          {formData.employeeId && <p className="text-sm">Employee ID: {formData.employeeId}</p>}
                          {formData.designation && <p className="text-sm">{formData.designation}</p>}
                          <p className="text-sm mt-2">Date: {formatIndiaDate(formData.date)}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Generate a leave letter to see it here</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Print Styles */}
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
          
          /* Print styles for leave letter */
          .bg-white {
            background: white !important;
            page-break-inside: avoid !important;
          }
          
          @page {
            margin: 1cm;
            size: A4;
          }
          
          * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>
    </div>
  );
}

