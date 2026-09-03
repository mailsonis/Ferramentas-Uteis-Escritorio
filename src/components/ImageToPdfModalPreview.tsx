import React, { useState } from 'react';
import { 
  X, Download, ChevronLeft, ChevronRight, Eye, 
  RotateCw, ZoomIn, ZoomOut, CheckCircle2, Sparkles, Layers
} from 'lucide-react';
import { ImageFileItem, ImageToPdfConfig } from '../types';
import { PAGE_DIMENSIONS, MARGIN_SIZES, calculateSlots } from '../utils/pdfGenerator';

interface ImageToPdfModalPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  images: ImageFileItem[];
  config: ImageToPdfConfig;
  onConvertAndDownload: () => void;
  isProcessing: boolean;
}

export const ImageToPdfModalPreview: React.FC<ImageToPdfModalPreviewProps> = ({
  isOpen,
  onClose,
  images,
  config,
  onConvertAndDownload,
  isProcessing,
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showMarginLines, setShowMarginLines] = useState<boolean>(true);

  if (!isOpen) return null;

  const [baseW, baseH] = PAGE_DIMENSIONS[config.pageSize] || PAGE_DIMENSIONS.a4;
  const isPortrait = config.orientation === 'portrait';
  const pageWidth = isPortrait ? baseW : baseH;
  const pageHeight = isPortrait ? baseH : baseW;
  const margin = MARGIN_SIZES[config.margin] ?? 10;
  const gap = config.margin === 'none' ? 0 : 4;

  const perPage = config.imagesPerPage;
  const totalPages = Math.max(1, Math.ceil(images.length / perPage));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startIdx = (safeCurrentPage - 1) * perPage;
  const pageImages = images.slice(startIdx, startIdx + perPage);
  const slots = calculateSlots(pageImages.length, perPage, pageWidth, pageHeight, margin, gap, isPortrait);
  const aspectRatio = `${pageWidth} / ${pageHeight}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[95vh] flex flex-col overflow-hidden shadow-2xl border border-gray-200">
        {/* Modal Top Header */}
        <div className="p-4 sm:px-6 border-b border-gray-200 flex items-center justify-between bg-gray-50/90">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm sm:text-base">
                Pré-visualização do Documento PDF
              </h3>
              <p className="text-xs text-gray-500">
                Folha {safeCurrentPage} de {totalPages} • {config.pageSize.toUpperCase()} ({pageWidth} × {pageHeight} mm) • {isPortrait ? 'Retrato' : 'Paisagem'} • {perPage} {perPage === 1 ? 'imagem por folha' : 'imagens por folha'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Download Button */}
            <button
              type="button"
              onClick={onConvertAndDownload}
              disabled={isProcessing}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Baixar PDF Agora</span>
              <span className="sm:hidden">Baixar</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Toolbar: Navigation and Zoom */}
        <div className="px-4 py-2.5 bg-white border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Pagination */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Anterior</span>
            </button>

            <span className="font-bold text-gray-800 px-3 py-1 bg-gray-100 rounded-lg">
              {safeCurrentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Próxima</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Page Jump */}
          {totalPages > 1 && (
            <div className="hidden md:flex items-center gap-1">
              {Array.from({ length: Math.min(10, totalPages) }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setCurrentPage(num)}
                  className={`w-6 h-6 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    num === safeCurrentPage
                      ? 'bg-red-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {num}
                </button>
              ))}
              {totalPages > 10 && <span className="text-gray-400 text-xs">...</span>}
            </div>
          )}

          {/* Zoom and Margin Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMarginLines(!showMarginLines)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showMarginLines ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-gray-200 text-gray-600'
              }`}
            >
              Linhas de Margem
            </button>

            <div className="flex items-center border border-gray-200 rounded-lg bg-gray-50 p-0.5">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.7, z - 0.15))}
                title="Reduzir Zoom"
                className="p-1 hover:bg-white rounded-md text-gray-600 transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-mono text-gray-700 font-bold min-w-[48px] text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(1.6, z + 0.15))}
                title="Aumentar Zoom"
                className="p-1 hover:bg-white rounded-md text-gray-600 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Modal Center: The Paper Sheet Display */}
        <div className="flex-1 overflow-auto p-6 sm:p-8 bg-gray-200/80 flex items-center justify-center">
          <div 
            style={{ 
              transform: `scale(${zoomLevel})`,
              transformOrigin: 'center center',
              transition: 'transform 0.15s ease-out'
            }}
            className={`w-full ${isPortrait ? 'max-w-md sm:max-w-xl' : 'max-w-2xl sm:max-w-3xl'}`}
          >
            {/* Sheet Box */}
            <div
              style={{ aspectRatio }}
              className="w-full bg-white rounded-lg shadow-2xl border border-gray-300 relative overflow-hidden select-none"
            >
              {/* Margin Guide */}
              {showMarginLines && margin > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${(margin / pageWidth) * 100}%`,
                    top: `${(margin / pageHeight) * 100}%`,
                    width: `${((pageWidth - margin * 2) / pageWidth) * 100}%`,
                    height: `${((pageHeight - margin * 2) / pageHeight) * 100}%`,
                  }}
                  className="border border-dashed border-red-400/80 pointer-events-none z-10"
                />
              )}

              {/* Slots */}
              {slots.map((slot, slotIdx) => {
                const img = pageImages[slotIdx];
                const globalIdx = startIdx + slotIdx + 1;

                const slotStyle: React.CSSProperties = {
                  position: 'absolute',
                  left: `${(slot.x / pageWidth) * 100}%`,
                  top: `${(slot.y / pageHeight) * 100}%`,
                  width: `${(slot.width / pageWidth) * 100}%`,
                  height: `${(slot.height / pageHeight) * 100}%`,
                };

                if (!img) {
                  return (
                    <div
                      key={`modal-empty-${slotIdx}`}
                      style={slotStyle}
                      className="flex items-center justify-center p-3"
                    >
                      <div className="w-full h-full border border-dashed border-gray-200 rounded bg-gray-50/60 flex flex-col items-center justify-center text-gray-300">
                        <Layers className="w-5 h-5 mb-1 opacity-40" />
                        <span className="text-[10px] font-medium opacity-60">Espaço Livre</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={`modal-img-${img.id}`}
                    style={slotStyle}
                    className="p-2 sm:p-3 flex items-center justify-center overflow-hidden relative group"
                  >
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
                        className="transition-transform duration-200 drop-shadow-xs"
                      />

                      <div className="absolute top-1.5 left-1.5 z-20 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs">
                        <span>Foto #{globalIdx}</span>
                        {img.rotation > 0 && (
                          <span className="text-amber-300 flex items-center gap-0.5">
                            <RotateCw className="w-2.5 h-2.5" />
                            {img.rotation}°
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="absolute bottom-1.5 right-2.5 z-20 text-[10px] font-mono text-gray-400">
                Página {safeCurrentPage} / {totalPages}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Bottom Status Bar */}
        <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>As proporções e rotações são calculadas com fidelidade geométrica real ao PDF gerado.</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg font-semibold transition-colors cursor-pointer"
            >
              Fechar Prévia
            </button>
            <button
              type="button"
              onClick={onConvertAndDownload}
              disabled={isProcessing}
              className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Salvar Documento</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
