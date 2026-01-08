import React, { useState, useRef, useEffect } from 'react';
import { editImage } from './services/geminiService';
import { ComparisonSlider } from './components/ComparisonSlider';
import { ProcessingState, ImageState, QuickAction } from './types';

const QUICK_ACTIONS: QuickAction[] = [
  { id: 'glasses', label: 'Снять очки', icon: '🕶️', prompt: 'Remove the glasses from the person. Reconstruct the eyes and bridge of the nose realistically.' },
  { id: 'clarity', label: 'Четкость', icon: '🔍', prompt: 'Improve the clarity and sharpness of this image. Enhance details and edges to make the photo look crisp and high-resolution.' },
  { id: 'noise', label: 'Убрать шум', icon: '🧹', prompt: 'Remove digital noise and grain from the image while preserving details. Smooth out textures naturally.' },
  { id: 'bg', label: 'Убрать фон', icon: '🖼️', prompt: 'Remove the background and replace it with a clean, professional studio white background.' },
  { id: 'color', label: 'Цветокоррекция', icon: '🎨', prompt: 'Perform professional color correction. Balance the white balance, adjust contrast, saturation, and exposure to make the image look professionally color-graded.' },
];

const App: React.FC = () => {
  const [images, setImages] = useState<ImageState>({ main: null, donor: null, result: null });
  const [customPrompt, setCustomPrompt] = useState('');
  const [zoom, setZoom] = useState({ scale: 1, x: 0, y: 0 });
  const [dragOverTarget, setDragOverTarget] = useState<'main' | 'donor' | null>(null);
  const [processing, setProcessing] = useState<ProcessingState>({
    isProcessing: false,
    status: '',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const donorInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const isPanningRef = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const container = previewRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey && e.altKey) {
        e.preventDefault();
        const delta = -e.deltaY;
        const factor = Math.pow(1.1, delta / 100);
        
        setZoom((prev) => {
          const newScale = Math.min(Math.max(prev.scale * factor, 1), 15);
          if (newScale === 1) return { scale: 1, x: 0, y: 0 };

          const rect = container.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;

          const ratio = 1 - newScale / prev.scale;
          const newX = prev.x + (mouseX - prev.x) * ratio;
          const newY = prev.y + (mouseY - prev.y) * ratio;

          return { scale: newScale, x: newX, y: newY };
        });
      }
    };

    const handleGlobalMouseUp = () => {
      isPanningRef.current = false;
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('mouseup', handleGlobalMouseUp);
    
    return () => {
      container.removeEventListener('wheel', handleWheel);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [images.main, images.result]);

  const handleFileUpload = (type: 'main' | 'donor') => (e: React.ChangeEvent<HTMLInputElement> | React.DragEvent) => {
    let file: File | undefined;
    
    if (e.type === 'change') {
      const target = e.target as HTMLInputElement;
      file = target.files?.[0];
    } else if (e.type === 'drop') {
      const de = e as React.DragEvent;
      de.preventDefault();
      file = de.dataTransfer.files[0];
    }

    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setImages(prev => ({ ...prev, [type]: result, result: type === 'main' ? null : prev.result }));
      if (type === 'main') setZoom({ scale: 1, x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
    setDragOverTarget(null);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.ctrlKey && e.altKey) {
      isPanningRef.current = true;
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanningRef.current && e.ctrlKey && e.altKey) {
      const dx = e.clientX - lastMousePos.current.x;
      const dy = e.clientY - lastMousePos.current.y;
      setZoom(prev => ({
        ...prev,
        x: prev.x + dx,
        y: prev.y + dy
      }));
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    }
  };

  const executeEdit = async (prompt: string) => {
    if (!images.main) return;

    setProcessing({ isProcessing: true, status: 'Обработка изображения...' });
    
    try {
      const resultBase64 = await editImage(images.main, prompt, images.donor);
      setImages(prev => ({ ...prev, result: resultBase64 }));
      setProcessing({ isProcessing: false, status: '' });
      setZoom({ scale: 1, x: 0, y: 0 });
    } catch (error: any) {
      setProcessing({
        isProcessing: false,
        status: '',
        error: error.message || 'Ошибка при обработке.',
      });
    }
  };

  const useAsBase = () => {
    if (!images.result) return;
    setImages({
      main: images.result,
      donor: null,
      result: null
    });
    setCustomPrompt('');
    setZoom({ scale: 1, x: 0, y: 0 });
  };

  const discardResult = () => {
    setImages(prev => ({ ...prev, result: null }));
    setZoom({ scale: 1, x: 0, y: 0 });
  };

  const fullReset = () => {
    setImages({ main: null, donor: null, result: null });
    setCustomPrompt('');
    setZoom({ scale: 1, x: 0, y: 0 });
    setProcessing({ isProcessing: false, status: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (donorInputRef.current) donorInputRef.current.value = '';
  };

  const downloadImage = (base64: string | null, filename: string) => {
    if (!base64) return;
    const link = document.createElement('a');
    link.href = base64;
    link.download = filename;
    link.click();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center p-4 md:p-8">
      {/* Header */}
      <header className="max-w-6xl w-full flex flex-col items-center mb-8 text-center relative">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-2 rounded-xl shadow-lg shadow-indigo-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white uppercase italic text-shadow-glow">Google Photo.Ai</h1>
        </div>
        <p className="text-slate-400 text-sm">Профессиональная студия AI-ретуши и манипуляций.</p>
        
        <button 
          onClick={fullReset}
          className="absolute right-0 top-0 p-3 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-2xl transition-all border border-red-500/20 group z-30"
          title="Начать сначала (Сброс всего)"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </header>

      <main className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Photo Canvas & Direct Controls */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Quick Actions - NOW ABOVE PHOTO AREA */}
          {images.main && !processing.isProcessing && (
            <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl animate-in fade-in slide-in-from-top-2 duration-300">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Быстрые действия
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {QUICK_ACTIONS.map(action => (
                  <button
                    key={action.id}
                    onClick={() => executeEdit(action.prompt)}
                    disabled={processing.isProcessing}
                    className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-800 hover:bg-indigo-600 transition-all border border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed group shadow-md"
                  >
                    <span className="text-2xl mb-1 group-hover:scale-125 transition-transform">{action.icon}</span>
                    <span className="text-[10px] font-bold text-slate-300 group-hover:text-white uppercase tracking-tighter text-center">{action.label}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {!images.main ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOverTarget('main'); }}
              onDragLeave={() => setDragOverTarget(null)}
              onDrop={(e) => handleFileUpload('main')(e)}
              className={`aspect-video bg-slate-900/50 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer transition-all group p-12 ${dragOverTarget === 'main' ? 'border-indigo-500 bg-slate-900 scale-[1.02]' : 'border-slate-700 hover:bg-slate-900 hover:border-indigo-500'}`}
            >
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload('main')} />
              <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <h2 className="text-xl font-medium">Загрузите фото</h2>
              <p className="text-slate-500 mt-2 text-center">Перетащите изображение сюда или нажмите для выбора</p>
            </div>
          ) : (
            <div className="relative group">
              {images.result ? (
                <ComparisonSlider original={images.main} edited={images.result} />
              ) : (
                <div 
                  ref={previewRef}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onDoubleClick={() => setZoom({ scale: 1, x: 0, y: 0 })}
                  className="relative aspect-video bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden flex items-center justify-center cursor-zoom-in shadow-2xl"
                >
                  <img 
                    src={images.main} 
                    alt="Original" 
                    className="w-full h-full object-contain transition-transform duration-75 ease-out origin-top-left pointer-events-none" 
                    style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}
                  />
                  {processing.isProcessing && (
                    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center z-50">
                      <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4 shadow-[0_0_20px_rgba(99,102,241,0.3)]"></div>
                      <p className="text-xl font-medium animate-pulse text-white">{processing.status}</p>
                    </div>
                  )}
                  {zoom.scale > 1 && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-indigo-600/80 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-bold pointer-events-none z-20">
                      Зум: {Math.round(zoom.scale * 100)}%
                    </div>
                  )}
                  <div className="absolute top-4 left-4 bg-slate-800/80 backdrop-blur-md p-2 rounded-lg text-[10px] text-slate-300 pointer-events-none z-20 hidden md:flex flex-col gap-1 border border-white/10">
                    <span>CTRL+ALT + Wheel: Зум</span>
                    <span>CTRL+ALT + LMB: Панорама</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Result Controls */}
          {images.main && !processing.isProcessing && (
            <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {images.result ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-3">
                    <button onClick={useAsBase} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 group">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 group-hover:rotate-180 transition-transform duration-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Принять правки
                    </button>
                    <button onClick={discardResult} className="bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Оставить старое
                    </button>
                  </div>
                  <div className="flex flex-col gap-3">
                    <button onClick={() => downloadImage(images.result, 'googlephotoai-result.png')} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Скачать результат
                    </button>
                    <button onClick={() => downloadImage(images.main, 'googlephotoai-original.png')} className="bg-slate-800/50 hover:bg-slate-800 text-slate-300 font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 border border-slate-700">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Скачать исходное
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => downloadImage(images.main, 'googlephotoai-image.png')} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 w-full">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Сохранить
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          {/* 1. Photo Example / Donor Section (TOP) */}
          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl relative overflow-hidden">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Фото пример (донор)
              </h3>
              {images.donor && (
                <button onClick={() => setImages(prev => ({ ...prev, donor: null }))} className="text-[10px] text-red-400 hover:text-red-300 underline font-bold uppercase">Сбросить</button>
              )}
            </div>
            
            {!images.donor ? (
              <div 
                onClick={() => donorInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOverTarget('donor'); }}
                onDragLeave={() => setDragOverTarget(null)}
                onDrop={(e) => handleFileUpload('donor')(e as any)}
                className={`aspect-square bg-slate-950 border border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors p-4 text-center group ${dragOverTarget === 'donor' ? 'border-indigo-500 bg-indigo-500/5' : 'border-slate-800 hover:bg-slate-800'}`}
              >
                <input type="file" ref={donorInputRef} className="hidden" accept="image/*" onChange={handleFileUpload('donor')} />
                <div className="w-10 h-10 bg-slate-900 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform border border-slate-800">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest leading-tight">Добавить фото пример или донора деталей</p>
              </div>
            ) : (
              <div className="aspect-square bg-slate-950 rounded-xl overflow-hidden border border-slate-800 relative group">
                <img src={images.donor} alt="Donor" className="w-full h-full object-cover opacity-60 grayscale hover:opacity-100 hover:grayscale-0 transition-all cursor-pointer" />
                <div className="absolute inset-0 bg-indigo-600/10 pointer-events-none"></div>
              </div>
            )}
          </section>

          {/* 2. Custom Prompt Section (BELOW DONOR) */}
          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Свой запрос
            </h3>
            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Напишите, что нужно сделать..."
              className="w-full h-24 bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none placeholder:text-slate-700"
            />
            <button
              onClick={() => executeEdit(customPrompt)}
              disabled={!images.main || !customPrompt.trim() || processing.isProcessing}
              className="w-full mt-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-bold py-3 rounded-xl transition-all shadow-lg shadow-indigo-600/20"
            >
              Выполнить
            </button>
          </section>

          {processing.error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 text-red-400 text-xs flex gap-3 animate-in fade-in zoom-in duration-300 shadow-xl">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {processing.error}
            </div>
          )}
        </aside>
      </main>

      <footer className="mt-auto py-8 text-slate-600 text-[10px] tracking-[0.2em] uppercase font-bold opacity-50">
        Google Photo.Ai Engine &bull; Gemini 2.5 Flash
      </footer>
    </div>
  );
};

export default App;