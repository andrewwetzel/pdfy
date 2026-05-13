import { useState, useEffect, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";

export interface SearchMatch {
  pageNum: number;
  snippet: string;
}

export interface SearchOptions {
  matchCase: boolean;
  wholeWord: boolean;
}

export function usePdfSearch(pdfDoc: pdfjsLib.PDFDocumentProxy | null) {
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SearchOptions>({ matchCase: false, wholeWord: false });
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isIndexing, setIsIndexing] = useState(false);
  
  const pageTextCacheRef = useRef<Map<number, string>>(new Map());

  // Background indexer
  useEffect(() => {
    if (!pdfDoc) {
      pageTextCacheRef.current.clear();
      setMatches([]);
      return;
    }

    const indexPdf = async () => {
      setIsIndexing(true);
      const cache = pageTextCacheRef.current;
      cache.clear();

      try {
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const textContent = await page.getTextContent();
          
          let pageText = "";
          for (let j = 0; j < textContent.items.length; j++) {
            const item: any = textContent.items[j];
            pageText += item.str;
            if (item.hasEOL) pageText += "\n";
          }
          
          cache.set(i, pageText);
        }
      } catch (err) {
        console.error("PDF Indexing failed:", err);
      } finally {
        setIsIndexing(false);
        triggerSearch(query, options);
      }
    };

    indexPdf();
  }, [pdfDoc]);

  const triggerSearch = (searchQuery: string, currentOptions: SearchOptions) => {
    if (!searchQuery.trim() || pageTextCacheRef.current.size === 0) {
      setMatches([]);
      setCurrentIndex(-1);
      return;
    }

    const newMatches: SearchMatch[] = [];
    try {
        let pattern = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // escape regex
        if (currentOptions.wholeWord) {
            pattern = `\\b${pattern}\\b`;
        }
        const flags = currentOptions.matchCase ? "g" : "gi";
        const regex = new RegExp(pattern, flags);

        pageTextCacheRef.current.forEach((text, pageNum) => {
          let match;
          while ((match = regex.exec(text)) !== null) {
            const start = Math.max(0, match.index - 20);
            const end = Math.min(text.length, match.index + searchQuery.length + 20);
            const snippet = text.substring(start, end).replace(/\n/g, " ");
            newMatches.push({ pageNum, snippet: `...${snippet}...` });
          }
        });
    } catch (e) {
        console.error("Regex build failure", e);
    }

    setMatches(newMatches);
    setCurrentIndex(newMatches.length > 0 ? 0 : -1);
  };

  useEffect(() => {
    triggerSearch(query, options);
  }, [query, options, isIndexing]);

  const nextMatch = () => {
    if (matches.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % matches.length);
  };

  const prevMatch = () => {
    if (matches.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + matches.length) % matches.length);
  };

  const currentMatch = matches.length > 0 && currentIndex !== -1 ? matches[currentIndex] : null;

  return {
    query,
    setQuery,
    options,
    setOptions,
    matches,
    currentIndex,
    currentMatch,
    nextMatch,
    prevMatch,
    isIndexing,
  };
}
