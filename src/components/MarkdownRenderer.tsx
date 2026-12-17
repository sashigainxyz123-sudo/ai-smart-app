import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

function unwrapAccountingOrTextLatex(raw: string): string {
  const cleaned = raw
    .replace(/\\begin\{(?:array|tabular|aligned|align\*?)\}(?:\{[^}]*\})?/g, "")
    .replace(/\\end\{(?:array|tabular|aligned|align\*?)\}/g, "")
    .replace(/\\hline/g, "")
    .replace(/\\(?:text|mathrm|textit|textrm)\{([^{}]*)\}/g, "$1")
    .replace(/\\textbf\{([^{}]*)\}/g, "**$1**")
    .replace(/\\(?:qquad|quad|,|;|!)/g, "  ")
    .replace(/\\%/g, "%")
    .replace(/\\times\b/g, "×")
    .replace(/\\div\b/g, "÷")
    .replace(/\\\\/g, "\n")
    .replace(/\s*&\s*/g, " | ");

  return cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n\n");
}

function normalizeLatexDelimiters(text: string): string {
  // Convert \[ ... \] to $$ ... $$ and \( ... \) to $ ... $ outside code blocks,
  // clean broken accounting/text LaTeX blocks, and escape unescaped % inside math.
  const parts = text.split(/(```[\s\S]*?```|`[^`]*`)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // inside code block or inline code

      let next = part
        .replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner) => `$$\n${inner.trim()}\n$$`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner) => `$${inner.trim()}$`);

      // Catch stray unclosed or orphaned \begin{array}...\end{array} outside $$...$$
      next = next.replace(
        /\$\$([\s\S]*?)\$\$|\$([^$\n]+?)\$/g,
        (match, blockMath, inlineMath) => {
          const inner: string = blockMath ?? inlineMath ?? "";
          const looksLikeAccountingOrText =
            /\\begin\{(?:array|tabular)\}/.test(inner) ||
            (/\b(?:Dr\.|Cr\.|Particulars|L\.F\.|A\/c|Balance Sheet|Journal|Account|Cash|Bank|Capital|Debit|Credit|Rs\.)\b/i.test(
              inner
            ) &&
              !/\\(?:frac|sqrt|sum|prod|int|lim|sin|cos|tan|log|ln|alpha|beta|gamma|theta|pi|sigma)\b/.test(
                inner
              )) ||
            (!/\\(?:frac|sqrt|sum|prod|int|lim|sin|cos|tan|log|ln|alpha|beta|gamma|theta|pi|sigma|times|div|pm|leq|geq|neq|approx|infty|cdot)\b|[^{}^_\\][\^_][^{}\s]|[\^_]\{/.test(
              inner
            ) &&
              /\\(?:text|mathrm|textbf|quad)\b|\\%/.test(inner));

          if (looksLikeAccountingOrText) {
            return unwrapAccountingOrTextLatex(inner);
          }

          if (blockMath !== undefined) {
            return `$$${blockMath.replace(/(?<!\\)%/g, "\\%")}$$`;
          }
          if (inlineMath !== undefined) {
            return `$${inlineMath.replace(/(?<!\\)%/g, "\\%")}$`;
          }
          return match;
        }
      );

      // Clean any stray \text{...} or \end{array} left outside math blocks
      next = next
        .replace(/\\begin\{(?:array|tabular)\}(?:\{[^}]*\})?/g, "")
        .replace(/\\end\{(?:array|tabular)\}/g, "")
        .replace(/\\(?:text|mathrm|textit)\{([^{}]*)\}/g, "$1")
        .replace(/\\textbf\{([^{}]*)\}/g, "**$1**");

      return next;
    })
    .join("");
}

const CodeBlock: React.FC<{
  className?: string;
  children?: React.ReactNode;
}> = ({ className, children }) => {
  const [copied, setCopied] = useState(false);
  const langMatch = /language-(\w+)/.exec(className || "");
  const language = langMatch ? langMatch[1] : "code";

  const extractText = (node: React.ReactNode): string => {
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(extractText).join("");
    if (React.isValidElement(node)) {
      const props = node.props as { children?: React.ReactNode };
      return extractText(props.children);
    }
    return "";
  };

  const handleCopy = async () => {
    const raw = extractText(children);
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-3 rounded-2xl overflow-hidden border border-slate-700/60 bg-[#0B0F19] text-slate-100">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#131A2A] border-b border-slate-800 text-xs">
        <span className="font-mono text-slate-400">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-slate-300 hover:text-white transition cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="p-3.5 overflow-x-auto text-[13px] leading-relaxed">
        <code className={className}>{children}</code>
      </div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = "",
}) => {
  const normalized = normalizeLatexDelimiters(content);

  return (
    <div className={`study-markdown text-[15px] ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [
            rehypeKatex,
            {
              throwOnError: false,
              errorColor: "inherit",
              strict: false,
            },
          ],
          rehypeHighlight,
        ]}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          table({ children }) {
            return (
              <div className="my-3.5 w-full overflow-x-auto custom-scroll rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B0F19] shadow-xs">
                <table className="w-full min-w-[420px] border-collapse text-left text-xs sm:text-sm">
                  {children}
                </table>
              </div>
            );
          },
          thead({ children }) {
            return (
              <thead className="bg-slate-100 dark:bg-[#162033] text-[#0F172A] dark:text-slate-100 border-b border-slate-200 dark:border-slate-700/80">
                {children}
              </thead>
            );
          },
          tbody({ children }) {
            return (
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                {children}
              </tbody>
            );
          },
          tr({ children }) {
            return (
              <tr className="even:bg-slate-50/70 dark:even:bg-[#131A2A]/55 transition-colors">
                {children}
              </tr>
            );
          },
          th({ children, style }) {
            return (
              <th
                style={style}
                className="px-3.5 py-2.5 font-display font-semibold whitespace-nowrap border-r last:border-r-0 border-slate-200 dark:border-slate-700/70"
              >
                {children}
              </th>
            );
          },
          td({ children, style }) {
            return (
              <td
                style={style}
                className="px-3.5 py-2.5 align-top border-r last:border-r-0 border-slate-200/80 dark:border-slate-800/80 tabular-nums"
              >
                {children}
              </td>
            );
          },
          code({ className: codeClass, children, ...props }) {
            const isBlock = Boolean(codeClass) || (typeof children === "string" && children.includes("\n"));
            if (isBlock) {
              return <CodeBlock className={codeClass}>{children}</CodeBlock>;
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[#0F172A] dark:text-[#38BDF8] font-mono text-[13px]"
                {...props}
              >
                {children}
              </code>
            );
          },
          a({ href, children }) {
            const safeHref =
              href && /^https?:\/\//i.test(href) ? href : undefined;
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#3B82F6] dark:text-[#38BDF8] underline underline-offset-2"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
};
