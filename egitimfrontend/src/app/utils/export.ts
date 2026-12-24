import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Message } from './chat';

export interface ExportOptions {
  format: 'pdf' | 'image';
  includeTimestamps?: boolean;
  includeStats?: boolean;
}

// Turkish month names for date formatting
const turkishMonths = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

// Format date in Turkish
function formatTurkishDate(date: Date): string {
  const day = date.getDate();
  const month = turkishMonths[date.getMonth()];
  const year = date.getFullYear();
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

// Simple text wrapping using jsPDF's built-in method - no text processing needed with proper font
function wrapText(pdf: jsPDF, text: string, maxWidth: number): string[] {
  // Just normalize and use the text as-is - Roboto font handles Turkish characters
  const normalized = text.normalize('NFC');
  return pdf.splitTextToSize(normalized, maxWidth);
}

// Load font properly for jsPDF with better error handling
async function loadRobotoFont(): Promise<string | null> {
  try {
    const response = await fetch('/fonts/Roboto-Regular.ttf');
    
    if (!response.ok) {
      throw new Error(`Font fetch failed: ${response.status} ${response.statusText}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    
    // Convert ArrayBuffer to base64 the proper way for jsPDF
    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    const len = bytes.byteLength;
    
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    
    const base64 = btoa(binary);
    
    return base64;
    } catch (error) {
    console.error('Font loading failed:', error);
    return null;
  }
}

export class ChatExporter {
  static async exportAsPDF(messages: Message[], options: ExportOptions = { format: 'pdf' }) {
    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      // === Load and embed Roboto for full Turkish glyph support ===
      const robotoBase64 = await loadRobotoFont();
      let fontLoaded = false;
      
      if (robotoBase64) {
        try {
          pdf.addFileToVFS('Roboto-Regular.ttf', robotoBase64);
          pdf.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
          pdf.setFont('Roboto', 'normal');
          fontLoaded = true;
        } catch (fontError) {
          console.error('Failed to embed Roboto font:', fontError);
        }
      }
      
      if (!fontLoaded) {
        console.warn('Using fallback font: helvetica');
        pdf.setFont('helvetica', 'normal');
      }
      
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      const contentWidth = pageWidth - margin * 2;
      const lineHeight = 7;

      // Document metadata
      pdf.setProperties({
        title: 'AI Rehberim Sohbet Kaydı',
        subject: 'Sohbet Dışa Aktarma',
        author: 'AI Rehberim',
        keywords: 'sohbet, dışa aktarma, türkçe',
        creator: 'AI Rehberim',
      });

      // Header
      let y = margin;
      pdf.setFontSize(18);
      pdf.setTextColor(40);
      pdf.text('AI Rehberim Sohbet Kaydı', margin, y);
      y += lineHeight * 1.5;

      pdf.setFontSize(10);
      pdf.setTextColor(100);
      pdf.text(`Dışa aktarma tarihi: ${formatTurkishDate(new Date())}`, margin, y);
      y += lineHeight * 1.5;

      if (options.includeStats) {
        const userCount = messages.filter(m => m.isUser).length;
        const aiCount = messages.length - userCount;
        pdf.setFontSize(10);
        pdf.setTextColor(30, 144, 255);
        pdf.text(
          `Toplam: ${messages.length} | Kullanıcı: ${userCount} | AI: ${aiCount}`,
          margin,
          y
        );
        y += lineHeight * 1.5;
      }

      // Divider
      pdf.setDrawColor(200);
      pdf.setLineWidth(0.5);
      pdf.line(margin, y, pageWidth - margin, y);
      y += lineHeight;

      // Messages
      for (const msg of messages) {
        // New page if needed
        if (y > pageHeight - margin - 30) {
          pdf.addPage();
          y = margin;
        }

        // Role label
        pdf.setFontSize(11);
        const [r, g, b] = msg.isUser
          ? [30, 144, 255]   // blue for user
          : [128, 0, 128];   // purple for AI
        pdf.setTextColor(r, g, b);
        pdf.text(msg.isUser ? 'Kullanıcı' : 'AI Rehberim', margin, y);

        // Timestamp
        if (options.includeTimestamps) {
          const ts = msg.timestamp.toLocaleTimeString('tr-TR', {
            hour: '2-digit', 
            minute: '2-digit',
          });
          pdf.setFontSize(8);
          pdf.setTextColor(120);
          pdf.text(ts, pageWidth - margin - 20, y);
        }

        y += lineHeight;

        // Content
          pdf.setFontSize(10);
          pdf.setTextColor(31, 41, 55);
        const lines = wrapText(pdf, msg.text, contentWidth);
        for (const line of lines) {
          if (y > pageHeight - margin - 20) {
            pdf.addPage();
            y = margin;
          }
          pdf.text(line, margin + 5, y);
          y += lineHeight;
        }

        y += lineHeight * 0.5;
      }

      // Footer
      const pageCount = pdf.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        pdf.setFontSize(8);
        pdf.setTextColor(150);
        pdf.text(
          `AI Rehberim tarafından oluşturulmuştur — Sayfa ${i}/${pageCount}`,
          pageWidth / 2,
          pageHeight - margin / 2,
          { align: 'center' }
        );
      }

      // Save
      const today = new Date();
      const dateStr = `${today.getDate().toString().padStart(2, '0')}-${(today.getMonth()+1)
        .toString().padStart(2, '0')}-${today.getFullYear()}`;
      const filename = `AI-Rehberim-Sohbet-${dateStr}.pdf`;
      pdf.save(filename);

      return { success: true, fileName: filename };
    } catch (err) {
      console.error('PDF dışa aktarma hatası:', err);
      return { success: false, error: 'PDF dışa aktarma başarısız oldu' };
    }
  }

  static async exportAsImage(elementId = 'chat-messages') {
    try {
      const el = document.getElementById(elementId);
      if (!el) throw new Error('Sohbet öğesi bulunamadı');

      // Clone for high-quality render
      const clone = el.cloneNode(true) as HTMLElement;
      clone.style.maxHeight = 'none';
      clone.style.overflow = 'visible';

      const container = document.createElement('div');
      container.style.position = 'fixed';
      container.style.top = '-9999px';
      container.appendChild(clone);
      document.body.appendChild(container);

      const canvas = await html2canvas(clone, {
        backgroundColor: null,
        scale: 2,
        useCORS: true,
      });

      document.body.removeChild(container);

      const link = document.createElement('a');
      const today = new Date();
      const dateStr = `${today.getDate().toString().padStart(2,'0')}-${(today.getMonth()+1)
        .toString().padStart(2,'0')}-${today.getFullYear()}`;
      link.download = `AI-Rehberim-Sohbet-${dateStr}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      return { success: true, fileName: link.download };
    } catch (err) {
      console.error('Görsel dışa aktarma hatası:', err);
      return { success: false, error: 'Görsel dışa aktarma başarısız oldu' };
    }
  }

  static async exportAsJSON(messages: Message[]) {
    try {
      const data = {
        exportDate: formatTurkishDate(new Date()),
        messages: messages.map(m => ({
          role: m.isUser ? 'kullanici' : 'asistan',
          content: m.text,
          timestamp: m.timestamp.toISOString(),
        })),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const today = new Date();
      const dateStr = `${today.getDate().toString().padStart(2,'0')}-${(today.getMonth()+1)
        .toString().padStart(2,'0')}-${today.getFullYear()}`;
      link.download = `AI-Rehberim-Sohbet-${dateStr}.json`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      return { success: true, fileName: link.download };
    } catch (err) {
      console.error('JSON dışa aktarma hatası:', err);
      return { success: false, error: 'JSON dışa aktarma başarısız oldu' };
    }
  }
} 