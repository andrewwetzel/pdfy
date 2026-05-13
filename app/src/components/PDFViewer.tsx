import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import "pdfjs-dist/web/pdf_viewer.css";
import pdfWorker from "pdfjs-dist/build/pdf.worker.mjs?url";
import { usePdfSearch } from "../hooks/usePdfSearch";
import { Search, X, ChevronUp, ChevronDown, Loader2, Type, WholeWord } from "lucide-react";

// Webkit2GTK Polyfill for ReadableStream Async Iterators required by pdfjs v4
// (Fixes: TypeError: undefined is not a function near '...value of readableStream...')
if (typeof window !== 'undefined' && typeof window.ReadableStream !== 'undefined') {
  const rsProto = window.ReadableStream.prototype as any;
  if (!rsProto.values) {
      rsProto.values = async function* () {
          const reader = this.getReader();
          try {
              while (true) {
                  const { done, value } = await reader.read();
                  if (done) return;
                  yield value;
              }
          } finally {
              reader.releaseLock();
          }
      };
  }
  if (!rsProto[Symbol.asyncIterator]) {
      rsProto[Symbol.asyncIterator] = rsProto.values;
  }
}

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

  // Search State
  const [showSearch, setShowSearch] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { query, setQuery, options, setOptions, matches, currentIndex, currentMatch, nextMatch, prevMatch, isIndexing } = usePdfSearch(pdfDoc);

  // Jump to match page when navigating matches
  useEffect(() => {
    if (currentMatch) {
      setPageNum(currentMatch.pageNum);
    }
  }, [currentMatch]);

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
      // Find (Ctrl/Cmd + F)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.code === 'KeyF')) {
        e.preventDefault();
        setShowSearch(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
        return;
      }
      // Hide search on Escape
      if (e.key === 'Escape' && showSearch) {
        setShowSearch(false);
        return;
      }
      
      // Check for Cmd (Mac) or Ctrl (Windows/Linux)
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

  const textLayerRef = useRef<HTMLDivElement>(null);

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

      // Text Layer Rendering for Selection/Search Mapping
      if (textLayerRef.current) {
        const textLayerDiv = textLayerRef.current;
        textLayerDiv.innerHTML = "";
        
        // PDF.js v4+ requires explicit mapping of CSS custom properties against the viewport layout 
        // to map the unscaled invisible spans onto the actual transformed DOM
        textLayerDiv.style.width = Math.floor(baseViewport.width) + "px";
        textLayerDiv.style.height = Math.floor(baseViewport.height) + "px";
        textLayerDiv.style.setProperty("--scale-factor", baseViewport.scale.toString());
        
        const textContent = await page.getTextContent();
        
        const textLayer = new pdfjsLib.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textLayerDiv,
          viewport: baseViewport
        });
        
        await textLayer.render();
      }
    } catch (err: any) {
      console.error("Error rendering page", err);
    }
  };

  // Dynamic Highlighting overlay execution
  useEffect(() => {
    if (!textLayerRef.current) return;
    const textLayerDiv = textLayerRef.current;
    
    // 1. Reset previous highlights and normalize DOM
    const marks = textLayerDiv.querySelectorAll('mark.pdf-search-highlight');
    marks.forEach(mark => {
        const textNode = document.createTextNode(mark.textContent || "");
        mark.parentNode?.replaceChild(textNode, mark);
    });
    textLayerDiv.normalize();

    if (query.trim()) {
        let pattern = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (options.wholeWord) pattern = `\\b${pattern}\\b`;
        const regex = new RegExp(pattern, options.matchCase ? 'g' : 'gi');

        // 2. Build continuous string map using pristine text nodes
        const walker = document.createTreeWalker(textLayerDiv, NodeFilter.SHOW_TEXT, null);
        let node;
        const textNodes: { node: Text, start: number, end: number, text: string }[] = [];
        let fullText = "";
        
        while ((node = walker.nextNode())) {
            const text = node.nodeValue;
            if (!text) continue;
            textNodes.push({ node: node as Text, start: fullText.length, end: fullText.length + text.length, text });
            fullText += text;
        }

        // 3. Collect intersecting bounds to slice
        let match;
        const replaceQueue: { node: Text, startOffset: number, endOffset: number }[] = [];
        
        while ((match = regex.exec(fullText)) !== null) {
            const matchStart = match.index;
            const matchEnd = match.index + match[0].length;
            
            for (const { node, start, end, text } of textNodes) {
                if (end > matchStart && start < matchEnd) {
                    const localStart = Math.max(0, matchStart - start);
                    const localEnd = Math.min(text.length, matchEnd - start);
                    replaceQueue.push({ node, startOffset: localStart, endOffset: localEnd });
                }
            }
        }

        // 4. Group by TextNode and slice backwards!
        const groups = new Map<Text, {start: number, end: number}[]>();
        replaceQueue.forEach(m => {
            if (!groups.has(m.node)) groups.set(m.node, []);
            groups.get(m.node)!.push({start: m.startOffset, end: m.endOffset});
        });

        for (const [targetNode, markList] of groups.entries()) {
            markList.sort((a, b) => b.start - a.start);
            
            let currentNode = targetNode;
            for (const m of markList) {
                if (m.end < currentNode.length) {
                    currentNode.splitText(m.end);
                }
                let matchNode = currentNode;
                if (m.start > 0) {
                    matchNode = currentNode.splitText(m.start);
                }
                
                const mark = document.createElement('mark');
                mark.className = 'pdf-search-highlight';
                mark.textContent = matchNode.textContent;
                matchNode.parentNode?.replaceChild(mark, matchNode);
            }
        }
    }
  }, [query, options, pageNum, scale]);
  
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
          {/* Search Toggle */}
          <button onClick={() => { setShowSearch(!showSearch); if (!showSearch) setTimeout(() => searchInputRef.current?.focus(), 50); }} className={`p-1.5 border rounded transition-colors shadow-sm ${showSearch ? 'bg-emerald-100 border-emerald-300 text-emerald-700' : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50'}`}>
            <Search size={16} />
          </button>
          <div className="w-px h-6 bg-zinc-300 mx-1"></div>
          <button onClick={handleZoomOut} className="px-3 py-1 bg-white border border-zinc-300 rounded hover:bg-zinc-50 transition-colors shadow-sm font-medium text-zinc-700">-</button>
          <span className="text-sm px-2 w-12 text-center font-mono text-zinc-700">{Math.round(scale * 100)}%</span>
          <button onClick={handleZoomIn} className="px-3 py-1 bg-white border border-zinc-300 rounded hover:bg-zinc-50 transition-colors shadow-sm font-medium text-zinc-700">+</button>
        </div>
      </div>
      
      {/* Floating Search Bar */}
      {showSearch && (
        <div className="absolute top-14 right-4 bg-white shadow-xl border border-zinc-300 rounded-lg p-2 z-40 flex items-center space-x-2 min-w-[340px]">
          <div className="relative flex-1 flex items-center">
             <input 
               ref={searchInputRef}
               type="text" 
               placeholder="Find in document..." 
               value={query}
               onChange={(e) => setQuery(e.target.value)}
               onKeyDown={(e) => { 
                   if (e.key === 'Enter') {
                       if (e.shiftKey) prevMatch(); 
                       else nextMatch(); 
                   }
               }}
               className="w-full pl-8 pr-16 py-1.5 text-sm border-zinc-300 border rounded focus:outline-none focus:ring-1 focus:ring-emerald-500"
             />
             <Search size={14} className="absolute left-2.5 top-2.5 text-zinc-400" />
             
             <div className="absolute right-1 flex items-center space-x-0.5">
                 <button onClick={() => setOptions(o => ({...o, matchCase: !o.matchCase}))} className={`p-1 rounded transition-colors ${options.matchCase ? 'bg-emerald-100 text-emerald-700' : 'text-zinc-400 hover:bg-zinc-100'}`} title="Match Case">
                     <Type size={14} />
                 </button>
                 <button onClick={() => setOptions(o => ({...o, wholeWord: !o.wholeWord}))} className={`p-1 rounded transition-colors ${options.wholeWord ? 'bg-emerald-100 text-emerald-700' : 'text-zinc-400 hover:bg-zinc-100'}`} title="Whole Word">
                     <WholeWord size={14} />
                 </button>
             </div>
          </div>
          
          <div className="flex items-center text-xs text-zinc-500 whitespace-nowrap min-w-[50px] justify-end">
            {isIndexing ? (
                <Loader2 size={14} className="animate-spin text-emerald-500" />
            ) : query.trim() ? (
                <span>{matches.length > 0 ? currentIndex + 1 : 0} / {matches.length}</span>
            ) : null}
          </div>
          
          <div className="flex items-center border-l pl-2 border-zinc-200">
             <button disabled={matches.length === 0} onClick={prevMatch} className="p-1 text-zinc-500 hover:text-zinc-800 disabled:opacity-30"><ChevronUp size={16} /></button>
             <button disabled={matches.length === 0} onClick={nextMatch} className="p-1 text-zinc-500 hover:text-zinc-800 disabled:opacity-30"><ChevronDown size={16} /></button>
             <button onClick={() => setShowSearch(false)} className="p-1 ml-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded"><X size={16} /></button>
          </div>
        </div>
      )}

      <div 
        className={`flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start bg-zinc-200/80 ${isPanning ? 'cursor-grabbing' : ''}`}
        ref={containerRef}
        onMouseDown={handleMouseDown}
      >
        <div className="shadow-2xl bg-white relative h-fit shrink-0 transition-transform origin-top">
            <style>
             {`
                .textLayer span, .textLayer br {
                   font-size: calc(var(--scale-factor, 1) * var(--font-height, 16px)) !important;
                   transform: scaleX(var(--scale-x, 1)) !important;
                   font-family: var(--font-family, sans-serif) !important;
                   color: transparent !important;
                   position: absolute !important;
                   white-space: pre !important;
                   cursor: text !important;
                   transform-origin: 0% 0% !important;
                }
             `}
            </style>
            <canvas ref={canvasRef} className="block align-top" />
            <div ref={textLayerRef} className="textLayer absolute inset-0 overflow-hidden" />
        </div>
      </div>
    </div>
  );
});
