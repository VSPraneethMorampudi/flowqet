# Monthly Progress Report (MPR) Structure

## Overview
The MPR is a 3+ page PDF report that combines progress tracking, attendance records, and leave applications.

---

## 📊 MPR Flow Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    PDF GENERATION REQUEST                        │
│  generateReport(profile, tasks, holidays, month, year, leaves)   │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                    ┌──────▼──────┐
                    │  Data Input │
                    └──────┬──────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
    ┌───▼──┐        ┌──────▼─────┐      ┌───▼──────┐
    │Tasks │        │ Holidays   │      │  Leaves  │
    └───┬──┘        └──────┬─────┘      └───┬──────┘
        │                  │                  │
        └──────────────────┼──────────────────┘
                           │
                  ┌────────▼────────┐
                  │ _generateMonth  │
                  │ Data()          │
                  └────────┬────────┘
                           │
              ┌────────────▼────────────┐
              │  Build Report Data Map  │
              │ (30 days with status)   │
              └────────────┬────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
    ┌───▼────────┐   ┌────▼─────┐   ┌───────▼──┐
    │  PAGE 1    │   │  PAGE 2   │   │ PAGE 3+  │
    │ (Progress  │   │(Attendance│   │ (Leave   │
    │  Report)   │   │  Report)  │   │Apps)     │
    └────────────┘   └───────────┘   └──────────┘
```

---

## 📄 Page Breakdown

### **PAGE 1: PROGRESS REPORT**

```
┌─────────────────────────────────────────┐
│          BANNER IMAGE/COMPANY            │
├─────────────────────────────────────────┤
│  Monthly Progress Report from 1st to 31st│
│          Project Name                    │
├─────────────────────────────────────────┤
│  ┌──────────────────────────────────┐   │
│  │  SR | Date   | Task | Status|Rem │   │
│  │  No │        │ Details│    |ark  │   │
│  ├──────────────────────────────────┤   │
│  │ 1  │01-01-24│ TASK  │COMPLETED│  │   │
│  │ 2  │02-01-24│ TASK2 │ONGOING  │  │   │
│  │ 3  │03-01-24│SUNDAY │ SUNDAY  │  │   │
│  │... │  ...   │ ...   │  ...    │  │   │
│  │31  │31-01-24│ TASK  │PENDING  │  │   │
│  └──────────────────────────────────┘   │
├─────────────────────────────────────────┤
│ Employee Name              | Manager Name│
│ Designation: [ROLE]        | Designation │
│ Company: [COMPANY]         | (Authority) │
└─────────────────────────────────────────┘
```

**Data Requirements:**
- UserProfile (name, designation, company, project)
- DailyTask[] (for each day's task details)
- Holiday[] (holidays to mark)
- Month & Year

**Table Columns:**
- SR. No. (1-31)
- Date (dd-MM-yyyy format)
- Task Details
- Status (Completed/Ongoing/Pending)
- Remark (optional notes)

---

### **PAGE 2: ATTENDANCE REPORT**

```
┌────────────────────────────────────────────┐
│         MONTHLY ATTENDANCE REPORT           │
├────────────────────────────────────────────┤
│  Location: [LOCATION]     │ PROJECT: [PRJ] │
│  Month & Year: JAN 2024   │                │
│  Name: [USER]             │                │
│  DOJ: [DATE]              │                │
│  Designation: [ROLE]      │                │
├────────────────────────────────────────────┤
│ DAYS OF THE MONTH    │         TOTAL       │
│ ┌──────────────────┐ │ ┌─────────────────┐ │
│ │ 1 2 3 4 5 ... 31 │ │ │ H │ L │ A │ P │TP│ │
│ ├──────────────────┤ │ ├─────────────────┤ │
│ │ P P H H P ... L  │ │ │ 4 │ 1 │ 2 │18│21│ │
│ └──────────────────┘ │ └─────────────────┘ │
├────────────────────────────────────────────┤
│  LEGEND:                                   │
│  1. H - Holiday (Sundays & Client Holidays)│
│  2. A - Absent                             │
│  3. P - Present                            │
│  4. L - Leave                              │
│  5. TP (H+L+P) - Total Pay Days            │
├────────────────────────────────────────────┤
│ Signature: _____________                   │
│ Name: [MANAGER]                            │
│ Designation: [MANAGER ROLE]                │
│ Date: [TODAY]                              │
└────────────────────────────────────────────┘
```

**Data Requirements:**
- All days (1-31) with attendance codes
- Calculate totals: H, L, A, P, TP (H+L+P)
- User profile details
- Manager details

**Attendance Codes:**
- **H** = Holiday (Saturday, Sunday, or company holiday)
- **P** = Present (has task entry)
- **L** = Leave (past/current date without task)
- **A** = Absent (future date without task)

---

### **PAGE 3+: LEAVE APPLICATION LETTER**

```
┌─────────────────────────────────────────┐
│  To,                                    │
│  [RECIPIENT TITLE]                      │
│  [RECIPIENT ORG]                        │
│  [RECIPIENT ADDRESS]                    │
│                                         │
│  Subject: Request for [LEAVE TYPE] Leave│
│                                         │
│  [SALUTATION - "Dear Sir,"]             │
│                                         │
│  I'm [NAME], [REASON TEXT].             │
│  I would like to request [LEAVE TYPE]   │
│  on [START DATE] to [END DATE].         │
│                                         │
│  [Coordination text...]                 │
│                                         │
│  Kindly approve my leave request.       │
│                                         │
│  Thank you for your consideration.      │
│                                         │
│  Sincerely,                             │
│  [SIGNATURE SPACE]                      │
│  [NAME]                                 │
│  [DESIGNATION] - [PROJECT]              │
│  [COMPANY]                              │
└─────────────────────────────────────────┘
```

**Data Requirements:**
- LeaveApplication (startDate, endDate, leaveType)
- UserProfile (for signature & details)
- Leave Types: Casual, Sick, Personal
- Recipient details (customizable from profile)

---

## 🔄 Data Flow Detailed

```
INPUT DATA
├── UserProfile
│   ├── userName
│   ├── designation
│   ├── projectName
│   ├── companyName
│   ├── location
│   ├── joiningDate
│   ├── nodalOfficerName
│   └── nodalOfficerDesignation
│
├── List<DailyTask>
│   └── taskDate → taskDescription → status → remark
│
├── List<Holiday>
│   └── holidayDate
│
├── LeaveRecord
│   └── remainingLeaves (count)
│
└── List<LeaveApplication> (optional)
    └── startDate, endDate, leaveType

        │
        ├─ _generateMonthData()
        │  Creates 30-day calendar with:
        │  - Task entries
        │  - Holidays
        │  - Leave (past dates)
        │  - Absent (future dates)
        │  - Weekends (Sat/Sun)
        │
        ├─ _buildProgressReportPage()
        │  Generates PAGE 1
        │  Table: SR | Date | Task | Status | Remark
        │
        ├─ _buildAttendanceReportPage()
        │  Generates PAGE 2
        │  Table: Days 1-31 with H/P/L/A codes
        │
        └─ _generateLeaveApplications()
           Filters saved LeaveApplication entries
           _buildLeaveApplicationPage() for each
           Generates PAGE 3+

OUTPUT: PDF (Uint8List)
```

---

## 🎨 Color Scheme

| Element | Color | Hex Code | Usage |
|---------|-------|----------|-------|
| Header Background | Light Grey | #E6E6E6 | Table headers |
| Weekend Background | Light Orange | #FCE4D6 | Saturday/Sunday rows |
| Holiday Background | Light Green | #C6E0B4 | Holiday rows |
| Attendance Header | Dark Grey | #F2F2F2 | Attendance table |
| Border | Black | #000000 | All tables & sections |

---

## 📋 Status Values

| Status | Display | Usage |
|--------|---------|-------|
| Completed | COMPLETED | ✅ Task finished |
| Ongoing | ONGOING | 🔄 In progress |
| Pending | PENDING | ⏳ Not started |
| Leave | LEAVE | 🏖️ Leave day |
| Absent | ABSENT | ❌ Absent |
| Holiday | HOLIDAY | 📅 Company holiday |
| Weekend | SATURDAY/SUNDAY | 🗓️ Weekend |

---

## 📅 Leave Application Types

```
LeaveType
├── Casual
│   └── Reason: "due to some personal work,"
│
├── Sick
│   └── Reason: "due to health reason,"
│
└── Personal
    └── Reason: "due to urgent personal matters,"
```

---

## 🔧 Configuration Fields (UserProfile)

```
Profile Fields Used in MPR:
├── Required:
│   ├── userName
│   ├── designation
│   ├── projectName
│   ├── companyName
│   ├── location
│   ├── joiningDate
│   ├── nodalOfficerName
│   └── nodalOfficerDesignation
│
├── Optional (Leave App):
│   ├── leaveRecipientTitle
│   ├── leaveRecipientOrg
│   ├── leaveRecipientAddress
│   ├── leaveSalutation
│   └── signatureTitle
│
└── Fallback:
    └── Uses nodalOfficer details if custom recipient not set
```

---

## ⚙️ Processing Logic

### Day Classification Logic

```
FOR each day in month:
  IF day is Saturday OR Sunday
    → Attendance: H (Holiday)
    → Status: SATURDAY/SUNDAY
    
  ELSE IF day is in Holiday list
    → Attendance: H (Holiday)
    → Status: HOLIDAY
    
  ELSE IF DailyTask exists for date
    → Attendance: P (Present)
    → Status: Task status (from entry)
    → Task: Task description
    
  ELSE IF date is past/today AND leaves available
    → Attendance: L (Leave)
    → Status: LEAVE
    → Decrement remaining leaves
    
  ELSE
    → Attendance: A (Absent)
    → Status: ABSENT
```

### Leave Application Filtering

```
_generateLeaveApplications():
  - Only includes manually created applications
  - Filters by month & year match
  - Filters by valid ID existence
  - Sorts by startDate
  - Does NOT auto-generate for uncovered leave days
  - User must explicitly create via Leave Application screen
```

---

## 📊 Totals Calculation (Attendance Page)

```
Iterate through all 30 days:
  totalH = count of days with 'H' (Holiday)
  totalL = count of days with 'L' (Leave)
  totalA = count of days with 'A' (Absent)
  totalP = count of days with 'P' (Present)
  totalTP = totalH + totalL + totalP (Total Pay Days)
```

---

## 🚀 Example Output

**Input:**
- User: John Doe
- Month: January 2024
- Tasks: 15 entries
- Holidays: 2 (Jan 26, Jan 15)
- Leaves: 2 applications (Jan 8-9, Jan 22)

**Page 1 Output:**
- Table with 31 rows
- 15 task entries
- 2 holiday highlights
- 2 weekend rows

**Page 2 Output:**
- H: 6 (4 Sundays + 2 holidays)
- P: 15 (present with tasks)
- L: 2 (approved leaves)
- A: 8 (no data)
- TP: 23 (6+2+15)

**Page 3-4 Output:**
- Leave Application 1: Jan 8-9 (Casual Leave)
- Leave Application 2: Jan 22 (Sick Leave)

