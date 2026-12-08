"use client";

import {
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  SortingState,
  PaginationState,
  RowSelectionState,
  OnChangeFn,
  RowData,
  Row,
} from "@tanstack/react-table";
import { TableBodySkeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/utils/cn";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    className?: string;
  }
}

const PAGE_SIZE_OPTIONS = [
  { key: "10", value: "10" },
  { key: "15", value: "15" },
  { key: "20", value: "20" },
  { key: "50", value: "50" },
  { key: "100", value: "100" },
];

export interface DataTableProps<TData> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<TData, any>[];
  data: TData[];
  isLoading?: boolean;
  pageCount?: number;
  pagination?: PaginationState;
  onPaginationChange?: OnChangeFn<PaginationState>;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  enableRowSelection?: boolean | ((row: Row<TData>) => boolean);
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  onSelectedRowsChange?: (selectedRows: TData[]) => void;
  getRowId?: (originalRow: TData, index: number) => string;
  emptyState?: ReactNode;
}

export function DataTable<TData>({
  columns,
  data,
  isLoading,
  pageCount,
  pagination,
  onPaginationChange,
  sorting,
  onSortingChange,
  enableRowSelection = true,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: controlledOnRowSelectionChange,
  onSelectedRowsChange,
  getRowId,
  emptyState,
}: DataTableProps<TData>) {
  const [internalRowSelection, setInternalRowSelection] =
    useState<RowSelectionState>({});

  const isControlled = controlledRowSelection !== undefined;
  const currentRowSelection = isControlled
    ? controlledRowSelection
    : internalRowSelection;

  const handleRowSelectionChange: OnChangeFn<RowSelectionState> =
    useCallback(
      (updaterOrValue) => {
        const nextSelection =
          typeof updaterOrValue === "function"
            ? updaterOrValue(currentRowSelection)
            : updaterOrValue;

        if (!isControlled) {
          setInternalRowSelection(nextSelection);
        }
        controlledOnRowSelectionChange?.(nextSelection);
      },
      [currentRowSelection, isControlled, controlledOnRowSelectionChange],
    );

  const tableColumns = useMemo(() => {
    if (!enableRowSelection) {
      return columns;
    }

    const hasSelectColumn = columns.some(
      (col) => col.id === "select" || col.id === "selection",
    );

    if (hasSelectColumn) {
      return columns;
    }

    const selectColumn: ColumnDef<TData, unknown> = {
      id: "select",
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            indeterminate={table.getIsSomePageRowsSelected()}
            onCheckedChange={(checked) => table.toggleAllPageRowsSelected(!!checked)}
            aria-label="Select all rows"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={row.getIsSelected()}
            disabled={!row.getCanSelect()}
            indeterminate={row.getIsSomeSelected()}
            onCheckedChange={(checked) => row.toggleSelected(!!checked)}
            aria-label={`Select row ${row.index + 1}`}
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
      meta: {
        className: "w-12 px-3 text-center",
      },
    };

    return [selectColumn, ...columns];
  }, [columns, enableRowSelection]);

  const defaultGetRowId = useCallback(
    (originalRow: TData, index: number) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const row = originalRow as any;
      return row?.id !== undefined
        ? String(row.id)
        : row?._id !== undefined
          ? String(row._id)
          : String(index);
    },
    [],
  );

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: {
      pagination,
      sorting,
      rowSelection: currentRowSelection,
    },
    enableRowSelection,
    onPaginationChange,
    onSortingChange,
    onRowSelectionChange: handleRowSelectionChange,
    getRowId: getRowId ?? defaultGetRowId,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: pageCount ?? -1,
  });

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (onSelectedRowsChange) {
      const selectedData = table
        .getSelectedRowModel()
        .flatRows.map((row) => row.original);
      onSelectedRowsChange(selectedData);
    }
  }, [currentRowSelection, table, onSelectedRowsChange]);

  const hasData = Boolean(!isLoading && data && data.length > 0);
  const showPagination = Boolean(
    hasData && ((pageCount !== undefined && pageCount > 0) || pagination),
  );

  const alignClass = (className?: string) =>
    className?.includes("text-center")
      ? "justify-center"
      : className?.includes("text-right")
        ? "justify-end"
        : undefined;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const metaClass = header.column.columnDef.meta?.className;
                  return (
                    <TableHead
                      key={header.id}
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : undefined
                      }
                      className={cn(
                        "group h-11 px-4 text-xs font-medium tracking-wide text-muted-foreground uppercase",
                        canSort && "cursor-pointer select-none hover:text-foreground",
                        metaClass,
                      )}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <div className={cn("flex items-center gap-1.5", alignClass(metaClass))}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                        {canSort && (
                          <span className="inline-flex size-3.5 text-muted-foreground">
                            {sorted === "asc" ? (
                              <ArrowUp className="size-3.5 text-foreground" />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="size-3.5 text-foreground" />
                            ) : (
                              <ArrowUpDown className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                            )}
                          </span>
                        )}
                      </div>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableBodySkeleton columns={tableColumns.length} rows={5} />
            ) : table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                  className="data-[state=selected]:bg-primary/5"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        "px-4 py-3 whitespace-normal text-foreground",
                        cell.column.columnDef.meta?.className,
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={tableColumns.length} className="p-0">
                  {emptyState}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {showPagination && (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          {pagination && onPaginationChange ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Rows per page</span>
              <Select
                options={PAGE_SIZE_OPTIONS}
                value={String(pagination.pageSize ?? 10)}
                onChange={(val) => {
                  const newPageSize = Number(val);
                  onPaginationChange((prev: PaginationState) => ({
                    ...prev,
                    pageSize: newPageSize,
                    pageIndex: 0,
                  }));
                }}
                className="w-20"
              />
            </div>
          ) : (
            <div />
          )}

          {pageCount !== undefined && pageCount > 1 ? (
            <Pagination
              className="mx-0 w-auto justify-end"
              totalPage={pageCount}
              currentPage={(pagination?.pageIndex ?? 0) + 1}
              onPageChange={(page) => {
                if (onPaginationChange) {
                  onPaginationChange((prev: PaginationState) => ({
                    ...prev,
                    pageIndex: page - 1,
                  }));
                }
              }}
            />
          ) : (
            <div />
          )}
        </div>
      )}
    </div>
  );
}
