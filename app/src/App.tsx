import { useState, useRef, useEffect } from "react";
import { PDFViewer, PDFViewerHandle } from "./components/PDFViewer";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { FilePlus, FileText } from "lucide-react";
import "./App.css";

interface RecentDoc {
    path: string;
    name: string;
    timestamp: number;
}

function RecentDocuments({ docs, onSelect, onBrowse }: { docs: RecentDoc[], onSelect: (path: string) => void, onBrowse: () => void }) {
   return (
      <div className="flex-1 flex flex-col items-center justify-center bg-zinc-50 p-8 h-full">
         <div className="max-w-2xl w-full">
            <div className="text-center mb-10">
               <h1 className="text-4xl font-light text-zinc-800 mb-4">PDFy Engine</h1>
               <p className="text-zinc-500 mb-8">A fast, bloatless native PDF Editor.</p>
               <button 
                  onClick={onBrowse}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-lg font-medium transition-colors shadow-sm inline-flex items-center space-x-2"
               >
                  <FilePlus size={20} />
                  <span>Open Document...</span>
               </button>
            </div>

            {docs.length > 0 && (
               <div>
                  <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-4">Recent Documents</h2>
                  <div className="bg-white border border-zinc-200 rounded-xl shadow-sm overflow-hidden">
                     {docs.map((doc, idx) => (
                        <div 
                           key={doc.path} 
                           onClick={() => onSelect(doc.path)}
                           className={`p-4 hover:bg-zinc-50 cursor-pointer flex items-center justify-between transition-colors ${idx !== docs.length - 1 ? 'border-b border-zinc-100' : ''}`}
                        >
                           <div className="flex items-center space-x-3 overflow-hidden">
                              <FileText className="text-zinc-400 shrink-0" size={20} />
                              <div className="truncate">
                                 <h3 className="text-zinc-800 font-medium truncate">{doc.name}</h3>
                                 <p className="text-zinc-400 text-xs truncate">{doc.path}</p>
                              </div>
                           </div>
                           <div className="text-xs text-zinc-400 shrink-0 ml-4">
                              {new Date(doc.timestamp).toLocaleDateString()}
                           </div>
                        </div>
                     ))}
                  </div>
               </div>
            )}
         </div>
      </div>
   );
}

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
  const [recentDocs, setRecentDocs] = useState<RecentDoc[]>([]);
  const pdfViewerRef = useRef<PDFViewerHandle>(null);

  useEffect(() => {
     const saved = localStorage.getItem('pdfy-recent-docs');
     if (saved) {
         try {
             setRecentDocs(JSON.parse(saved));
         } catch(e) {}
     }
  }, []);

  const updateRecentDocs = (path: string, name: string) => {
     setRecentDocs(prev => {
         const filtered = prev.filter(d => d.path !== path);
         const next = [{ path, name, timestamp: Date.now() }, ...filtered].slice(0, 10);
         localStorage.setItem('pdfy-recent-docs', JSON.stringify(next));
         return next;
     });
  };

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

  const loadPdfFromPath = async (filePath: string) => {
    setError(null);
    setOutline([]);
    const name = filePath.split('/').pop() || filePath;
    setFileName(name);
    
    try {
      const bytes: number[] = await invoke('read_pdf_bytes', { path: filePath });
      const uint8 = new Uint8Array(bytes);
      const blob = new Blob([uint8], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      
      if (pdfUrl && pdfUrl.startsWith('blob:')) {
        URL.revokeObjectURL(pdfUrl);
      }
      
      setPdfUrl(blobUrl);
      updateRecentDocs(filePath, name);
    } catch (err: any) {
      console.error("Failed to read PDF bytes:", err);
      setError(`Failed to load PDF: ${err}`);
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
        await loadPdfFromPath(selected);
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
      {pdfUrl ? (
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
      ) : (
        <main className="flex-1 flex overflow-hidden">
           <RecentDocuments docs={recentDocs} onSelect={loadPdfFromPath} onBrowse={handleOpenFile} />
        </main>
      )}
    </div>
  );
}

export default App;
