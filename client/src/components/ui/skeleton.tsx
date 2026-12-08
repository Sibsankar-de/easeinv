import { cn } from "cn"

import { TableCell, TableRow } from "@/components/ui/table"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }

/* ------------------------------------------------------------------------ */
/* EaseInv skeleton presets — shaped like the content they replace          */
/* ------------------------------------------------------------------------ */


interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

export const TableBodySkeleton = ({
  rows = 5,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) => {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <TableRow key={rowIndex} className="hover:bg-transparent">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <TableCell key={colIndex} className="px-4 py-3.5">
              <Skeleton
                className={cn("h-4", colIndex === 0 ? "w-8" : "w-full")}
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
};

export const TableSkeleton = ({
  rows = 5,
  columns = 5,
  className,
}: TableSkeletonProps) => {
  return (
    <div className={cn("w-full overflow-hidden", className)}>
      <table className="w-full">
        <thead className="border-b bg-muted/50">
          <tr>
            {Array.from({ length: columns }).map((_, i) => (
              <th key={i} className="px-4 py-3">
                <Skeleton className="h-4 w-20" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <TableBodySkeleton rows={rows} columns={columns} />
        </tbody>
      </table>
    </div>
  );
};

export const StoreCardSkeleton = () => {
  return (
    <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4 flex-1">
        <Skeleton className="w-12 h-12 rounded-xl shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4.5 w-14 rounded-full" />
            <Skeleton className="h-4.5 w-16 rounded-md" />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5">
            <Skeleton className="h-3.5 w-32 shrink-0" />
            <Skeleton className="h-3.5 w-36 shrink-0" />
            <Skeleton className="h-3.5 w-24 shrink-0" />
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 pt-4 sm:pt-0 border-t sm:border-none justify-end w-full sm:w-auto">
        <Skeleton className="h-9 w-28 rounded-lg" />
        <Skeleton className="h-9 w-9 rounded-lg" />
      </div>
    </div>
  );
};

export const FormSkeleton = ({ rows = 4 }: { rows?: number }) => {
  return (
    <div className="space-y-6">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
      <div className="flex justify-end gap-3">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-32" />
      </div>
    </div>
  );
};

export const ProfileSkeleton = () => {
  return (
    <div className="rounded-xl bg-card p-6 ring-1 ring-foreground/10 flex items-center gap-6">
      <Skeleton className="w-20 h-20 rounded-full shrink-0" />
      <div className="flex-1 min-w-0">
        <Skeleton className="h-6 w-48 mb-2.5" />
        <div className="flex items-center gap-2">
          <Skeleton className="w-4 h-4 rounded-full shrink-0" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
    </div>
  );
};

export const InvoiceDocumentSkeleton = () => {
  return (
    <div className="w-[80mm] p-4 space-y-4 rounded-lg border bg-card">
      {/* Header */}
      <div className="flex justify-between items-center pb-4 border-b">
        <div className="space-y-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3.5 w-32" />
        </div>
        <Skeleton className="h-6 w-16" />
      </div>
      {/* Customer Info */}
      <div className="space-y-2 py-2">
        <Skeleton className="h-3.5 w-16" />
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-3.5 w-40" />
      </div>
      {/* Table header */}
      <div className="border-t border-b py-2 flex justify-between">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-12" />
      </div>
      {/* Items */}
      <div className="space-y-3 py-2">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-8" />
        </div>
        <div className="flex justify-between">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-8" />
        </div>
      </div>
      {/* Summary */}
      <div className="border-t pt-3 space-y-2">
        <div className="flex justify-between">
          <Skeleton className="h-3.5 w-14" />
          <Skeleton className="h-3.5 w-12" />
        </div>
        <div className="flex justify-between font-semibold">
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-4 w-14" />
        </div>
      </div>
    </div>
  );
};

