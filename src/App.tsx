/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, MouseEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Bot, User, Loader2, Sparkles, Terminal, Code, MessageSquare, 
  Play, ChevronRight, ChevronDown, Download, Maximize2, Minimize2, 
  FileArchive, History, Plus, Trash2, Edit3, Check, X, Clock, FolderOpen,
  Monitor, Tablet, Smartphone, Eye, Split, RefreshCw
} from 'lucide-react';
import { chatWithDolo, Message } from './services/geminiService';
import JSZip from 'jszip';

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  codeState: {
    html: string;
    css: string;
    js: string;
  };
}

const STORAGE_KEY = 'dolo_chat_sessions_v2';
const ACTIVE_SESSION_KEY = 'dolo_active_session_id_v2';

const createDefaultSession = (): ChatSession => {
  const now = Date.now();
  return {
    id: 'session_' + now + '_' + Math.random().toString(36).substring(2, 7),
    title: 'Nova Conversa',
    createdAt: now,
    updatedAt: now,
    messages: [{ role: 'model', text: 'Olá. Eu sou o Dolo, seu assistente especialista em criação de aplicações web. Como posso ajudar em seus projetos hoje?' }],
    codeState: {
      html: `<div class="min-h-screen bg-slate-950 text-white font-sans flex flex-col items-center justify-center p-6 text-center">
  <div class="w-16 h-16 bg-blue-600/20 text-blue-400 rounded-2xl flex items-center justify-center mb-6 border border-blue-500/30 shadow-lg shadow-blue-500/20">
    <i class="fa-solid fa-layer-group text-2xl"></i>
  </div>
  <span class="px-3.5 py-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-semibold rounded-full mb-4 tracking-wide">
    DOLO STUDIO • AMBIENTE AO VIVO
  </span>
  <h1 class="text-3xl md:text-5xl font-extrabold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-200 to-blue-400">
    Desenvolvimento Inteligente em Tempo Real
  </h1>
  <p class="text-slate-400 max-w-lg text-sm leading-relaxed mb-8">
    Peça qualquer site, sistema ou landing page no chat. O código será gerado e renderizado ao vivo nesta área.
  </p>
  <div class="flex flex-wrap items-center justify-center gap-3">
    <button onclick="toggleDemo()" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2">
      <i class="fa-solid fa-play"></i> Testar Interatividade
    </button>
  </div>
  <div id="demo-status" class="mt-6 hidden p-3.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-blue-400 animate-fade-in">
    <i class="fa-solid fa-circle-check text-emerald-400 mr-2"></i> O ambiente JavaScript do Dolo Studio está totalmente operacional!
  </div>
</div>`,
      css: `@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-fade-in {
  animation: fadeIn 0.3s ease-out forwards;
}`,
      js: `function toggleDemo() {
  const status = document.getElementById('demo-status');
  if (status) {
    status.classList.toggle('hidden');
  }
}`
    }
  };
};

const loadInitialSessions = (): { sessions: ChatSession[]; activeId: string } => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const savedActiveId = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (saved) {
      const parsed: ChatSession[] = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const foundActive = parsed.find(s => s.id === savedActiveId);
        return {
          sessions: parsed,
          activeId: foundActive ? foundActive.id : parsed[0].id
        };
      }
    }
  } catch (e) {
    console.error('Failed to load sessions from localStorage', e);
  }
  const defaultSession = createDefaultSession();
  return {
    sessions: [defaultSession],
    activeId: defaultSession.id
  };
};

const downloadFile = (filename: string, content: string) => {
  const element = document.createElement('a');
  const file = new Blob([content], { type: 'text/plain' });
  element.href = URL.createObjectURL(file);
  element.download = filename;
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
};

const downloadZip = async (html: string, css: string, js: string) => {
  const zip = new JSZip();
  zip.file("index.html", `<!DOCTYPE html>
<html lang="pt-br">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dolo Studio - Projeto Exportado</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
</head>
<body>
    ${html}
    <script src="script.js"></script>
</body>
</html>`);
  zip.file("style.css", css);
  zip.file("script.js", js);
  
  const content = await zip.generateAsync({ type: "blob" });
  const element = document.createElement('a');
  element.href = URL.createObjectURL(content);
  element.download = "dolo_site_project.zip";
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
};

const TypewriterText = ({ text, onComplete, speed = 5, alreadyTyped = false }: { text: string; onComplete?: () => void; speed?: number; alreadyTyped?: boolean }) => {
  const [displayedText, setDisplayedText] = useState(alreadyTyped ? text : '');
  const [complete, setComplete] = useState(alreadyTyped);
  
  useEffect(() => {
    if (alreadyTyped || complete) {
      if (!complete) setComplete(true);
      return;
    }
    let i = displayedText.length;
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayedText(prev => prev + text.charAt(i));
        i++;
      } else {
        clearInterval(timer);
        setComplete(true);
        onComplete?.();
      }
    }, speed);
    return () => clearInterval(timer);
  }, [text, speed, onComplete, alreadyTyped]);

  return <span className='whitespace-pre-wrap leading-relaxed'>{renderMarkdown(displayedText)}</span>;
};

const renderMarkdown = (text: string) => {
  // Strip code blocks for bubble display
  const textWithoutCode = text.replace(/```[\s\S]*?```/g, '').trim();
  
  return textWithoutCode.split(/(\*\*.*?\*\*)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-bold text-white">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
};

const TabButton = ({ active, children, onClick, icon: Icon }: any) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
      active ? 'bg-blue-600/20 text-blue-400' : 'text-slate-500 hover:text-slate-300'
    }`}
  >
    <Icon size={16} />
    {children}
  </button>
);

const ChatInterface = ({ messages, isLoading, input, setInput, handleSend, scrollRef, setHtml, setCss, setJs, setActiveTab, typedMessages, setTypedMessages }: any) => {
  const [expandedCode, setExpandedCode] = useState<{ [key: number]: boolean }>({});

  return (
  <>
    <main 
      ref={scrollRef}
      className="flex-1 overflow-y-auto space-y-12 pb-32 scrollbar-none scroll-smooth px-2"
    >
      <AnimatePresence initial={false}>
        {messages.map((msg: Message, idx: number) => {
           const hasCode = /```html|```css|```js/.test(msg.text);
           const isLast = idx === messages.length - 1;
           const isTyped = typedMessages.has(idx);
           const isExpanded = expandedCode[idx];

           return (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`flex gap-6 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center mt-1 shadow-inner ${
              msg.role === 'user' ? 'bg-blue-600/20 border border-blue-500/30' : 'bg-slate-800 border border-white/5'
            }`}>
              {msg.role === 'user' ? <User size={18} className="text-blue-400" /> : <Bot size={18} className="text-white" />}
            </div>
            <div className={`max-w-[80%] space-y-3 ${msg.role === 'user' ? 'text-right' : ''}`}>
              <div className="text-[10px] font-bold tracking-[0.2em] uppercase opacity-30 px-1">{msg.role === 'user' ? 'USUÁRIO' : 'DOLO AI'}</div>
              <div className={`inline-block p-5 rounded-2xl text-[15px] leading-relaxed shadow-lg ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white rounded-tr-none shadow-blue-500/10' 
                  : 'bg-[#151518] border border-white/5 rounded-tl-none text-slate-200'
              }`}>
                {msg.role === 'model' && isLast && !isLoading ? (
                  <TypewriterText 
                    text={msg.text} 
                    alreadyTyped={isTyped}
                    onComplete={() => setTypedMessages((prev: any) => new Set(prev).add(idx))} 
                  />
                ) : (
                  <span className="whitespace-pre-wrap leading-relaxed">{renderMarkdown(msg.text)}</span>
                )}
              </div>
              
              {msg.role === 'model' && hasCode && (
                <div className="space-y-4">
                  <button 
                    onClick={() => setExpandedCode(prev => ({ ...prev, [idx]: !prev[idx] }))}
                    className="flex items-center gap-2 text-blue-400 text-xs font-bold hover:text-blue-300 transition-colors py-1 px-1"
                  >
                    {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    {isExpanded ? 'Ocultar Código' : 'Mostrar Código Gerado'}
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden space-y-4"
                      >
                        {['html', 'css', 'js'].map(lang => {
                          const regex = new RegExp(`\`\`\`${lang === 'js' ? '(?:javascript|js)' : lang}\\n([\\s\\S]*?)\\n\`\`\``);
                          const match = msg.text.match(regex);
                          if (!match) return null;
                          const code = match[1];

                          return (
                            <div key={lang} className="bg-black/40 border border-white/5 rounded-xl p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">{lang}</span>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => downloadFile(`dolo_${lang}.${lang === 'js' ? 'js' : lang}`, code)}
                                    className="p-1.5 hover:bg-white/5 rounded-lg text-slate-400 hover:text-blue-400 transition-colors"
                                    title="Baixar arquivo"
                                  >
                                    <Download size={14} />
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (lang === 'html') setHtml(code);
                                      if (lang === 'css') setCss(code);
                                      if (lang === 'js') setJs(code);
                                      setActiveTab('code');
                                    }}
                                    className="p-1.5 hover:bg-white/5 rounded-lg text-slate-400 hover:text-emerald-400 transition-colors"
                                    title="Aplicar no Workspace"
                                  >
                                    <Play size={14} />
                                  </button>
                                </div>
                              </div>
                              <pre className="text-xs font-mono text-slate-400 overflow-x-auto max-h-40 scrollbar-none">
                                {code}
                              </pre>
                            </div>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        )})}
      </AnimatePresence>
      {isLoading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-4">
          <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center"><Loader2 size={16} className="text-blue-400 animate-spin" /></div>
          <div className="bg-white/5 border border-white/5 p-4 rounded-2xl rounded-tl-none">
            <div className="flex gap-1.5 h-4 items-center">
              {[0, 1, 2].map(i => <div key={i} className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />)}
            </div>
          </div>
        </motion.div>
      )}
    </main>
    <footer className="absolute bottom-6 left-4 right-4 md:left-6 md:right-6">
      <div className="max-w-4xl mx-auto relative group">
        <div className="relative flex items-center bg-[#151518] border border-white/10 rounded-2xl shadow-2xl p-1.5 backdrop-blur-xl">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Envie um comando..."
            className="flex-1 bg-transparent border-none outline-none px-4 py-3 text-sm placeholder:text-slate-600"
          />
          <button onClick={handleSend} disabled={isLoading || !input.trim()} className="p-3 bg-blue-600 text-white rounded-xl disabled:bg-white/5">
            <Send size={18} />
          </button>
        </div>
      </div>
    </footer>
  </>
)};

const CodeEditor = ({ html, css, js }: { html: string; css: string; js: string }) => {
  const [srcDoc, setSrcDoc] = useState('');
  const [viewMode, setViewMode] = useState<'preview' | 'split' | 'code'>('preview');
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSrcDoc(`<!DOCTYPE html>
<html lang="pt-br">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    *, ::before, ::after { box-sizing: border-box; }
    html, body { 
      margin: 0; 
      padding: 0; 
      width: 100%;
      min-height: 100vh; 
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; 
      background-color: #0f172a; 
      color: #f8fafc; 
      overflow-x: hidden;
      overflow-y: auto;
    }
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-track { background: #0f172a; }
    ::-webkit-scrollbar-thumb { background: #334155; border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: #475569; }
    ${css}
  </style>
</head>
<body>
  ${html}
  <script>
    try {
      ${js}
    } catch (e) {
      console.error("Erro na execução do script:", e);
    }
  </script>
</body>
</html>`);
    }, 150);
    return () => clearTimeout(timeout);
  }, [html, css, js, reloadKey]);

  const getDeviceWidthClass = () => {
    if (deviceMode === 'mobile') return 'max-w-[380px] w-full h-[95%] my-auto shadow-2xl rounded-3xl border-4 border-slate-800';
    if (deviceMode === 'tablet') return 'max-w-[768px] w-full h-full my-auto shadow-2xl rounded-2xl border-2 border-slate-800';
    return 'w-full h-full';
  };

  return (
    <div className={`flex flex-col gap-2 h-full flex-1 min-h-0 ${isFullscreen ? 'fixed inset-0 z-50 bg-[#0A0A0B] p-2 sm:p-4 shadow-2xl' : ''}`}>
      {/* Control bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#121215] border border-white/10 px-3 py-1.5 rounded-xl shadow-xl shrink-0">
        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg border border-white/5">
          <button
            onClick={() => setViewMode('preview')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              viewMode === 'preview' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
            title="Apenas Preview Visual (Tela Cheia)"
          >
            <Eye size={13} />
            <span>Visualização</span>
          </button>
          <button
            onClick={() => setViewMode('split')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              viewMode === 'split' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
            title="Código & Site Lado a Lado"
          >
            <Split size={13} />
            <span>Lado a Lado</span>
          </button>
          <button
            onClick={() => setViewMode('code')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              viewMode === 'code' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
            title="Apenas Código Fonte"
          >
            <Code size={13} />
            <span>Código</span>
          </button>
        </div>

        {/* Device Viewport Selector (When Preview is Visible) */}
        {viewMode !== 'code' && (
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg border border-white/5">
            <button
              onClick={() => setDeviceMode('desktop')}
              className={`p-1.5 rounded-md text-xs transition-all ${
                deviceMode === 'desktop' ? 'bg-blue-500/20 text-blue-400 font-bold border border-blue-500/30' : 'text-slate-400 hover:text-white'
              }`}
              title="Desktop (100%)"
            >
              <Monitor size={14} />
            </button>
            <button
              onClick={() => setDeviceMode('tablet')}
              className={`p-1.5 rounded-md text-xs transition-all ${
                deviceMode === 'tablet' ? 'bg-blue-500/20 text-blue-400 font-bold border border-blue-500/30' : 'text-slate-400 hover:text-white'
              }`}
              title="Tablet (768px)"
            >
              <Tablet size={14} />
            </button>
            <button
              onClick={() => setDeviceMode('mobile')}
              className={`p-1.5 rounded-md text-xs transition-all ${
                deviceMode === 'mobile' ? 'bg-blue-500/20 text-blue-400 font-bold border border-blue-500/30' : 'text-slate-400 hover:text-white'
              }`}
              title="Mobile (375px)"
            >
              <Smartphone size={14} />
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {viewMode !== 'code' && (
            <>
              <button
                onClick={() => setReloadKey(prev => prev + 1)}
                className="p-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs border border-white/5 transition-colors"
                title="Recarregar Preview"
              >
                <RefreshCw size={14} />
              </button>

              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                className={`p-1.5 rounded-lg text-xs border transition-colors ${
                  isFullscreen
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/5'
                }`}
                title={isFullscreen ? "Sair da Tela Cheia" : "Expandir para Tela Cheia"}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </>
          )}

          <button 
            onClick={() => downloadZip(html, css, js)}
            className="flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors bg-blue-500/10 px-2.5 py-1.5 rounded-lg border border-blue-500/20"
          >
            <FileArchive size={14} />
            <span className="hidden sm:inline">Exportar .ZIP</span>
          </button>
        </div>
      </div>

      {/* Workspace Content */}
      <div className="flex-1 min-h-0 relative overflow-hidden flex flex-col">
        {viewMode === 'code' && (
          <div className="h-full flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar">
            <div className="bg-slate-900/80 border border-white/10 rounded-xl p-5 font-mono text-[11px] text-slate-300 backdrop-blur-sm">
              <div className="font-bold text-white mb-3 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> index.html
              </div>
              <pre className="whitespace-pre-wrap">{html}</pre>
            </div>
            <div className="bg-slate-900/80 border border-white/10 rounded-xl p-5 font-mono text-[11px] text-slate-300 backdrop-blur-sm">
              <div className="font-bold text-blue-400 mb-3 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> style.css
              </div>
              <pre className="whitespace-pre-wrap">{css}</pre>
            </div>
            <div className="bg-slate-900/80 border border-white/10 rounded-xl p-5 font-mono text-[11px] text-slate-300 backdrop-blur-sm">
              <div className="font-bold text-yellow-400 mb-3 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" /> script.js
              </div>
              <pre className="whitespace-pre-wrap">{js}</pre>
            </div>
          </div>
        )}

        {viewMode === 'split' && (
          <div className="h-full flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar h-full">
              <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 font-mono text-[11px] text-slate-300">
                <div className="font-bold text-white mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-orange-500" /> index.html
                </div>
                <pre className="whitespace-pre-wrap max-h-60 overflow-y-auto custom-scrollbar">{html}</pre>
              </div>
              <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 font-mono text-[11px] text-slate-300">
                <div className="font-bold text-blue-400 mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500" /> style.css
                </div>
                <pre className="whitespace-pre-wrap max-h-48 overflow-y-auto custom-scrollbar">{css}</pre>
              </div>
              <div className="bg-slate-900/80 border border-white/10 rounded-xl p-4 font-mono text-[11px] text-slate-300">
                <div className="font-bold text-yellow-400 mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-yellow-500" /> script.js
                </div>
                <pre className="whitespace-pre-wrap max-h-48 overflow-y-auto custom-scrollbar">{js}</pre>
              </div>
            </div>

            <div className="h-full flex-1 min-h-0 flex items-center justify-center bg-slate-950/90 rounded-xl p-1 sm:p-2 border border-white/10 overflow-hidden">
              <div className={`w-full flex flex-col bg-slate-900 rounded-lg overflow-hidden shadow-2xl border border-white/10 transition-all duration-300 ${getDeviceWidthClass()}`}>
                {/* Browser header bar */}
                <div className="bg-[#18181c] px-3 py-1.5 border-b border-white/10 flex items-center gap-2 shrink-0">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                  </div>
                  <div className="flex-1 bg-black/40 border border-white/5 rounded-md px-3 py-0.5 text-[10px] text-slate-400 font-mono truncate text-center flex items-center justify-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    https://dolo.studio/live-preview
                  </div>
                </div>
                <iframe srcDoc={srcDoc} title="preview" className="w-full flex-1 border-none bg-slate-900 block" sandbox="allow-scripts" />
              </div>
            </div>
          </div>
        )}

        {viewMode === 'preview' && (
          <div className="h-full flex-1 min-h-0 w-full flex items-center justify-center bg-slate-950/90 rounded-xl p-1 sm:p-2 border border-white/10 overflow-hidden">
            <div className={`w-full flex flex-col bg-slate-900 rounded-lg overflow-hidden shadow-2xl border border-white/10 transition-all duration-300 ${getDeviceWidthClass()}`}>
              {/* Browser header bar */}
              <div className="bg-[#18181c] px-3.5 py-1.5 border-b border-white/10 flex items-center gap-3 shrink-0">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                </div>
                <div className="flex-1 bg-black/40 border border-white/5 rounded-md px-3 py-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono truncate text-center flex items-center justify-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  https://dolo.studio/live-preview
                </div>
                <div className="text-[10px] text-slate-500 font-mono hidden md:block">
                  {deviceMode === 'desktop' ? 'Tela Cheia' : deviceMode === 'tablet' ? '768px' : '375px'}
                </div>
              </div>
              <iframe srcDoc={srcDoc} title="preview" className="w-full flex-1 border-none bg-slate-900 block" sandbox="allow-scripts" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default function App() {
  const [{ sessions: initialSessions, activeId: initialActiveId }] = useState(() => loadInitialSessions());
  const [sessions, setSessions] = useState<ChatSession[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(initialActiveId);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleText, setEditingTitleText] = useState('');

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'code'>('chat');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Find active session
  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0] || createDefaultSession();

  // Active state derived from activeSession
  const messages = activeSession.messages;
  const html = activeSession.codeState.html;
  const css = activeSession.codeState.css;
  const js = activeSession.codeState.js;

  // Track typed messages for current session to avoid re-typewriter animation when switching
  const [typedMessages, setTypedMessages] = useState<Set<number>>(() => {
    return new Set(activeSession.messages.map((_, idx) => idx));
  });

  // Save sessions to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
      localStorage.setItem(ACTIVE_SESSION_KEY, activeSessionId);
    } catch (e) {
      console.error('Failed to save to localStorage', e);
    }
  }, [sessions, activeSessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, activeTab]);

  const setHtml = (newHtml: string) => {
    setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, codeState: { ...s.codeState, html: newHtml } } : s));
  };

  const setCss = (newCss: string) => {
    setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, codeState: { ...s.codeState, css: newCss } } : s));
  };

  const setJs = (newJs: string) => {
    setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, codeState: { ...s.codeState, js: newJs } } : s));
  };

  const handleSelectSession = (id: string) => {
    const target = sessions.find(s => s.id === id);
    if (target) {
      setActiveSessionId(id);
      setTypedMessages(new Set(target.messages.map((_, i) => i)));
      setIsHistoryOpen(false);
    }
  };

  const handleCreateNewSession = () => {
    const newSession = createDefaultSession();
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    setTypedMessages(new Set([0]));
    setIsHistoryOpen(false);
  };

  const handleDeleteSession = (id: string, e: MouseEvent) => {
    e.stopPropagation();
    if (sessions.length <= 1) {
      const brandNew = createDefaultSession();
      setSessions([brandNew]);
      setActiveSessionId(brandNew.id);
      setTypedMessages(new Set([0]));
      return;
    }

    const filtered = sessions.filter(s => s.id !== id);
    setSessions(filtered);
    if (activeSessionId === id) {
      const nextActive = filtered[0];
      setActiveSessionId(nextActive.id);
      setTypedMessages(new Set(nextActive.messages.map((_, i) => i)));
    }
  };

  const handleStartRename = (id: string, currentTitle: string, e: MouseEvent) => {
    e.stopPropagation();
    setEditingTitleId(id);
    setEditingTitleText(currentTitle);
  };

  const handleSaveRename = (id: string) => {
    if (editingTitleText.trim()) {
      setSessions(prev => prev.map(s => s.id === id ? { ...s, title: editingTitleText.trim() } : s));
    }
    setEditingTitleId(null);
  };

  const handleClearAllHistory = () => {
    if (window.confirm('Tem certeza de que deseja apagar todo o histórico de conversas?')) {
      const brandNew = createDefaultSession();
      setSessions([brandNew]);
      setActiveSessionId(brandNew.id);
      setTypedMessages(new Set([0]));
      setIsHistoryOpen(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    const userPrompt = input.trim();
    const userMessage: Message = { role: 'user', text: userPrompt };

    // Auto-generate title if it's currently default "Nova Conversa"
    let newTitle = activeSession.title;
    if (activeSession.title === 'Nova Conversa') {
      const cleanPrompt = userPrompt.split('\n')[0].replace(/[*_#`]/g, '');
      newTitle = cleanPrompt.length > 28 ? cleanPrompt.slice(0, 28) + '...' : cleanPrompt;
    }

    const updatedMessages = [...messages, userMessage];

    // Update active session immediately with user message
    setSessions(prev => prev.map(s => {
      if (s.id !== activeSessionId) return s;
      return {
        ...s,
        title: newTitle,
        updatedAt: Date.now(),
        messages: updatedMessages,
      };
    }));

    setInput('');
    setIsLoading(true);

    const response = await chatWithDolo(updatedMessages);

    // Parse response for code blocks
    const htmlMatch = response.match(/```html\n([\s\S]*?)\n```/);
    const cssMatch = response.match(/```css\n([\s\S]*?)\n```/);
    const jsMatch = response.match(/```(?:javascript|js)\n([\s\S]*?)\n```/);

    const finalMessages = [...updatedMessages, { role: 'model' as const, text: response }];

    setSessions(prev => prev.map(s => {
      if (s.id !== activeSessionId) return s;
      return {
        ...s,
        updatedAt: Date.now(),
        messages: finalMessages,
        codeState: {
          html: htmlMatch ? htmlMatch[1] : s.codeState.html,
          css: cssMatch ? cssMatch[1] : s.codeState.css,
          js: jsMatch ? jsMatch[1] : s.codeState.js,
        }
      };
    }));

    setIsLoading(false);
  };

  return (
    <div className="h-screen w-screen bg-[#0A0A0B] text-slate-200 font-sans p-2 sm:p-3 md:p-4 flex flex-col overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 py-2 px-1 border-b border-white/5 mb-2 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-slate-800 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/20">
            <Terminal className="text-white w-4 h-4" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white tracking-wide">DOLO AI</h1>
            <p className="text-[10px] text-slate-500 font-medium">Studio Assistant</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsHistoryOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-xs font-semibold border border-white/10 transition-all group"
            title="Histórico de Conversas"
          >
            <History size={16} className="text-blue-400 group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline">Histórico</span>
            <span className="bg-blue-500/20 text-blue-400 text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-blue-500/30">
              {sessions.length}
            </span>
          </button>

          <button
            onClick={handleCreateNewSession}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 rounded-lg text-xs font-semibold border border-blue-500/30 transition-all"
            title="Nova Conversa"
          >
            <Plus size={16} />
            <span className="hidden sm:inline">Nova Conversa</span>
          </button>

          <div className="flex gap-1 bg-white/5 p-1 rounded-lg border border-white/5">
            <TabButton active={activeTab === 'chat'} onClick={() => setActiveTab('chat')} icon={MessageSquare}>Chat</TabButton>
            <TabButton active={activeTab === 'code'} onClick={() => setActiveTab('code')} icon={Code}>Live Workspace</TabButton>
          </div>
        </div>
      </header>

      {/* History Drawer Sidebar Overlay */}
      <AnimatePresence>
        {isHistoryOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsHistoryOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40"
            />
            
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed top-0 left-0 bottom-0 w-80 max-w-[85vw] bg-[#121215] border-r border-white/10 z-50 p-5 flex flex-col justify-between shadow-2xl"
            >
              <div className="flex flex-col h-full space-y-4">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-2.5 text-white font-medium">
                    <History size={18} className="text-blue-400" />
                    <span>Conversas Salvas</span>
                    <span className="text-[10px] bg-blue-500/20 text-blue-400 font-bold px-2 py-0.5 rounded-full border border-blue-500/30">
                      {sessions.length}
                    </span>
                  </div>
                  <button 
                    onClick={() => setIsHistoryOpen(false)}
                    className="p-1 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <button
                  onClick={handleCreateNewSession}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs rounded-xl shadow-lg shadow-blue-600/20 transition-all"
                >
                  <Plus size={16} />
                  Nova Conversa
                </button>

                {/* Session List */}
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
                  {sessions.map(s => {
                    const isActive = s.id === activeSessionId;
                    const isEditing = editingTitleId === s.id;
                    const msgCount = s.messages.length;
                    const formattedDate = new Date(s.updatedAt).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit'
                    });

                    return (
                      <div
                        key={s.id}
                        onClick={() => handleSelectSession(s.id)}
                        className={`group relative p-3.5 rounded-xl border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-blue-600/15 border-blue-500/50 text-white shadow-lg shadow-blue-900/10'
                            : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.06] text-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5 flex-1" onClick={e => e.stopPropagation()}>
                              <input
                                type="text"
                                value={editingTitleText}
                                onChange={e => setEditingTitleText(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSaveRename(s.id)}
                                className="w-full bg-black/60 border border-blue-500/50 rounded px-2 py-1 text-xs text-white outline-none"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveRename(s.id)}
                                className="p-1 text-emerald-400 hover:text-emerald-300"
                              >
                                <Check size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                {isActive && <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />}
                                <h4 className="text-xs font-semibold truncate leading-snug">{s.title}</h4>
                              </div>
                              <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-500">
                                <span className="flex items-center gap-1">
                                  <Clock size={10} />
                                  {formattedDate}
                                </span>
                                <span>•</span>
                                <span>{msgCount} {msgCount === 1 ? 'mensagem' : 'mensagens'}</span>
                              </div>
                            </div>
                          )}

                          {!isEditing && (
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={e => handleStartRename(s.id, s.title, e)}
                                className="p-1.5 hover:bg-white/10 text-slate-400 hover:text-blue-400 rounded-md transition-colors"
                                title="Renomear"
                              >
                                <Edit3 size={12} />
                              </button>
                              <button
                                onClick={e => handleDeleteSession(s.id, e)}
                                className="p-1.5 hover:bg-white/10 text-slate-400 hover:text-red-400 rounded-md transition-colors"
                                title="Apagar conversa"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500 flex items-center gap-1">
                    <FolderOpen size={12} /> LocalStorage Ativo
                  </span>
                  <button
                    onClick={handleClearAllHistory}
                    className="text-[10px] text-red-400/80 hover:text-red-400 hover:underline flex items-center gap-1"
                  >
                    Limpar Tudo
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className={`relative mx-auto transition-all duration-300 flex flex-col flex-1 min-h-0 w-full ${activeTab === 'code' ? 'max-w-none' : 'max-w-6xl'}`}>
        {activeTab === 'chat' ? (
          <ChatInterface 
            messages={messages} 
            isLoading={isLoading} 
            input={input} 
            setInput={setInput} 
            handleSend={handleSend} 
            scrollRef={scrollRef} 
            setHtml={setHtml} 
            setCss={setCss} 
            setJs={setJs} 
            setActiveTab={setActiveTab}
            typedMessages={typedMessages}
            setTypedMessages={setTypedMessages}
          />
        ) : (
          <CodeEditor html={html} css={css} js={js} />
        )}
      </div>
    </div>
  );
}

