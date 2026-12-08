import { marked } from "marked";
import TurndownService from "turndown";

/*
 * Markdown ⇄ HTML conversion for rich-text fields (e.g. product descriptions).
 * Markdown is the stored format; HTML is an alternative editing view.
 * Underline has no markdown syntax, so it is kept as inline `<u>…</u>`.
 */

const turndown = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  bulletListMarker: "-",
  emDelimiter: "_",
  strongDelimiter: "**",
});

turndown.addRule("strikethrough", {
  filter: ["del", "s"],
  replacement: (content) => `~~${content}~~`,
});
turndown.keep(["u"]);
// Single-space list markers ("- item", "1. item") so round trips don't reformat lists.
turndown.addRule("listItem", {
  filter: "li",
  replacement: (content, node, options) => {
    const body = content
      .replace(/^\n+/, "")
      .replace(/\n+$/, "\n")
      .replace(/\n/gm, "\n   ");
    const parent = node.parentNode as HTMLElement | null;
    let prefix = `${options.bulletListMarker} `;
    if (parent?.nodeName === "OL") {
      const start = Number(parent.getAttribute("start") ?? 1);
      const index = Array.prototype.indexOf.call(parent.children, node);
      prefix = `${start + index}. `;
    }
    const trailing = node.nextSibling && !/\n$/.test(body) ? "\n" : "";
    return prefix + body + trailing;
  },
});


/** Markdown → HTML (GitHub-flavoured). */
export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "";
  return (marked.parse(markdown, { gfm: true, async: false }) as string).trim();
}

/** HTML → Markdown. */
export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return "";
  return turndown.turndown(html).trim();
}
