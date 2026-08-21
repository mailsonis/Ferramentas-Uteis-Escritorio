import React, { useState, useRef, useEffect } from 'react';
import { 
  Undo2, Redo2, Bold, Italic, Underline, Code, Link2, 
  AlignLeft, AlignCenter, AlignRight, AlignJustify, 
  Trash2, Download, Eye, FileText, Settings2, Sparkles, Check, Copy
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { TextToPdfConfig } from '../types';
import { generateTextPdf, downloadBlob } from '../utils/pdfGenerator';

interface TextToPdfToolProps {
  initialText?: string;
  onClearInitialText?: () => void;
}

export const TextToPdfTool: React.FC<TextToPdfToolProps> = ({ initialText, onClearInitialText }) => {
  const [content, setContent] = useState<string>(initialText || '');
  const editorRef = useRef<HTMLDivElement>(null);
  const [fontFamily, setFontFamily] = useState<string>('Arial');
  const [fontSize, setFontSize] = useState<number>(16);
  const [formatBlock, setFormatBlock] = useState<string>('Normal');
  const [textColor, setTextColor] = useState<string>('#1f2937');
  const [highlightColor, setHighlightColor] = useState<string>('transparent');
  const [alignment, setAlignment] = useState<'left' | 'center' | 'right' | 'justify'>('left');
  
  // PDF Settings
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [pdfConfig, setPdfConfig] = useState<TextToPdfConfig>({
    fontFamily: 'helvetica',
    fontSize: 14,
    lineHeight: 1.4,
    orientation: 'portrait',
    pageSize: 'a4',
    margin: 'small',
    textAlign: 'left',
    textColor: '#1f2937',
    headerText: '',
    footerText: '',
    includePageNumbers: true,
    filename: 'documento_texto',
  });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [copiedNotification, setCopiedNotification] = useState<boolean>(false);

  // Sync initialText if passed from OCR
  useEffect(() => {
    if (initialText && editorRef.current) {
      editorRef.current.innerText = initialText;
      setContent(initialText);
      if (onClearInitialText) onClearInitialText();
    }
  }, [initialText]);

  // Execute formatting command on contenteditable
  const executeCommand = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setContent(editorRef.current.innerText || '');
    }
  };

  const handleInput = () => {
    if (editorRef.current) {
      setContent(editorRef.current.innerText || '');
    }
  };

  const handleClear = () => {
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
      editorRef.current.innerText = '';
    }
    setContent('');
    setPreviewUrl(null);
  };

  const handleSampleText = () => {
    const sample = `RELATÓRIO DE ATIVIDADES E PROJETOS

1. INTRODUÇÃO
Este documento apresenta o resumo das atividades desenvolvidas pela equipe durante o período recente, destacando os principais marcos atingidos e os próximos passos planejados.

2. METAS CONCLUÍDAS
• Implementação do sistema inteligente de conversão e processamento de arquivos.
• Otimização dos fluxos de exportação de texto para documentos PDF padronizados.
• Criação do layout inteligente com suporte para até 4 imagens por folha A4.
• Integração do leitor OCR para captura automática de textos em fotos e capturas de tela.

3. CONCLUSÃO
Todas as ferramentas foram estruturadas com foco em eficiência, alta legibilidade e facilidade de uso para o usuário.`;
    
    if (editorRef.current) {
      editorRef.current.innerText = sample;
    }
    setContent(sample);
  };

  const calculateStats = () => {
    const trimmed = content.trim();
    if (!trimmed) return { words: 0, chars: 0, lines: 0 };
    const words = trimmed.split(/\s+/).filter(Boolean).length;
    const chars = content.length;
    const lines = content.split('\n').length;
    return { words, chars, lines };
  };

  const stats = calculateStats();

  const handleFontSizeChange = (delta: number) => {
    const newSize = Math.max(10, Math.min(36, fontSize + delta));
    setFontSize(newSize);
    executeCommand('fontSize', '3'); // adjust visually
  };

  const handleCaseChange = (type: 'upper' | 'lower' | 'title') => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const selectedText = selection.toString();
    if (!selectedText) {
      // transform whole editor
      if (type === 'upper') {
        setContent((prev) => prev.toUpperCase());
        if (editorRef.current) editorRef.current.innerText = content.toUpperCase();
      } else if (type === 'lower') {
        setContent((prev) => prev.toLowerCase());
        if (editorRef.current) editorRef.current.innerText = content.toLowerCase();
      } else {
        const title = content.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.substring(1).toLowerCase());
        setContent(title);
        if (editorRef.current) editorRef.current.innerText = title;
      }
      return;
    }

    let transformed = selectedText;
    if (type === 'upper') transformed = selectedText.toUpperCase();
    if (type === 'lower') transformed = selectedText.toLowerCase();
    if (type === 'title') {
      transformed = selectedText.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.substring(1).toLowerCase());
    }
    executeCommand('insertText', transformed);
  };

  const handleInsert = (type: string) => {
    if (type === 'date') {
      const now = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
      executeCommand('insertText', `\n[Data: ${now}]\n`);
    } else if (type === 'line') {
      executeCommand('insertHorizontalRule');
    } else if (type === 'quote') {
      executeCommand('formatBlock', 'blockquote');
    } else if (type === 'bullets') {
      executeCommand('insertUnorderedList');
    } else if (type === 'numbers') {
      executeCommand('insertOrderedList');
    }
  };

  const handleConvertToPdf = (downloadNow: boolean = true) => {
    const textToExport = editorRef.current?.innerText || content;
    if (!textToExport.trim()) {
      alert('Por favor, digite ou cole algum texto antes de converter para PDF.');
      return;
    }

    setIsGenerating(true);

    try {
      // Map font family
      let pdfFont: 'helvetica' | 'times' | 'courier' = 'helvetica';
      if (fontFamily === 'Times New Roman' || fontFamily === 'Georgia') pdfFont = 'times';
      if (fontFamily === 'Courier') pdfFont = 'courier';

      const config: TextToPdfConfig = {
        ...pdfConfig,
        fontFamily: pdfFont,
        fontSize: fontSize > 18 ? 16 : fontSize < 12 ? 12 : fontSize,
        textAlign: alignment,
        textColor: textColor,
        filename: pdfConfig.filename || 'documento_texto',
      };

      const result = generateTextPdf(textToExport, config);
      setPreviewUrl(result.url);

      if (downloadNow) {
        downloadBlob(result.blob, result.filename);
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
        });
      }
    } catch (err: any) {
      console.error(err);
      alert('Erro ao gerar PDF: ' + (err.message || 'Tente novamente.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyText = () => {
    const textToCopy = editorRef.current?.innerText || content;
    if (!textToCopy.trim()) return;
    navigator.clipboard.writeText(textToCopy);
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2500);
  };

  return (
    <div id="text-to-pdf-container" className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Top Header Title matching Image 1 */}
      <div className="text-center mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          Text to PDF Converter
        </h1>
        <p className="text-sm sm:text-base text-gray-600 mt-1 max-w-2xl mx-auto">
          Converta e formate textos livres em arquivos PDF com precisão, rapidez e facilidade.
        </p>
      </div>

      {/* Editor Box */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden mb-6">
        {/* Toolbar matching Image 1 */}
        <div id="editor-toolbar" className="flex flex-wrap items-center gap-1.5 p-2.5 sm:p-3 border-b border-gray-200 bg-gray-50/70 text-gray-700 text-sm">
          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5 border-r border-gray-200 pr-1.5">
            <button
              title="Desfazer (Undo)"
              onClick={() => executeCommand('undo')}
              className="p-1.5 hover:bg-gray-200 rounded-md transition-colors text-gray-600 hover:text-gray-900"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              title="Refazer (Redo)"
              onClick={() => executeCommand('redo')}
              className="p-1.5 hover:bg-gray-200 rounded-md transition-colors text-gray-600 hover:text-gray-900"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {/* Paragraph Format dropdown */}
          <div className="border-r border-gray-200 pr-1.5">
            <select
              value={formatBlock}
              onChange={(e) => {
                const val = e.target.value;
                setFormatBlock(val);
                if (val === 'Normal') executeCommand('formatBlock', 'p');
                else if (val === 'Título 1') executeCommand('formatBlock', 'h1');
                else if (val === 'Título 2') executeCommand('formatBlock', 'h2');
                else if (val === 'Título 3') executeCommand('formatBlock', 'h3');
              }}
              className="px-2 py-1 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-700 hover:border-gray-300 focus:outline-hidden focus:ring-1 focus:ring-red-500 cursor-pointer"
            >
              <option value="Normal">Normal</option>
              <option value="Título 1">Título 1</option>
              <option value="Título 2">Título 2</option>
              <option value="Título 3">Título 3</option>
            </select>
          </div>

          {/* Font Family dropdown */}
          <div className="border-r border-gray-200 pr-1.5">
            <select
              value={fontFamily}
              onChange={(e) => {
                setFontFamily(e.target.value);
                executeCommand('fontName', e.target.value);
              }}
              className="px-2 py-1 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-700 hover:border-gray-300 focus:outline-hidden focus:ring-1 focus:ring-red-500 cursor-pointer"
            >
              <option value="Arial">Arial</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Courier">Courier</option>
              <option value="Georgia">Georgia</option>
              <option value="Verdana">Verdana</option>
              <option value="Trebuchet MS">Trebuchet MS</option>
            </select>
          </div>

          {/* Font Size Stepper (- 16 +) */}
          <div className="flex items-center gap-1 border-r border-gray-200 pr-1.5 bg-white border border-gray-200 rounded-md px-1 py-0.5">
            <button
              onClick={() => handleFontSizeChange(-1)}
              className="w-5 h-5 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-xs font-bold text-xs"
            >
              -
            </button>
            <span className="text-xs font-semibold px-1 min-w-[20px] text-center text-gray-800">
              {fontSize}
            </span>
            <button
              onClick={() => handleFontSizeChange(1)}
              className="w-5 h-5 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-xs font-bold text-xs"
            >
              +
            </button>
          </div>

          {/* B, I, U, Code, Link */}
          <div className="flex items-center gap-0.5 border-r border-gray-200 pr-1.5">
            <button
              title="Negrito (Ctrl+B)"
              onClick={() => executeCommand('bold')}
              className="p-1.5 hover:bg-gray-200 rounded-md transition-colors font-bold text-xs text-gray-700"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              title="Itálico (Ctrl+I)"
              onClick={() => executeCommand('italic')}
              className="p-1.5 hover:bg-gray-200 rounded-md transition-colors italic text-xs text-gray-700"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              title="Sublinhado (Ctrl+U)"
              onClick={() => executeCommand('underline')}
              className="p-1.5 hover:bg-gray-200 rounded-md transition-colors underline text-xs text-gray-700"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button
              title="Código / Monoespaçado"
              onClick={() => executeCommand('fontName', 'Courier')}
              className="p-1.5 hover:bg-gray-200 rounded-md transition-colors text-xs text-gray-700"
            >
              <Code className="w-3.5 h-3.5" />
            </button>
            <button
              title="Inserir Link"
              onClick={() => {
                const url = prompt('Digite o endereço da URL (ex: https://exemplo.com):');
                if (url) executeCommand('createLink', url);
              }}
              className="p-1.5 hover:bg-gray-200 rounded-md transition-colors text-xs text-gray-700"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Text Color Picker */}
          <div className="flex items-center gap-1 border-r border-gray-200 pr-1.5">
            <label className="flex items-center gap-1 cursor-pointer p-1 hover:bg-gray-200 rounded-md text-xs font-semibold" title="Cor do Texto">
              <span className="font-serif font-bold text-gray-900 underline" style={{ textDecorationColor: textColor }}>A</span>
              <input
                type="color"
                value={textColor}
                onChange={(e) => {
                  setTextColor(e.target.value);
                  executeCommand('foreColor', e.target.value);
                }}
                className="w-4 h-4 p-0 border-0 rounded-xs cursor-pointer opacity-0 absolute"
              />
            </label>

            {/* Highlight color */}
            <label className="flex items-center gap-1 cursor-pointer p-1 hover:bg-gray-200 rounded-md text-xs font-semibold" title="Cor de Realce">
              <span className="px-1 bg-yellow-200 rounded-xs text-gray-900 text-xs">🖌</span>
              <input
                type="color"
                value={highlightColor === 'transparent' ? '#ffff00' : highlightColor}
                onChange={(e) => {
                  setHighlightColor(e.target.value);
                  executeCommand('hiliteColor', e.target.value);
                }}
                className="w-4 h-4 p-0 border-0 rounded-xs cursor-pointer opacity-0 absolute"
              />
            </label>
          </div>

          {/* Casing (Aa ▾) */}
          <div className="border-r border-gray-200 pr-1.5">
            <select
              onChange={(e) => {
                if (e.target.value) handleCaseChange(e.target.value as any);
                e.target.value = '';
              }}
              defaultValue=""
              className="px-2 py-1 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-700 cursor-pointer"
            >
              <option value="" disabled>Aa</option>
              <option value="upper">MAIÚSCULAS</option>
              <option value="lower">minúsculas</option>
              <option value="title">Primeira Maiúscula</option>
            </select>
          </div>

          {/* + Insert ▾ */}
          <div className="border-r border-gray-200 pr-1.5">
            <select
              onChange={(e) => {
                if (e.target.value) handleInsert(e.target.value);
                e.target.value = '';
              }}
              defaultValue=""
              className="px-2 py-1 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-700 cursor-pointer"
            >
              <option value="" disabled>+ Inserir</option>
              <option value="date">📅 Data Atual</option>
              <option value="line">➖ Linha Divisória</option>
              <option value="bullets">• Lista com Marcadores</option>
              <option value="numbers">1. Lista Numerada</option>
              <option value="quote">❝ Bloco de Citação</option>
            </select>
          </div>

          {/* Alignment ▾ */}
          <div className="flex items-center gap-0.5">
            <button
              title="Alinhar à Esquerda"
              onClick={() => { setAlignment('left'); executeCommand('justifyLeft'); }}
              className={`p-1.5 rounded-md transition-colors ${alignment === 'left' ? 'bg-gray-200 text-gray-900' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              title="Centralizar"
              onClick={() => { setAlignment('center'); executeCommand('justifyCenter'); }}
              className={`p-1.5 rounded-md transition-colors ${alignment === 'center' ? 'bg-gray-200 text-gray-900' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button
              title="Alinhar à Direita"
              onClick={() => { setAlignment('right'); executeCommand('justifyRight'); }}
              className={`p-1.5 rounded-md transition-colors ${alignment === 'right' ? 'bg-gray-200 text-gray-900' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <AlignRight className="w-3.5 h-3.5" />
            </button>
            <button
              title="Justificar"
              onClick={() => { setAlignment('justify'); executeCommand('justifyFull'); }}
              className={`p-1.5 rounded-md transition-colors ${alignment === 'justify' ? 'bg-gray-200 text-gray-900' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <AlignJustify className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Content Editable Body Canvas */}
        <div
          ref={editorRef}
          contentEditable
          onInput={handleInput}
          suppressContentEditableWarning
          style={{
            fontFamily: fontFamily,
            minHeight: '340px',
            lineHeight: 1.6,
          }}
          className="p-6 sm:p-8 text-gray-900 focus:outline-hidden bg-white text-base overflow-y-auto max-h-[600px] empty:before:content-['Digite_ou_cole_seu_texto_aqui...'] empty:before:text-gray-400 empty:before:pointer-events-none"
        />

        {/* Footer Bar matching Image 1 */}
        <div className="flex items-center justify-between px-3 sm:px-6 py-2.5 sm:py-3.5 border-t border-gray-200 bg-gray-50/90 text-sm">
          {/* Word count */}
          <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-gray-500 font-medium">
            <span>Words: <strong className="text-gray-800">{stats.words}</strong></span>
            <span className="hidden sm:inline">|</span>
            <span className="hidden sm:inline">Caracteres: <strong className="text-gray-800">{stats.chars}</strong></span>
          </div>

          {/* Convert to PDF Center Button (Image 1 Style - Proportionate on mobile) */}
          <div className="flex items-center gap-2">
            <button
              id="btn-convert-to-pdf"
              onClick={() => handleConvertToPdf(true)}
              disabled={isGenerating || stats.words === 0}
              className="px-3.5 py-2 sm:px-5 sm:py-2.5 rounded-lg bg-black hover:bg-gray-800 active:bg-gray-900 text-white font-semibold text-xs sm:text-sm shadow-xs transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 sm:gap-2 active:scale-95"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{isGenerating ? 'Gerando...' : 'Convert to PDF'}</span>
            </button>
          </div>

          {/* Right Action Icons: Copy, Sample, Settings, Clear/Trash */}
          <div className="flex items-center gap-0.5 sm:gap-2">
            <button
              title="Copiar texto"
              onClick={handleCopyText}
              disabled={stats.words === 0}
              className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
            >
              {copiedNotification ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              title="Configurações do PDF (Margem, Orientação, Cabeçalho)"
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${showSettings ? 'bg-red-100 text-red-700' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <Settings2 className="w-4 h-4" />
            </button>

            <button
              id="btn-clear-text"
              title="Limpar texto"
              onClick={handleClear}
              disabled={stats.words === 0}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer disabled:opacity-30"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* PDF Settings Collapsible Panel */}
      {showSettings && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-xs mb-6 animate-fadeIn">
          <h3 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-red-600" />
            Opções de Exportação do PDF
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-4">
            {/* Orientação */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Orientação</label>
              <select
                value={pdfConfig.orientation}
                onChange={(e) => setPdfConfig({ ...pdfConfig, orientation: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="portrait">Retrato (Vertical)</option>
                <option value="landscape">Paisagem (Horizontal)</option>
              </select>
            </div>

            {/* Tamanho da Página */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Tamanho da Página</label>
              <select
                value={pdfConfig.pageSize}
                onChange={(e) => setPdfConfig({ ...pdfConfig, pageSize: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="a4">A4 (210 x 297 mm)</option>
                <option value="letter">Carta / Letter</option>
                <option value="legal">Ofício / Legal</option>
              </select>
            </div>

            {/* Margem */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Margens</label>
              <select
                value={pdfConfig.margin}
                onChange={(e) => setPdfConfig({ ...pdfConfig, margin: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="small">Pequena (10 mm)</option>
                <option value="large">Padrão / Grande (20 mm)</option>
                <option value="none">Sem Margem (0 mm)</option>
              </select>
            </div>

            {/* Nome do Arquivo */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Nome do Arquivo PDF</label>
              <input
                type="text"
                value={pdfConfig.filename}
                onChange={(e) => setPdfConfig({ ...pdfConfig, filename: e.target.value })}
                placeholder="nome_do_arquivo"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mb-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Cabeçalho (Opcional)</label>
              <input
                type="text"
                value={pdfConfig.headerText}
                onChange={(e) => setPdfConfig({ ...pdfConfig, headerText: e.target.value })}
                placeholder="Ex: Empresa Exemplo - Relatório Oficial"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Rodapé (Opcional)</label>
              <input
                type="text"
                value={pdfConfig.footerText}
                onChange={(e) => setPdfConfig({ ...pdfConfig, footerText: e.target.value })}
                placeholder="Ex: Confidencial • Uso interno"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
            <input
              type="checkbox"
              id="include-page-numbers"
              checked={pdfConfig.includePageNumbers}
              onChange={(e) => setPdfConfig({ ...pdfConfig, includePageNumbers: e.target.checked })}
              className="w-4 h-4 text-red-600 rounded-xs border-gray-300"
            />
            <label htmlFor="include-page-numbers" className="text-xs sm:text-sm text-gray-700 font-medium cursor-pointer">
              Incluir numeração automática de páginas (ex: "Página 1 de 3")
            </label>
          </div>
        </div>
      )}

      {/* Live PDF Preview if generated */}
      {previewUrl && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Eye className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-gray-900">Pré-visualização do PDF Gerado</h3>
            </div>
            <button
              onClick={() => handleConvertToPdf(true)}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Baixar Novamente
            </button>
          </div>
          <iframe
            src={previewUrl}
            title="PDF Preview"
            className="w-full h-[500px] rounded-xl border border-gray-200"
          />
        </div>
      )}
    </div>
  );
};
