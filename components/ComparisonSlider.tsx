
import React, { useState, useRef, useEffect } from 'react';

interface ComparisonSliderProps {
  original: string;
  edited: string;
}

export const ComparisonSlider: React.FC<ComparisonSliderProps> = ({ original, edited }) => {
  const [sliderPos, setSliderPos] = useState(50);
  const [zoom, setZoom] = useState({ scale: 1, x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey && e.altKey) {
        e.preventDefault();
        const delta = -e.deltaY;
        const factor = Math.pow(1.1, delta / 100);
        
        setZoom((prev) => {
          const newScale = Math.min(Math.max(prev.scale * factor, 1), 15);
          const rect = container.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;

          if (newScale === 1) return { scale: 1, x: 0, y: 0 };

          const ratio = 1 - newScale / prev.scale;
          const newX = prev.x + (mouseX - prev.x) * ratio;
          const newY = prev.y + (mouseY - prev.y) * ratio;

          return { scale: newScale, x: newX, y: newY };
        });
      }
    };

    const handleGlobalMouseUp = () => {
      isDraggingRef.current = false;
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('mouseup', handleGlobalMouseUp);
    
    return () => {
      container.removeEventListener('wheel', handleWheel);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.ctrlKey && e.altKey) {
      isDraggingRef.current = true;
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;

    if (isDraggingRef.current && e.ctrlKey && e.altKey) {
      const dx = e.clientX - lastMousePos.current.x;
      const dy = e.clientY - lastMousePos.current.y;
      
      setZoom(prev => ({
        ...prev,
        x: prev.x + dx,
        y: prev.y + dy
      }));
      
      lastMousePos.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Slider logic: only if NOT panning
    if (!(e.ctrlKey && e.altKey)) {
      const rect = containerRef.current.getBoundingClientRect();
      const relativeX = (e.clientX - rect.left - zoom.x) / zoom.scale;
      const position = (relativeX / (rect.width / zoom.scale)) * 100;
      setSliderPos(Math.min(Math.max(position, 0), 100));
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.touches[0].clientX;
    const relativeX = (x - rect.left - zoom.x) / zoom.scale;
    const position = (relativeX / (rect.width / zoom.scale)) * 100;
    setSliderPos(Math.min(Math.max(position, 0), 100));
  };

  const handleDoubleClick = () => {
    setZoom({ scale: 1, x: 0, y: 0 });
  };

  return (
    <div 
      ref={containerRef}
      className="relative w-full aspect-square md:aspect-video rounded-2xl overflow-hidden cursor-crosshair select-none bg-slate-900 border border-slate-800 shadow-2xl"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      onDoubleClick={handleDoubleClick}
    >
      <div 
        className="w-full h-full transition-transform duration-75 ease-out origin-top-left"
        style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}
      >
        {/* Edited Image (Bottom Layer) */}
        <img 
          src={edited} 
          alt="Edited" 
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />
        
        {/* Original Image (Top Layer, clipped) */}
        <div 
          className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none"
          style={{ width: `${sliderPos}%` }}
        >
          <img 
            src={original} 
            alt="Original" 
            className="absolute inset-0 h-full object-contain"
            style={{ width: containerRef.current?.offsetWidth || '100%' }}
          />
        </div>

        {/* Slider Line */}
        <div 
          className="absolute top-0 bottom-0 w-[2px] bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)] z-10 pointer-events-none"
          style={{ left: `${sliderPos}%` }}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 bg-white rounded-full flex items-center justify-center shadow-lg border border-slate-300">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-900" viewBox="0 0 20 20" fill="currentColor">
              <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
            </svg>
          </div>
        </div>
      </div>

      <div className="absolute bottom-4 left-4 bg-black/50 backdrop-blur-md px-3 py-1 rounded text-[10px] uppercase tracking-widest pointer-events-none z-20">До</div>
      <div className="absolute bottom-4 right-4 bg-black/50 backdrop-blur-md px-3 py-1 rounded text-[10px] uppercase tracking-widest pointer-events-none z-20">После</div>
      
      {zoom.scale > 1 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-indigo-600/80 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-bold pointer-events-none z-20">
          Зум: {Math.round(zoom.scale * 100)}%
        </div>
      )}
      
      <div className="absolute top-4 right-4 bg-slate-800/80 backdrop-blur-md p-2 rounded-lg text-[10px] text-slate-300 pointer-events-none z-20 hidden md:flex flex-col gap-1 border border-white/10">
        <span>CTRL+ALT + Wheel: Зум</span>
        <span>CTRL+ALT + LMB: Панорама</span>
      </div>
    </div>
  );
};
