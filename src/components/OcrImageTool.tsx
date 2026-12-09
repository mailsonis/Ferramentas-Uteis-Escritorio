import React, { useState, useRef, useEffect } from 'react';
import { 
  ScanText, Upload, Copy, FileText, Check, Download, 
  Sparkles, RefreshCw, Eye, ArrowRight, Image as ImageIcon, AlertCircle, Edit3
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { generateTextPdf, downloadBlob } from '../utils/pdfGenerator';
import { ActiveTab } from '../types';

interface OcrImageToolProps {
  onSendToEditor: (text: string) => void;
}

export const OcrImageTool: React.FC<OcrImageToolProps> = ({ onSendToEditor }) => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>('image/jpeg');
  const [imageName, setImageName] = useState<string>('');
  const [extractedText, setExtractedText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('Lendo imagem e transcrevendo texto...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [pdfDownloaded, setPdfDownloaded] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Paste image from clipboard listener
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            processImageFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const processImageFile = (file: File) => {
    setErrorMsg(null);
    setImageName(file.name);
    setImageMime(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setImageSrc(dataUrl);
      setExtractedText('');
      // Auto trigger OCR on image load
      performOcr(dataUrl, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        processImageFile(file);
      }
    }
  };

  const optimizeImageForOcr = async (dataUrl: string): Promise<{ base64: string; mime: string }> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 2048;
        let width = img.width;
        let height = img.height;

        // If already within reasonable dimensions and payload size < 2MB, don't recompress
        if (width <= maxDim && height <= maxDim && dataUrl.length < 2.5 * 1024 * 1024) {
          resolve({ base64: dataUrl, mime: dataUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg' });
          return;
        }

        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ base64: dataUrl, mime: 'image/jpeg' });
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const optimized = canvas.toDataURL('image/jpeg', 0.88);
        resolve({ base64: optimized, mime: 'image/jpeg' });
      };

      img.onerror = () => {
        resolve({ base64: dataUrl, mime: 'image/jpeg' });
      };

      img.src = dataUrl;
    });
  };

  const formatFriendlyOcrError = (rawMessage: string, status?: number): string => {
    const lower = rawMessage.toLowerCase();
    if (
      status === 503 ||
      lower.includes('503') ||
      lower.includes('high demand') ||
      lower.includes('unavailable') ||
      lower.includes('overloaded')
    ) {
      return 'Os servidores de IA estão com alta demanda no momento. Aguarde alguns segundos e clique em "Tentar Novamente".';
    }
    if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted')) {
      return 'Limite temporário de requisições atingido. Aguarde alguns instantes e tente novamente.';
    }
    if (rawMessage.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(rawMessage);
        if (parsed?.error?.message) {
          return parsed.error.message;
        }
      } catch {
        // Fallback to raw message
      }
    }
    return rawMessage;
  };

  const performOcr = async (base64Data: string, mime: string) => {
    setIsLoading(true);
    setLoadingMessage('Lendo imagem e transcrevendo texto...');
    setErrorMsg(null);
    setPdfDownloaded(false);

    try {
      // Optimize image size client-side to prevent Vercel 4.5MB payload limit issues
      const { base64: payloadBase64, mime: payloadMime } = await optimizeImageForOcr(base64Data);

      const maxClientAttempts = 2;
      let finalData: any = null;

      for (let attempt = 1; attempt <= maxClientAttempts; attempt++) {
        const res = await fetch('/api/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: payloadBase64,
            mimeType: payloadMime,
          }),
        });

        const contentType = res.headers.get('content-type') || '';
        let data: any = null;

        if (contentType.includes('application/json')) {
          try {
            data = await res.json();
          } catch {
            data = null;
          }
        }

        if (res.ok && data && !data.error) {
          finalData = data;
          break;
        }

        const rawText = !data ? await res.text().catch(() => '') : '';

        if (
          res.status === 404 ||
          rawText.toLowerCase().includes('not found') ||
          rawText.toLowerCase().includes('the page could not be found') ||
          rawText.startsWith('The page c')
        ) {
          throw new Error(
            'A rota /api/ocr não foi encontrada no servidor (404). Certifique-se de que a pasta /api e o arquivo vercel.json foram incluídos no deploy da Vercel.'
          );
        }

        if (res.status === 413 || rawText.includes('FUNCTION_PAYLOAD_TOO_LARGE')) {
          throw new Error(
            'A imagem enviada excedeu o limite de requisição da Vercel (4.5 MB). Tente com uma imagem com menor resolução.'
          );
        }

        if (res.status === 500 && (rawText.includes('GEMINI_API_KEY') || data?.error?.includes('GEMINI_API_KEY'))) {
          throw new Error(
            'A variável GEMINI_API_KEY não foi configurada na Vercel. Adicione sua chave em: Vercel > Project Settings > Environment Variables.'
          );
        }

        const isRetryable =
          res.status === 503 ||
          res.status === 429 ||
          res.status === 502 ||
          res.status === 504 ||
          Boolean(data?.retryable);

        if (isRetryable && attempt < maxClientAttempts) {
          setLoadingMessage('Servidor com alta demanda, tentando novamente automaticamente...');
          await new Promise((resolve) => setTimeout(resolve, 2000));
          continue;
        }

        const errorText =
          data?.error ||
          (rawText.length > 0 && rawText.length < 250
            ? rawText
            : `Erro no servidor (${res.status} ${res.statusText}).`);

        throw new Error(formatFriendlyOcrError(errorText, res.status));
      }

      setExtractedText(finalData?.text || '');
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.6 },
      });
    } catch (err: any) {
      console.error('OCR Error:', err);
      setErrorMsg(
        formatFriendlyOcrError(
          err.message || 'Não foi possível extrair o texto. Verifique se a imagem está nítida.'
        )
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('Lendo imagem e transcrevendo texto...');
    }
  };

  const handleCopyText = () => {
    if (!extractedText.trim()) return;
    navigator.clipboard.writeText(extractedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleTransformToPdf = () => {
    if (!extractedText.trim()) return;

    try {
      const result = generateTextPdf(extractedText, {
        fontFamily: 'helvetica',
        fontSize: 13,
        lineHeight: 1.5,
        orientation: 'portrait',
        pageSize: 'a4',
        margin: 'small',
        textAlign: 'left',
        textColor: '#1f2937',
        headerText: `Documento Extraído via OCR • ${imageName || 'Imagem'}`,
        footerText: 'Gerado automaticamente por Ferramentas Inteligentes PDF',
        includePageNumbers: true,
        filename: `ocr_${imageName ? imageName.replace(/\.[^/.]+$/, '') : 'texto_extraido'}`,
      });

      downloadBlob(result.blob, result.filename);
      setPdfDownloaded(true);
      setTimeout(() => setPdfDownloaded(false), 4000);
      
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
      });
    } catch (err: any) {
      console.error(err);
      alert('Erro ao gerar PDF: ' + err.message);
    }
  };

  const handleTestSample = () => {
    // Generate a sample document canvas to test OCR
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 800, 600);
      
      // Header
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(40, 40, 720, 8);
      
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('CERTIFICADO DE CONCLUSÃO', 40, 90);
      
      ctx.fillStyle = '#4b5563';
      ctx.font = '16px sans-serif';
      ctx.fillText('Este documento comprova a conclusão com êxito do treinamento:', 40, 140);
      
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Gestão Ágil de Documentos e Ferramentas Digitais', 40, 180);
      
      ctx.fillStyle = '#374151';
      ctx.font = '15px sans-serif';
      ctx.fillText('• Carga horária total: 40 horas', 40, 230);
      ctx.fillText('• Módulos concluídos: OCR Inteligente, PDF A4 e Formatação de Textos', 40, 260);
      ctx.fillText('• Data de emissão: 21 de Agosto de 2026', 40, 290);
      ctx.fillText('• Código de autenticidade: BR-2026-PDF-9942', 40, 320);

      ctx.fillStyle = '#9ca3af';
      ctx.font = 'italic 14px sans-serif';
      ctx.fillText('Assinatura da Coordenação Pedagógica', 40, 400);

      const sampleDataUrl = canvas.toDataURL('image/jpeg', 0.95);
      setImageSrc(sampleDataUrl);
      setImageName('certificado_exemplo.jpg');
      setImageMime('image/jpeg');
      performOcr(sampleDataUrl, 'image/jpeg');
    }
  };

  const wordCount = extractedText.trim() ? extractedText.trim().split(/\s+/).length : 0;
  const charCount = extractedText.length;

  return (
    <div id="ocr-image-tool-container" className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Tool Header */}
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          Capturar Texto de Imagem (OCR)
        </h1>
        <p className="text-sm sm:text-base text-gray-600 mt-1 max-w-2xl mx-auto">
          Extraia o texto de fotos, capturas de tela e documentos com inteligência artificial. Copie instantaneamente ou transforme em PDF com um clique.
        </p>
      </div>

      {/* Main Upload Box */}
      {!imageSrc ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="bg-white rounded-3xl border-2 border-dashed border-gray-300 hover:border-amber-500 bg-gray-50/50 p-8 sm:p-12 text-center transition-all duration-200 shadow-xs mb-8"
        >
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shadow-xs">
              <ScanText className="w-8 h-8" />
            </div>

            <div className="max-w-md">
              <h3 className="text-lg font-bold text-gray-900 mb-1">
                Selecione ou cole a imagem com texto
              </h3>
              <p className="text-xs sm:text-sm text-gray-500">
                Suporta fotos de folhas, documentos, recibos, apostilas, telas ou cartazes (JPG, PNG, WebP)
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
              <button
                id="btn-select-ocr-image"
                onClick={() => fileInputRef.current?.click()}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>Escolher Imagem</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/bmp"
              onChange={(e) => e.target.files && e.target.files[0] && processImageFile(e.target.files[0])}
              className="hidden"
            />

            <p className="text-xs text-gray-400 font-medium mt-2">
              Dica: Você também pode simplesmente pressionar <kbd className="px-1.5 py-0.5 bg-gray-200 rounded text-gray-700 text-xs">Ctrl + V</kbd> para colar uma captura de tela aqui!
            </p>
          </div>
        </div>
      ) : (
        /* Workspace when image is uploaded */
        <div className="space-y-6">
          {/* Top image bar */}
          <div className="flex items-center justify-between bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 overflow-hidden border border-gray-200 flex items-center justify-center shrink-0">
                <img src={imageSrc} alt="Thumbnail" className="w-full h-full object-cover" />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900 truncate max-w-xs sm:max-w-md">
                  {imageName || 'Imagem Carregada'}
                </p>
                <p className="text-xs text-gray-500">
                  {isLoading ? 'Extraindo texto da imagem com IA...' : 'Texto extraído com sucesso'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => performOcr(imageSrc, imageMime)}
                disabled={isLoading}
                title="Repetir OCR"
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>

              <button
                onClick={() => {
                  setImageSrc(null);
                  setExtractedText('');
                  setErrorMsg(null);
                }}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 hover:text-red-600 hover:bg-red-50 border border-gray-300 rounded-lg transition-colors cursor-pointer"
              >
                Trocar Imagem
              </button>
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Erro ao extrair texto:</p>
                  <p className="text-xs mt-0.5">{errorMsg}</p>
                </div>
              </div>
              <button
                onClick={() => performOcr(imageSrc, imageMime)}
                disabled={isLoading}
                className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tentar Novamente</span>
              </button>
            </div>
          )}

          {/* Loading Animation */}
          {isLoading && (
            <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-xs">
              <div className="w-12 h-12 rounded-full border-3 border-amber-600 border-t-transparent animate-spin mx-auto mb-4" />
              <h3 className="text-base font-bold text-gray-900 mb-1">{loadingMessage}</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                A IA está identificando caracteres, parágrafos e formatações com precisão máxima.
              </p>
            </div>
          )}

          {/* OCR Result Section with the 3 Explicit Choices requested by user */}
          {!isLoading && extractedText && (
            <div className="space-y-6">
              {/* The User Question / Choice Box (Key requirement!) */}
              <div className="bg-gradient-to-r from-amber-500/10 via-red-500/10 to-blue-500/10 border-2 border-amber-400/60 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-gray-900">
                      Texto capturado com sucesso! O que você deseja fazer?
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600">
                      Escolha uma das opções práticas abaixo para prosseguir com seu texto:
                    </p>
                  </div>
                </div>

                {/* The 3 Action Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-5">
                  {/* Option 1: Copy Text */}
                  <button
                    id="btn-ocr-copy-text"
                    onClick={handleCopyText}
                    className={`py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition-all duration-150 cursor-pointer ${
                      copied 
                        ? 'bg-emerald-600 text-white scale-[1.02]' 
                        : 'bg-white hover:bg-gray-50 text-gray-900 border border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-white" />
                        <span>Texto Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-amber-600" />
                        <span>Copiar Texto Capturado</span>
                      </>
                    )}
                  </button>

                  {/* Option 2: Transform directly to PDF */}
                  <button
                    id="btn-ocr-transform-pdf"
                    onClick={handleTransformToPdf}
                    className="py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-sm shadow-xs hover:shadow-md transition-all duration-150 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>{pdfDownloaded ? 'Baixado com Sucesso!' : 'Transformar em PDF'}</span>
                  </button>

                  {/* Option 3: Send to Rich Text Editor (1st tool) */}
                  <button
                    id="btn-ocr-edit-in-editor"
                    onClick={() => onSendToEditor(extractedText)}
                    className="py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-sm shadow-xs hover:shadow-md transition-all duration-150 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Editar no Editor de Texto</span>
                  </button>
                </div>
              </div>

              {/* Side-by-Side: Original Image vs Extracted Editable Text */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left: Original Image Preview */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Imagem Original
                    </span>
                    <span className="text-xs text-gray-400">
                      Visualização da fonte
                    </span>
                  </div>

                  <div className="w-full h-80 bg-gray-100 rounded-xl overflow-hidden flex items-center justify-center p-2 border border-gray-200">
                    <img
                      src={imageSrc}
                      alt="Uploaded OCR source"
                      className="max-h-full max-w-full object-contain rounded-md"
                    />
                  </div>
                </div>

                {/* Right: Extracted Editable Text Area */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Texto Extraído (Editável)
                    </span>
                    <span className="text-xs text-gray-500 font-medium">
                      {wordCount} palavras • {charCount} caracteres
                    </span>
                  </div>

                  <textarea
                    id="textarea-ocr-result"
                    value={extractedText}
                    onChange={(e) => setExtractedText(e.target.value)}
                    rows={12}
                    className="w-full h-80 p-3.5 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-gray-900 leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-amber-500 focus:bg-white resize-none font-mono"
                    placeholder="O texto extraído aparecerá aqui..."
                  />

                  <div className="flex items-center justify-between pt-3 text-xs text-gray-500 border-t border-gray-100 mt-2">
                    <span>Você pode editar ou adicionar qualquer texto antes de exportar.</span>
                    <button
                      onClick={handleCopyText}
                      className="text-amber-700 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copiar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
