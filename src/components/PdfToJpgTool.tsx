import React, { useState, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import confetti from 'canvas-confetti';
import { 
  FileType, Upload, Download, Eye, Check, RefreshCw, 
  Sparkles, Layers, Sliders, Image as ImageIcon, AlertCircle, 
  ZoomIn, ArrowRight, HardDrive, CheckCircle2, ShieldCheck
} from 'lucide-react';
import { downloadBlob, generateTextPdf } from '../utils/pdfGenerator';

// Set PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

interface RenderedPage {
  pageNumber: number;
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
  sizeFormatted: string;
}

type DpiOption = 150 | 200 | 300;

export const PdfToJpgTool: React.FC = () => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfName, setPdfName] = useState<string>('');
  const [pdfNumPages, setPdfNumPages] = useState<number>(0);
  const [renderedPages, setRenderedPages] = useState<RenderedPage[]>([]);
  const [dpi, setDpi] = useState<DpiOption>(300); // Default to 300 DPI High Definition
  const [quality, setQuality] = useState<number>(0.95);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewPage, setPreviewPage] = useState<RenderedPage | null>(null);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [downloadedAll, setDownloadedAll] = useState<boolean>(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const processPdfFile = async (file: File, selectedDpi: DpiOption = dpi, selectedQuality: number = quality) => {
    if (!file || file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Por favor, selecione um arquivo válido no formato PDF (.pdf).');
      return;
    }

    setErrorMsg(null);
    setPdfFile(file);
    setPdfName(file.name.replace(/\.[^/.]+$/, ''));
    setIsProcessing(true);
    setRenderedPages([]);
    setDownloadedAll(false);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      
      const totalPages = pdfDoc.numPages;
      setPdfNumPages(totalPages);
      setProgress({ current: 0, total: totalPages });

      const scale = selectedDpi / 72; // standard PDF resolution is 72 DPI
      const pagesArray: RenderedPage[] = [];

      for (let i = 1; i <= totalPages; i++) {
        setProgress({ current: i, total: totalPages });
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { alpha: false });
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        if (!context) {
          throw new Error('Não foi possível inicializar o renderizador gráfico.');
        }

        // Fill background white
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        const renderContext = {
          canvasContext: context,
          viewport: viewport,
          canvas: canvas,
        };

        await page.render(renderContext).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => {
              if (b) resolve(b);
              else reject(new Error(`Erro ao gerar JPG da página ${i}`));
            },
            'image/jpeg',
            selectedQuality
          );
        });

        const dataUrl = canvas.toDataURL('image/jpeg', selectedQuality);

        pagesArray.push({
          pageNumber: i,
          dataUrl,
          blob,
          width: Math.round(viewport.width),
          height: Math.round(viewport.height),
          sizeFormatted: formatFileSize(blob.size),
        });
      }

      setRenderedPages(pagesArray);
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch (err: any) {
      console.error('Error rendering PDF to JPG:', err);
      setErrorMsg(err.message || 'Erro ao processar o arquivo PDF. Verifique se não está protegido por senha.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processPdfFile(e.dataTransfer.files[0]);
    }
  };

  const handleDownloadSingle = (page: RenderedPage) => {
    const filename = `${pdfName || 'documento'}_pagina_${page.pageNumber}_HD.jpg`;
    downloadBlob(page.blob, filename);
  };

  const handleDownloadAllZip = async () => {
    if (renderedPages.length === 0) return;
    
    // If single page, download directly as JPG
    if (renderedPages.length === 1) {
      handleDownloadSingle(renderedPages[0]);
      setDownloadedAll(true);
      setTimeout(() => setDownloadedAll(false), 3000);
      return;
    }

    setIsZipping(true);
    try {
      const zip = new JSZip();
      const folderName = `${pdfName || 'pdf_em_imagens'}_JPG_HD`;
      const imgFolder = zip.folder(folderName) || zip;

      renderedPages.forEach((page) => {
        const fileName = `${pdfName || 'pagina'}_p${page.pageNumber.toString().padStart(2, '0')}.jpg`;
        imgFolder.file(fileName, page.blob);
      });

      const zipBlob = await zip.generateAsync({ 
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
      });

      downloadBlob(zipBlob, `${folderName}.zip`);
      setDownloadedAll(true);
      setTimeout(() => setDownloadedAll(false), 4000);

      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch (err) {
      console.error('Failed to create ZIP:', err);
      alert('Erro ao compactar imagens para download.');
    } finally {
      setIsZipping(false);
    }
  };

  const handleCopyImageToClipboard = async (page: RenderedPage, idx: number) => {
    try {
      // Create PNG blob for clipboard since ClipboardItem widely prefers image/png
      const img = new Image();
      img.src = page.dataUrl;
      await new Promise((resolve) => { img.onload = resolve; });

      const canvas = document.createElement('canvas');
      canvas.width = page.width;
      canvas.height = page.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);

      canvas.toBlob(async (blob) => {
        if (!blob) return;
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
          ]);
          setCopiedIndex(idx);
          setTimeout(() => setCopiedIndex(null), 2500);
        } catch (clipErr) {
          console.warn('Clipboard write failed:', clipErr);
          alert('Não foi possível copiar diretamente para a área de transferência neste navegador. Utilize o botão Baixar JPG.');
        }
      }, 'image/png');
    } catch (err) {
      console.error(err);
    }
  };

  const handleTestSample = () => {
    // Generate a sample 2-page PDF
    const sampleText = `RELATÓRIO TÉCNICO & CERTIFICADO DIGITAL
========================================

Documento de Demonstração em Alta Resolução (300 DPI)
Data: 21 de Agosto de 2026

Este é um documento de teste gerado para demonstrar a extraordinária nitidez da ferramenta de conversão de PDF para Imagem JPG de Alta Definição.

Destaques da Alta Definição:
• 300 DPI: Resolução de impressão profissional
• 100% de nitidez em textos pequenos, tabelas e gráficos
• Compatível com todas as páginas do documento
• Exportação individual ou em pacote ZIP compactado

Desenvolvido para atender tarefas diárias com máxima eficiência e qualidade.`;

    const generated = generateTextPdf(sampleText, {
      fontFamily: 'helvetica',
      fontSize: 14,
      lineHeight: 1.6,
      orientation: 'portrait',
      pageSize: 'a4',
      margin: 'small',
      textAlign: 'left',
      textColor: '#1e293b',
      headerText: 'Ferramentas Inteligentes • Exemplo de Alta Definição',
      footerText: 'Página de Demonstração • PDF para JPG HD',
      includePageNumbers: true,
      filename: 'documento_exemplo_hd',
    });

    const sampleFile = new File([generated.blob], 'documento_exemplo_hd.pdf', { type: 'application/pdf' });
    processPdfFile(sampleFile);
  };

  const handleDpiChange = (newDpi: DpiOption) => {
    setDpi(newDpi);
    if (pdfFile) {
      processPdfFile(pdfFile, newDpi, quality);
    }
  };

  return (
    <div id="pdf-to-jpg-tool-container" className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider mb-2">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>Nova Função • Alta Definição (300 DPI)</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          Transformar PDF em Imagem JPG
        </h1>
        <p className="text-sm sm:text-base text-gray-600 mt-1 max-w-2xl mx-auto">
          Converta cada página do seu documento PDF em imagens JPG de altíssima nitidez, prontas para visualização, compartilhamento e impressão.
        </p>
      </div>

      {/* Upload Zone */}
      {!pdfFile && !isProcessing && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="bg-white rounded-3xl border-2 border-dashed border-gray-300 hover:border-emerald-500 bg-gray-50/50 p-8 sm:p-12 text-center transition-all duration-200 shadow-xs mb-8"
        >
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-xs">
              <FileType className="w-8 h-8" />
            </div>

            <div className="max-w-md">
              <h3 className="text-lg font-bold text-gray-900 mb-1">
                Selecione ou arraste seu arquivo PDF
              </h3>
              <p className="text-xs sm:text-sm text-gray-500">
                Suporta qualquer arquivo PDF com uma ou múltiplas páginas
              </p>
            </div>

            {/* Quality badge selector before upload */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1 bg-white p-1.5 rounded-xl border border-gray-200">
              <span className="text-xs font-bold text-gray-600 px-2">Resolução Padrão:</span>
              <button
                type="button"
                onClick={() => setDpi(150)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  dpi === 150 ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                150 DPI (HD Leve)
              </button>
              <button
                type="button"
                onClick={() => setDpi(200)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  dpi === 200 ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                200 DPI (Full HD)
              </button>
              <button
                type="button"
                onClick={() => setDpi(300)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  dpi === 300 ? 'bg-emerald-600 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                300 DPI (Ultra HD Máxima Nitidez)
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-3">
              <button
                id="btn-select-pdf"
                onClick={() => fileInputRef.current?.click()}
                className="w-full sm:w-auto px-6 py-3.5 sm:px-8 sm:py-4 rounded-xl sm:rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-sm sm:text-base shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer flex items-center justify-center gap-2.5"
              >
                <Upload className="w-5 h-5" />
                <span>Selecionar Arquivo PDF</span>
              </button>

              <button
                onClick={handleTestSample}
                className="px-5 py-3 sm:py-3.5 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700 font-semibold text-xs sm:text-sm transition-colors cursor-pointer flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Testar com PDF Exemplo</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => e.target.files && e.target.files[0] && processPdfFile(e.target.files[0])}
              className="hidden"
            />
          </div>
        </div>
      )}

      {/* Loading Progress */}
      {isProcessing && (
        <div className="bg-white rounded-3xl border border-gray-200 p-8 sm:p-12 text-center shadow-xs mb-8">
          <div className="w-14 h-14 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin mx-auto mb-4" />
          <h3 className="text-lg font-bold text-gray-900 mb-1">
            Convertendo PDF para JPG de Alta Definição ({dpi} DPI)...
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 max-w-sm mx-auto mb-4">
            Renderizando página {progress.current} de {progress.total || '...'} com nitidez fotográfica.
          </p>
          
          {progress.total > 0 && (
            <div className="w-full max-w-md mx-auto bg-gray-100 rounded-full h-2.5 overflow-hidden">
              <div 
                className="bg-emerald-600 h-2.5 rounded-full transition-all duration-200"
                style={{ width: `${(progress.current / progress.total) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-sm text-red-700 flex items-start gap-3 mb-6">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Não foi possível converter o PDF:</p>
            <p className="text-xs mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Results View */}
      {!isProcessing && renderedPages.length > 0 && (
        <div className="space-y-6">
          {/* Top Action & Control Bar */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileType className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 truncate max-w-xs sm:max-w-md">
                  {pdfName}.pdf
                </h2>
                <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                  <span>{renderedPages.length} {renderedPages.length === 1 ? 'página convertida' : 'páginas convertidas'}</span>
                  <span>•</span>
                  <span className="text-emerald-700 font-semibold">{dpi} DPI Ultra HD</span>
                </div>
              </div>
            </div>

            {/* DPI selector & Action buttons */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {/* DPI Switcher */}
              <div className="flex items-center bg-gray-100 p-1 rounded-xl text-xs font-semibold">
                <span className="px-2 text-gray-500 hidden lg:inline">Resolução:</span>
                <button
                  type="button"
                  onClick={() => handleDpiChange(150)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    dpi === 150 ? 'bg-white text-gray-900 shadow-xs font-bold' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  150 DPI
                </button>
                <button
                  type="button"
                  onClick={() => handleDpiChange(200)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    dpi === 200 ? 'bg-white text-gray-900 shadow-xs font-bold' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  200 DPI
                </button>
                <button
                  type="button"
                  onClick={() => handleDpiChange(300)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    dpi === 300 ? 'bg-emerald-600 text-white shadow-xs font-bold' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  300 DPI (HD)
                </button>
              </div>

              {/* Download All (ZIP or Single) */}
              <button
                id="btn-download-all-jpg"
                onClick={handleDownloadAllZip}
                disabled={isZipping}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {downloadedAll ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-white" />
                    <span>Baixado com Sucesso!</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>
                      {isZipping 
                        ? 'Compactando...' 
                        : renderedPages.length === 1 
                          ? 'Baixar Imagem JPG' 
                          : `Baixar Todas as Imagens (${renderedPages.length} JPGs em ZIP)`
                      }
                    </span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  setPdfFile(null);
                  setRenderedPages([]);
                  setErrorMsg(null);
                }}
                className="px-3 py-2 text-xs font-semibold text-gray-600 hover:text-red-600 hover:bg-red-50 border border-gray-300 rounded-xl transition-colors cursor-pointer"
              >
                Novo PDF
              </button>
            </div>
          </div>

          {/* Grid of Converted Pages */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {renderedPages.map((page, idx) => (
              <div 
                key={`page-${page.pageNumber}`}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 flex flex-col group"
              >
                {/* Header tag */}
                <div className="px-3.5 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800">
                    Página {page.pageNumber} de {renderedPages.length}
                  </span>
                  <span className="text-gray-500 text-[11px] font-mono">
                    {page.width} × {page.height} px
                  </span>
                </div>

                {/* Page Thumbnail with zoom hover */}
                <div 
                  onClick={() => setPreviewPage(page)}
                  className="relative p-3 bg-gray-100/70 flex items-center justify-center cursor-pointer min-h-[240px] max-h-[280px] overflow-hidden"
                >
                  <img
                    src={page.dataUrl}
                    alt={`Página ${page.pageNumber}`}
                    className="max-h-[240px] w-auto object-contain rounded shadow-xs transition-transform duration-200 group-hover:scale-102 bg-white"
                  />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-1.5 font-bold text-xs">
                    <ZoomIn className="w-5 h-5" />
                    <span>Clique para Ampliar</span>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="p-3 bg-white border-t border-gray-100 flex items-center justify-between gap-2 mt-auto">
                  <div className="text-[11px] text-gray-500 font-medium">
                    {page.sizeFormatted}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Copy to clipboard */}
                    <button
                      title="Copiar imagem"
                      onClick={() => handleCopyImageToClipboard(page, idx)}
                      className="p-1.5 text-gray-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer text-xs"
                    >
                      {copiedIndex === idx ? <Check className="w-4 h-4 text-emerald-600" /> : <Layers className="w-4 h-4" />}
                    </button>

                    {/* Download button */}
                    <button
                      onClick={() => handleDownloadSingle(page)}
                      className="px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar JPG</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fullscreen Preview Modal */}
      {previewPage && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-fadeIn">
            {/* Modal Top */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
              <div>
                <h3 className="font-bold text-gray-900 text-sm sm:text-base">
                  Página {previewPage.pageNumber} • Alta Resolução ({previewPage.width} × {previewPage.height} px)
                </h3>
                <p className="text-xs text-gray-500">{previewPage.sizeFormatted} • {dpi} DPI</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadSingle(previewPage)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar esta Página</span>
                </button>
                <button
                  onClick={() => setPreviewPage(null)}
                  className="px-3 py-1.5 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold text-xs cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>

            {/* Modal Image Area */}
            <div className="flex-1 overflow-auto p-4 sm:p-6 bg-gray-200 flex items-center justify-center">
              <img
                src={previewPage.dataUrl}
                alt={`Página ${previewPage.pageNumber} ampliada`}
                className="max-w-full max-h-[70vh] object-contain rounded shadow-lg bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
