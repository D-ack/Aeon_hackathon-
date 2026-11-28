import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/contrib/mhchem";
import { cn } from "@/lib/utils";

/**
 * Normalise the maths notations AI models and notes use into the `$…$` / `$$…$$`
 * delimiters remark-math understands, so LaTeX and chemistry (\ce{…}) render with KaTeX.
 */
export function normaliseMath(src: string): string {
  if (!src) return "";
  let s = src
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => `\n$$\n${m.trim()}\n$$\n`) // \[ … \]
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `$${m.trim()}$`); // \( … \)

  // Bare \ce{…} / \pu{…} outside of $…$ → wrap so mhchem renders it.
  const parts = s.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
  s = parts
    .map((p, i) => (i % 2 === 1 ? p : p.replace(/\\(ce|pu)\{((?:[^{}]|\{[^{}]*\})*)\}/g, (m) => `$${m}$`)))
    .join("");
  return s;
}

const katexOpts = { throwOnError: false, strict: "ignore" as const, output: "htmlAndMathml" as const };

const blockComponents: Components = {
  p: (p) => <p className="mb-3 leading-relaxed last:mb-0" {...p} />,
  ul: (p) => <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0" {...p} />,
  ol: (p) => <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0" {...p} />,
  li: (p) => <li className="leading-relaxed" {...p} />,
  strong: (p) => <strong className="font-semibold text-foreground" {...p} />,
  h1: (p) => <h2 className="mt-6 mb-2 text-lg font-semibold tracking-tight first:mt-0" {...p} />,
  h2: (p) => <h2 className="mt-6 mb-2 text-lg font-semibold tracking-tight first:mt-0" {...p} />,
  h3: (p) => <h3 className="mt-4 mb-1.5 font-semibold first:mt-0" {...p} />,
  blockquote: (p) => <blockquote className="mb-3 border-l-2 pl-3 text-muted-foreground" {...p} />,
  code: ({ className, ...p }) => (
    <code className={cn("rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.88em]", className)} {...p} />
  ),
  pre: (p) => <pre className="mb-3 overflow-x-auto rounded-xl border bg-muted/60 p-3 text-sm [&_code]:bg-transparent [&_code]:p-0" {...p} />,
  table: (p) => (
    <div className="mb-3 overflow-x-auto rounded-xl border">
      <table className="w-full text-sm" {...p} />
    </div>
  ),
  th: (p) => <th className="border-b bg-muted/50 px-3 py-2 text-left font-semibold" {...p} />,
  td: (p) => <td className="border-b px-3 py-2 last:border-0" {...p} />,
  hr: () => <hr className="my-4" />,
  a: ({ href = "", children }) =>
    href.startsWith("/") ? (
      <Link
        href={href}
        className="my-1 inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground no-underline hover:bg-primary/90"
      >
        {children}
      </Link>
    ) : (
      <a href={href} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
        {children}
      </a>
    ),
};

/** Full markdown + LaTeX + chemistry, for tutor answers and long explanations. */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("rich-text min-w-0 break-words", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, katexOpts]]}
        components={blockComponents}
      >
        {normaliseMath(children)}
      </ReactMarkdown>
    </div>
  );
}

const inlineComponents: Components = {
  ...blockComponents,
  p: ({ children }) => <>{children}</>,
};

/**
 * Inline rich text for question stems, options and short explanations: keeps the
 * surrounding element's typography, but renders **bold**, `code`, $maths$ and \ce{chemistry}.
 */
export function Rich({ children, className }: { children: string | null | undefined; className?: string }) {
  const text = children ?? "";
  // Fast path: nothing to render.
  if (!/[$\\*`_]/.test(text)) return <span className={className}>{text}</span>;
  return (
    <span className={cn("rich-text min-w-0 break-words", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, katexOpts]]}
        components={inlineComponents}
        disallowedElements={["h1", "h2", "h3", "h4", "img"]}
        unwrapDisallowed
      >
        {normaliseMath(text)}
      </ReactMarkdown>
    </span>
  );
}
