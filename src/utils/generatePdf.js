// Import jsPDF and autoTable with dynamic imports
let jsPDF;
let autoTable;

// Initialize jsPDF and autoTable when needed
const initPdf = async () => {
  if (!jsPDF) {
    const jspdfModule = await import('jspdf');
    jsPDF = jspdfModule.jsPDF;
    autoTable = (await import('jspdf-autotable')).default;
  }
  return { jsPDF, autoTable };
};

// Logo from public directory
const logoUrl = '/logo192.png';

export const generateLicensePdf = async (title, data, existingDoc = null) => {
  // Initialize PDF libraries
  const { jsPDF: JSPDF, autoTable } = await initPdf();
  
  // Use existing PDF document or create a new one
  const doc = existingDoc || new JSPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  
  // Add autoTable to the document instance
  doc.autoTable = autoTable;

  // Amazon-style header
  const headerHeight = 50;
  
  // Main header with solid color
  doc.setFillColor(25, 50, 75); // Dark blue color similar to Amazon's header
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), headerHeight, 'F');
  
  // Add logo
  try {
    doc.addImage(logoUrl, 'PNG', 15, 10, 30, 30); // Using 1:1 aspect ratio
  } catch (e) {
    console.error('Error adding logo:', e);
    // Fallback to text if logo fails to load
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text('EDA License Manager', 15, 25);
  }
  
  // Add report title and date
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255, 0.9);
  doc.text(title, 15, 40);
  
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 
    doc.internal.pageSize.getWidth() - 15, 
    40, 
    { align: 'right' }
  );
  
  // Add a subtle divider
  doc.setDrawColor(255, 153, 0); // Amazon orange
  doc.setLineWidth(0.5);
  doc.line(15, headerHeight + 10, doc.internal.pageSize.getWidth() - 15, headerHeight + 10);

  // Add summary section with cards
  const startY = headerHeight + 20;
  const cardWidth = (doc.internal.pageSize.getWidth() - 45) / 4;
  const cardHeight = 40;
  const cardMargin = 5;
  
  // Helper function to create summary card
  const addSummaryCard = (x, y, title, value, color) => {
    // Card background
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(221, 221, 221);
    doc.roundedRect(x, y, cardWidth, cardHeight, 3, 3, 'FD');
    
    // Title
    doc.setFontSize(10);
    doc.setTextColor(118, 118, 118);
    doc.text(title, x + 10, y + 10);
    
    // Value
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 17, 17); // Amazon dark text
    doc.text(value.toString(), x + 10, y + 25);
    
    // Bottom accent
    doc.setFillColor(color);
    doc.rect(x, y + cardHeight - 3, cardWidth, 3, 'F');
  };
  
  // Add summary cards
  addSummaryCard(15, startY, 'Total Licenses', data.totalLicenses, '#FF9900');
  addSummaryCard(15 + cardWidth + cardMargin, startY, 'In Use', data.totalInUse, '#146eb4');
  addSummaryCard(15 + (cardWidth + cardMargin) * 2, startY, 'Available', data.totalAvailable, '#0f7a3a');
  addSummaryCard(15 + (cardWidth + cardMargin) * 3, startY, 'Utilization', `${data.utilization}%`, '#e47911');
  
  // Add a small space after cards
  const afterCardsY = startY + cardHeight + 15;

  // Add details section with styled header
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 17, 17);
  doc.text('License Details', 15, afterCardsY);
  
  // Add a subtle divider under the header
  doc.setDrawColor(221, 221, 221);
  doc.setLineWidth(0.5);
  doc.line(15, afterCardsY + 5, doc.internal.pageSize.getWidth() - 15, afterCardsY + 5);
  
  // Prepare data for the table
  const tableData = data.features.map(feature => {
    const utilization = Math.round((feature.inUse / feature.total) * 100);
    const isExpired = new Date(feature.expiry) < new Date();
    const isExpiringSoon = !isExpired && (new Date(feature.expiry) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
    
    let status = 'Active';
    let statusColor = '#0f7a3a'; // Green
    
    if (isExpired) {
      status = 'Expired';
      statusColor = '#d13212'; // Red
    } else if (isExpiringSoon) {
      status = 'Expiring Soon';
      statusColor = '#e47911'; // Orange
    }
    
    return {
      feature: feature.feature,
      tool: feature.tool,
      version: feature.version || '-',
      total: feature.total,
      inUse: feature.inUse,
      available: feature.available,
      utilization: utilization,
      status: status,
      statusColor: statusColor
    };
  });

  // Add main data table with custom styling
  doc.autoTable({
    startY: afterCardsY + 15,
    head: [
      [
        { content: 'Feature', styles: { textColor: [255, 255, 255], fontStyle: 'bold' } },
        { content: 'Tool', styles: { textColor: [255, 255, 255], fontStyle: 'bold' } },
        { content: 'Version', styles: { textColor: [255, 255, 255], fontStyle: 'bold' } },
        { content: 'Total', styles: { textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } },
        { content: 'In Use', styles: { textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } },
        { content: 'Available', styles: { textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } },
        { content: 'Utilization', styles: { textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } },
        { content: 'Status', styles: { textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } }
      ]
    ],
    body: tableData.map(item => [
      item.feature,
      item.tool,
      item.version,
      { content: item.total.toString(), styles: { halign: 'center' } },
      { content: item.inUse.toString(), styles: { halign: 'center' } },
      { content: item.available.toString(), styles: { halign: 'center' } },
      { 
        content: item.utilization + '%', 
        styles: { 
          halign: 'center',
          textColor: item.utilization > 80 ? [193, 18, 31] : // Red for high utilization
                    item.utilization > 60 ? [216, 158, 0] : // Yellow for medium
                    [0, 122, 52] // Green for low
        } 
      },
      { 
        content: item.status, 
        styles: { 
          fillColor: item.status === 'Active' ? [232, 244, 234] :
                    item.status === 'Expiring Soon' ? [254, 245, 231] :
                    [253, 232, 227],
          textColor: item.status === 'Active' ? [15, 122, 52] :
                    item.status === 'Expiring Soon' ? [228, 121, 17] :
                    [209, 50, 18],
          fontStyle: 'bold',
          halign: 'center',
          cellPadding: 3,
          lineWidth: 0,
          lineColor: [255, 255, 255]
        } 
      }
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: [34, 47, 62], // Amazon navy blue
      textColor: 255,
      fontStyle: 'bold',
      lineWidth: 0,
      cellPadding: 8,
      fontSize: 9
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255]
    },
    styles: {
      fontSize: 9,
      cellPadding: 8,
      overflow: 'linebreak',
      lineColor: [238, 238, 238],
      lineWidth: 0.5,
      font: 'helvetica',
      textColor: [15, 17, 17],
      minCellHeight: 12
    },
    columnStyles: {
      0: { cellWidth: 'auto', fontStyle: 'bold' }, // Feature name bold
      1: { cellWidth: 'auto' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 'auto', halign: 'center' },
      4: { cellWidth: 'auto', halign: 'center' },
      5: { cellWidth: 'auto', halign: 'center' },
      6: { cellWidth: 'auto', halign: 'center' },
      7: { cellWidth: 'auto', halign: 'center' }
    },
    didDrawPage: function(data) {
      // Add page number to footer
      const pageCount = doc.internal.getNumberOfPages();
      const currentPage = data.pageCount;
      
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text(
        `Page ${currentPage} of ${pageCount}`,
        doc.internal.pageSize.getWidth() - 15,
        doc.internal.pageSize.getHeight() - 10,
        { align: 'right' }
      );
      
      // Add a subtle footer line
      doc.setDrawColor(221, 221, 221);
      doc.setLineWidth(0.5);
      doc.line(
        15, 
        doc.internal.pageSize.getHeight() - 15, 
        doc.internal.pageSize.getWidth() - 15, 
        doc.internal.pageSize.getHeight() - 15
      );
      
      // Add a small watermark
      doc.setFontSize(40);
      doc.setTextColor(245, 247, 250);
      doc.setFont('helvetica', 'bold');
      doc.text(
        'EDA',
        doc.internal.pageSize.getWidth() / 2,
        doc.internal.pageSize.getHeight() / 2,
        { align: 'center', opacity: 0.1, angle: 45 }
      );
    }
  });

  // Only save if this is a new document (not being used in combined export)
  if (!existingDoc) {
    doc.save(`eda_license_report_${new Date().toISOString().split('T')[0]}.pdf`);
  }
};
