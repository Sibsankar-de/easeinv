"use client"

import * as React from "react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon } from "lucide-react"

function PaginationRoot({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      role="navigation"
      aria-label="pagination"
      data-slot="pagination"
      className={cn("mx-auto flex w-full justify-center", className)}
      {...props}
    />
  )
}

function PaginationContent({
  className,
  ...props
}: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn("flex items-center gap-0.5", className)}
      {...props}
    />
  )
}

function PaginationItem({ ...props }: React.ComponentProps<"li">) {
  return <li data-slot="pagination-item" {...props} />
}

type PaginationLinkProps = {
  isActive?: boolean
} & Pick<React.ComponentProps<typeof Button>, "size"> &
  React.ComponentProps<"a">

function PaginationLink({
  className,
  isActive,
  size = "icon",
  ...props
}: PaginationLinkProps) {
  return (
    <Button
      variant={isActive ? "outline" : "ghost"}
      size={size}
      className={cn(className)}
      nativeButton={false}
      render={
        <a
          aria-current={isActive ? "page" : undefined}
          data-slot="pagination-link"
          data-active={isActive}
          {...props}
        />
      }
    />
  )
}

function PaginationPrevious({
  className,
  text = "Previous",
  ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
  return (
    <PaginationLink
      aria-label="Go to previous page"
      size="default"
      className={cn("pl-1.5!", className)}
      {...props}
    >
      <ChevronLeftIcon data-icon="inline-start" />
      <span className="hidden sm:block">{text}</span>
    </PaginationLink>
  )
}

function PaginationNext({
  className,
  text = "Next",
  ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
  return (
    <PaginationLink
      aria-label="Go to next page"
      size="default"
      className={cn("pr-1.5!", className)}
      {...props}
    >
      <span className="hidden sm:block">{text}</span>
      <ChevronRightIcon data-icon="inline-end" />
    </PaginationLink>
  )
}

function PaginationEllipsis({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      data-slot="pagination-ellipsis"
      className={cn(
        "flex size-8 items-center justify-center [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <MoreHorizontalIcon
      />
      <span className="sr-only">More pages</span>
    </span>
  )
}

/* ------------------------------------------------------------------------ */
/* EaseInv numbered pagination (sliding window) — design.md §5.2            */
/* ------------------------------------------------------------------------ */

type NumberedPaginationProps = {
  totalPage: number
  currentPage: number
  onPageChange?: (page: number) => void
  className?: string
}

const SHOW_LIMIT = 4

function NumberedPagination({
  totalPage,
  currentPage,
  onPageChange,
  className,
}: NumberedPaginationProps) {
  if (totalPage <= 1) return null

  const clamp = (page: number) => Math.min(Math.max(page, 1), totalPage)
  const goTo = (page: number) => (e: React.MouseEvent) => {
    e.preventDefault()
    onPageChange?.(clamp(page))
  }

  const half = Math.floor(SHOW_LIMIT / 2)
  let start = Math.max(2, currentPage - half)
  let end = Math.min(totalPage - 1, currentPage + half)
  if (currentPage <= half) end = Math.min(totalPage - 1, SHOW_LIMIT)
  if (currentPage > totalPage - half) start = Math.max(2, totalPage - SHOW_LIMIT + 1)

  const pages: number[] = []
  for (let i = start; i <= end; i++) pages.push(i)

  const pageLink = (p: number) => (
    <PaginationItem key={p}>
      <PaginationLink
        href="#"
        isActive={currentPage === p}
        onClick={goTo(p)}
        className={cn(
          "tabular-nums",
          currentPage === p &&
            "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
        )}
      >
        {p}
      </PaginationLink>
    </PaginationItem>
  )

  const isFirst = currentPage === 1
  const isLast = currentPage === totalPage

  return (
    <PaginationRoot className={className}>
      <PaginationContent className="gap-1">
        <PaginationItem>
          <PaginationPrevious
            href="#"
            onClick={goTo(currentPage - 1)}
            aria-disabled={isFirst}
            className={cn(isFirst && "pointer-events-none opacity-50")}
          />
        </PaginationItem>
        {pageLink(1)}
        {start > 2 && (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )}
        {pages.map(pageLink)}
        {end < totalPage - 1 && (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )}
        {pageLink(totalPage)}
        <PaginationItem>
          <PaginationNext
            href="#"
            onClick={goTo(currentPage + 1)}
            aria-disabled={isLast}
            className={cn(isLast && "pointer-events-none opacity-50")}
          />
        </PaginationItem>
      </PaginationContent>
    </PaginationRoot>
  )
}

/** `Pagination` = shadcn <nav>, or numbered pagination when `totalPage` is passed. */
function Pagination(props: React.ComponentProps<"nav"> | NumberedPaginationProps) {
  if ("totalPage" in props) {
    return <NumberedPagination {...(props as NumberedPaginationProps)} />
  }
  return <PaginationRoot {...(props as React.ComponentProps<"nav">)} />
}

export {
  Pagination,
  PaginationRoot,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
}
