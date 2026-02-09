/**
 * MPR Export Utilities
 * Functions to export MPR as DOC and PDF
 */

import { DOCUMENT_API_URL } from './documentApi';

export interface MPRRow {
  srNo: number;
  date: Date;
  taskDetails: string;
  status: string;
  remark: string;
}

export interface MPRData {
  companyName: string;
  projectName: string;
  monthName: string;
  year: number;
  employeeName: string;
  employeeDesignation: string;
  managerName: string;
  managerDesignation: string;
  rows: MPRRow[];
}

/**
 * Export MPR as Word Document (.docx) using Python backend
 */
export async function exportMPRAsDoc(data: MPRData): Promise<void> {
  try {
    // Convert Date objects to ISO strings for JSON serialization
    const serializedData = {
      ...data,
      rows: data.rows.map(row => ({
        ...row,
        date: row.date instanceof Date ? row.date.toISOString() : row.date
      }))
    };

    const response = await fetch(`${DOCUMENT_API_URL}/api/generate-mpr-docx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(serializedData),
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.statusText}`);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MPR_${data.monthName}_${data.year}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error generating DOCX:', error);
    alert(`Failed to generate DOCX file. Please ensure the Python backend service is running on ${DOCUMENT_API_URL}`);
    // Fallback to HTML method
    const htmlContent = generateMPRHTML(data);
    const blob = new Blob(['\ufeff', htmlContent], {
      type: 'application/msword'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MPR_${data.monthName}_${data.year}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

/**
 * Export MPR as PDF using Python backend
 */
export async function exportMPRAsPDF(data: MPRData): Promise<void> {
  try {
    // Convert Date objects to ISO strings for JSON serialization
    const serializedData = {
      ...data,
      rows: data.rows.map(row => ({
        ...row,
        date: row.date instanceof Date ? row.date.toISOString() : row.date
      }))
    };

    const response = await fetch(`${DOCUMENT_API_URL}/api/generate-mpr-pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(serializedData),
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.statusText}`);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MPR_${data.monthName}_${data.year}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error generating PDF:', error);
    alert(`Failed to generate PDF file. Please ensure the Python backend service is running on ${DOCUMENT_API_URL}`);
    // Fallback to print method
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to download PDF');
      return;
    }
    const htmlContent = generateMPRHTML(data);
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  }
}

/**
 * Generate HTML content for MPR
 */
function generateMPRHTML(data: MPRData, forPDF: boolean = false): string {
  const { companyName, projectName, monthName, year, employeeName, employeeDesignation, managerName, managerDesignation, rows } = data;

  const tableRows = rows.map(row => {
    const dateStr = row.date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    
    return `
      <tr>
        <td style="border: 1px solid #000; padding: 4px; text-align: center;">${row.srNo}</td>
        <td style="border: 1px solid #000; padding: 4px;">${dateStr}</td>
        <td style="border: 1px solid #000; padding: 4px;">${escapeHtml(row.taskDetails || "—")}</td>
        <td style="border: 1px solid #000; padding: 4px;">${escapeHtml(row.status || "—")}</td>
        <td style="border: 1px solid #000; padding: 4px;">${escapeHtml(row.remark || "—")}</td>
      </tr>
    `;
  }).join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>MPR ${monthName} ${year}</title>
  <style>
    @media print {
      @page {
        margin: 1cm;
        size: A4;
      }
      body {
        margin: 0;
        padding: 0;
      }
    }
    body {
      font-family: Arial, sans-serif;
      margin: 20px;
      font-size: 12px;
    }
    .company-header {
      text-align: center;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 1px solid #ccc;
    }
    .company-name {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 5px;
    }
    .project-name {
      font-size: 14px;
      color: #666;
    }
    .title {
      text-align: center;
      font-size: 16px;
      font-weight: bold;
      margin-bottom: 20px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 30px;
      font-size: 11px;
    }
    th {
      background-color: #f0f0f0;
      font-weight: bold;
      text-align: left;
    }
    td, th {
      border: 1px solid #000;
      padding: 4px;
    }
    .signature-section {
      display: flex;
      justify-content: space-between;
      margin-top: 40px;
    }
    .signature {
      width: 200px;
    }
    .signature-line {
      border-top: 1px solid #000;
      margin-top: 40px;
      padding-top: 5px;
      font-size: 10px;
    }
  </style>
</head>
<body>
  <div class="company-header">
    <div class="company-name">${escapeHtml(companyName)}</div>
    <div class="project-name">${escapeHtml(projectName)}</div>
  </div>
  
  <div class="title">Monthly Progress Report ${monthName} - ${year}</div>
  
  <table>
    <thead>
      <tr>
        <th>SR. No.</th>
        <th>Date</th>
        <th>Task Details</th>
        <th>Status</th>
        <th>Remark</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows}
    </tbody>
  </table>
  
  <div class="signature-section">
    <div class="signature">
      <div><strong>${escapeHtml(employeeName)}</strong></div>
      <div style="font-size: 10px; color: #666; margin-top: 5px;">Designation: ${escapeHtml(employeeDesignation || "")}</div>
      <div style="font-size: 10px; color: #666; margin-top: 5px;">M/s RAMTECH Software Solution Pvt. Ltd.</div>
      <div class="signature-line">Signature</div>
    </div>
    <div class="signature">
      <div><strong>${escapeHtml(managerName)}</strong></div>
      <div style="font-size: 10px; color: #666; margin-top: 5px;">${escapeHtml(managerDesignation || "Manager (CGCOG-GIS)")}</div>
      <div class="signature-line">Signature</div>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

