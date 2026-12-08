"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { TextAlignStart } from "lucide-react";
import { cn } from "@/utils/cn";

type Heading = { id: string; text: string; level: 2 | 3 };

/**
 * "On this page" table of contents with scroll-spy. Reads h2/h3 headings
 * (with ids) rendered inside `[data-doc-content]`.
 */
export function OnThisPage() {
  const pathname = usePathname();
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeId, setActiveId] = useState("");

  useEffect(() => {
    const root = document.querySelector("[data-doc-content]");
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>("h2[id], h3[id]"));
    const frame = requestAnimationFrame(() =>
      setHeadings(
        nodes.map((n) => ({
          id: n.id,
          text: n.textContent ?? "",
          level: n.tagName === "H2" ? 2 : 3,
        })),
      ),
    );

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-72px 0px -65% 0px" },
    );
    nodes.forEach((n) => observer.observe(n));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [pathname]);

  if (headings.length < 2) return null;

  return (
    <nav aria-label="On this page" className="space-y-2 text-sm">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
        <TextAlignStart className="size-3.5" />
        On this page
      </p>
      <ul className="space-y-1 border-l">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={cn(
                "-ml-px block border-l py-1 text-muted-foreground transition-colors hover:text-foreground",
                h.level === 3 ? "pl-6 text-xs" : "pl-3",
                activeId === h.id
                  ? "border-primary font-medium text-primary"
                  : "border-transparent",
              )}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
