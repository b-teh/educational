/**
 * Renders a string that may contain \( ... \) inline LaTeX.
 * Uses KaTeX loaded from CDN in index.html.
 */
import { useMemo } from "react";

export default function MathRenderer({ text = "", block = false }) {
  const html = useMemo(() => {
    if (!text) return "";
    // Split on \( ... \) delimiters
    return text.split(/(\\\([\s\S]*?\\\))/g).map((part, i) => {
      if (part.startsWith("\\(") && part.endsWith("\\)")) {
        const latex = part.slice(2, -2);
        try {
          return window.katex
            ? window.katex.renderToString(latex, { throwOnError: false, displayMode: block })
            : `<em>${latex}</em>`;
        } catch {
          return `<em>${latex}</em>`;
        }
      }
      // Escape HTML in plain text parts
      return part.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }).join("");
  }, [text, block]);

  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
