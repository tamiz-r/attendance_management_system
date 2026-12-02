import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

// Export JSON data to Excel sheet
export function exportToExcel(data: any[], fileName: string) {
  try {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Report');
    XLSX.writeFile(workbook, `${fileName}.xlsx`);
  } catch (error) {
    console.error("Failed to export Excel report:", error);
    alert("An error occurred during Excel export.");
  }
}

// Export structural table data to PDF document
export function exportToPDF(
  headers: string[], 
  rows: any[][], 
  title: string, 
  fileName: string
) {
  try {
    const doc = new jsPDF() as any;
    
    // Set school title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(30, 41, 59); // Slate-800
    doc.text(title, 14, 20);
    
    // Sub-header details
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139); // Slate-500
    doc.text(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 14, 26);
    doc.text("Kalam Tuition Centre Attendance System", 14, 30);
    
    // Draw horizontal separator line
    doc.setDrawColor(226, 232, 240); // Slate-200
    doc.line(14, 34, 196, 34);

    // Render Table
    doc.autoTable({
      head: [headers],
      body: rows,
      startY: 38,
      theme: 'striped',
      headStyles: { 
        fillColor: [109, 40, 217], // Primary-700 / Violet-700
        textColor: [255, 255, 255],
        fontSize: 10,
        fontStyle: 'bold',
        halign: 'left'
      },
      bodyStyles: { 
        fontSize: 9,
        textColor: [51, 65, 85] // Slate-700
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252] // Slate-50
      },
      margin: { top: 38, left: 14, right: 14 },
      styles: { overflow: 'linebreak', cellPadding: 3 }
    });

    // Save report
    doc.save(`${fileName}.pdf`);
  } catch (error) {
    console.error("Failed to export PDF report:", error);
    alert("An error occurred during PDF generation.");
  }
}
