import React, { useState } from 'react';
import { 
  ChevronLeft, ChevronRight, Eye, Maximize2, 
  Layers, Grid, FileText, CheckCircle2, RotateCw, ZoomIn
} from 'lucide-react';
import { ImageFileItem, ImageToPdfConfig, ImagesPerPage } from '../types';
import { PAGE_DIMENSIONS, MARGIN_SIZES, calculateSlots, Slot } from '../utils/pdfGenerator';

interface ImageSheetPreviewProps {
  images: ImageFileItem[];
  config: ImageToPdfConfig;
  onOpenFullscreen?: () => void;
}

export const ImageSheetPreview: React.FC<ImageSheetPreviewProps> = ({
  images,
  config,
  onOpenFullscreen,
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [showMarginGuide, setShowMarginGuide] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');

  const [baseW, baseH] = PAGE_DIMENSIONS[config.pageSize] || PAGE_DIMENSIONS.a4;
  const isPortrait = config.orientation === 'portrait';
  const pageWidth = isPortrait ? baseW : baseH;
  const pageHeight = isPortrait ? baseH : baseW;
  const margin = MARGIN_SIZES[config.margin] ?? 10;
  const gap = config.margin === 'none' ? 0 : 4;

  const perPage = config.imagesPerPage;
  const totalPages = Math.max(1, Math.ceil(images.length / perPage));

  // Ensure current page is within valid range
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const formatSizeName = (size: string) => {
    switch (size) {
      case 'a4': return 'A4';
      case 'letter': return 'Carta / Letter';
      case 'legal': return 'Ofício / Legal';
      default: return size.toUpperCase();
    }
  };

  const formatMarginName = (m: string) => {
    switch (m) {
      case 'none': return 'Sem Margem (0 mm)';
      case 'small': return 'Pequena (10 mm)';
      case 'large': return 'Grande (20 mm)';
      default: return m;
    }
  };

  // Render a single paper sheet
  const renderSheet = (pageNum: number, isThumbnail: boolean = false) => {
    const startIdx = (pageNum - 1) * perPage;
    const pageImages = images.slice(startIdx, startIdx + perPage);
    const slots = calculateSlots(pageImages.length, perPage, pageWidth, pageHeight, margin, gap, isPortrait);

    // Calculate sheet aspect ratio
    const aspectRatio = `${pageWidth} / ${pageHeight}`;

    return (
      <div 
        key={`sheet-page-${pageNum}`}
        className="flex flex-col items-center"
      >
        {/* Paper Sheet */}
        <div
          style={{ aspectRatio }}
          className={`w-full bg-white rounded-md shadow-lg border border-gray-200 relative overflow-hidden transition-all duration-300 select-none ${
            isThumbnail ? 'hover:ring-2 hover:ring-red-500 cursor-pointer' : ''
          }`}
          onClick={() => {
            if (isThumbnail) {
              setCurrentPage(pageNum);
              setViewMode('single');
            }
          }}
        >
          {/* Printable Margin Boundary Guide (dashed) */}
          {showMarginGuide && margin > 0 && (
            <div
              style={{
                position: 'absolute',
                left: `${(margin / pageWidth) * 100}%`,
                top: `${(margin / pageHeight) * 100}%`,
                width: `${((pageWidth - margin * 2) / pageWidth) * 100}%`,
                height: `${((pageHeight - margin * 2) / pageHeight) * 100}%`,
              }}
              className="border border-dashed border-red-300/70 pointer-events-none z-10"
              title="Área útil de impressão"
            />
          )}

          {/* Slots & Images */}
          {slots.map((slot, slotIdx) => {
            const img = pageImages[slotIdx];
            const globalImgIndex = startIdx + slotIdx + 1;

            const slotStyle: React.CSSProperties = {
              position: 'absolute',
              left: `${(slot.x / pageWidth) * 100}%`,
              top: `${(slot.y / pageHeight) * 100}%`,
              width: `${(slot.width / pageWidth) * 100}%`,
              height: `${(slot.height / pageHeight) * 100}%`,
            };

            if (!img) {
              // Empty slot placeholder on last page
              return (
                <div
                  key={`empty-slot-${slotIdx}`}
                  style={slotStyle}
                  className="flex items-center justify-center p-2"
                >
                  <div className="w-full h-full border border-dashed border-gray-200 rounded-sm bg-gray-50/50 flex flex-col items-center justify-center text-gray-300">
                    <Layers className="w-4 h-4 mb-0.5 opacity-40" />
                    <span className="text-[9px] font-medium opacity-50">Espaço Livre</span>
                  </div>
                </div>
              );
            }

            // Image slot
            return (
              <div
                key={img.id}
                style={slotStyle}
                className="p-1 sm:p-1.5 flex items-center justify-center overflow-hidden relative group"
              >
                {/* Photo container */}
                <div className="w-full h-full flex items-center justify-center relative">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    style={{
                      transform: `rotate(${img.rotation}deg)`,
                      maxHeight: '100%',
                      maxWidth: '100%',
                      objectFit: 'contain',
                    }}
                    className="transition-transform duration-200 drop-shadow-2xs"
                  />

                  {/* Little badge with image index */}
                  {!isThumbnail && (
                    <div className="absolute top-1 left-1 z-20 px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold opacity-75 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                      <span>#{globalImgIndex}</span>
                      {img.rotation > 0 && (
                        <span className="text-[9px] text-amber-300 flex items-center gap-0.5">
                          <RotateCw className="w-2.5 h-2.5" />
                          {img.rotation}°
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Page number footer indicator on paper */}
          <div className="absolute bottom-1 right-2 z-20 text-[9px] font-mono text-gray-400 select-none pointer-events-none">
            {pageNum} / {totalPages}
          </div>
        </div>

        {/* Caption below sheet */}
        <div className="mt-2 text-center">
          <span className="text-xs font-semibold text-gray-700">
            Folha {pageNum}
          </span>
          <span className="text-[11px] text-gray-400 block">
            {pageImages.length} {pageImages.length === 1 ? 'imagem' : 'imagens'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div id="image-sheet-preview-panel" className="bg-gray-50/90 rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-xs flex flex-col">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
            <Eye className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-gray-900">
                Prévia do Documento
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                Tempo Real
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Visualização fiel de acordo com as configurações selecionadas
            </p>
          </div>
        </div>

        {/* View Switchers & Actions */}
        <div className="flex items-center gap-2">
          {/* View mode toggle: Single vs All */}
          <div className="flex items-center bg-gray-200/70 p-0.5 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'single'
                  ? 'bg-white text-gray-900 shadow-xs font-bold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Folha Individual</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'all'
                  ? 'bg-white text-gray-900 shadow-xs font-bold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Todas ({totalPages})</span>
            </button>
          </div>

          {/* Toggle Margin Guide */}
          <button
            type="button"
            onClick={() => setShowMarginGuide(!showMarginGuide)}
            title={showMarginGuide ? 'Ocultar linhas de margem' : 'Exibir linhas de margem'}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
              showMarginGuide 
                ? 'bg-red-50 border-red-200 text-red-700' 
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-100'
            }`}
          >
            <span>Margens</span>
          </button>

          {/* Fullscreen Button */}
          {onOpenFullscreen && (
            <button
              type="button"
              onClick={onOpenFullscreen}
              title="Abrir pré-visualização ampliada em tela cheia"
              className="p-1.5 rounded-xl bg-white border border-gray-200 text-gray-700 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Config Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white rounded-xl border border-gray-200 text-xs text-gray-600 mb-4">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span>
            <strong>Formato:</strong> {formatSizeName(config.pageSize)} ({pageWidth} × {pageHeight} mm)
          </span>
          <span>•</span>
          <span>
            <strong>Orientação:</strong> {isPortrait ? 'Retrato' : 'Paisagem'}
          </span>
          <span>•</span>
          <span>
            <strong>Margem:</strong> {formatMarginName(config.margin)}
          </span>
          <span>•</span>
          <span>
            <strong>Por Folha:</strong> {perPage === 1 ? '1 foto' : `${perPage} fotos`}
          </span>
        </div>

        <span className="font-semibold text-red-600 text-[11px] bg-red-50 px-2 py-0.5 rounded-md">
          {totalPages} {totalPages === 1 ? 'folha total' : 'folhas totais'}
        </span>
      </div>

      {/* Main Preview Canvas */}
      {viewMode === 'single' ? (
        <div className="flex flex-col items-center justify-center">
          {/* Pagination Toolbar */}
          <div className="flex items-center justify-center gap-3 mb-4 w-full">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            <span className="text-xs font-bold text-gray-800 px-3 py-1 bg-white rounded-lg border border-gray-200 shadow-2xs">
              Folha {safeCurrentPage} de {totalPages}
            </span>

            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Próxima</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* The Sheet Container with responsive max-width */}
          <div className="w-full flex items-center justify-center p-2 sm:p-4 bg-gray-200/50 rounded-2xl border border-gray-200/80">
            <div className={`w-full ${isPortrait ? 'max-w-md sm:max-w-lg' : 'max-w-xl sm:max-w-2xl'}`}>
              {renderSheet(safeCurrentPage)}
            </div>
          </div>

          {/* Page Selector Dots / Thumbnails Strip if multiple pages */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1.5 mt-4 overflow-x-auto py-1 max-w-full">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setCurrentPage(num)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    num === safeCurrentPage
                      ? 'bg-red-600 text-white shadow-xs scale-105'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* All Pages Grid View */
        <div className="bg-gray-200/50 p-4 sm:p-6 rounded-2xl border border-gray-200/80 max-h-[600px] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <div key={pageNum}>
                {renderSheet(pageNum, true)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
