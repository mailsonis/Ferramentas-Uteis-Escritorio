import { jsPDF } from 'jspdf';
import { ImageFileItem, ImageToPdfConfig, TextToPdfConfig, ImagesPerPage } from '../types';

// Page dimensions in mm [width, height] in portrait
export const PAGE_DIMENSIONS: Record<string, [number, number]> = {
  a4: [210, 297],
  letter: [215.9, 279.4],
  legal: [215.9, 355.6],
};

export const MARGIN_SIZES: Record<string, number> = {
  none: 0,
  small: 10,
  large: 20,
};

/**
 * Creates an oriented/rotated canvas for an image item to ensure
 * clean rendering in jsPDF with full aspect ratio preservation.
 */
async function getRotatedImageData(item: ImageFileItem): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const rotation = ((item.rotation % 360) + 360) % 360;
      if (rotation === 0) {
        resolve({ dataUrl: item.dataUrl, width: img.naturalWidth, height: img.naturalHeight });
        return;
      }

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: item.dataUrl, width: img.naturalWidth, height: img.naturalHeight });
        return;
      }

      if (rotation === 90 || rotation === 270) {
        canvas.width = img.naturalHeight;
        canvas.height = img.naturalWidth;
      } else {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.95),
        width: canvas.width,
        height: canvas.height,
      });
    };
    img.onerror = (err) => reject(err);
    img.src = item.dataUrl;
  });
}

/**
 * Generates a PDF from multiple images with configurable images-per-page (1, 2, 3, 4)
 */
export async function generateImagesPdf(
  images: ImageFileItem[],
  config: ImageToPdfConfig,
  onProgress?: (progress: number) => void
): Promise<{ blob: Blob; url: string; filename: string }> {
  if (images.length === 0) {
    throw new Error('Nenhuma imagem fornecida para conversão.');
  }

  const [baseW, baseH] = PAGE_DIMENSIONS[config.pageSize] || PAGE_DIMENSIONS.a4;
  const isPortrait = config.orientation === 'portrait';
  const pageWidth = isPortrait ? baseW : baseH;
  const pageHeight = isPortrait ? baseH : baseW;
  const margin = MARGIN_SIZES[config.margin] ?? 10;
  const gap = config.margin === 'none' ? 0 : 4; // spacing between multiple images on same page

  const doc = new jsPDF({
    orientation: isPortrait ? 'p' : 'l',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });

  const processedImages = [];
  for (let i = 0; i < images.length; i++) {
    const processed = await getRotatedImageData(images[i]);
    processedImages.push(processed);
    if (onProgress) {
      onProgress(Math.round(((i + 1) / (images.length * 2)) * 100));
    }
  }

  const perPage = config.imagesPerPage; // 1, 2, 3, or 4
  const totalPages = Math.ceil(processedImages.length / perPage);

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    if (pageIdx > 0) {
      doc.addPage([pageWidth, pageHeight], isPortrait ? 'p' : 'l');
    }

    const startImgIdx = pageIdx * perPage;
    const pageImgs = processedImages.slice(startImgIdx, startImgIdx + perPage);

    // Calculate slots for the current page
    const slots = calculateSlots(pageImgs.length, perPage, pageWidth, pageHeight, margin, gap, isPortrait);

    for (let slotIdx = 0; slotIdx < pageImgs.length; slotIdx++) {
      const img = pageImgs[slotIdx];
      const slot = slots[slotIdx];

      // Fit image into slot while preserving aspect ratio
      const imgAspect = img.width / img.height;
      const slotAspect = slot.width / slot.height;

      let drawW = slot.width;
      let drawH = slot.height;
      let drawX = slot.x;
      let drawY = slot.y;

      if (config.fitMode === 'contain') {
        if (imgAspect > slotAspect) {
          // Image is wider than slot
          drawW = slot.width;
          drawH = slot.width / imgAspect;
          drawY = slot.y + (slot.height - drawH) / 2;
        } else {
          // Image is taller than slot
          drawH = slot.height;
          drawW = slot.height * imgAspect;
          drawX = slot.x + (slot.width - drawW) / 2;
        }
      }

      // Determine image format (JPEG / PNG)
      const format = img.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(img.dataUrl, format, drawX, drawY, drawW, drawH, undefined, 'FAST');
    }

    if (onProgress) {
      onProgress(50 + Math.round(((pageIdx + 1) / totalPages) * 50));
    }
  }

  const filename = config.filename.endsWith('.pdf') ? config.filename : `${config.filename || 'imagens_convertidas'}.pdf`;
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);

  return { blob, url, filename };
}

export interface Slot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function calculateSlots(
  imgCount: number,
  perPageTarget: ImagesPerPage,
  pageWidth: number,
  pageHeight: number,
  margin: number,
  gap: number,
  isPortrait: boolean
): Slot[] {
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;
  const startX = margin;
  const startY = margin;

  if (perPageTarget === 1) {
    return [{ x: startX, y: startY, width: contentWidth, height: contentHeight }];
  }

  if (perPageTarget === 2) {
    if (isPortrait) {
      // 2 vertical rows
      const slotH = (contentHeight - gap) / 2;
      return [
        { x: startX, y: startY, width: contentWidth, height: slotH },
        { x: startX, y: startY + slotH + gap, width: contentWidth, height: slotH },
      ];
    } else {
      // 2 horizontal columns
      const slotW = (contentWidth - gap) / 2;
      return [
        { x: startX, y: startY, width: slotW, height: contentHeight },
        { x: startX + slotW + gap, y: startY, width: slotW, height: contentHeight },
      ];
    }
  }

  if (perPageTarget === 3) {
    if (isPortrait) {
      // 3 vertical rows
      const slotH = (contentHeight - gap * 2) / 3;
      return [
        { x: startX, y: startY, width: contentWidth, height: slotH },
        { x: startX, y: startY + slotH + gap, width: contentWidth, height: slotH },
        { x: startX, y: startY + (slotH + gap) * 2, width: contentWidth, height: slotH },
      ];
    } else {
      // 3 horizontal columns
      const slotW = (contentWidth - gap * 2) / 3;
      return [
        { x: startX, y: startY, width: slotW, height: contentHeight },
        { x: startX + slotW + gap, y: startY, width: slotW, height: contentHeight },
        { x: startX + (slotW + gap) * 2, y: startY, width: slotW, height: contentHeight },
      ];
    }
  }

  // 4 images per page -> 2x2 grid
  const slotW = (contentWidth - gap) / 2;
  const slotH = (contentHeight - gap) / 2;

  return [
    { x: startX, y: startY, width: slotW, height: slotH }, // Top-Left
    { x: startX + slotW + gap, y: startY, width: slotW, height: slotH }, // Top-Right
    { x: startX, y: startY + slotH + gap, width: slotW, height: slotH }, // Bottom-Left
    { x: startX + slotW + gap, y: startY + slotH + gap, width: slotW, height: slotH }, // Bottom-Right
  ];
}

/**
 * Generates a clean PDF from raw or formatted text with automatic pagination
 */
export function generateTextPdf(
  text: string,
  config: TextToPdfConfig
): { blob: Blob; url: string; filename: string } {
  const [baseW, baseH] = PAGE_DIMENSIONS[config.pageSize] || PAGE_DIMENSIONS.a4;
  const isPortrait = config.orientation === 'portrait';
  const pageWidth = isPortrait ? baseW : baseH;
  const pageHeight = isPortrait ? baseH : baseW;
  const margin = MARGIN_SIZES[config.margin] ?? 15;

  const doc = new jsPDF({
    orientation: isPortrait ? 'p' : 'l',
    unit: 'mm',
    format: [pageWidth, pageHeight],
  });

  const contentWidth = pageWidth - margin * 2;
  const topMargin = config.headerText ? margin + 12 : margin;
  const bottomMargin = config.includePageNumbers || config.footerText ? margin + 12 : margin;
  const usableHeight = pageHeight - topMargin - bottomMargin;

  doc.setFont(config.fontFamily, 'normal');
  doc.setFontSize(config.fontSize);
  doc.setTextColor(config.textColor || '#1f2937');

  // Calculate line spacing in mm
  // 1 pt ≈ 0.352778 mm
  const ptToMm = 0.352778;
  const lineHeightMm = config.fontSize * config.lineHeight * ptToMm;

  // Split text by lines and wrap by available width
  const paragraphs = text.split('\n');
  const allLines: string[] = [];

  for (const para of paragraphs) {
    if (para.trim() === '') {
      allLines.push('');
    } else {
      const wrapped = doc.splitTextToSize(para, contentWidth);
      allLines.push(...wrapped);
    }
  }

  const linesPerPage = Math.max(1, Math.floor(usableHeight / lineHeightMm));
  const totalPages = Math.max(1, Math.ceil(allLines.length / linesPerPage));

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    if (pageNum > 1) {
      doc.addPage([pageWidth, pageHeight], isPortrait ? 'p' : 'l');
    }

    // Header
    if (config.headerText) {
      doc.setFontSize(9);
      doc.setTextColor('#6b7280');
      doc.text(config.headerText, margin, margin + 4);
      doc.setDrawColor('#e5e7eb');
      doc.setLineWidth(0.2);
      doc.line(margin, margin + 6, pageWidth - margin, margin + 6);
    }

    // Body Text
    doc.setFont(config.fontFamily, 'normal');
    doc.setFontSize(config.fontSize);
    doc.setTextColor(config.textColor || '#1f2937');

    const startIndex = (pageNum - 1) * linesPerPage;
    const pageLines = allLines.slice(startIndex, startIndex + linesPerPage);

    let currentY = topMargin + lineHeightMm;

    for (const line of pageLines) {
      if (line !== '') {
        if (config.textAlign === 'center') {
          doc.text(line, pageWidth / 2, currentY, { align: 'center' });
        } else if (config.textAlign === 'right') {
          doc.text(line, pageWidth - margin, currentY, { align: 'right' });
        } else {
          doc.text(line, margin, currentY);
        }
      }
      currentY += lineHeightMm;
    }

    // Footer & Page numbers
    if (config.includePageNumbers || config.footerText) {
      doc.setFontSize(9);
      doc.setTextColor('#9ca3af');
      doc.setDrawColor('#e5e7eb');
      doc.setLineWidth(0.2);
      doc.line(margin, pageHeight - margin - 6, pageWidth - margin, pageHeight - margin - 6);

      if (config.footerText) {
        doc.text(config.footerText, margin, pageHeight - margin - 2);
      }

      if (config.includePageNumbers) {
        const pageStr = `Página ${pageNum} de ${totalPages}`;
        doc.text(pageStr, pageWidth - margin, pageHeight - margin - 2, { align: 'right' });
      }
    }
  }

  const filename = config.filename.endsWith('.pdf') ? config.filename : `${config.filename || 'documento'}.pdf`;
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);

  return { blob, url, filename };
}

/**
 * Triggers standard browser file download for a Blob
 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
