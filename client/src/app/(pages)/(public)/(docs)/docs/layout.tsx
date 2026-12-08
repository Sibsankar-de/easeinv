import React from "react";
import fs from "node:fs/promises";
import path from "node:path";
import { DocPageLayout } from "@/components/layout/DocPageLayout";
import { allDocPages, type DocSearchEntry } from "@/constants/docs-nav";
import { API_ENDPOINTS } from "@/lib/api-explorer/endpoints";
import { slugify } from "@/utils/slugify";

const DOCS_DIR = path.join(process.cwd(), "src", "components", "doc-markdowns");

/** Markdown line → plain text for search (keeps words, drops syntax). */
function toPlainText(line: string): string {
  return line
    .replace(/<\/?[a-z][^>]*>/gi, " ") // html tags (<kbd>)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links → label
    .replace(/\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gi, " ")
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+\.)\s+/, "") // headings, quotes, bullets
    .replace(/[`*_|]/g, " ")
    .replace(/:?-{3,}:?/g, " ") // table rules / hr
    .replace(/\s+/g, " ")
    .trim();
}

type Parsed = {
  intro: string;
  sections: { title: string; id: string; text: string }[];
};

/** Splits an MDX doc on `##` headings (outside code fences). */
function parseDoc(source: string): Parsed {
  const parsed: Parsed = { intro: "", sections: [] };
  let inFence = false;
  let current: Parsed["sections"][number] | null = null;
  const intro: string[] = [];

  for (const line of source.split("\n")) {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (/^#\s/.test(line)) continue; // page title
    const h2 = /^##\s+(.+?)\s*$/.exec(line);
    if (h2) {
      current = {
        title: h2[1].replace(/[`*_]/g, "").replace(/^\d+\.\s*/, ""),
        id: slugify(h2[1]),
        text: "",
      };
      parsed.sections.push(current);
      continue;
    }
    const text = toPlainText(line);
    if (!text) continue;
    if (current) current.text += `${text} `;
    else intro.push(text);
  }
  parsed.intro = intro.join(" ");
  parsed.sections.forEach((s) => (s.text = s.text.trim()));
  return parsed;
}

/** Builds the docs search index at build time from the MDX sources. */
async function buildSearchIndex() {
  const searchIndex: DocSearchEntry[] = [];

  await Promise.all(
    allDocPages.map(async (page) => {
      let parsed: Parsed = { intro: "", sections: [] };
      if (page.file) {
        try {
          parsed = parseDoc(
            await fs.readFile(path.join(DOCS_DIR, `${page.file}.mdx`), "utf8"),
          );
        } catch {
          // Missing file → page is still navigable and searchable by title.
        }
      }
      searchIndex.push({
        id: page.href,
        kind: "page",
        title: page.title,
        page: page.title,
        group: page.group,
        href: page.href,
        text: `${page.description} ${parsed.intro}`.trim(),
      });
      for (const s of parsed.sections) {
        searchIndex.push({
          id: `${page.href}#${s.id}`,
          kind: "section",
          title: s.title,
          page: page.title,
          group: page.group,
          href: `${page.href}#${s.id}`,
          text: s.text,
        });
      }
    }),
  );

  for (const ep of API_ENDPOINTS) {
    searchIndex.push({
      id: `/docs/api-reference/${ep.collection}#${ep.id}`,
      kind: "endpoint",
      title: ep.name,
      page: `API reference › ${ep.collection[0].toUpperCase()}${ep.collection.slice(1)}`,
      group: "Developer reference",
      href: `/docs/api-reference/${ep.collection}#${ep.id}`,
      text: `${ep.method} ${ep.path} ${ep.description}`,
    });
  }

  // Stable order: nav order, then sections in document order.
  const order = new Map(allDocPages.map((p, i) => [p.href, i]));
  const rank = (e: DocSearchEntry) => order.get(e.href.split("#")[0]) ?? 999;
  searchIndex.sort((a, b) => rank(a) - rank(b));

  return searchIndex;
}

export default async function DocsPageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const searchIndex = await buildSearchIndex();
  return (
    <DocPageLayout searchIndex={searchIndex}>
      {children}
    </DocPageLayout>
  );
}
