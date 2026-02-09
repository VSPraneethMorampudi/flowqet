"""
Document Generator Service
Generates PDF and DOCX files for MPR and Leave Letters
"""

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from datetime import datetime
import io
import os
import json

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend requests

# Configure upload folder
UPLOAD_FOLDER = 'temp'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)


def generate_mpr_pdf(data):
    """Generate MPR as PDF using ReportLab"""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.5*inch, bottomMargin=0.5*inch)
    
    # Container for the 'Flowable' objects
    elements = []
    
    # Define styles
    styles = getSampleStyleSheet()
    
    # Company header style
    company_style = ParagraphStyle(
        'CompanyStyle',
        parent=styles['Heading1'],
        fontSize=16,
        textColor=colors.HexColor('#000000'),
        spaceAfter=6,
        alignment=TA_CENTER,
        fontName='Helvetica-Bold'
    )
    
    project_style = ParagraphStyle(
        'ProjectStyle',
        parent=styles['Normal'],
        fontSize=12,
        textColor=colors.HexColor('#666666'),
        spaceAfter=12,
        alignment=TA_CENTER
    )
    
    title_style = ParagraphStyle(
        'TitleStyle',
        parent=styles['Heading1'],
        fontSize=14,
        textColor=colors.HexColor('#000000'),
        spaceAfter=20,
        alignment=TA_CENTER,
        fontName='Helvetica-Bold'
    )
    
    # Company Header
    elements.append(Paragraph(data['companyName'], company_style))
    elements.append(Paragraph(data['projectName'], project_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # Title
    title_text = f"Monthly Progress Report {data['monthName']} - {data['year']}"
    elements.append(Paragraph(title_text, title_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # Table data
    table_data = [['SR. No.', 'Date', 'Task Details', 'Status', 'Remark']]
    
    for row in data['rows']:
        # Handle date conversion - can be ISO string or Date object string
        date_value = row['date']
        if isinstance(date_value, str):
            try:
                # Try parsing ISO format
                if 'T' in date_value:
                    date_obj = datetime.fromisoformat(date_value.replace('Z', '+00:00'))
                else:
                    # Try parsing date only format
                    date_obj = datetime.strptime(date_value, '%Y-%m-%d')
                date_str = date_obj.strftime('%d/%m/%Y')
            except:
                date_str = date_value
        else:
            date_str = str(date_value)
        
        table_data.append([
            str(row['srNo']),
            date_str,
            row.get('taskDetails', '—'),
            row.get('status', '—'),
            row.get('remark', '—')
        ])
    
    # Create table
    table = Table(table_data, colWidths=[0.5*inch, 1*inch, 3*inch, 1*inch, 2*inch])
    
    # Table style
    table.setStyle(TableStyle([
        # Header row
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#F0F0F0')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#000000')),
        ('ALIGN', (0, 0), (-1, 0), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 6),
        ('TOPPADDING', (0, 0), (-1, 0), 6),
        
        # Data rows
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 1), (-1, -1), 8),
        ('ALIGN', (0, 1), (0, -1), 'CENTER'),  # SR. No. centered
        ('ALIGN', (1, 1), (-1, -1), 'LEFT'),
        ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#000000')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 1), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 4),
    ]))
    
    elements.append(table)
    elements.append(Spacer(1, 0.3*inch))
    
    # Signature section
    signature_style = ParagraphStyle(
        'SignatureStyle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.HexColor('#000000'),
        alignment=TA_LEFT
    )
    
    signature_bold_style = ParagraphStyle(
        'SignatureBoldStyle',
        parent=styles['Normal'],
        fontSize=9,
        textColor=colors.HexColor('#000000'),
        alignment=TA_LEFT,
        fontName='Helvetica-Bold'
    )
    
    # Employee signature
    employee_text = f"<b>{data['employeeName']}</b><br/>"
    if data.get('employeeDesignation'):
        employee_text += f"Designation: {data['employeeDesignation']}<br/>"
    employee_text += "M/s RAMTECH Software Solution Pvt. Ltd.<br/><br/>"
    employee_text += "_________________<br/>Signature"
    
    # Manager signature
    manager_text = f"<b>{data['managerName']}</b><br/>"
    if data.get('managerDesignation'):
        manager_text += f"{data['managerDesignation']}<br/><br/>"
    manager_text += "_________________<br/>Signature"
    
    # Create signature table
    signature_table = Table([
        [Paragraph(employee_text, signature_style), Paragraph(manager_text, signature_style)]
    ], colWidths=[3*inch, 3*inch])
    
    signature_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (0, 0), 'LEFT'),
        ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ]))
    
    elements.append(signature_table)
    
    # Build PDF
    doc.build(elements)
    buffer.seek(0)
    return buffer


def generate_mpr_docx(data):
    """Generate MPR as DOCX using python-docx"""
    doc = Document()
    
    # Set margins
    sections = doc.sections
    for section in sections:
        section.top_margin = Inches(0.5)
        section.bottom_margin = Inches(0.5)
        section.left_margin = Inches(0.5)
        section.right_margin = Inches(0.5)
    
    # Company Header
    company_para = doc.add_paragraph()
    company_run = company_para.add_run(data['companyName'])
    company_run.bold = True
    company_run.font.size = Pt(16)
    company_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    project_para = doc.add_paragraph()
    project_run = project_para.add_run(data['projectName'])
    project_run.font.size = Pt(12)
    project_run.font.color.rgb = RGBColor(102, 102, 102)
    project_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    # Add spacing
    doc.add_paragraph()
    
    # Title
    title_para = doc.add_paragraph()
    title_text = f"Monthly Progress Report {data['monthName']} - {data['year']}"
    title_run = title_para.add_run(title_text)
    title_run.bold = True
    title_run.font.size = Pt(14)
    title_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    doc.add_paragraph()
    
    # Create table with proper borders
    table = doc.add_table(rows=1, cols=5)
    
    # Function to set borders for table cells
    def set_cell_border(cell, **kwargs):
        """Set borders for a table cell"""
        tc = cell._tc
        tcPr = tc.get_or_add_tcPr()
        
        # Create border elements
        for border_name in ['top', 'left', 'bottom', 'right']:
            border_val = kwargs.get(border_name, 'single')
            border_size = kwargs.get(f'{border_name}_sz', 4)
            border_color = kwargs.get(f'{border_name}_color', '000000')
            
            tag = f'{border_name}'
            element = OxmlElement(f'w:{tag}')
            element.set(qn('w:val'), border_val)
            element.set(qn('w:sz'), str(border_size))
            element.set(qn('w:space'), '0')
            element.set(qn('w:color'), border_color)
            tcPr.append(element)
    
    # Header row
    header_cells = table.rows[0].cells
    header_cells[0].text = 'SR. No.'
    header_cells[1].text = 'Date'
    header_cells[2].text = 'Task Details'
    header_cells[3].text = 'Status'
    header_cells[4].text = 'Remark'
    
    # Style header row - bold and gray background
    for cell in header_cells:
        # Set background color
        shading_elm = OxmlElement('w:shd')
        shading_elm.set(qn('w:fill'), 'F0F0F0')
        cell._tc.get_or_add_tcPr().append(shading_elm)
        
        # Make text bold
        for paragraph in cell.paragraphs:
            for run in paragraph.runs:
                run.bold = True
                run.font.size = Pt(9)
            paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
        
        # Set borders
        set_cell_border(cell, top='single', left='single', bottom='single', right='single')
    
    # Add data rows
    for row_data in data['rows']:
        row_cells = table.add_row().cells
        
        # Handle date conversion
        date_value = row_data['date']
        if isinstance(date_value, str):
            try:
                if 'T' in date_value:
                    date_obj = datetime.fromisoformat(date_value.replace('Z', '+00:00'))
                else:
                    date_obj = datetime.strptime(date_value, '%Y-%m-%d')
                date_str = date_obj.strftime('%d/%m/%Y')
            except:
                date_str = date_value
        else:
            date_str = str(date_value)
        
        row_cells[0].text = str(row_data['srNo'])
        row_cells[1].text = date_str
        row_cells[2].text = row_data.get('taskDetails', '—')
        row_cells[3].text = row_data.get('status', '—')
        row_cells[4].text = row_data.get('remark', '—')
        
        # Set font size for all cells
        for cell in row_cells:
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    run.font.size = Pt(8)
        
        # Center SR. No. and set alignment
        row_cells[0].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        for i in range(1, 5):
            row_cells[i].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.LEFT
        
        # Set borders for all cells
        for cell in row_cells:
            set_cell_border(cell, top='single', left='single', bottom='single', right='single')
    
    doc.add_paragraph()
    doc.add_paragraph()
    
    # Signature section - using table for side-by-side layout (matching PDF)
    signature_table = doc.add_table(rows=1, cols=2)
    signature_table.columns[0].width = Inches(3)
    signature_table.columns[1].width = Inches(3)
    
    # Employee signature (left cell)
    emp_cell = signature_table.rows[0].cells[0]
    emp_para1 = emp_cell.paragraphs[0]
    emp_run1 = emp_para1.add_run(data['employeeName'])
    emp_run1.bold = True
    emp_run1.font.size = Pt(9)
    
    if data.get('employeeDesignation'):
        emp_para2 = emp_cell.add_paragraph()
        emp_run2 = emp_para2.add_run(f"Designation: {data['employeeDesignation']}")
        emp_run2.font.size = Pt(9)
    
    emp_para3 = emp_cell.add_paragraph()
    emp_run3 = emp_para3.add_run("M/s RAMTECH Software Solution Pvt. Ltd.")
    emp_run3.font.size = Pt(9)
    
    emp_cell.add_paragraph()
    
    # Signature line for employee
    sig_line_emp = emp_cell.add_paragraph()
    sig_run_emp = sig_line_emp.add_run("_________________")
    sig_run_emp.font.size = Pt(9)
    sig_label_emp = emp_cell.add_paragraph()
    sig_label_run = sig_label_emp.add_run("Signature")
    sig_label_run.font.size = Pt(9)
    
    # Manager signature (right cell)
    mgr_cell = signature_table.rows[0].cells[1]
    mgr_para1 = mgr_cell.paragraphs[0]
    mgr_run1 = mgr_para1.add_run(data['managerName'])
    mgr_run1.bold = True
    mgr_run1.font.size = Pt(9)
    mgr_para1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    
    if data.get('managerDesignation'):
        mgr_para2 = mgr_cell.add_paragraph()
        mgr_run2 = mgr_para2.add_run(data['managerDesignation'])
        mgr_run2.font.size = Pt(9)
        mgr_para2.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    
    mgr_cell.add_paragraph()
    
    # Signature line for manager
    sig_line_mgr = mgr_cell.add_paragraph()
    sig_run_mgr = sig_line_mgr.add_run("_________________")
    sig_run_mgr.font.size = Pt(9)
    sig_line_mgr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    sig_label_mgr = mgr_cell.add_paragraph()
    sig_label_run_mgr = sig_label_mgr.add_run("Signature")
    sig_label_run_mgr.font.size = Pt(9)
    sig_label_mgr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    
    # Save to buffer
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer


def generate_leave_letter_pdf(data):
    """Generate Leave Letter as PDF"""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=1*inch, bottomMargin=1*inch)
    
    elements = []
    styles = getSampleStyleSheet()
    
    # Normal style
    normal_style = ParagraphStyle(
        'NormalStyle',
        parent=styles['Normal'],
        fontSize=11,
        leading=14,
        alignment=TA_LEFT
    )
    
    # To section
    elements.append(Paragraph("To,", normal_style))
    elements.append(Spacer(1, 0.1*inch))
    elements.append(Paragraph(f"The Manager - {data.get('managerName', 'Manager')}", normal_style))
    if data.get('designation'):
        elements.append(Paragraph(data['designation'], normal_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # Subject
    subject_text = f"<b>Subject:</b> Request for {data.get('leaveType', 'Leave')}"
    elements.append(Paragraph(subject_text, normal_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # Salutation
    elements.append(Paragraph(f"Dear {data.get('managerName', 'Sir/Madam')},", normal_style))
    elements.append(Spacer(1, 0.1*inch))
    
    # Letter body
    letter_body = data.get('letter', '')
    for paragraph in letter_body.split('\n\n'):
        if paragraph.strip():
            elements.append(Paragraph(paragraph.strip(), normal_style))
            elements.append(Spacer(1, 0.1*inch))
    
    elements.append(Spacer(1, 0.2*inch))
    
    # Closing
    elements.append(Paragraph("Best regards,", normal_style))
    elements.append(Spacer(1, 0.2*inch))
    elements.append(Paragraph(f"<b>{data.get('employeeName', '')}</b>", normal_style))
    if data.get('employeeId'):
        elements.append(Paragraph(f"Employee ID: {data['employeeId']}", normal_style))
    if data.get('designation'):
        elements.append(Paragraph(data['designation'], normal_style))
    if data.get('date'):
        date_str = datetime.fromisoformat(data['date']).strftime('%d %B %Y')
        elements.append(Paragraph(f"Date: {date_str}", normal_style))
    
    doc.build(elements)
    buffer.seek(0)
    return buffer


def generate_leave_letter_docx(data):
    """Generate Leave Letter as DOCX"""
    doc = Document()
    
    # Set margins
    sections = doc.sections
    for section in sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)
    
    # To section
    doc.add_paragraph("To,")
    doc.add_paragraph(f"The Manager - {data.get('managerName', 'Manager')}")
    if data.get('designation'):
        doc.add_paragraph(data['designation'])
    doc.add_paragraph()
    
    # Subject
    subject_para = doc.add_paragraph()
    subject_run = subject_para.add_run(f"Subject: Request for {data.get('leaveType', 'Leave')}")
    subject_run.bold = True
    doc.add_paragraph()
    
    # Salutation
    doc.add_paragraph(f"Dear {data.get('managerName', 'Sir/Madam')},")
    doc.add_paragraph()
    
    # Letter body
    letter_body = data.get('letter', '')
    for paragraph in letter_body.split('\n\n'):
        if paragraph.strip():
            doc.add_paragraph(paragraph.strip())
    
    doc.add_paragraph()
    
    # Closing
    doc.add_paragraph("Best regards,")
    doc.add_paragraph()
    
    name_para = doc.add_paragraph()
    name_run = name_para.add_run(data.get('employeeName', ''))
    name_run.bold = True
    
    if data.get('employeeId'):
        doc.add_paragraph(f"Employee ID: {data['employeeId']}")
    if data.get('designation'):
        doc.add_paragraph(data['designation'])
    if data.get('date'):
        date_str = datetime.fromisoformat(data['date']).strftime('%d %B %Y')
        doc.add_paragraph(f"Date: {date_str}")
    
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer


@app.route('/api/generate-mpr-pdf', methods=['POST'])
def generate_mpr_pdf_endpoint():
    """Generate MPR PDF endpoint"""
    try:
        data = request.json
        pdf_buffer = generate_mpr_pdf(data)
        
        filename = f"MPR_{data['monthName']}_{data['year']}.pdf"
        return send_file(
            pdf_buffer,
            mimetype='application/pdf',
            as_attachment=True,
            download_name=filename
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/generate-mpr-docx', methods=['POST'])
def generate_mpr_docx_endpoint():
    """Generate MPR DOCX endpoint"""
    try:
        data = request.json
        docx_buffer = generate_mpr_docx(data)
        
        filename = f"MPR_{data['monthName']}_{data['year']}.docx"
        return send_file(
            docx_buffer,
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            as_attachment=True,
            download_name=filename
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/generate-leave-letter-pdf', methods=['POST'])
def generate_leave_letter_pdf_endpoint():
    """Generate Leave Letter PDF endpoint"""
    try:
        data = request.json
        pdf_buffer = generate_leave_letter_pdf(data)
        
        filename = f"Leave_Letter_{data.get('employeeName', 'Employee').replace(' ', '_')}_{data.get('startDate', 'date')}.pdf"
        return send_file(
            pdf_buffer,
            mimetype='application/pdf',
            as_attachment=True,
            download_name=filename
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/generate-leave-letter-docx', methods=['POST'])
def generate_leave_letter_docx_endpoint():
    """Generate Leave Letter DOCX endpoint"""
    try:
        data = request.json
        docx_buffer = generate_leave_letter_docx(data)
        
        filename = f"Leave_Letter_{data.get('employeeName', 'Employee').replace(' ', '_')}_{data.get('startDate', 'date')}.docx"
        return send_file(
            docx_buffer,
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            as_attachment=True,
            download_name=filename
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({'status': 'ok'})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)

