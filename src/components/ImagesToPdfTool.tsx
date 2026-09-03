import React, { useState, useRef, useCallback } from 'react';
import { 
  Upload, Image as ImageIcon, Plus, Trash2, RotateCw, 
  ArrowLeft, ArrowRight, Download, Eye, CheckCircle2, 
  Sparkles, FileText, LayoutGrid, Check, RefreshCw
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ImageFileItem, ImageToPdfConfig, ImagesPerPage, MarginType, PageOrientation, PageSize } from '../types';
import { generateImagesPdf, downloadBlob } from '../utils/pdfGenerator';
import { ImageSheetPreview } from './ImageSheetPreview';
import { ImageToPdfModalPreview } from './ImageToPdfModalPreview';

export const ImagesToPdfTool: React.FC = () => {
  const [images, setImages] = useState<ImageFileItem[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [generatedPdf, setGeneratedPdf] = useState<{ url: string; blob: Blob; filename: string } | null>(null);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<'organize' | 'preview'>('organize');
  const [isModalPreviewOpen, setIsModalPreviewOpen] = useState<boolean>(false);
  
  // PDF Configuration matching Image 3 + User requirements
  const [config, setConfig] = useState<ImageToPdfConfig>({
    orientation: 'portrait',
    pageSize: 'a4',
    margin: 'small',
    imagesPerPage: 1,
    fitMode: 'contain',
    quality: 0.95,
    filename: 'imagens_convertidas',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const addMoreInputRef = useRef<HTMLInputElement>(null);

  // File loading handler
  const handleFiles = useCallback((files: FileList | File[]) => {
    const fileArray = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (fileArray.length === 0) return;

    const newItems: ImageFileItem[] = [];
    let loadedCount = 0;

    fileArray.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        const img = new Image();
        img.onload = () => {
          newItems.push({
            id: Math.random().toString(36).substring(2, 9),
            file,
            dataUrl,
            name: file.name,
            size: file.size,
            width: img.naturalWidth,
            height: img.naturalHeight,
            rotation: 0,
          });

          loadedCount++;
          if (loadedCount === fileArray.length) {
            setImages((prev) => [...prev, ...newItems]);
            setGeneratedPdf(null);
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }, []);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  // Image actions
  const handleRemoveImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
    setGeneratedPdf(null);
  };

  const handleRotateImage = (id: string) => {
    setImages((prev) =>
      prev.map((img) =>
        img.id === id ? { ...img, rotation: (img.rotation + 90) % 360 } : img
      )
    );
    setGeneratedPdf(null);
  };

  const handleMoveImage = (index: number, direction: 'left' | 'right') => {
    if (
      (direction === 'left' && index === 0) ||
      (direction === 'right' && index === images.length - 1)
    ) {
      return;
    }

    const newIndex = direction === 'left' ? index - 1 : index + 1;
    setImages((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[newIndex];
      copy[newIndex] = temp;
      return copy;
    });
    setGeneratedPdf(null);
  };

  const handleClearAll = () => {
    if (confirm('Tem certeza de que deseja remover todas as imagens selecionadas?')) {
      setImages([]);
      setGeneratedPdf(null);
    }
  };

  // Generate and Convert to PDF
  const handleConvert = async () => {
    if (images.length === 0) return;
    setIsProcessing(true);
    setProgress(10);

    try {
      const result = await generateImagesPdf(images, config, (p) => setProgress(p));
      setGeneratedPdf(result);
      downloadBlob(result.blob, result.filename);
      
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.7 },
      });
    } catch (error: any) {
      console.error(error);
      alert('Erro ao converter imagens em PDF: ' + (error.message || 'Tente novamente.'));
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  // Calculate estimated total pages
  const totalPages = Math.max(1, Math.ceil(images.length / config.imagesPerPage));

  // If no images have been uploaded yet, render Image 2 layout
  if (images.length === 0) {
    return (
      <div 
        id="images-to-pdf-upload-view"
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center"
      >
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight mb-3">
            JPG para PDF
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-xl mx-auto">
            Converta suas imagens JPG, PNG e WebP para PDF. Ajuste a orientação, as margens e escolha quantas imagens deseja por folha A4.
          </p>
        </div>

        {/* Big Upload Area matching Image 2 */}
        <div className={`p-8 sm:p-14 rounded-3xl border-2 border-dashed transition-all duration-200 ${
          isDragging 
            ? 'border-red-500 bg-red-50/60 scale-[1.01]' 
            : 'border-gray-300 bg-gray-50/50 hover:bg-gray-50'
        }`}>
          {/* Main Red CTA Button matching Image 2 */}
          <div className="flex flex-col items-center justify-center gap-4">
            <button
              id="btn-select-images"
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto px-5 py-3 sm:px-8 sm:py-4.5 rounded-xl sm:rounded-2xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-sm sm:text-lg shadow-md sm:shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-150 cursor-pointer flex items-center justify-center gap-2 sm:gap-3"
            >
              <ImageIcon className="w-4 h-4 sm:w-6 sm:h-6" />
              <span>Selecionar imagens JPG / PNG</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/bmp,image/gif"
              onChange={(e) => e.target.files && handleFiles(e.target.files)}
              className="hidden"
            />

            <p className="text-sm text-gray-500 font-medium mt-1">
              ou arraste e solte as imagens JPG / PNG aqui
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-6 text-xs text-gray-500">
              <span className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-gray-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Até 4 imagens por folha A4
              </span>
              <span className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-gray-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Retrato ou Paisagem
              </span>
              <span className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-gray-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Sem limite de fotos
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active Multi-Image Workspace matching Image 3
  return (
    <div id="images-to-pdf-workspace" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Top Banner / Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-6 border-b border-gray-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
            Converter Imagens em PDF
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            {images.length} {images.length === 1 ? 'imagem selecionada' : 'imagens selecionadas'} • Gerará aprox. <strong>{totalPages} {totalPages === 1 ? 'página' : 'páginas'}</strong> ({config.imagesPerPage} por folha)
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Add more button matching Image 3 floating add icon */}
          <button
            id="btn-add-more-images"
            onClick={() => addMoreInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar mais imagens</span>
          </button>
          <input
            ref={addMoreInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/bmp"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
            className="hidden"
          />

          <button
            onClick={handleClearAll}
            className="px-3.5 py-2.5 border border-gray-300 hover:border-red-300 hover:bg-red-50 hover:text-red-700 text-gray-600 rounded-xl text-sm font-medium transition-colors cursor-pointer"
          >
            Limpar tudo
          </button>
        </div>
      </div>

      {/* Main Grid + Sidebar Layout matching Image 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side: Images Grid or Live Sheet Preview */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* View Mode Switcher: Organizar Fotos vs Prévia das Folhas */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-gray-200 shadow-2xs">
            <div className="flex items-center bg-gray-100 p-1 rounded-xl">
              <button
                id="tab-organize-images"
                type="button"
                onClick={() => setActiveWorkspaceTab('organize')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                  activeWorkspaceTab === 'organize'
                    ? 'bg-white text-gray-900 shadow-xs font-bold'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Organizar Fotos ({images.length})</span>
              </button>

              <button
                id="tab-preview-sheets"
                type="button"
                onClick={() => setActiveWorkspaceTab('preview')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                  activeWorkspaceTab === 'preview'
                    ? 'bg-white text-red-700 shadow-xs font-bold'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Eye className="w-4 h-4 text-red-600" />
                <span>Prévia das Folhas ({totalPages})</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800 hidden sm:inline">
                  Ao Vivo
                </span>
              </button>
            </div>

            {/* Quick action: Open Fullscreen Modal */}
            <button
              type="button"
              onClick={() => setIsModalPreviewOpen(true)}
              className="px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-red-600" />
              <span>Ver em Tela Cheia</span>
            </button>
          </div>

          {activeWorkspaceTab === 'preview' ? (
            /* Live Sheet Preview */
            <ImageSheetPreview
              images={images}
              config={config}
              onOpenFullscreen={() => setIsModalPreviewOpen(true)}
            />
          ) : (
            /* Images Grid Canvas */
            <div 
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className="bg-gray-50/80 rounded-2xl border border-gray-200 p-4 sm:p-6 min-h-[460px]"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Ordem das Imagens ({images.length})
                </span>
                <span className="text-xs text-gray-400">
                  Use as setas para reordenar ou o botão girar
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {images.map((img, idx) => (
                  <div
                    key={img.id}
                    id={`thumb-image-${img.id}`}
                    className="bg-white rounded-xl border border-gray-200 p-3 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between relative group"
                  >
                    {/* Number Badge */}
                    <div className="absolute top-2 left-2 z-10 w-6 h-6 rounded-full bg-red-600 text-white text-xs font-bold flex items-center justify-center shadow-xs">
                      {idx + 1}
                    </div>

                    {/* Remove button */}
                    <button
                      title="Remover imagem"
                      onClick={() => handleRemoveImage(img.id)}
                      className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-black/60 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Thumbnail Image */}
                    <div className="w-full h-44 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center p-1.5 mb-2 relative">
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        style={{ transform: `rotate(${img.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform duration-200"
                      />
                    </div>

                    {/* File info */}
                    <div className="px-1 mb-2">
                      <p className="text-xs font-semibold text-gray-800 truncate" title={img.name}>
                        {img.name}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {(img.size / 1024).toFixed(0)} KB • {img.width}x{img.height}px
                      </p>
                    </div>

                    {/* Actions Toolbar: Rotate, Move left, Move right */}
                    <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-gray-600">
                      <button
                        title="Girar 90°"
                        onClick={() => handleRotateImage(img.id)}
                        className="p-1.5 hover:bg-gray-100 rounded-md text-xs flex items-center gap-1 text-gray-700 font-medium transition-colors cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Girar</span>
                      </button>

                      <div className="flex items-center gap-0.5">
                        <button
                          title="Mover para a esquerda/anterior"
                          disabled={idx === 0}
                          onClick={() => handleMoveImage(idx, 'left')}
                          className="p-1.5 hover:bg-gray-100 rounded-md disabled:opacity-30 transition-colors cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          title="Mover para a direita/próxima"
                          disabled={idx === images.length - 1}
                          onClick={() => handleMoveImage(idx, 'right')}
                          className="p-1.5 hover:bg-gray-100 rounded-md disabled:opacity-30 transition-colors cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {/* "+ Add card" slot */}
                <div
                  onClick={() => addMoreInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 hover:border-red-400 hover:bg-red-50/40 rounded-xl min-h-[220px] flex flex-col items-center justify-center text-gray-400 hover:text-red-600 cursor-pointer transition-all duration-150 p-4"
                >
                  <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-2 shadow-xs">
                    <Plus className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-gray-700">Adicionar mais fotos</span>
                  <span className="text-[11px] text-gray-400 text-center mt-0.5">Arraste ou clique aqui</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: "Opções de imagem para PDF" exactly matching Image 3 */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-200 p-6 shadow-xs sticky top-20">
          <h2 className="text-lg font-bold text-gray-900 mb-5 pb-3 border-b border-gray-100">
            Opções de imagem para PDF
          </h2>

          {/* 1. Orientação da Página matching Image 3 */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Orientação da página
            </label>
            <div className="grid grid-cols-2 gap-3">
              {/* Retrato */}
              <button
                id="btn-orientation-portrait"
                type="button"
                onClick={() => setConfig({ ...config, orientation: 'portrait' })}
                className={`py-3 px-4 rounded-xl border flex flex-col items-center justify-center gap-1.5 font-semibold text-sm transition-all duration-150 cursor-pointer ${
                  config.orientation === 'portrait'
                    ? 'border-red-600 bg-red-50/30 text-red-600 ring-1 ring-red-600'
                    : 'border-gray-200 bg-gray-50/60 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <div className={`w-5 h-7 rounded-xs border-2 ${config.orientation === 'portrait' ? 'border-red-600' : 'border-gray-400'}`} />
                <span>Retrato</span>
              </button>

              {/* Paisagem */}
              <button
                id="btn-orientation-landscape"
                type="button"
                onClick={() => setConfig({ ...config, orientation: 'landscape' })}
                className={`py-3 px-4 rounded-xl border flex flex-col items-center justify-center gap-1.5 font-semibold text-sm transition-all duration-150 cursor-pointer ${
                  config.orientation === 'landscape'
                    ? 'border-red-600 bg-red-50/30 text-red-600 ring-1 ring-red-600'
                    : 'border-gray-200 bg-gray-50/60 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <div className={`w-7 h-5 rounded-xs border-2 ${config.orientation === 'landscape' ? 'border-red-600' : 'border-gray-400'}`} />
                <span>Paisagem</span>
              </button>
            </div>
          </div>

          {/* 2. Tamanho da Página matching Image 3 */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Tamanho da página
            </label>
            <select
              id="select-page-size"
              value={config.pageSize}
              onChange={(e) => setConfig({ ...config, pageSize: e.target.value as PageSize })}
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-medium text-gray-800 focus:outline-hidden focus:ring-2 focus:ring-red-500 focus:border-red-500 cursor-pointer"
            >
              <option value="a4">A4 (297 x 210 mm)</option>
              <option value="letter">Carta / Letter (279 x 216 mm)</option>
              <option value="legal">Ofício / Legal (356 x 216 mm)</option>
            </select>
          </div>

          {/* 3. Margem matching Image 3 */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Margem
            </label>
            <div className="grid grid-cols-3 gap-2">
              {/* Sem Margem */}
              <button
                type="button"
                onClick={() => setConfig({ ...config, margin: 'none' })}
                className={`py-2.5 px-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-all cursor-pointer ${
                  config.margin === 'none'
                    ? 'border-red-600 bg-red-50/30 text-red-600 ring-1 ring-red-600'
                    : 'border-gray-200 bg-gray-50/60 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <div className="w-5 h-5 rounded-xs border-2 border-red-500 bg-red-100/50 flex items-center justify-center text-[9px] font-bold">
                  0
                </div>
                <span>Sem margem</span>
              </button>

              {/* Pequena */}
              <button
                type="button"
                onClick={() => setConfig({ ...config, margin: 'small' })}
                className={`py-2.5 px-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-all cursor-pointer ${
                  config.margin === 'small'
                    ? 'border-red-600 bg-red-50/30 text-red-600 ring-1 ring-red-600'
                    : 'border-gray-200 bg-gray-50/60 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <div className="w-5 h-5 rounded-xs border border-dashed border-gray-400 p-0.5">
                  <div className="w-full h-full bg-gray-300 rounded-2xs" />
                </div>
                <span>Pequena</span>
              </button>

              {/* Grande */}
              <button
                type="button"
                onClick={() => setConfig({ ...config, margin: 'large' })}
                className={`py-2.5 px-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-all cursor-pointer ${
                  config.margin === 'large'
                    ? 'border-red-600 bg-red-50/30 text-red-600 ring-1 ring-red-600'
                    : 'border-gray-200 bg-gray-50/60 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <div className="w-5 h-5 rounded-xs border-2 border-dotted border-gray-400 p-1">
                  <div className="w-full h-full bg-gray-400 rounded-3xs" />
                </div>
                <span>Grande</span>
              </button>
            </div>
          </div>

          {/* 4. Imagens por Folha A4 (User Key Mandate!) */}
          <div className="mb-6 pb-6 border-b border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                Imagens por Folha A4
              </label>
              <span className="text-[11px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-md">
                Layout Flexível
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 mb-2">
              {([1, 2, 3, 4] as ImagesPerPage[]).map((num) => (
                <button
                  key={num}
                  id={`btn-images-per-page-${num}`}
                  type="button"
                  onClick={() => setConfig({ ...config, imagesPerPage: num })}
                  className={`py-2.5 px-1 rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-bold transition-all cursor-pointer ${
                    config.imagesPerPage === num
                      ? 'border-red-600 bg-red-600 text-white shadow-xs'
                      : 'border-gray-200 bg-gray-50/60 text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className="text-base">{num}</span>
                  <span className="text-[10px] font-normal opacity-90">
                    {num === 1 ? 'Separadas' : `${num} por folha`}
                  </span>
                </button>
              ))}
            </div>

            <p className="text-[11px] text-gray-500 mt-1">
              {config.imagesPerPage === 1
                ? '📄 Cada imagem ocupará 1 folha A4 separada.'
                : `📑 Agrupar ${config.imagesPerPage} fotos por folha A4 (${totalPages} páginas geradas).`}
            </p>
          </div>

          {/* Preview Button */}
          <button
            id="btn-preview-doc-sidebar"
            type="button"
            onClick={() => {
              setActiveWorkspaceTab('preview');
              setIsModalPreviewOpen(true);
            }}
            disabled={images.length === 0}
            className="w-full mb-3 py-3 px-4 rounded-xl border border-gray-300 hover:border-red-500 hover:bg-red-50/60 text-gray-800 hover:text-red-700 font-bold text-sm transition-all duration-150 cursor-pointer flex items-center justify-center gap-2 shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Eye className="w-4 h-4 text-red-600" />
            <span>Pré-visualizar Documento</span>
          </button>

          {/* Big Red Convert Action Button matching Image 3 */}
          <button
            id="btn-convert-images-to-pdf"
            onClick={handleConvert}
            disabled={isProcessing || images.length === 0}
            className="w-full py-4 px-6 rounded-2xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-base shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 group"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>Processando ({progress}%)...</span>
              </>
            ) : (
              <>
                <span>Converter em PDF</span>
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </>
            )}
          </button>

          {/* Success Download info if converted */}
          {generatedPdf && (
            <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
              <p className="text-xs font-semibold text-emerald-800 flex items-center justify-center gap-1.5 mb-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                PDF gerado e baixado com sucesso!
              </p>
              <button
                onClick={() => downloadBlob(generatedPdf.blob, generatedPdf.filename)}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar Novamente ({generatedPdf.filename})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen High-Definition Modal Preview */}
      <ImageToPdfModalPreview
        isOpen={isModalPreviewOpen}
        onClose={() => setIsModalPreviewOpen(false)}
        images={images}
        config={config}
        onConvertAndDownload={handleConvert}
        isProcessing={isProcessing}
      />
    </div>
  );
};
