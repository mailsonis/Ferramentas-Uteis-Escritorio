import React, { useState } from 'react';
import { Header } from './components/Header';
import { HomeMenu } from './components/HomeMenu';
import { TextToPdfTool } from './components/TextToPdfTool';
import { ImagesToPdfTool } from './components/ImagesToPdfTool';
import { OcrImageTool } from './components/OcrImageTool';
import { PdfToJpgTool } from './components/PdfToJpgTool';
import { ActiveTab } from './types';
import { FileText, Image as ImageIcon, ScanText, Sparkles, Shield, Heart } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [editorInitialText, setEditorInitialText] = useState<string>('');

  const handleSendOcrToEditor = (text: string) => {
    setEditorInitialText(text);
    setActiveTab('text-to-pdf');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-gray-900 font-sans selection:bg-red-500 selection:text-white">
      {/* Top Navigation */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Body */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeMenu setActiveTab={setActiveTab} />
        )}

        {activeTab === 'text-to-pdf' && (
          <TextToPdfTool 
            initialText={editorInitialText}
            onClearInitialText={() => setEditorInitialText('')}
          />
        )}

        {activeTab === 'images-to-pdf' && (
          <ImagesToPdfTool />
        )}

        {activeTab === 'ocr-image' && (
          <OcrImageTool onSendToEditor={handleSendOcrToEditor} />
        )}

        {activeTab === 'pdf-to-jpg' && (
          <PdfToJpgTool />
        )}
      </main>

      {/* Footer */}
      <footer id="app-footer" className="bg-white border-t border-gray-200 mt-auto py-6 text-center text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-medium text-gray-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Ferramentas Inteligentes para o Dia a Dia</span>
          </div>

          <div className="text-gray-600 text-center font-medium">
            <span>© {new Date().getFullYear()} • Idealizado por <strong className="text-gray-900 font-bold">Mailson R. Gonzaga</strong></span>
          </div>

          <div className="flex items-center gap-1.5 text-gray-400">
            <Shield className="w-3.5 h-3.5" />
            <span>Processamento Seguro & Direto</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
