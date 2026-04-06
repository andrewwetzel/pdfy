import { useState, useRef, useEffect } from "react";
import { PDFViewer, PDFViewerHandle } from "./components/PDFViewer";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";

function OutlineItem({ item, onNavigate }: { item: any, onNavigate: (dest: any) => void }) {
    if (!item) return null;
    return (
        <div className="pl-3 py-1">
            <a href="#" 
               onClick={(e) => { e.preventDefault(); onNavigate(item.dest); }}
               className="text-zinc-700 hover:text-blue-600 truncate block text-sm">
               {item.title}
            </a>
            {item.items && item.items.length > 0 && (
                <div className="border-l border-zinc-200 ml-2">
                    {item.items.map((subItem: any, idx: number) => (
                        <OutlineItem key={idx} item={subItem} onNavigate={onNavigate} />
                    ))}
                </div>
            )}
        </div>
    );
}

function App() {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [outline, setOutline] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const pdfViewerRef = useRef<PDFViewerHandle>(null);

  useEffect(() => {
    const handleGlobalClick = () => setActiveMenu(null);
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'o') {
          e.preventDefault();
          handleOpenFile();
        } else if (e.key.toLowerCase() === 'p') {
          e.preventDefault();
          window.print();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleMenu = (menu: string) => {
    setActiveMenu(prev => prev === menu ? null : menu);
  };

  const handleNavigate = (dest: any) => {
    if (pdfViewerRef.current && dest) {
      pdfViewerRef.current.goToDestination(dest);
    }
  };

  const handleOpenFile = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{
          name: 'PDF Files',
          extensions: ['pdf']
        }]
      });
      
      if (typeof selected === 'string') {
        setError(null);
        setOutline([]);
        setFileName(selected.split('/').pop() || selected);
        
        try {
          // Read raw bytes from Rust backend (intent-based architecture)
          const bytes: number[] = await invoke('read_pdf_bytes', { path: selected });
          const uint8 = new Uint8Array(bytes);
          const blob = new Blob([uint8], { type: 'application/pdf' });
          const blobUrl = URL.createObjectURL(blob);
          
          // Revoke previous blob URL if any
          if (pdfUrl && pdfUrl.startsWith('blob:')) {
            URL.revokeObjectURL(pdfUrl);
          }
          
          setPdfUrl(blobUrl);
        } catch (err: any) {
          console.error("Failed to read PDF bytes:", err);
          setError(`Failed to load PDF: ${err}`);
        }
      }
    } catch (err) {
      console.error("Failed to open file dialog", err);
      setError(`Failed to open file dialog: ${err}`);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-zinc-100 font-sans">
      {/* Top Bar with Version Indicator */}
      <header className="h-12 bg-zinc-800 text-zinc-100 flex items-center justify-between px-4 shrink-0 shadow-md z-30 select-none">
        <div className="flex items-center space-x-2">
          <div className="font-bold text-lg tracking-tight mr-4">PDFy Engine</div>
          
          {/* Context Menus */}
          <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
            {/* File Menu */}
            <div className="relative">
              <button 
                onClick={() => toggleMenu('file')} 
                className={`px-3 py-1 hover:bg-zinc-700 rounded text-sm transition-colors ${activeMenu === 'file' ? 'bg-zinc-700' : ''}`}
              >
                File
              </button>
              {activeMenu === 'file' && (
                <div className="absolute top-full left-0 mt-1 bg-zinc-800 border border-zinc-700 rounded shadow-2xl py-1 w-48 z-50 flex flex-col">
                  <button onClick={() => { setActiveMenu(null); handleOpenFile(); }} className="w-full text-left px-4 py-1.5 text-sm text-zinc-100 hover:bg-emerald-600 hover:text-white transition-colors flex justify-between items-center">
                    <span>Open...</span>
                    <span className="text-xs text-zinc-400">Ctrl+O</span>
                  </button>
                  <button onClick={() => { setActiveMenu(null); window.print(); }} className="w-full text-left px-4 py-1.5 text-sm text-zinc-100 hover:bg-emerald-600 hover:text-white transition-colors flex justify-between items-center">
                    <span>Print</span>
                    <span className="text-xs text-zinc-400">Ctrl+P</span>
                  </button>
                  <hr className="border-zinc-700 my-1 mx-2" />
                  <button onClick={() => setActiveMenu(null)} className="w-full text-left px-4 py-1.5 text-sm text-zinc-100 hover:bg-red-600 hover:text-white transition-colors">
                    Exit
                  </button>
                </div>
              )}
            </div>

            {/* Edit Menu */}
            <div className="relative">
              <button 
                onClick={() => toggleMenu('edit')} 
                className={`px-3 py-1 hover:bg-zinc-700 rounded text-sm transition-colors ${activeMenu === 'edit' ? 'bg-zinc-700' : ''}`}
              >
                Edit
              </button>
              {activeMenu === 'edit' && (
                <div className="absolute top-full left-0 mt-1 bg-zinc-800 border border-zinc-700 rounded shadow-2xl py-1 w-48 z-50 flex flex-col">
                  <button onClick={() => setActiveMenu(null)} className="w-full text-left px-4 py-1.5 text-sm text-zinc-100 hover:bg-zinc-600 hover:text-white transition-colors opacity-50 cursor-not-allowed">Undo</button>
                  <button onClick={() => setActiveMenu(null)} className="w-full text-left px-4 py-1.5 text-sm text-zinc-100 hover:bg-zinc-600 hover:text-white transition-colors opacity-50 cursor-not-allowed">Redo</button>
                </div>
              )}
            </div>

            {/* Help Menu */}
            <div className="relative">
              <button 
                onClick={() => toggleMenu('help')} 
                className={`px-3 py-1 hover:bg-zinc-700 rounded text-sm transition-colors ${activeMenu === 'help' ? 'bg-zinc-700' : ''}`}
              >
                Help
              </button>
              {activeMenu === 'help' && (
                <div className="absolute top-full left-0 mt-1 bg-zinc-800 border border-zinc-700 rounded shadow-2xl py-1 w-48 z-50 flex flex-col">
                  <button onClick={() => { setActiveMenu(null); alert('PDFy Engine v0.1.0\nA fast, bloatless native PDF Editor built with Tauri and React.'); }} className="w-full text-left px-4 py-1.5 text-sm text-zinc-100 hover:bg-emerald-600 hover:text-white transition-colors">
                    About PDFy
                  </button>
                </div>
              )}
            </div>
          </div>
          
          {fileName && (
            <span className="text-sm text-zinc-400 truncate max-w-xs ml-4 border-l border-zinc-600 pl-4 hidden sm:block">{fileName}</span>
          )}
        </div>
        
        {/* Version Indicator Requested by User */}
        <div className="flex items-center bg-zinc-900 px-3 py-1 rounded-full border border-zinc-700 shadow-inner">
          <div className="w-2 h-2 bg-emerald-500 rounded-full mr-2"></div>
          <span className="text-xs font-mono text-zinc-300">v0.1.0-Phase1</span>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-100 border-b border-red-300 text-red-800 px-4 py-2 text-sm">
          {error}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex overflow-hidden">
        {/* Sidebar for Outline */}
        <aside className="w-64 bg-white border-r border-zinc-200 flex flex-col pt-4 px-2 hidden sm:flex shrink-0 shadow-sm z-20">
            <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2 px-2">Outline</h2>
            <div className="flex-1 overflow-auto overflow-x-hidden p-1">
                {!pdfUrl && <p className="text-sm text-zinc-400 italic px-2">Open a file to view outline.</p>}
                {pdfUrl && outline.length === 0 && <p className="text-sm text-zinc-400 italic px-2">No outline found.</p>}
                {outline.map((item, idx) => <OutlineItem key={idx} item={item} onNavigate={handleNavigate} />)}
            </div>
        </aside>

        {/* PDF Viewer */}
        <section className="flex-1 relative bg-zinc-50 flex flex-col h-full overflow-hidden">
          <PDFViewer url={pdfUrl} onOutlineLoaded={setOutline} ref={pdfViewerRef} />
        </section>
      </main>
    </div>
  );
}

export default App;
