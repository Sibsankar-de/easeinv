import type { MDXComponents } from "mdx/types";
import React from "react";
import {
  Info,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  ShieldAlert,
  Link as LinkIcon,
} from "lucide-react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { CopyButton } from "@/components/modules/docs/CopyButton";
import { SubPageCards } from "@/components/modules/docs/SubPageCards";
import { cn } from "@/utils/cn";
import { nodeText, slugify } from "@/utils/slugify";
import { Kbd } from "@/components/ui/kbd";

const alertConfigs = {
  NOTE: {
    bg: "bg-info/5",
    border: "border-info/25",
    text: "text-info",
    icon: Info,
    titleColor: "text-info",
  },
  TIP: {
    bg: "bg-success/5",
    border: "border-success/25",
    text: "text-success",
    icon: Sparkles,
    titleColor: "text-success",
  },
  IMPORTANT: {
    bg: "bg-accent/50",
    border: "border-primary/25",
    text: "text-primary",
    icon: AlertCircle,
    titleColor: "text-primary",
  },
  WARNING: {
    bg: "bg-warning/5",
    border: "border-warning/30",
    text: "text-warning",
    icon: AlertTriangle,
    titleColor: "text-warning",
  },
  CAUTION: {
    bg: "bg-destructive/5",
    border: "border-destructive/25",
    text: "text-destructive",
    icon: ShieldAlert,
    titleColor: "text-destructive",
  },
};

// Helper function to recursively parse nodes to check for alert prefix [!NOTE], [!WARNING], etc.
function parseAlert(
  nodes: React.ReactNode,
): { type: string; cleanNodes: React.ReactNode } | null {
  if (!nodes) return null;

  // Case 1: nodes is a string
  if (typeof nodes === "string") {
    const match = nodes.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
    if (match) {
      return {
        type: match[1].toUpperCase(),
        cleanNodes: nodes.slice(match[0].length),
      };
    }
    return null;
  }

  // Case 2: nodes is an array
  if (Array.isArray(nodes)) {
    let targetIdx = -1;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (typeof n === "string" && n.trim() === "") {
        continue;
      }
      targetIdx = i;
      break;
    }

    if (targetIdx !== -1) {
      const result = parseAlert(nodes[targetIdx]);
      if (result) {
        const cleanList = nodes.map((n, idx) => {
          const node = idx === targetIdx ? result.cleanNodes : n;
          if (React.isValidElement(node)) {
            return React.cloneElement(node, { key: `alert-child-${idx}` });
          }
          return node;
        });
        return {
          type: result.type,
          cleanNodes: cleanList,
        };
      }
    }
    return null;
  }

  // Case 3: nodes is a React element
  if (React.isValidElement(nodes)) {
    const element = nodes as React.ReactElement<any>;
    const childResult = parseAlert(element.props.children);
    if (childResult) {
      return {
        type: childResult.type,
        cleanNodes: React.cloneElement(element, {}, childResult.cleanNodes),
      };
    }
  }

  return null;
}

function Heading({
  as: Tag,
  className,
  children,
}: {
  as: "h2" | "h3";
  className: string;
  children: React.ReactNode;
}) {
  const id = slugify(nodeText(children));
  return (
    <Tag id={id} className={cn("group scroll-mt-6", className)}>
      {children}
      <a
        href={`#${id}`}
        aria-label="Link to this section"
        className="ml-2 inline-flex align-middle text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100 hover:text-primary"
      >
        <LinkIcon className="size-4" />
      </a>
    </Tag>
  );
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    h1: ({ children }) => (
      <h1 className="mb-3 text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
        {children}
      </h1>
    ),
    h2: ({ children }) => (
      <Heading
        as="h2"
        className="mt-12 mb-4 border-b pb-2 text-2xl font-semibold tracking-tight text-foreground"
      >
        {children}
      </Heading>
    ),
    h3: ({ children }) => (
      <Heading as="h3" className="mt-8 mb-3 text-lg font-semibold text-foreground">
        {children}
      </Heading>
    ),
    p: ({ children }) => (
      <p className="mb-4 leading-7 text-foreground/80">{children}</p>
    ),
    a: ({ href, children }) => (
      <a
        href={href}
        className="font-medium text-primary underline-offset-4 hover:underline"
        target={href?.startsWith("http") ? "_blank" : undefined}
        rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
      >
        {children}
      </a>
    ),
    strong: ({ children }) => (
      <strong className="font-semibold text-foreground">{children}</strong>
    ),
    ul: ({ children }) => (
      <ul className="mb-4 ml-6 list-disc space-y-2 text-foreground/80 marker:text-muted-foreground">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="mb-4 ml-6 list-decimal space-y-2 text-foreground/80 marker:text-muted-foreground">
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="pl-1 leading-7">{children}</li>,
    kbd: ({ children }) => <Kbd>{children}</Kbd>,
    // Custom components available in every MDX file without imports.
    SubPageCards,
    blockquote: ({ children }) => {
      const alert = parseAlert(children);
      if (alert) {
        const { type, cleanNodes } = alert;
        const config =
          alertConfigs[type as keyof typeof alertConfigs] || alertConfigs.NOTE;
        const Icon = config.icon;

        return (
          <div
            role="note"
            className={cn("my-6 rounded-xl border p-4", config.bg, config.border)}
          >
            <div className="mb-1.5 flex items-center gap-2">
              <Icon className={cn("size-4 shrink-0", config.titleColor)} />
              <span className={cn("text-xs font-semibold tracking-wide uppercase", config.titleColor)}>
                {type}
              </span>
            </div>
            <div className="text-sm leading-6 text-foreground/80 [&_p]:mb-0 [&_p]:text-sm">
              {cleanNodes}
            </div>
          </div>
        );
      }

      return (
        <blockquote
          className={cn(
            "pl-4 py-2 pr-2 bg-primary/5 text-foreground/80 italic",
            "border-l-4 border-primary/40 rounded-r-lg my-4",
          )}
        >
          {children}
        </blockquote>
      );
    },
    code: ({ className, children }) => {
      const isInline = !className;
      if (isInline) {
        return (
          <code
            className="rounded-md border bg-muted px-1.5 py-0.5 font-mono text-[0.85em] font-medium text-foreground"
          >
            {children}
          </code>
        );
      }

      const match = /language-(\w+)/.exec(className || "");
      const language = match ? match[1] : "";
      return (
        <SyntaxHighlighter
          language={language}
          style={vscDarkPlus}
          PreTag="div"
          customStyle={{
            background: "transparent",
            padding: 0,
            margin: 0,
            fontSize: "inherit",
          }}
        >
          {String(children).replace(/\n$/, "")}
        </SyntaxHighlighter>
      );
    },
    pre: ({ children }) => {
      let codeText = "";
      React.Children.forEach(children, (child) => {
        if (React.isValidElement(child)) {
          const element = child as React.ReactElement<any>;
          if (element.props && element.props.children) {
            codeText = String(element.props.children);
          }
        }
      });

      return (
        <pre
          className="group relative my-6 overflow-x-auto rounded-xl border border-code-border bg-code p-4 text-sm leading-6"
        >
          {codeText && (
            <div className="absolute top-3 right-3 z-10 opacity-0 transition-opacity group-hover:opacity-100">
              <CopyButton text={codeText} />
            </div>
          )}
          {children}
        </pre>
      );
    },
    table: ({ children }) => (
      <div className="my-6 overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <table className="w-full text-sm">{children}</table>
      </div>
    ),
    thead: ({ children }) => <thead className="bg-muted/50">{children}</thead>,
    tbody: ({ children }) => (
      <tbody>{children}</tbody>
    ),
    tr: ({ children }) => <tr className="border-b last:border-0">{children}</tr>,
    th: ({ children }) => (
      <th className="border-b px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-4 py-2.5 align-top text-foreground/80">
        {children}
      </td>
    ),
    hr: () => <hr className="my-10 border-border" />,
    ...components,
  };
}
