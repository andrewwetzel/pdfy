import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export interface PDFViewerProps {
  url: string | null;
  onOutlineLoaded?: (outline: any[]) => void;
}

export interface PDFViewerHandle {
  goToDestination: (dest: any) => Promise<void>;
}

export const PDFViewer = forwardRef<PDFViewerHandle, PDFViewerProps>(({ url, onOutlineLoaded }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [loading, setLoading] = useState(false);

  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);

  useImperativeHandle(ref, () => ({
    goToDestination: async (dest: any) => {
      if (!pdfDoc || !dest) return;
      try {
        let explicitDest = dest;
        if (typeof dest === 'string') {
          explicitDest = await pdfDoc.getDestination(dest);
        }
        
        if (Array.isArray(explicitDest) && explicitDest.length > 0) {
          const pageRef = explicitDest[0];
          let pageIndex;
          
          if (typeof pageRef === 'object' && pageRef !== null) {
            pageIndex = await pdfDoc.getPageIndex(pageRef);
          } else if (typeof pageRef === 'number') {
            pageIndex = pageRef;
          }
          
          if (pageIndex !== undefined) {
             setPageNum(pageIndex + 1);
          }
        }
      } catch (err) {
        console.error("Failed to navigate to destination", err);
      }
    }
  }), [pdfDoc]);

  useEffect(() => {
    if (!url) return;
    
    setLoading(true);
    const loadingTask = pdfjsLib.getDocument(url);
    
    loadingTask.promise.then(async (pdf) => {
      setPdfDoc(pdf);
      setPageNum(1);
      setLoading(false);
      
      if (onOutlineLoaded) {
        try {
          const outline = await pdf.getOutline();
          onOutlineLoaded(outline || []);
        } catch(e) {
            onOutlineLoaded([]);
        }
      }
    }).catch((err) => {
      console.error("Error loading PDF", err);
      setLoading(false);
    });
  }, [url]);

  useEffect(() => {
    if (pdfDoc) {
      renderPage(pageNum);
    }
  }, [pdfDoc, pageNum, scale]);

  const handleZoomIn = () => setScale(prev => Math.min(prev + 0.25, 5.0));
  const handleZoomOut = () => setScale(prev => Math.max(prev - 0.25, 0.25));

  // Keyboard and Wheel listeners for zooming
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd') {
          e.preventDefault();
          handleZoomIn();
        } else if (e.key === '-' || e.key === '_' || e.code === 'Minus' || e.code === 'NumpadSubtract') {
          e.preventDefault();
          handleZoomOut();
        }
      }
    };

    const handleGlobalWheel = (e: WheelEvent) => {
      // If holding Ctrl or Cmd, zoom instead of scrolling
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault(); // Required: must have passive: false in addEventListener
        if (e.deltaY < 0) {
          handleZoomIn();
        } else if (e.deltaY > 0) {
          handleZoomOut();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('wheel', handleGlobalWheel, { passive: false });
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('wheel', handleGlobalWheel);
    };
  }, []);

  // Global mouse handlers for middle-click panning
  useEffect(() => {
    if (!isPanning) return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!panStartRef.current || !containerRef.current) return;
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      
      containerRef.current.scrollLeft = panStartRef.current.scrollLeft - dx;
      containerRef.current.scrollTop = panStartRef.current.scrollTop - dy;
    };

    const handleGlobalMouseUp = (e: MouseEvent) => {
      if (e.button === 1) { // 1 is middle mouse button
        setIsPanning(false);
        panStartRef.current = null;
      }
    };

    // Use capturing to prevent other listeners from interfering while panning
    window.addEventListener('mousemove', handleGlobalMouseMove, { capture: true });
    window.addEventListener('mouseup', handleGlobalMouseUp, { capture: true });
    
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove, { capture: true });
      window.removeEventListener('mouseup', handleGlobalMouseUp, { capture: true });
    };
  }, [isPanning]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 1) { // Middle click
      e.preventDefault(); // Prevent native auto-scroll mode
      setIsPanning(true);
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        scrollLeft: containerRef.current?.scrollLeft || 0,
        scrollTop: containerRef.current?.scrollTop || 0,
      };
    }
  };

  const renderPage = async (num: number) => {
    if (!pdfDoc || !canvasRef.current) return;
    
    try {
      const page = await pdfDoc.getPage(num);
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");
      
      if (!context) return;
      
      const outputScale = window.devicePixelRatio || 1;
      const baseViewport = page.getViewport({ scale: scale });
      const scaledViewport = page.getViewport({ scale: scale * outputScale });
      
      canvas.width = scaledViewport.width;
      canvas.height = scaledViewport.height;

      canvas.style.width = Math.floor(baseViewport.width) + "px";
      canvas.style.height = Math.floor(baseViewport.height) + "px";

      const renderContext: any = {
        canvasContext: context,
        viewport: scaledViewport
      };
      
      await page.render(renderContext).promise;
    } catch (err) {
      console.error("Error rendering page", err);
    }
  };
  
  if (!url) {
    return (
      <div className="flex items-center justify-center h-full bg-zinc-50 text-zinc-500">
        <p>No PDF open. Use File &gt; Open or drag and drop a PDF file.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-zinc-200 overflow-hidden relative">
      {loading && (
        <div className="absolute inset-0 bg-white/60 z-10 flex items-center justify-center backdrop-blur-sm">
          <div className="px-4 py-2 bg-white shadow rounded-lg border border-zinc-200 text-zinc-800 font-medium">Loading Document...</div>
        </div>
      )}
      
      <div className="flex items-center justify-between p-2 bg-zinc-100 border-b border-zinc-300 shrink-0 shadow-sm z-20">
        <div className="flex items-center space-x-2">
          <button 
            disabled={pageNum <= 1} 
            onClick={() => setPageNum(p => Math.max(1, p - 1))}
            className="px-3 py-1 bg-white border border-zinc-300 rounded hover:bg-zinc-50 disabled:opacity-50 transition-colors shadow-sm text-sm font-medium text-zinc-700"
          >
            Prev
          </button>
          <span className="text-sm px-2 font-medium text-zinc-700">Page {pageNum} of {pdfDoc?.numPages || "?"}</span>
          <button 
            disabled={!pdfDoc || pageNum >= pdfDoc.numPages} 
            onClick={() => setPageNum(p => Math.min(pdfDoc?.numPages || 1, p + 1))}
            className="px-3 py-1 bg-white border border-zinc-300 rounded hover:bg-zinc-50 disabled:opacity-50 transition-colors shadow-sm text-sm font-medium text-zinc-700"
          >
            Next
          </button>
        </div>
        
        <div className="flex items-center space-x-2">
          <button onClick={handleZoomOut} className="px-3 py-1 bg-white border border-zinc-300 rounded hover:bg-zinc-50 transition-colors shadow-sm font-medium text-zinc-700">-</button>
          <span className="text-sm px-2 w-16 text-center font-mono text-zinc-700">{Math.round(scale * 100)}%</span>
          <button onClick={handleZoomIn} className="px-3 py-1 bg-white border border-zinc-300 rounded hover:bg-zinc-50 transition-colors shadow-sm font-medium text-zinc-700">+</button>
        </div>
      </div>
      
      <div 
        className={`flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start bg-zinc-200/80 ${isPanning ? 'cursor-grabbing' : ''}`}
        ref={containerRef}
        onMouseDown={handleMouseDown}
      >
        <div className="shadow-2xl bg-white relative h-fit shrink-0 transition-transform origin-top">
            <canvas ref={canvasRef} className="block align-top" />
        </div>
      </div>
    </div>
  );
});
