"use client"

import * as React from "react"
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Placeholder } from "@tiptap/extensions"
import {
  Bold,
  Code,
  GripHorizontal,
  Heading,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Strikethrough,
  Underline,
  Unlink,
  type LucideIcon,
} from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Toggle } from "@/components/ui/toggle"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { htmlToMarkdown, markdownToHtml } from "@/utils/markdown"

/*
 * Rich-text editor (design.md §5.2) — WYSIWYG on Tiptap, UI from shadcn primitives.
 *   Text: formatting is applied as you write (bold looks bold).
 *   HTML: edit the underlying HTML directly.
 * The value in/out is markdown, so storage stays plain text.
 */

type Mode = "text" | "html"

/** Puts each block element on its own line for a readable HTML view. */
function formatHtml(html: string): string {
  return html
    .replace(/<\/(p|h[1-6]|li|blockquote|pre|ul|ol)>/g, "</$1>\n")
    .replace(/<(ul|ol)>/g, "<$1>\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
}

function ToolbarToggle({
  label,
  keys,
  icon: Icon,
  pressed,
  disabled,
  onPressedChange,
}: {
  label: string
  keys?: string
  icon: LucideIcon
  pressed: boolean
  disabled?: boolean
  onPressedChange: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            size="sm"
            aria-label={label}
            pressed={pressed}
            disabled={disabled}
            onPressedChange={onPressedChange}
            className="text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent side="top">
        {label}
        {keys && <Kbd className="ml-1 bg-background/20 text-background">{keys}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
}

/** Which formats are active at the cursor (re-renders only when these change). */
function useActiveFormats(editor: Editor | null) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: !!e?.isActive("bold"),
      italic: !!e?.isActive("italic"),
      underline: !!e?.isActive("underline"),
      strike: !!e?.isActive("strike"),
      code: !!e?.isActive("code"),
      link: !!e?.isActive("link"),
      bulletList: !!e?.isActive("bulletList"),
      orderedList: !!e?.isActive("orderedList"),
      blockquote: !!e?.isActive("blockquote"),
      heading: e?.isActive("heading", { level: 1 })
        ? 1
        : e?.isActive("heading", { level: 2 })
          ? 2
          : e?.isActive("heading", { level: 3 })
            ? 3
            : 0,
    }),
  })
}

interface RichTextEditorProps {
  id?: string
  /** Markdown source (stored format). */
  value: string
  onChange: (markdown: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  /** Minimum editor height (CSS length). */
  minHeight?: string
}

function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = "Write something…",
  disabled,
  className,
  minHeight = "10rem",
}: RichTextEditorProps) {
  const [mode, setMode] = React.useState<Mode>("text")
  const [html, setHtml] = React.useState("")
  const [linkOpen, setLinkOpen] = React.useState(false)
  const [linkUrl, setLinkUrl] = React.useState("https://")
  // Height chosen by dragging the resize bar (undefined until the user resizes).
  const resizeRef = React.useRef<HTMLDivElement>(null)
  const [height, setHeight] = React.useState<number>()
  const minPx = React.useRef(0)

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = resizeRef.current
    if (!el) return
    e.preventDefault()
    const startY = e.clientY
    const startHeight = el.getBoundingClientRect().height
    minPx.current = minPx.current || startHeight
    const onMove = (ev: PointerEvent) => {
      setHeight(Math.max(minPx.current, Math.round(startHeight + ev.clientY - startY)))
    }
    const onUp = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      document.body.style.removeProperty("user-select")
      document.body.style.removeProperty("cursor")
    }
    document.body.style.userSelect = "none"
    document.body.style.cursor = "row-resize"
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  const resizeByKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
    e.preventDefault()
    const el = resizeRef.current
    if (!el) return
    const current = el.getBoundingClientRect().height
    minPx.current = minPx.current || current
    const step = e.key === "ArrowDown" ? 24 : -24
    setHeight(Math.max(minPx.current, Math.round(current + step)))
  }

  // Last markdown we emitted, to tell our own updates from external value changes.
  const lastEmitted = React.useRef(value)

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: markdownToHtml(value),
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        // Fills the resizable wrapper so clicking anywhere in it places the cursor.
        class: "rich-text min-h-full px-3 py-2.5",
        "aria-multiline": "true",
        role: "textbox",
      },
      handleKeyDown: (_view, event) => {
        // Ctrl/⌘ + K opens the link box (and keeps the page search from opening).
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
          event.preventDefault()
          event.stopPropagation()
          openLink()
          return true
        }
        return false
      },
    },
    onUpdate: ({ editor: e }) => {
      const md = htmlToMarkdown(e.getHTML())
      lastEmitted.current = md
      onChange(md)
    },
  })

  const active = useActiveFormats(editor)

  // Sync value changes that didn't come from typing (e.g. product data loaded for editing).
  React.useEffect(() => {
    if (!editor || value === lastEmitted.current) return
    lastEmitted.current = value
    editor.commands.setContent(markdownToHtml(value), { emitUpdate: false })
  }, [editor, value])

  React.useEffect(() => {
    editor?.setEditable(!disabled && mode === "text")
  }, [editor, disabled, mode])

  const switchMode = (next: Mode) => {
    if (!editor || next === mode) return
    if (next === "html") {
      setHtml(formatHtml(editor.getHTML()))
    } else {
      editor.commands.setContent(html, { emitUpdate: false })
      const md = htmlToMarkdown(editor.getHTML())
      lastEmitted.current = md
      onChange(md)
    }
    setMode(next)
  }

  const handleHtmlChange = (next: string) => {
    setHtml(next)
    const md = htmlToMarkdown(next)
    lastEmitted.current = md
    onChange(md)
  }

  function openLink() {
    if (!editor) return
    setLinkUrl((editor.getAttributes("link").href as string | undefined) ?? "https://")
    setLinkOpen(true)
  }

  const applyLink = () => {
    if (!editor) return
    const url = linkUrl.trim()
    const chain = editor.chain().focus().extendMarkRange("link")
    if (!url || url === "https://") chain.unsetLink().run()
    else if (editor.state.selection.empty && !active?.link) {
      chain.insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }).run()
    } else chain.setLink({ href: url }).run()
    setLinkOpen(false)
  }

  const toolsDisabled = disabled || mode === "html" || !editor
  const run = (fn: (e: Editor) => void) => () => {
    if (editor) fn(editor)
  }

  const headings: { level: 0 | 1 | 2 | 3; label: string; icon: LucideIcon }[] = [
    { level: 0, label: "Paragraph", icon: Pilcrow },
    { level: 1, label: "Heading 1", icon: Heading1 },
    { level: 2, label: "Heading 2", icon: Heading2 },
    { level: 3, label: "Heading 3", icon: Heading3 },
  ]

  return (
    <div
      data-slot="rich-text-editor"
      className={cn(
        "overflow-hidden rounded-lg border border-input bg-card transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
        disabled && "opacity-50",
        className,
      )}
    >
      {/* Toolbar · Text/HTML switch on the right */}
      <div className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 px-1.5 py-1">
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger
              render={
                <DropdownMenuTrigger
                  disabled={toolsDisabled}
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Text style"
                      className={cn(
                        "gap-1 px-2 text-muted-foreground hover:text-foreground",
                        active?.heading && "bg-accent text-accent-foreground",
                      )}
                    />
                  }
                />
              }
            >
              <Heading />
              <span className="text-xs">
                {active?.heading ? `H${active.heading}` : "Normal"}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">Text style</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="start" className="w-44">
            {headings.map((h) => (
              <DropdownMenuItem
                key={h.level}
                onClick={run((e) =>
                  h.level === 0
                    ? e.chain().focus().setParagraph().run()
                    : e.chain().focus().toggleHeading({ level: h.level }).run(),
                )}
                className={cn(
                  (active?.heading ?? 0) === h.level && "bg-accent text-accent-foreground",
                )}
              >
                <h.icon />
                {h.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator orientation="vertical" className="mx-1 h-5!" />

        <ToolbarToggle label="Bold" keys="Ctrl+B" icon={Bold} pressed={!!active?.bold} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleBold().run())} />
        <ToolbarToggle label="Italic" keys="Ctrl+I" icon={Italic} pressed={!!active?.italic} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleItalic().run())} />
        <ToolbarToggle label="Underline" keys="Ctrl+U" icon={Underline} pressed={!!active?.underline} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleUnderline().run())} />
        <ToolbarToggle label="Strikethrough" keys="Ctrl+Shift+S" icon={Strikethrough} pressed={!!active?.strike} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleStrike().run())} />
        <ToolbarToggle label="Inline code" keys="Ctrl+E" icon={Code} pressed={!!active?.code} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleCode().run())} />

        <Popover open={linkOpen} onOpenChange={setLinkOpen}>
          <Tooltip>
            <TooltipTrigger
              render={
                <PopoverTrigger
                  disabled={toolsDisabled}
                  render={
                    <Toggle
                      size="sm"
                      aria-label="Link"
                      pressed={!!active?.link}
                      onPressedChange={openLink}
                      className="text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
                    />
                  }
                />
              }
            >
              <LinkIcon />
            </TooltipTrigger>
            <TooltipContent side="top">
              Link
              <Kbd className="ml-1 bg-background/20 text-background">Ctrl+K</Kbd>
            </TooltipContent>
          </Tooltip>
          <PopoverContent align="start" className="w-80">
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                applyLink()
              }}
            >
              <Input
                autoFocus
                value={linkUrl}
                onValueChange={setLinkUrl}
                placeholder="https://example.com"
                aria-label="Link URL"
                icon={<LinkIcon />}
              />
              <Button type="submit">Apply</Button>
              {active?.link && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove link"
                  tooltip="Remove link"
                  onClick={() => {
                    editor?.chain().focus().extendMarkRange("link").unsetLink().run()
                    setLinkOpen(false)
                  }}
                >
                  <Unlink />
                </Button>
              )}
            </form>
          </PopoverContent>
        </Popover>

        <Separator orientation="vertical" className="mx-1 h-5!" />

        <ToolbarToggle label="Bulleted list" icon={List} pressed={!!active?.bulletList} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleBulletList().run())} />
        <ToolbarToggle label="Numbered list" icon={ListOrdered} pressed={!!active?.orderedList} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleOrderedList().run())} />
        <ToolbarToggle label="Quote" icon={Quote} pressed={!!active?.blockquote} disabled={toolsDisabled}
          onPressedChange={run((e) => e.chain().focus().toggleBlockquote().run())} />

        {/* Text / HTML switch — same pill tabs as the notifications panel */}
        <Tabs value={mode} onValueChange={(v) => switchMode(v as Mode)} className="ml-auto gap-0">
          <TabsList className="h-7!">
            <TabsTrigger value="text" disabled={disabled} className="px-2.5 text-xs">
              Text
            </TabsTrigger>
            <TabsTrigger value="html" disabled={disabled} className="px-2.5 text-xs">
              HTML
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Content — height is shared by the Text and HTML views and can be changed
          with the resize bar below. */}
      <div
        ref={resizeRef}
        data-slot="rich-text-editor-content"
        style={{ minHeight, height: height ?? minHeight }}
        className="overflow-auto"
      >
        <EditorContent
          editor={editor}
          className={cn("h-full", mode !== "text" && "hidden")}
        />
        {mode === "html" && (
          <textarea
            value={html}
            disabled={disabled}
            spellCheck={false}
            aria-label="HTML source"
            placeholder="<p>Write HTML here…</p>"
            onChange={(e) => handleHtmlChange(e.target.value)}
            className="block h-full w-full resize-none bg-transparent px-3 py-2.5 font-mono text-xs leading-6 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
          />
        )}
      </div>

      {/* Resize bar */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize editor"
        tabIndex={0}
        onPointerDown={startResize}
        onKeyDown={resizeByKey}
        onDoubleClick={() => setHeight(undefined)}
        title="Drag to resize · double-click to reset"
        className="group/resize flex h-3 cursor-row-resize touch-none items-center justify-center border-t bg-muted/30 outline-none hover:bg-muted focus-visible:bg-accent"
      >
        <GripHorizontal className="size-3.5 text-muted-foreground/60 group-hover/resize:text-muted-foreground" />
      </div>
    </div>
  )
}

export { RichTextEditor }
