import React from 'react';
import { FileText, Image as ImageIcon, ScanText, FileType, ArrowRight, CheckCircle2, Zap, ShieldCheck, Layers, Sparkles } from 'lucide-react';
import { ActiveTab } from '../types';

interface HomeMenuProps {
  setActiveTab: (tab: ActiveTab) => void;
}

export const HomeMenu: React.FC<HomeMenuProps> = ({ setActiveTab }) => {
  const tools = [
    {
      id: 'text-to-pdf' as ActiveTab,
      title: 'Transformar Texto em PDF',
      badge: 'Editor Completo',
      description: 'Digite ou cole qualquer texto, personalize fontes, tamanhos, cores, alinhamentos e gere arquivos PDF de alta qualidade com um clique.',
      icon: FileText,
      color: 'from-blue-600 to-indigo-600',
      buttonColor: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500',
      features: [
        'Barra de formatação com fontes e tamanhos',
        'Contador de palavras e caracteres em tempo real',
        'Exportação limpa e rápida em formato A4/Carta',
      ],
      btnText: 'Abrir Conversor de Texto',
    },
    {
      id: 'images-to-pdf' as ActiveTab,
      title: 'Converter Imagens em PDF',
      badge: 'Até 4 Fotos por Folha',
      description: 'Converta fotos JPG, PNG e WebP para PDF. Escolha se quer cada foto em uma folha separada ou agrupe 2, 3 até 4 fotos por folha A4.',
      icon: ImageIcon,
      color: 'from-red-600 to-rose-600',
      buttonColor: 'bg-red-600 hover:bg-red-700 focus:ring-red-500',
      features: [
        'Escolha de 1, 2, 3 ou 4 imagens por folha A4',
        'Ajuste de orientação (Retrato / Paisagem)',
        'Controle de margens (Sem margem, Pequena, Grande)',
      ],
      btnText: 'Selecionar Imagens',
    },
    {
      id: 'ocr-image' as ActiveTab,
      title: 'Capturar Texto (OCR)',
      badge: 'IA Inteligente',
      description: 'Faça upload ou cole uma imagem com texto. A ferramenta extrai tudo com precisão e permite copiar o texto ou transformá-lo diretamente em PDF.',
      icon: ScanText,
      color: 'from-amber-600 to-orange-600',
      buttonColor: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500',
      features: [
        'Reconhecimento de texto em documentos e fotos',
        'Botão rápido para copiar para a área de transferência',
        'Conversão direta do texto extraído para PDF',
      ],
      btnText: 'Capturar Texto de Imagem',
    },
    {
      id: 'pdf-to-jpg' as ActiveTab,
      title: 'PDF em Imagem JPG',
      badge: 'Alta Definição (300 DPI)',
      description: 'Converta qualquer documento PDF em imagens JPG de altíssima nitidez. Baixe páginas individuais ou todas compactadas em um único ZIP.',
      icon: FileType,
      color: 'from-emerald-600 to-teal-600',
      buttonColor: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500',
      features: [
        'Resolução fotográfica Ultra HD (até 300 DPI)',
        'Download individual ou pacote ZIP completo',
        'Pré-visualização ampliada de todas as páginas',
      ],
      btnText: 'Converter PDF para JPG',
    },
  ];

  return (
    <div id="home-dashboard" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Hero Welcome Header */}
      <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold uppercase tracking-wider mb-4">
          <Zap className="w-3.5 h-3.5" /> Ferramentas Práticas e Eficientes
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight mb-4">
          O que você deseja fazer hoje?
        </h1>
        <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
          Selecione uma das ferramentas abaixo para executar suas tarefas diárias com máxima rapidez, praticidade e qualidade.
        </p>
      </div>

      {/* Mobile Quick-Access Buttons View (Mobile-only: icon + button text, no long clutter) */}
      <div className="block md:hidden space-y-3.5 mb-8">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={`mobile-${tool.id}`}
              id={`btn-mobile-open-${tool.id}`}
              onClick={() => setActiveTab(tool.id)}
              className={`w-full p-4 rounded-2xl text-left bg-white border border-gray-200 shadow-xs active:scale-[0.98] transition-all flex items-center justify-between gap-4 cursor-pointer hover:border-gray-300`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center text-white shrink-0 shadow-xs`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-bold text-gray-900 truncate">
                    {tool.title}
                  </div>
                  <div className="text-xs font-medium text-emerald-700">
                    {tool.btnText}
                  </div>
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 shrink-0">
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Desktop Main 4 High-Legibility Action Cards */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.id}
              id={`card-tool-${tool.id}`}
              className="flex flex-col justify-between bg-white rounded-2xl border border-gray-200 shadow-xs hover:shadow-md transition-all duration-200 p-5 sm:p-6 relative group"
            >
              <div>
                {/* Header of Card */}
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                <div className="mb-2.5">
                  <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-gray-100 text-gray-700 rounded-md mb-1.5">
                    {tool.badge}
                  </span>
                  <h2 className="text-lg font-bold text-gray-900 group-hover:text-red-600 transition-colors leading-snug">
                    {tool.title}
                  </h2>
                </div>

                <p className="text-xs sm:text-sm text-gray-600 mb-4 leading-relaxed">
                  {tool.description}
                </p>

                {/* Key Features list */}
                <ul className="space-y-2 mb-6 border-t border-gray-100 pt-3 text-xs text-gray-700">
                  {tool.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Button */}
              <button
                id={`btn-open-${tool.id}`}
                onClick={() => setActiveTab(tool.id)}
                className={`w-full py-3 px-4 rounded-xl text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all duration-150 cursor-pointer ${tool.buttonColor} focus:outline-hidden focus:ring-2 focus:ring-offset-2`}
              >
                <span>{tool.btnText}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Quick Summary Highlights (Desktop only) */}
      <div className="hidden md:block bg-gradient-to-r from-gray-50 to-red-50/40 rounded-2xl border border-gray-200 p-6 sm:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center sm:text-left">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Conversão Instantânea</h3>
              <p className="text-xs text-gray-600 mt-0.5">Sem espera em filas. Seus arquivos são processados na hora diretamente no navegador.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Alta Resolução & Layout</h3>
              <p className="text-xs text-gray-600 mt-0.5">Renderize páginas em 300 DPI Ultra HD ou organize até 4 imagens por folha A4.</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Segurança & Privacidade</h3>
              <p className="text-xs text-gray-600 mt-0.5">Seus documentos e imagens não ficam salvos em servidores públicos permanentes.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

